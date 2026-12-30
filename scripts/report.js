import { ALGORITHMS } from "../src/ml/pipeline.js";
import { CRITERIA_IDS } from "../src/domain/catalog.js";

const stat = (values) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
    return { mean, sd };
};
const table = (header, rows) => [`| ${header.join(" | ")} |`, `|${header.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

export function renderReport(evaluation, manifest) {
    const { runs, k, environment, split } = evaluation;
    const cell = (name, get, digits = 3) => {
        const values = runs.map((r) => get(r.results[name])).filter((v) => v !== undefined);
        if (!values.length) return "—";
        const { mean, sd } = stat(values);
        return `${mean.toFixed(digits)} ± ${sd.toFixed(digits)}`;
    };
    const purposes = Object.keys(runs[0].results[ALGORITHMS[0]].ranking.byPurpose);

    return `# Resultados experimentais

> Arquivo gerado por \`npm run evaluate\`. Os dados são **sintéticos**: os números descrevem o
> comportamento dos algoritmos sobre as hipóteses do gerador, não sobre viajantes reais.

## Execução

- Versão dos dados: \`${evaluation.datasetVersion}\` (semente ${manifest.seed})
- Backend: \`${environment.backend}\` (${environment.processing}, ${environment.device}), pacote ${environment.package}, TensorFlow.js ${environment.tfjs}, Node ${environment.node}
- Divisão cronológica: treino ${split.train} (antes de ${split.trainCut}), validação ${split.validation}, teste ${split.test} (a partir de ${split.validationCut})
- Sementes de treinamento: ${evaluation.seeds.join(", ")} — valores abaixo são média ± desvio padrão
- Tempo médio de treinamento (todos os modelos): ${(stat(runs.map((r) => r.trainingMs)).mean / 1000).toFixed(1)} s
- Relevância para ranking: nota geral ≥ 4,0; ${split.rankingGroups} grupos (viajante, finalidade) no teste

## Previsão de nota (teste)

${table(
    ["Algoritmo", "RMSE", "MAE", "RMSE viajante sem histórico", "RMSE experiência sem histórico"],
    ALGORITHMS.map((n) => [n, cell(n, (r) => r.rating.rmse), cell(n, (r) => r.rating.mae), cell(n, (r) => r.rating.coldUser.rmse), cell(n, (r) => r.rating.coldItem.rmse)])
)}

## Ranking top-${k} (teste)

${table(
    ["Algoritmo", "Precision", "Recall", "NDCG", "Coverage", "Diversity", "Novelty", "NDCG sem histórico"],
    ALGORITHMS.map((n) => [
        n,
        cell(n, (r) => r.ranking.precision, 4),
        cell(n, (r) => r.ranking.recall, 4),
        cell(n, (r) => r.ranking.ndcg, 4),
        cell(n, (r) => r.ranking.coverage),
        cell(n, (r) => r.ranking.diversity),
        cell(n, (r) => r.ranking.novelty, 2),
        cell(n, (r) => r.ranking.coldUser.ndcg, 4),
    ])
)}

## NDCG@${k} por finalidade da viagem

${table(
    ["Finalidade", "Grupos", ...ALGORITHMS],
    purposes.map((p) => [p, runs[0].results[ALGORITHMS[0]].ranking.byPurpose[p].n, ...ALGORITHMS.map((n) => cell(n, (r) => r.ranking.byPurpose[p].ndcg, 4))])
)}

## RMSE por finalidade da viagem

${table(
    ["Finalidade", ...ALGORITHMS],
    purposes.map((p) => [p, ...ALGORITHMS.map((n) => cell(n, (r) => r.rating.byPurpose[p]?.rmse))])
)}

## Pesos dos critérios aprendidos pelo modelo contextual (primeira semente)

${table(
    ["Finalidade", ...CRITERIA_IDS],
    Object.entries(evaluation.contextWeights).map(([p, w]) => [p, ...CRITERIA_IDS.map((c) => w[c].toFixed(3))])
)}

## Popularidade versus adequação

- Em média, ${evaluation.infeasibility.meanBlockedInPopularTopK.toFixed(1)} das ${k} experiências mais populares violam alguma restrição obrigatória do viajante.
- Para ${(evaluation.infeasibility.travelersWithHalfOrMoreBlocked * 100).toFixed(1)}% dos viajantes, metade ou mais desse top-${k} é inviável.
- Viajantes sem nenhuma experiência viável: ${evaluation.infeasibility.travelersWithNoEligibleExperience}.
`;
}
