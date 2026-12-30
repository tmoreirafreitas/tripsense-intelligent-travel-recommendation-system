// Contextual e multicritério: rede sequencial que prevê a satisfação geral e as
// sete notas a partir dos atributos do viajante, da experiência e do contexto.
import { CRITERIA_IDS, PURPOSES } from "../../domain/catalog.js";
import { scale, unscale } from "../features.js";

const PREDICT_BATCH = 4096;

export class Contextual {
    name = "contextual";

    constructor(config) {
        this.config = config;
    }

    /** Camadas densas com ReLU; a saída é [geral, ...sete critérios], de 0 a 1. */
    build(tf, inputSize, seed) {
        const { units, dropout, learningRate } = this.config;
        let s = seed;
        const dense = (args) => tf.layers.dense({ kernelInitializer: tf.initializers.glorotUniform({ seed: s++ }), ...args });

        const model = tf.sequential();
        units.forEach((size, i) => {
            model.add(dense({ units: size, activation: "relu", ...(i === 0 && { inputShape: [inputSize] }) }));
            // Dropout nas duas camadas maiores, contra o sobreajuste.
            if (i < 2) model.add(tf.layers.dropout({ rate: dropout, seed: s++ }));
        });
        model.add(dense({ units: 1 + CRITERIA_IDS.length, activation: "sigmoid" }));

        // Metade do erro vem da nota geral e metade dos critérios.
        const loss = (expected, predicted) =>
            tf.tidy(() => {
                const squared = expected.sub(predicted).square();
                return squared.slice([0, 0], [-1, 1]).mean().add(squared.slice([0, 1], [-1, -1]).mean()).div(2);
            });
        model.compile({ optimizer: tf.train.adam(learningRate), loss });
        return model;
    }

    /**
     * Pesos dos critérios por contexto: uma camada softmax que aproxima a nota
     * geral pela média ponderada das notas reais. Serve para interpretação.
     */
    async fitWeights(tf, contexts, train, seed) {
        const model = tf.sequential();
        model.add(tf.layers.dense({ units: CRITERIA_IDS.length, activation: "softmax", inputShape: [contexts[0].length], kernelInitializer: tf.initializers.glorotUniform({ seed }) }));
        const optimizer = tf.train.adam(0.05);
        const x = tf.tensor2d(contexts);
        const criteria = tf.tensor2d(train.map((r) => this.targets(r).slice(1)));
        const overall = tf.tensor1d(train.map((r) => scale(r.overall)));
        const { batchSize } = this.config;
        for (let epoch = 0; epoch < 15; epoch++) {
            for (let start = 0; start < train.length; start += batchSize) {
                const size = Math.min(batchSize, train.length - start);
                tf.tidy(() => {
                    optimizer.minimize(() =>
                        model
                            .apply(x.slice([start, 0], [size, -1]))
                            .mul(criteria.slice([start, 0], [size, -1]))
                            .sum(1)
                            .sub(overall.slice([start], [size]))
                            .square()
                            .mean()
                    );
                });
            }
        }
        const probes = tf.tensor2d(PURPOSES.map((purpose) => this.features.contextVector(null, { purpose, group: { adults: 1, children: 0 } }, 1)));
        const output = model.predict(probes);
        const rows = await output.array();
        tf.dispose([x, criteria, overall, probes, output]);
        optimizer.dispose();
        model.dispose();
        this.weights = Object.fromEntries(PURPOSES.map((purpose, p) => [purpose, Object.fromEntries(CRITERIA_IDS.map((c, i) => [c, +rows[p][i].toFixed(3)]))]));
    }

    targets(row) {
        return [scale(row.overall), ...CRITERIA_IDS.map((k) => scale(row.ratings[k]))];
    }

    encode(features, rows) {
        const x = [];
        const c = [];
        for (const it of rows) {
            const traveler = features.travelers.get(it.travelerId);
            const experience = features.experiences.get(it.experienceId);
            const month = Number(it.date.slice(5, 7));
            const context = { purpose: it.purpose, budget: it.budget, group: it.group };
            const contextVector = features.contextVector(traveler, context, month);
            x.push([...features.vector(traveler, experience, context, month, it.leaveOut ? it : undefined), ...contextVector]);
            c.push(contextVector);
        }
        return { x, c };
    }

    async fit({ tf, features, train, validation, rng, onEpoch, seed }) {
        this.features = features;
        this.tf = tf;
        const { epochs, batchSize, patience } = this.config;
        const encoded = this.encode(features, train.map((it) => ({ ...it, leaveOut: true })));
        const tensors = [tf.tensor2d(encoded.x), tf.tensor2d(train.map((r) => this.targets(r)))];
        this.model = this.build(tf, encoded.x[0].length, seed);

        const order = train.map((_, i) => i);
        let best = { rmse: Infinity, weights: null, epoch: 0 };
        try {
            for (let epoch = 1; epoch <= epochs; epoch++) {
                const indices = tf.tensor1d(rng.shuffle(order), "int32");
                const [x, y] = tensors.map((t) => tf.gather(t, indices));
                const history = await this.model.fit(x, y, { epochs: 1, batchSize, shuffle: false, verbose: 0, yieldEvery: "never" });
                tf.dispose([indices, x, y]);

                const predicted = await this.predictRows(tf, features, validation);
                const rmse = Math.sqrt(predicted.reduce((s, p, i) => s + (p - validation[i].overall) ** 2, 0) / validation.length);
                await onEpoch?.({ model: this.name, epoch, loss: history.history.loss[0], validationRmse: rmse });

                if (rmse < best.rmse - 1e-4) {
                    tf.dispose(best.weights ?? []);
                    best = { rmse, epoch, weights: this.model.getWeights().map((w) => w.clone()) };
                } else if (epoch - best.epoch >= patience) break;
            }
            if (best.weights) this.model.setWeights(best.weights);
        } finally {
            tf.dispose([...tensors, ...(best.weights ?? [])]);
        }
        await this.fitWeights(tf, encoded.c, train, seed);
        return this;
    }

    async run(tf, x) {
        const overall = tf.tidy(() => this.model.predict(tf.tensor2d(x), { batchSize: PREDICT_BATCH }).slice([0, 0], [-1, 1]));
        const values = await overall.data();
        overall.dispose();
        return Array.from(values, unscale);
    }

    predictRows(tf, features, rows) {
        return this.run(tf, this.encode(features, rows).x);
    }

    async predict(requests) {
        const result = [];
        for (let start = 0; start < requests.length; start += PREDICT_BATCH) {
            const x = requests
                .slice(start, start + PREDICT_BATCH)
                .map(({ traveler, experience, context, month }) => [...this.features.vector(traveler, experience, context, month), ...this.features.contextVector(traveler, context, month)]);
            result.push(...(await this.run(this.tf, x)));
        }
        return result;
    }

    rankScores(requests) {
        return this.predict(requests);
    }

    contextWeights() {
        return this.weights;
    }
}
