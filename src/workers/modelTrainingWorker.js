import "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js";
import "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-webgpu@4.22.0/dist/tf-backend-webgpu.min.js";
import { workerEvents } from "../events/constants.js";
import { selectBackend, BROWSER_ORDER } from "../ml/backend.js";
import { configFor } from "../ml/config.js";
import { prepare, trainModels, ALGORITHMS } from "../ml/pipeline.js";
import { Popularity } from "../ml/models/popularity.js";
import { ContentBased } from "../ml/models/content.js";
import { Collaborative } from "../ml/models/collaborative.js";
import { Contextual } from "../ml/models/contextual.js";
import { Hybrid } from "../ml/models/hybrid.js";
import { evaluateRatings, rankCandidates } from "../ml/evaluate.js";
import { buildContext } from "../ml/constraints.js";
import { saveModels, loadState, loadContextualModel } from "../ml/storage.js";

console.log("Model training worker initialized");

// Opções vindas da URL da página, ex.: ?backend=cpu&algoritmo=hibrida&retreinar
const params = new URLSearchParams(self.location.search);
const requestedBackend = params.get("backend") ?? undefined;
const algorithm = ALGORITHMS.includes(params.get("algoritmo")) ? params.get("algoritmo") : "contextual";
const RECOMMENDATION_LIMIT = 40;

let _globalCtx = {};
let environment = null;
let dataset = null;
let training = false;

