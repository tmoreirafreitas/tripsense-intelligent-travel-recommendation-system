import { View } from "./View.js";

export class TFVisorView extends View {
    #series = new Map();
    constructor() {
        super();

        tfvis.visor().open();
    }

    renderData({ environment, algorithm, restored, dataset, report, tensors, offline }) {
        const table = (name, tab, headers, values) =>
            tfvis.render.table({ name, tab }, { headers, values });
        const fixed = (value, digits = 3) => (value === undefined ? "-" : value.toFixed(digits));

        table("Backend e treinamento", "Ambiente", ["Item", "Valor"], [
            ["Backend", environment.backend],
            ["Processamento", environment.processing],
            ["Dispositivo", environment.device],
            ["Inicialização (ms)", environment.initMs],
            ["Falhas / fallback", environment.failures.map((f) => `${f.backend}: ${f.error}`).join("; ") || "nenhuma"],
            ["Origem do modelo", restored ? "carregado do IndexedDB" : "treinado agora"],
            ["Tempo de treinamento (s)", (report.trainingMs / 1000).toFixed(1)],
            ["Épocas (colaborativa / contextual)", `${report.collaborativeEpochs} / ${report.contextualEpochs}`],
            ["Tamanho do lote (contextual)", report.batchSize],
            ["Tensores em memória", tensors],
            ["Algoritmo das recomendações", algorithm],
            ["Dados (sintéticos)", `${dataset.counts.experiences} experiências, ${dataset.counts.travelers} viajantes, ${dataset.counts.interactions} avaliações`],
        ]);

        table(
            "Erro por algoritmo (neste navegador)",
            "Métricas",
            ["Algoritmo", "RMSE validação", "RMSE teste", "MAE teste"],
            Object.entries(report.metrics).map(([name, m]) => [name, fixed(m.validationRmse), fixed(m.testRmse), fixed(m.testMae)])
        );

        if (offline) {
            const ranking = offline.runs[0].results;
            table(
                `Ranking top-${offline.k} (npm run evaluate)`,
                "Métricas",
                ["Algoritmo", "Precision", "Recall", "NDCG", "Coverage", "Diversity", "Novelty"],
                Object.entries(ranking).map(([name, { ranking: r }]) => [name, fixed(r.precision, 4), fixed(r.recall, 4), fixed(r.ndcg, 4), fixed(r.coverage), fixed(r.diversity), fixed(r.novelty, 2)])
            );
        }

        const criteria = Object.keys(Object.values(report.contextWeights)[0]);
        table(
            "Pesos dos critérios por finalidade",
            "Contexto",
            ["Finalidade", ...criteria],
            Object.entries(report.contextWeights).map(([purpose, w]) => [purpose, ...criteria.map((c) => w[c].toFixed(2))])
        );
    }

    resetDashboard() {
        this.#series.clear();
    }

    handleTrainingLog({ model, epoch, loss, validationRmse, error }) {
        if (error) {
            tfvis.visor().surface({ name: "Falha", tab: "Treinamento" }).drawArea.textContent = error;
            return;
        }
        this.#plot(`Erro de treinamento (${model})`, "erro", { x: epoch, y: loss }, "Valor do erro");
        if (validationRmse !== undefined) {
            this.#plot(`Validação (${model})`, "RMSE", { x: epoch, y: validationRmse }, "RMSE (nota 1 a 5)");
        }
    }

    #plot(name, series, point, yLabel) {
        const points = this.#series.get(name) ?? [];
        points.push(point);
        this.#series.set(name, points);
        tfvis.render.linechart(
            { name, tab: "Treinamento", style: { display: "inline-block", width: "49%" } },
            { values: points, series: [series] },
            { xLabel: "Época (ciclos de treinamento)", yLabel, height: 300 }
        );
    }
}
