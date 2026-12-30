# TripSense - Intelligent Travel Recommendation System

Sistema de recomendação de experiências turísticas com uma **rede neural** em TensorFlow.js.
É a aplicação, em outro domínio, do exemplo de e-commerce do módulo 01 da pós-graduação em
Engenharia de Software com IA Aplicada. Projeto acadêmico, com dados **sintéticos**.

## Como executar

```bash
npm install
npm start          # http://localhost:3000
npm test           # testes do gerador de dados
npm run generate   # recria a massa de dados
```

O treino começa ao abrir a página. Depois, selecione um viajante e clique em **Recomendar**.

## Como o modelo decide

Todo o modelo está em [src/workers/modelTrainingWorker.js](src/workers/modelTrainingWorker.js).

1. **Codificação:** cada experiência vira um vetor com preço e idade média normalizados, mais
   categoria e cidade em one-hot, multiplicados pelos pesos (categoria 0,4, cidade 0,3,
   preço 0,2 e idade 0,1).
2. **Viajante:** média dos vetores das experiências que fez (sem histórico, só a idade), mais
   os interesses declarados em cada categoria (peso 0,4).
3. **Treino:** pares viajante × experiência, com rótulo 1 (fez) ou 0 (não fez).
4. **Rede:** 256 → 128 → 64 → 32 (ReLU) → 1 (sigmoide), com dropout de 0,2 após a primeira
   camada, `adam` 0,005, `binaryCrossentropy`, 100 épocas, lotes de 32.
5. **Recomendação:** a rede pontua cada experiência e a lista é ordenada por essa nota.

## Diferenças em relação à aula

| Aula                             | TripSense                                                 |
| -------------------------------- | --------------------------------------------------------- |
| produto, cor                     | experiência, cidade                                       |
| 128 → 64 → 32, `adam` 0,01       | 256 → 128 → 64 → 32 com dropout, `adam` 0,005             |
| viajante = média das compras     | média das experiências + interesses                       |
| todos os pares usuário × produto | 200 viajantes e 4 experiências não feitas para cada feita |

A amostra existe porque o catálogo é grande demais para comparar todos os pares no navegador.

## Limitações

- A precisão no gráfico começa perto de 80% porque 4 em cada 5 exemplos são negativos; ela
  não mede a qualidade das recomendações, e não há conjunto de teste separado.
- Experiências já feitas podem aparecer nas recomendações, como no exemplo da aula.
- Orçamento, acessibilidade, idade mínima e disponibilidade não filtram as recomendações.
- O modelo não é salvo: cada carregamento da página treina de novo (alguns minutos no
  Chrome com WebGL).
- TensorFlow.js e tfjs-vis vêm de CDN, então a aplicação precisa de internet.
