# Massa de dados

**Todos os dados são sintéticos** e destinam-se somente à experimentação acadêmica. Nenhum
registro descreve uma pessoa, empresa ou experiência real; os nomes de cidades são usados
apenas para dar diversidade geográfica.

Gerar de novo (mesma semente, mesmos arquivos): `npm run generate`.
Opções: `--seed`, `--experiences`, `--travelers`, `--interactions`.

## Arquivos em `data/`

| Arquivo | Conteúdo |
|---|---|
| `experiences.json` | 800 experiências |
| `travelers.json` | 2.000 perfis (somente o que um sistema real poderia observar) |
| `interactions.json` | 20.000 avaliações (cerca de 17 MB) |
| `demo-travelers.json` | 20 perfis exibidos na interface, com histórico recente |
| `manifest.json` | semente, versão, contagens, distribuições e casos especiais |

## Estrutura

**Experiência:** `id, name, description, country, region, city, coordinates, category,
subcategories, price (R$ por pessoa), priceRange, durationHours, difficulty (1-5),
environment, requiresGuide, guide, infrastructure, accessibility, childFriendly, minAge,
groupFriendly, capacity, seasonality, availability`.

**Viajante:** `id, name, age, profile, tripPurpose, group, budget (máximo por pessoa),
interests, tolerances (filas, deslocamento, dificuldade), needsAccessibility, conflict`.

**Interação:** `id, travelerId, experienceId, date, purpose, group, budget, preferences,
ratings, justifications, overall, comment, waitMinutes, occupancy`.

## Avaliações

Sete critérios de 1,0 a 5,0, em passos de 0,1: `guia, custoBeneficio, infraestrutura,
roteiro, filasLotacao, seguranca, organizacao`. Nota maior é sempre melhor; em
`filasLotacao`, significa menos fila e menos lotação. Em experiências sem guia, `guia`
avalia a orientação oferecida (sinalização e material).

A nota geral **não** é a média dos critérios: combina os critérios com pesos pessoais e da
finalidade, o interesse pela categoria, a adequação à finalidade, preço, dificuldade, um gosto
oculto, a severidade do avaliador e ruído.

## O que o modelo usa

A rede usa só preço, idade, categoria, cidade e quem fez o quê. Notas, justificativas e
restrições ficam nos dados, mas não entram no treino nem filtram as recomendações.

## Restrições obrigatórias

O gerador respeita estas restrições ao criar as interações: orçamento, cadeira de rodas, crianças (inclusive idade mínima), capacidade, mês disponível e
data de lançamento.

## Vieses introduzidos de propósito

- A escolha da experiência depende de popularidade e afinidade (viés de seleção).
- A popularidade é sorteada independentemente da qualidade.
- Há viajantes e experiências sem histórico (cold start) e preferências conflitantes.
