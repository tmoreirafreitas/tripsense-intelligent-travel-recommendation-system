# Resultados experimentais

> Arquivo gerado por `npm run evaluate`. Os dados são **sintéticos**: os números descrevem o
> comportamento dos algoritmos sobre as hipóteses do gerador, não sobre viajantes reais.

## Execução

- Versão dos dados: `a98ef9b60a3a` (semente 42)
- Backend: `tensorflow` (CPU, libtensorflow (CPU nativa)), pacote @tensorflow/tfjs-node, TensorFlow.js 4.22.0, Node v22.24.0
- Divisão cronológica: treino 13999 (antes de 2025-11-05), validação 2990, teste 3011 (a partir de 2026-06-17)
- Sementes de treinamento: 7, 108, 209 — valores abaixo são média ± desvio padrão
- Tempo médio de treinamento (todos os modelos): 19.1 s
- Relevância para ranking: nota geral ≥ 4,0; 1181 grupos (viajante, finalidade) no teste

## Previsão de nota (teste)

| Algoritmo | RMSE | MAE | RMSE viajante sem histórico | RMSE experiência sem histórico |
|---|---|---|---|---|
| popularidade | 0.598 ± 0.000 | 0.470 ± 0.000 | 0.618 ± 0.000 | 0.631 ± 0.000 |
| colaborativa | 0.563 ± 0.001 | 0.442 ± 0.001 | 0.621 ± 0.001 | 0.629 ± 0.001 |
| conteudo | 0.551 ± 0.000 | 0.444 ± 0.000 | 0.618 ± 0.000 | 0.576 ± 0.000 |
| hibrida | 0.532 ± 0.000 | 0.424 ± 0.000 | 0.618 ± 0.000 | 0.576 ± 0.000 |
| contextual | 0.419 ± 0.003 | 0.334 ± 0.002 | 0.436 ± 0.005 | 0.445 ± 0.001 |

## Ranking top-10 (teste)

| Algoritmo | Precision | Recall | NDCG | Coverage | Diversity | Novelty | NDCG sem histórico |
|---|---|---|---|---|---|---|---|
| popularidade | 0.0283 ± 0.0000 | 0.1846 ± 0.0000 | 0.1055 ± 0.0000 | 0.072 ± 0.000 | 0.842 ± 0.000 | 3.60 ± 0.00 | 0.1077 ± 0.0000 |
| colaborativa | 0.0021 ± 0.0002 | 0.0131 ± 0.0009 | 0.0056 ± 0.0003 | 0.329 ± 0.002 | 0.786 ± 0.002 | 8.19 ± 0.07 | 0.0017 ± 0.0003 |
| conteudo | 0.0124 ± 0.0000 | 0.0811 ± 0.0000 | 0.0403 ± 0.0000 | 0.641 ± 0.000 | 0.166 ± 0.000 | 7.32 ± 0.00 | 0.0389 ± 0.0000 |
| hibrida | 0.0092 ± 0.0005 | 0.0597 ± 0.0030 | 0.0299 ± 0.0008 | 0.616 ± 0.004 | 0.302 ± 0.002 | 7.92 ± 0.01 | 0.0389 ± 0.0000 |
| contextual | 0.0084 ± 0.0006 | 0.0552 ± 0.0050 | 0.0268 ± 0.0024 | 0.444 ± 0.021 | 0.458 ± 0.013 | 7.89 ± 0.08 | 0.0313 ± 0.0049 |

## NDCG@10 por finalidade da viagem

| Finalidade | Grupos | popularidade | colaborativa | conteudo | hibrida | contextual |
|---|---|---|---|---|---|---|
| aventura | 95 | 0.0448 ± 0.0000 | 0.0000 ± 0.0000 | 0.0383 ± 0.0000 | 0.0301 ± 0.0005 | 0.0084 ± 0.0034 |
| cultural | 146 | 0.1414 ± 0.0000 | 0.0021 ± 0.0009 | 0.0289 ± 0.0000 | 0.0173 ± 0.0042 | 0.0138 ± 0.0023 |
| educacional | 56 | 0.1164 ± 0.0000 | 0.0051 ± 0.0038 | 0.0299 ± 0.0000 | 0.0148 ± 0.0033 | 0.0393 ± 0.0069 |
| esportiva | 24 | 0.1429 ± 0.0000 | 0.0040 ± 0.0057 | 0.0148 ± 0.0000 | 0.0230 ± 0.0065 | 0.0437 ± 0.0334 |
| familia | 87 | 0.0665 ± 0.0000 | 0.0045 ± 0.0023 | 0.0714 ± 0.0000 | 0.0317 ± 0.0052 | 0.0337 ± 0.0194 |
| ferias | 276 | 0.0983 ± 0.0000 | 0.0074 ± 0.0016 | 0.0398 ± 0.0000 | 0.0329 ± 0.0028 | 0.0255 ± 0.0028 |
| gastronomica | 131 | 0.1817 ± 0.0000 | 0.0000 ± 0.0000 | 0.0344 ± 0.0000 | 0.0293 ± 0.0018 | 0.0124 ± 0.0048 |
| lua_de_mel | 81 | 0.0079 ± 0.0000 | 0.0216 ± 0.0007 | 0.0509 ± 0.0000 | 0.0460 ± 0.0051 | 0.0384 ± 0.0048 |
| religiosa | 52 | 0.1517 ± 0.0000 | 0.0000 ± 0.0000 | 0.0220 ± 0.0000 | 0.0188 ± 0.0052 | 0.0381 ± 0.0032 |
| solo | 126 | 0.0971 ± 0.0000 | 0.0026 ± 0.0010 | 0.0407 ± 0.0000 | 0.0354 ± 0.0013 | 0.0393 ± 0.0051 |
| trabalho | 107 | 0.1143 ± 0.0000 | 0.0129 ± 0.0030 | 0.0529 ± 0.0000 | 0.0349 ± 0.0060 | 0.0373 ± 0.0022 |

