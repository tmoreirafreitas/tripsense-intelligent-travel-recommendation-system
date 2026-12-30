// Treina e compara os algoritmos em Node, com o mesmo código usado no navegador.
// Uso: npm run evaluate -- [--backend=tensorflow|cpu] [--seeds=3] [--tune]
import { readFileSync, writeFileSync } from "node:fs";
import { CONFIG, configFor } from "../src/ml/config.js";
import { selectBackend, NODE_ORDER } from "../src/ml/backend.js";
import { prepare, trainModels, ALGORITHMS } from "../src/ml/pipeline.js";
import { evaluateRatings, evaluateRanking, rankingGroups, rankCandidates } from "../src/ml/evaluate.js";
import { buildContext, isEligible } from "../src/ml/constraints.js";
import { Collaborative } from "../src/ml/models/collaborative.js";
import { ContentBased } from "../src/ml/models/content.js";
import { Hybrid } from "../src/ml/models/hybrid.js";
import { createRng } from "../src/data/rng.js";
import { renderReport } from "./report.js";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));

async function loadTf() {
    for (const name of ["@tensorflow/tfjs-node-gpu", "@tensorflow/tfjs-node"]) {
        try {
            const module = await import(name);
            return { tf: module.default ?? module, package: name };
        } catch {
            // tenta o próximo pacote
        }
    }
    throw new Error("TensorFlow.js para Node não está instalado");
}

const read = (file) => JSON.parse(readFileSync(`data/${file}.json`, "utf8"));
const dataset = { experiences: read("experiences"), travelers: read("travelers"), interactions: read("interactions") };
const manifest = read("manifest");

const { tf, package: tfPackage } = await loadTf();
const gpuBackends = tfPackage.endsWith("-gpu") ? ["tensorflow"] : [];
const environment = await selectBackend(tf, { order: NODE_ORDER, requested: args.backend, gpuBackends });
let config = configFor(environment.backend);
console.log("Ambiente:", { ...environment, package: tfPackage });

let tuning = null;
if ("tune" in args) {
    const { split, features } = prepare(dataset, config);
    const trials = [];
    let bestCf = { rmse: Infinity };
    for (const factors of [4, 8, 16]) {
        for (const regularization of [0.05, 0.1, 0.2, 0.4]) {
            const params = { ...config.collaborative, factors, regularization };
            const model = await new Collaborative(params).fit({ tf, features, train: split.train, rng: createRng(config.seed), seed: config.seed });
            const { rmse } = await evaluateRatings(model, features, split.validation);
            trials.push({ model: "colaborativa", factors, regularization, validationRmse: +rmse.toFixed(4) });
            if (rmse < bestCf.rmse) bestCf = { rmse, params, model };
        }
    }
    const content = new ContentBased().fit({ features, train: split.train });
    let bestAlpha = { rmse: Infinity };
    for (const alpha of [0.2, 0.4, 0.6, 0.8, 1]) {
        const model = new Hybrid({ collaborative: bestCf.model, content, features, alpha });
        const { rmse } = await evaluateRatings(model, features, split.validation);
        trials.push({ model: "hibrida", alpha, validationRmse: +rmse.toFixed(4) });
        if (rmse < bestAlpha.rmse) bestAlpha = { rmse, alpha };
    }
    config = { ...config, collaborative: bestCf.params, hybrid: { alpha: bestAlpha.alpha } };
    tuning = { trials, chosen: { collaborative: bestCf.params, hybrid: config.hybrid } };
    console.log("Seleção de parâmetros:", tuning.chosen);
}

const seeds = Array.from({ length: Number(args.seeds ?? 3) }, (_, i) => config.seed + i * 101);
const runs = [];
let weights = null;
let infeasibility = null;
let cutoffs = null;
let sizes = null;
for (const seed of seeds) {
    const tensorsBefore = tf.memory().numTensors;
    const start = performance.now();
    const epochs = [];
    const { split, features, models, timings } = await trainModels({ tf, dataset, config, seed, onEpoch: (e) => epochs.push(e) });
    const trainingMs = Math.round(performance.now() - start);
    console.log(`Semente ${seed}: treino em ${(trainingMs / 1000).toFixed(1)} s`);

    const history = [...split.train, ...split.validation];
    const groups = rankingGroups(split.test);
    const results = {};
    for (const name of ALGORITHMS) {
        results[name] = {
            rating: await evaluateRatings(models[name], features, split.test),
            validation: { rmse: (await evaluateRatings(models[name], features, split.validation)).rmse },
            ranking: await evaluateRanking(models[name], { features, history, groups, k: config.topK }),
        };
        console.log(`  ${name}: RMSE ${results[name].rating.rmse.toFixed(3)} NDCG@${config.topK} ${results[name].ranking.ndcg.toFixed(4)}`);
    }

    if (!weights) {
        weights = await models.contextual.contextWeights();
        cutoffs = split.cutoffs;
        sizes = { train: split.train.length, validation: split.validation.length, test: split.test.length, rankingGroups: groups.length };
        // Quão frequentemente o "mais popular" é inviável para o viajante?
        const top = [...features.items].sort((a, b) => b[1].n - a[1].n).slice(0, config.topK).map(([id]) => features.experiences.get(id));
        const blocked = dataset.travelers.map((t) => top.filter((e) => !isEligible(e, buildContext(t))).length);
        let empty = 0;
        for (const t of dataset.travelers) {
            if (!(await rankCandidates(models.popularidade, { features, traveler: t, context: buildContext(t), limit: 1 })).length) empty++;
        }
        infeasibility = {
            meanBlockedInPopularTopK: blocked.reduce((a, b) => a + b, 0) / blocked.length,
            travelersWithHalfOrMoreBlocked: blocked.filter((n) => n >= config.topK / 2).length / blocked.length,
            travelersWithNoEligibleExperience: empty,
        };
    }

    models.contextual.model.dispose();
    models.contextual.model.optimizer?.dispose();
    runs.push({ seed, trainingMs, timings, epochs, results, leakedTensors: tf.memory().numTensors - tensorsBefore });
}

const evaluation = {
    datasetVersion: manifest.version,
    environment: { ...environment, package: tfPackage, node: process.version, tfjs: tf.version["tfjs-core"] },
    config,
    k: config.topK,
    split: { ...sizes, ...cutoffs },
    seeds,
    contextWeights: weights,
    infeasibility,
    tuning,
    runs,
};

const suffix = args.backend ? `-${environment.backend}` : "";
writeFileSync(`data/evaluation${suffix}.json`, JSON.stringify(evaluation));
if (!suffix) writeFileSync("docs/RESULTADOS.md", renderReport(evaluation, manifest));
console.log("Relatório gravado.");
