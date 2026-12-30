import { test } from "node:test";
import assert from "node:assert/strict";
import tf from "@tensorflow/tfjs-node";
import { generateDataset } from "../src/data/generator.js";
import { chronologicalSplit } from "../src/ml/split.js";
import { Features } from "../src/ml/features.js";
import { CONFIG } from "../src/ml/config.js";
import { trainModels, ALGORITHMS } from "../src/ml/pipeline.js";
import { buildContext, isEligible } from "../src/ml/constraints.js";
import { rankCandidates } from "../src/ml/evaluate.js";
import { selectBackend, NODE_ORDER, BROWSER_ORDER } from "../src/ml/backend.js";
import * as metrics from "../src/ml/metrics.js";

const dataset = generateDataset({ seed: 3, experiences: 80, travelers: 100, interactions: 1200 });
const config = {
    ...CONFIG,
    collaborative: { ...CONFIG.collaborative, epochs: 2 },
    contextual: { ...CONFIG.contextual, epochs: 2 },
};

test("divisão cronológica não mistura passado e futuro", () => {
    const { train, validation, test: held } = chronologicalSplit(dataset.interactions);
    assert.equal(train.length + validation.length + held.length, dataset.interactions.length);
    assert.ok(train.at(-1).date < validation[0].date);
    assert.ok(validation.at(-1).date < held[0].date);
});

test("estatísticas vêm só do treino e excluem a própria linha", () => {
    const { train } = chronologicalSplit(dataset.interactions);
    const features = new Features(dataset, train);
    assert.equal(features.global.n, train.length);
    const row = train[0];
    assert.equal(features.itemStats(row.experienceId, row).n, features.itemStats(row.experienceId).n - 1);
});

test("métricas com valores conhecidos", () => {
    const relevant = new Set([1, 3]);
    assert.equal(metrics.precisionAtK([1, 2, 3, 4], relevant, 4), 0.5);
    assert.equal(metrics.recallAtK([1, 2], relevant, 2), 0.5);
    assert.equal(metrics.ndcgAtK([1, 3], relevant, 2), 1);
    assert.equal(metrics.rmse([[3, 4], [5, 4]]), 1);
    assert.equal(metrics.mae([[3, 4], [5, 3]]), 1.5);
    assert.equal(metrics.diversity([["a"], ["b"]]), 1);
    assert.ok(metrics.novelty([1], new Map([[1, 1]]), 100) > metrics.novelty([2], new Map([[2, 90]]), 100));
});

test("todos os algoritmos treinam, respeitam restrições e não vazam tensores", async () => {
    await tf.ready();
    // A primeira execução cria variáveis globais do TensorFlow.js; a medição vem depois dela.
    const release = (models) => {
        models.contextual.model.optimizer.dispose();
        models.contextual.model.dispose();
    };
    release((await trainModels({ tf, dataset, config })).models);
    const before = tf.memory().numTensors;
    const { features, models } = await trainModels({ tf, dataset, config });
    const traveler = dataset.travelers[4]; // família com crianças
    const context = buildContext(traveler, { month: 3 });
    for (const name of ALGORITHMS) {
        const ranked = await rankCandidates(models[name], { features, traveler, context, month: 3, limit: 5 });
        assert.ok(ranked.length > 0, name);
        for (const r of ranked) {
            assert.ok(isEligible(r.experience, context), name);
            assert.ok(Number.isFinite(r.score), name);
        }
    }
    release(models);
    assert.equal(tf.memory().numTensors, before);
});

function fakeTf(working, renderer = "NVIDIA GeForce") {
    let current;
    return {
        async setBackend(name) {
            current = name;
            return working.includes(name);
        },
        async ready() {},
        backend: () => ({ gpgpu: { gl: { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => renderer } } }),
        tidy: (fn) => fn(),
        tensor2d: () => null,
        matMul: () => ({ data: async () => [19, 22, 43, 50], dispose() {} }),
    };
}

test("usa GPU quando disponível e cai para CPU quando não", async () => {
    const gpu = await selectBackend(fakeTf(["webgl", "cpu"]), { order: BROWSER_ORDER });
    assert.deepEqual([gpu.backend, gpu.processing], ["webgl", "GPU"]);
    assert.equal(gpu.failures[0].backend, "webgpu");

    const cpu = await selectBackend(fakeTf(["cpu"]), { order: BROWSER_ORDER });
    assert.deepEqual([cpu.backend, cpu.processing, cpu.failures.length], ["cpu", "CPU", 2]);
});

test("renderizador por software não conta como GPU", async () => {
    const result = await selectBackend(fakeTf(["webgl", "cpu"], "Google SwiftShader"), { order: BROWSER_ORDER });
    assert.equal(result.backend, "cpu");
});

test("backend pode ser escolhido manualmente (tf real em Node)", async () => {
    const forced = await selectBackend(tf, { order: NODE_ORDER, requested: "cpu", gpuBackends: [] });
    assert.equal(forced.backend, "cpu");
    const automatic = await selectBackend(tf, { order: NODE_ORDER, gpuBackends: [] });
    assert.equal(automatic.backend, "tensorflow");
});
