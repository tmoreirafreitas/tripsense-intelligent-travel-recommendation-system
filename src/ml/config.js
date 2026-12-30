// Hiperparâmetros. Os valores de collaborative e hybrid podem ser revistos com
// `npm run evaluate -- --tune` (seleção feita somente no conjunto de validação).
export const CONFIG = {
    seed: 7,
    split: { train: 0.7, validation: 0.15 },
    collaborative: { factors: 16, epochs: 20, batchSize: 256, learningRate: 0.02, regularization: 0.1 },
    contextual: { units: [256, 128, 64, 32], epochs: 30, batchSize: 256, learningRate: 0.001, dropout: 0.15, patience: 5 },
    hybrid: { alpha: 0.8 },
    topK: 10,
};

// Em CPU pura (sem GPU nem binário nativo) o treino é encurtado.
export const CPU_OVERRIDES = {
    collaborative: { epochs: 10, batchSize: 512 },
    contextual: { epochs: 8, batchSize: 512, patience: 3 },
};

export function configFor(backend) {
    if (backend !== "cpu") return CONFIG;
    return {
        ...CONFIG,
        collaborative: { ...CONFIG.collaborative, ...CPU_OVERRIDES.collaborative },
        contextual: { ...CONFIG.contextual, ...CPU_OVERRIDES.contextual },
    };
}
