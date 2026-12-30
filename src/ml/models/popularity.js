// Referência não personalizada: ordena pelo número de interações no treino.
export class Popularity {
    name = "popularidade";

    fit({ features }) {
        this.features = features;
        return this;
    }

    predict(requests) {
        return requests.map(({ experience }) => this.features.itemStats(experience.id).overall);
    }

    rankScores(requests) {
        return requests.map(({ experience }) => {
            const stats = this.features.itemStats(experience.id);
            return stats.n + stats.overall / 10;
        });
    }
}