const fetchJson = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Falha ao carregar ${path}: ${response.status}`);
    return response.json();
};

async function loadDataset() {
    if (dataset) return dataset;
    const [experiences, travelers, interactions, manifest] = await Promise.all(
        ["experiences", "travelers", "interactions", "manifest"].map((f) => fetchJson(`/data/${f}.json`))
    );
    dataset = { experiences, travelers, interactions, manifest };
    return dataset;
}

async function ensureBackend(requested = requestedBackend) {
    environment = await selectBackend(tf, { order: BROWSER_ORDER, requested });
    console.log("Backend TensorFlow.js:", environment);
    return environment;
}

const progress = (value) => postMessage({ type: workerEvents.progressUpdate, progress: { progress: value } });

function disposeModels() {
    const model = _globalCtx.models?.contextual.model;
    if (model) {
        model.optimizer?.dispose();
        model.dispose();
    }
    _globalCtx = {};
}

async function runTraining(data) {
    const config = configFor(environment.backend);
    const totalEpochs = config.collaborative.epochs + config.contextual.epochs;
    let done = 0;
    const epochs = [];
    const start = performance.now();
    const result = await trainModels({
        tf,
        dataset: data,
        config,
        onEpoch: (entry) => {
            epochs.push(entry);
            progress(Math.min(95, Math.round((++done / totalEpochs) * 95)));
            postMessage({ type: workerEvents.trainingLog, ...entry });
        },
    });
    const trainingMs = Math.round(performance.now() - start);

    const metrics = {};
    for (const name of ALGORITHMS) {
        const validation = await evaluateRatings(result.models[name], result.features, result.split.validation);
        const test = await evaluateRatings(result.models[name], result.features, result.split.test);
        metrics[name] = { validationRmse: validation.rmse, testRmse: test.rmse, testMae: test.mae };
    }
    const report = {
        trainingMs,
        epochs,
        collaborativeEpochs: config.collaborative.epochs,
        contextualEpochs: epochs.filter((e) => e.model === "contextual").length,
        batchSize: config.contextual.batchSize,
        metrics,
        contextWeights: await result.models.contextual.contextWeights(),
    };
    return { ...result, report };
}

async function restore(data, state) {
    const config = configFor(environment.backend);
    const { split, features } = prepare(data, config);
    const popularidade = new Popularity().fit({ features });
    const conteudo = new ContentBased().fit({ features, train: split.train });
    const colaborativa = new Collaborative(config.collaborative).restore(state.collaborative);
    const contextual = new Contextual(config.contextual);
    contextual.features = features;
    contextual.tf = tf;
    contextual.model = await loadContextualModel(tf);
    const hibrida = new Hybrid({ collaborative: colaborativa, content: conteudo, features, alpha: config.hybrid.alpha });
    return { split, features, models: { popularidade, colaborativa, conteudo, hibrida, contextual }, report: state.extra, restored: true };
}

async function trainModel({ force } = {}) {
    if (training) return;
    training = true;
    try {
        progress(1);
        if (!environment) await ensureBackend();
        const data = await loadDataset();
        disposeModels();

        const key = () => `${data.manifest.version}|${JSON.stringify(configFor(environment.backend))}`;
        let result = null;
        if (!force && !params.has("retreinar")) {
            const state = await loadState(key()).catch(() => null);
            if (state) result = await restore(data, state).catch(() => null);
        }
        if (!result) {
            try {
                result = await runTraining(data);
            } catch (error) {
                if (environment.processing !== "GPU") throw error;
                // A GPU falhou durante o treino: repete em CPU e registra o motivo.
                const failures = [...environment.failures, { backend: environment.backend, error: error.message }];
                await ensureBackend("cpu");
                environment = { ...environment, failures };
                result = await runTraining(data);
            }
            await saveModels(key(), result.models, result.report).catch((error) => console.warn("Modelo não persistido:", error.message));
        }

        _globalCtx = result;
        postMessage({
            type: workerEvents.tfVisData,
            data: {
                environment,
                algorithm,
                restored: Boolean(result.restored),
                dataset: data.manifest,
                report: result.report,
                tensors: tf.memory().numTensors,
                offline: await fetchJson("/data/evaluation.json").catch(() => null),
            },
        });
        progress(100);
        postMessage({ type: workerEvents.trainingComplete });
    } catch (error) {
        console.error("Falha no treinamento:", error);
        postMessage({ type: workerEvents.trainingLog, error: error.message });
        progress(100);
    } finally {
        training = false;
    }
}

async function recommend(user, ctx) {
    if (!ctx.models) return;
    const { features, models } = ctx;
    const known = features.travelers.get(user.id);
    // Viajante fora da base (cold start total): sem interesses declarados.
    const traveler = known ?? {
        id: user.id,
        age: user.age,
        tripPurpose: "ferias",
        group: { adults: 1, children: 0, youngestChildAge: null },
        budget: 500,
        interests: {},
        tolerances: { queues: 0.5, travel: 0.5, difficulty: 3 },
        needsAccessibility: false,
    };
    const chosen = (user.purchases ?? []).map((p) => p.id);
    const seen = new Set(chosen);
    for (const it of dataset.interactions) if (it.travelerId === user.id) seen.add(it.experienceId);

    // Sem histórico no treino, os modelos personalizados não têm sinal suficiente.
    let used = algorithm;
    if (!known && !features.users.has(user.id)) used = chosen.length ? "conteudo" : "popularidade";

    const today = new Date();
    const context = buildContext(traveler, { date: today.toISOString().slice(0, 10), month: today.getMonth() + 1 });
    const ranked = await rankCandidates(models[used], {
        features,
        traveler,
        context,
        month: context.month,
        exclude: seen,
        extra: chosen,
        limit: RECOMMENDATION_LIMIT,
    });
    console.log(`Recomendação (${used}) para ${user.name}:`, ranked.slice(0, 10));

    postMessage({
        type: workerEvents.recommend,
        user,
        algorithm: used,
        recommendations: ranked.map((r) => r.experience),
    });
}

const handlers = {
    [workerEvents.trainModel]: trainModel,
    [workerEvents.recommend]: (d) => recommend(d.user, _globalCtx),
};

self.onmessage = (e) => {
    const { action, ...data } = e.data;
    if (handlers[action]) handlers[action](data);
};
