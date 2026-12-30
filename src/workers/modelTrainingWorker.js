import "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js";
import { workerEvents } from "../events/constants.js";

let _globalCtx = {};
let _model = null;

// Peso de cada característica na recomendação.
const WEIGHTS = {
    category: 0.4,
    city: 0.3,
    price: 0.2,
    age: 0.1,
    interest: 0.4,
};

// Comparar 2.000 viajantes com 800 experiências daria 1,6 milhão de pares,
// pesado demais para o navegador. Por isso o treino usa uma amostra.
const TRAINING_USERS = 200;
const NEGATIVES_PER_PURCHASE = 4;

// Leva preço e idade para o intervalo 0–1: (valor - min) / (max - min)
const normalize = (value, min, max) => (value - min) / (max - min || 1);

const fetchJson = async (path) => (await fetch(path)).json();

/** Base de treino: viajantes com as experiências que fizeram. */
async function loadTrainingUsers(experiences, currentUsers) {
    const [travelers, interactions] = await Promise.all([
        fetchJson("/data/travelers.json"),
        fetchJson("/data/interactions.json"),
    ]);
    const experienceById = new Map(experiences.map((e) => [e.id, e]));

    const users = new Map(
        travelers
            .slice(0, TRAINING_USERS)
            .map((t) => [
                t.id,
                { id: t.id, age: t.age, interests: t.interests, purchases: [] },
            ])
    );
    interactions.forEach((i) =>
        users
            .get(i.travelerId)
            ?.purchases.push(experienceById.get(i.experienceId))
    );

    // As reservas feitas na tela entram no próximo treino.
    currentUsers.forEach((current) => {
        const known = users.get(current.id);
        const ids = new Set(known?.purchases.map((p) => p.id));
        const booked = current.purchases.filter((p) => !ids.has(p.id));
        users.set(current.id, {
            ...current,
            purchases: [...(known?.purchases ?? []), ...booked],
        });
    });

    return [...users.values()];
}

function makeContext(products, users) {
    const ages = users.map((u) => u.age);
    const prices = products.map((p) => p.price);

    const minAge = Math.min(...ages);
    const maxAge = Math.max(...ages);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    const cities = [...new Set(products.map((p) => p.city))];
    const categories = [...new Set(products.map((p) => p.category))];
    const citiesIndex = Object.fromEntries(
        cities.map((city, index) => [city, index])
    );
    const categoriesIndex = Object.fromEntries(
        categories.map((category, index) => [category, index])
    );

    // Idade média de quem fez cada experiência (ajuda a personalizar)
    const midAge = (minAge + maxAge) / 2;
    const ageSums = {};
    const ageCounts = {};
    users.forEach((user) => {
        user.purchases.forEach((p) => {
            ageSums[p.id] = (ageSums[p.id] || 0) + user.age;
            ageCounts[p.id] = (ageCounts[p.id] || 0) + 1;
        });
    });
    const productAvgAgeNorm = Object.fromEntries(
        products.map((product) => {
            const avg = ageCounts[product.id]
                ? ageSums[product.id] / ageCounts[product.id]
                : midAge;
            return [product.id, normalize(avg, minAge, maxAge)];
        })
    );

    return {
        products,
        users,
        citiesIndex,
        categoriesIndex,
        productAvgAgeNorm,
        minAge,
        maxAge,
        minPrice,
        maxPrice,
        numCategories: categories.length,
        numCities: cities.length,
        // preço + idade + categorias + cidades
        dimentions: 2 + categories.length + cities.length,
    };
}

const oneHotWeighted = (index, length, weight) =>
    tf.oneHot(index, length).cast("float32").mul(weight);

function encodeProduct(product, context) {
    return tf.tidy(() => {
        const price = tf.tensor1d([
            normalize(product.price, context.minPrice, context.maxPrice) *
                WEIGHTS.price,
        ]);
        const age = tf.tensor1d([
            (context.productAvgAgeNorm[product.id] ?? 0.5) * WEIGHTS.age,
        ]);
        const category = oneHotWeighted(
            context.categoriesIndex[product.category],
            context.numCategories,
            WEIGHTS.category
        );
        const city = oneHotWeighted(
            context.citiesIndex[product.city],
            context.numCities,
            WEIGHTS.city
        );

        return tf.concat1d([price, age, category, city]);
    });
}

// Interesses declarados pelo viajante, de 0 a 1 para cada categoria.
function encodeInterests(user, context) {
    const values = new Array(context.numCategories).fill(0);
    for (const [category, level] of Object.entries(user.interests ?? {})) {
        values[context.categoriesIndex[category]] = level * WEIGHTS.interest;
    }
    return tf.tensor1d(values);
}

// Viajante = resumo do que ele fez + o que ele diz gostar.
function encodeUser(user, context) {
    return tf.tidy(() =>
        tf
            .concat1d([
                encodeHistory(user, context),
                encodeInterests(user, context),
            ])
            .reshape([1, context.dimentions + context.numCategories])
    );
}

function encodeHistory(user, context) {
    return tf.tidy(() => {
        // Com histórico: o viajante é a média das experiências que fez.
        if (user.purchases.length) {
            return tf
                .stack(
                    user.purchases.map((product) =>
                        encodeProduct(product, context)
                    )
                )
                .mean(0);
        }

        // Sem histórico: só a idade é conhecida.
        return tf.concat1d([
            tf.zeros([1]), // preço é ignorado
            tf.tensor1d([
                normalize(user.age, context.minAge, context.maxAge) *
                    WEIGHTS.age,
            ]),
            tf.zeros([context.numCategories]),
            tf.zeros([context.numCities]),
        ]);
    });
}

