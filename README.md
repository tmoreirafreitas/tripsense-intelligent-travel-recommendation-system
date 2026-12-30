# TripSense - Intelligent Travel Recommendation System

Um sistema inteligente de recomendação de experiências turísticas baseado em contexto,
preferências e avaliações multicritério. Projeto acadêmico, com dados **sintéticos**.

## Como executar

```bash
npm install
npm start          # http://localhost:3000
npm test           # testes automatizados
npm run evaluate   # compara os algoritmos e grava docs/RESULTADOS.md
npm run generate   # recria a massa de dados
```

`npm run evaluate` aceita `--seeds=N`, `--backend=cpu` e `--tune` (seleção de parâmetros na
validação). Com `--backend`, grava apenas `data/evaluation-<backend>.json`.

Parâmetros na URL: `?backend=webgpu|webgl|cpu`, `?algoritmo=popularidade|colaborativa|conteudo|hibrida|contextual`
e `?retreinar` (ignora o modelo salvo em IndexedDB).

## Arquitetura

| Pasta | Responsabilidade |
|---|---|
| `src/domain` | categorias, critérios e finalidades |
| `src/data` | gerador com semente |
| `src/ml` | backend, divisão, atributos, restrições, modelos, métricas e persistência |
| `src/workers` | treino e recomendação no navegador |
| `src/controller`, `src/view`, `src/service` | interface (MVC com eventos) |
| `scripts` | geração de dados e avaliação em Node |

## Algoritmos

- **popularidade:** referência não personalizada.
- **colaborativa:** fatoração de matrizes com vieses.
- **conteudo:** similaridade entre interesses/histórico e atributos.
- **hibrida:** combinação das duas anteriores, ponderada pela quantidade de histórico.
- **contextual** (padrão da interface): `tf.sequential()` com camadas densas ReLU de 256, 128,
  64 e 32 neurônios (dropout nas duas primeiras) e saída sigmoide com a nota geral e os sete
  critérios. Uma segunda camada softmax estima o peso de cada critério por contexto; ela serve
  para interpretação e não altera a previsão.

O padrão da interface foi escolhido por usar contexto, não por ser superior em tudo: no
ranking top-10, a popularidade é melhor nestes dados (veja [docs/RESULTADOS.md](docs/RESULTADOS.md)).

## Ambiente verificado (30/12/2026)

WSL2, Node 22, RTX 3090, Chrome no Windows.

| Cenário | Backend | Treino no navegador |
|---|---|---|
| automático | webgpu (GPU) | cerca de 17 s |
| `?backend=webgl` | webgl (GPU) | selecionado e identificado |
| `?backend=cpu` | cpu | cerca de 96 s |
| Chrome sem GPU | cpu (fallback automático) | cerca de 96 s |

Em CPU o treino usa menos épocas e lotes maiores, por isso os erros diferem um pouco.
No Node, o `tfjs-node` usa CPU nativa; `tfjs-node-gpu` exigiria CUDA 11.2 e cuDNN 8.1.

## Limitações

- Os resultados refletem as hipóteses do gerador; não valem para viajantes reais.
- Os modelos aprendem a prever **nota**, não a escolha: o ranking top-10 é fraco para todos os
  personalizados. Próximo experimento: perda de ranqueamento com feedback implícito.
- A relevância só existe para itens que o viajante escolheu no teste (viés de seleção).
- A vantagem do contextual em RMSE vem em parte de receber atributos parecidos com os que o
  gerador usa (preço sobre orçamento, afinidade com a finalidade).
- Finalidade e grupo vêm do perfil: a interface não permite informá-los por viagem.
- Na interface, o mês usado é o atual, e o viajante sem histórico recebe popularidade.
- Reservas feitas na tela afetam conteúdo e a exclusão de itens, mas não retreinam os fatores
  nem as estatísticas.
- Não há interrupção do treinamento (o projeto original não oferecia).
- Justificativas e notas por critério ficam nos dados; a tela não as exibe.
- TensorFlow.js e tfjs-vis vêm de CDN, então a aplicação precisa de internet.