## RMSE por finalidade da viagem

| Finalidade | popularidade | colaborativa | conteudo | hibrida | contextual |
|---|---|---|---|---|---|
| aventura | 0.593 ± 0.000 | 0.559 ± 0.001 | 0.491 ± 0.000 | 0.488 ± 0.002 | 0.372 ± 0.005 |
| cultural | 0.577 ± 0.000 | 0.534 ± 0.003 | 0.559 ± 0.000 | 0.529 ± 0.001 | 0.420 ± 0.001 |
| educacional | 0.598 ± 0.000 | 0.586 ± 0.007 | 0.549 ± 0.000 | 0.529 ± 0.002 | 0.459 ± 0.014 |
| esportiva | 0.742 ± 0.000 | 0.724 ± 0.004 | 0.587 ± 0.000 | 0.598 ± 0.002 | 0.416 ± 0.010 |
| familia | 0.565 ± 0.000 | 0.498 ± 0.004 | 0.480 ± 0.000 | 0.452 ± 0.002 | 0.400 ± 0.001 |
| ferias | 0.562 ± 0.000 | 0.516 ± 0.001 | 0.546 ± 0.000 | 0.521 ± 0.001 | 0.414 ± 0.004 |
| gastronomica | 0.520 ± 0.000 | 0.456 ± 0.001 | 0.541 ± 0.000 | 0.495 ± 0.001 | 0.436 ± 0.005 |
| lua_de_mel | 0.676 ± 0.000 | 0.657 ± 0.002 | 0.578 ± 0.000 | 0.577 ± 0.001 | 0.430 ± 0.008 |
| religiosa | 0.622 ± 0.000 | 0.596 ± 0.003 | 0.610 ± 0.000 | 0.587 ± 0.002 | 0.467 ± 0.007 |
| solo | 0.617 ± 0.000 | 0.620 ± 0.004 | 0.546 ± 0.000 | 0.550 ± 0.003 | 0.413 ± 0.004 |
| trabalho | 0.659 ± 0.000 | 0.624 ± 0.003 | 0.596 ± 0.000 | 0.576 ± 0.002 | 0.427 ± 0.000 |

## Pesos dos critérios aprendidos pelo modelo contextual (primeira semente)

| Finalidade | guia | custoBeneficio | infraestrutura | roteiro | filasLotacao | seguranca | organizacao |
|---|---|---|---|---|---|---|---|
| ferias | 0.209 | 0.176 | 0.121 | 0.219 | 0.029 | 0.159 | 0.086 |
| aventura | 0.226 | 0.224 | 0.068 | 0.294 | 0.001 | 0.083 | 0.104 |
| lua_de_mel | 0.199 | 0.150 | 0.111 | 0.127 | 0.196 | 0.126 | 0.090 |
| familia | 0.395 | 0.125 | 0.056 | 0.070 | 0.001 | 0.220 | 0.133 |
| solo | 0.336 | 0.228 | 0.038 | 0.124 | 0.101 | 0.058 | 0.115 |
| trabalho | 0.121 | 0.045 | 0.142 | 0.171 | 0.003 | 0.195 | 0.324 |
| cultural | 0.295 | 0.238 | 0.132 | 0.188 | 0.002 | 0.141 | 0.005 |
| gastronomica | 0.171 | 0.254 | 0.176 | 0.198 | 0.002 | 0.148 | 0.051 |
| religiosa | 0.067 | 0.227 | 0.162 | 0.173 | 0.083 | 0.160 | 0.129 |
| esportiva | 0.066 | 0.128 | 0.089 | 0.168 | 0.313 | 0.117 | 0.119 |
| educacional | 0.059 | 0.217 | 0.152 | 0.235 | 0.026 | 0.269 | 0.041 |

## Popularidade versus adequação

- Em média, 1.4 das 10 experiências mais populares violam alguma restrição obrigatória do viajante.
- Para 8.1% dos viajantes, metade ou mais desse top-10 é inviável.
- Viajantes sem nenhuma experiência viável: 0.