const toArray = (tensor) => {
    const values = Array.from(tensor.dataSync());
    tensor.dispose();
    return values;
};

/** Sorteia experiências que o viajante não fez, para servirem de exemplo negativo. */
function sampleNotPurchased(products, purchasedIds, amount) {
    const sample = new Set();
    while (sample.size < amount) {
        const product = products[Math.floor(Math.random() * products.length)];
        if (!purchasedIds.has(product.id)) sample.add(product);
    }
    return [...sample];
}

function createTrainingData(context) {
    const inputs = [];
    const labels = [];
    const vectorById = new Map(
        context.productVectors.map((p) => [p.meta.id, p.vector])
    );

    context.users
        .filter((u) => u.purchases.length)
        .forEach((user) => {
            const userVector = toArray(encodeUser(user, context));
            const purchasedIds = new Set(user.purchases.map((p) => p.id));
            const notPurchased = sampleNotPurchased(
                context.products,
                purchasedIds,
                purchasedIds.size * NEGATIVES_PER_PURCHASE
            );

            const addPair = (id, label) => {
                inputs.push([...userVector, ...vectorById.get(id)]);
                labels.push(label);
            };
            purchasedIds.forEach((id) => addPair(id, 1));
            notPurchased.forEach((product) => addPair(product.id, 0));
        });

    return {
        xs: tf.tensor2d(inputs),
        ys: tf.tensor2d(labels, [labels.length, 1]),
        // viajante (histórico + interesses) + experiência
        inputDimention: context.dimentions * 2 + context.numCategories,
    };
}

async function configureNeuralNetAndTrain(trainData) {
    const model = tf.sequential();
    model.add(
        tf.layers.dense({
            inputShape: [trainData.inputDimention],
            units: 256,
            activation: "relu",
        })
    );
    // Dropout desliga parte dos neurônios no treino, para a rede não decorar os dados.
    model.add(tf.layers.dropout({ rate: 0.2 }));
    model.add(tf.layers.dense({ units: 128, activation: "relu" }));
    model.add(tf.layers.dense({ units: 64, activation: "relu" }));
    model.add(tf.layers.dense({ units: 32, activation: "relu" }));
    // Um neurônio com sigmoid: pontuação de recomendação entre 0 e 1.
    model.add(tf.layers.dense({ units: 1, activation: "sigmoid" }));

    model.compile({
        optimizer: tf.train.adam(0.005),
        loss: "binaryCrossentropy",
        metrics: ["accuracy"],
    });

    const epochs = 100;
    await model.fit(trainData.xs, trainData.ys, {
        epochs,
        batchSize: 32,
        shuffle: true,
        callbacks: {
            onEpochEnd: (epoch, logs) => {
                postMessage({
                    type: workerEvents.trainingLog,
                    epoch,
                    loss: logs.loss,
                    accuracy: logs.acc,
                });
                postMessage({
                    type: workerEvents.progressUpdate,
                    progress: {
                        progress: Math.min(
                            99,
                            Math.round(((epoch + 1) / epochs) * 100)
                        ),
                    },
                });
            },
        },
    });

    return model;
}

async function trainModel({ users }) {
    postMessage({
        type: workerEvents.progressUpdate,
        progress: { progress: 1 },
    });
    const products = await fetchJson("/data/experiences.json");
    const trainingUsers = await loadTrainingUsers(products, users);

    const context = makeContext(products, trainingUsers);
    context.productVectors = products.map((product) => ({
        meta: { ...product },
        vector: toArray(encodeProduct(product, context)),
    }));
    _globalCtx = context;

    const trainData = createTrainingData(context);
    _model?.dispose();
    _model = await configureNeuralNetAndTrain(trainData);
    tf.dispose([trainData.xs, trainData.ys]);

    postMessage({
        type: workerEvents.progressUpdate,
        progress: { progress: 100 },
    });
    postMessage({ type: workerEvents.trainingComplete });
}

function recommend({ user }) {
    if (!_model) return;
    const context = _globalCtx;

    // 1. Codifica o viajante no mesmo formato usado no treino.
    const userVector = toArray(encodeUser(user, context));

    // 2. Um par (viajante, experiência) para cada experiência.
    const inputs = context.productVectors.map(({ vector }) => [
        ...userVector,
        ...vector,
    ]);

    // 3. A rede dá uma pontuação de 0 a 1 para cada par.
    const scores = tf.tidy(() =>
        _model.predict(tf.tensor2d(inputs)).dataSync()
    );

    // 4. Quem decide a ordem é a rede.
    const recommendations = context.productVectors
        .map((item, index) => ({ ...item.meta, score: scores[index] }))
        .sort((a, b) => b.score - a.score);

    postMessage({ type: workerEvents.recommend, user, recommendations });
}

const handlers = {
    [workerEvents.trainModel]: trainModel,
    [workerEvents.recommend]: recommend,
};

self.onmessage = (e) => {
    const { action, ...data } = e.data;
    if (handlers[action]) handlers[action](data);
};
