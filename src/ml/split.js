// Separação cronológica: o passado treina, o futuro valida e testa.
export function chronologicalSplit(interactions, { train = 0.7, validation = 0.15 } = {}) {
    const sorted = [...interactions].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const trainCut = sorted[Math.floor(sorted.length * train)].date;
    const validationCut = sorted[Math.floor(sorted.length * (train + validation))].date;
    return {
        train: sorted.filter((i) => i.date < trainCut),
        validation: sorted.filter((i) => i.date >= trainCut && i.date < validationCut),
        test: sorted.filter((i) => i.date >= validationCut),
        cutoffs: { trainCut, validationCut },
    };
}
