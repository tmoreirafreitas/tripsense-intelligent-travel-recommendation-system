export const rmse = (pairs) => Math.sqrt(pairs.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / pairs.length);
export const mae = (pairs) => pairs.reduce((s, [p, y]) => s + Math.abs(p - y), 0) / pairs.length;

export function precisionAtK(recommended, relevant, k) {
    return recommended.slice(0, k).filter((id) => relevant.has(id)).length / k;
}

export function recallAtK(recommended, relevant, k) {
    return recommended.slice(0, k).filter((id) => relevant.has(id)).length / relevant.size;
}

export function ndcgAtK(recommended, relevant, k) {
    const gain = (i) => 1 / Math.log2(i + 2);
    const dcg = recommended.slice(0, k).reduce((s, id, i) => s + (relevant.has(id) ? gain(i) : 0), 0);
    let ideal = 0;
    for (let i = 0; i < Math.min(k, relevant.size); i++) ideal += gain(i);
    return ideal ? dcg / ideal : 0;
}

/** Diversidade intralista: 1 - similaridade de Jaccard média entre as categorias. */
export function diversity(tagLists) {
    let total = 0;
    let pairs = 0;
    for (let i = 0; i < tagLists.length; i++) {
        for (let j = i + 1; j < tagLists.length; j++) {
            const b = new Set(tagLists[j]);
            const common = tagLists[i].filter((t) => b.has(t)).length;
            total += 1 - common / (tagLists[i].length + b.size - common);
            pairs++;
        }
    }
    return pairs ? total / pairs : 0;
}

/** Novidade: -log2 da fração de viajantes do treino que conhecem o item (com suavização). */
export function novelty(ids, popularity, totalUsers) {
    return ids.reduce((s, id) => s - Math.log2(((popularity.get(id) ?? 0) + 1) / (totalUsers + 1)), 0) / (ids.length || 1);
}
