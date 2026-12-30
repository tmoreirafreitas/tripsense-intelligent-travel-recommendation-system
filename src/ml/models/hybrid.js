// Híbrida: combina colaborativa e conteúdo. O peso da colaborativa diminui
// quando o viajante ou a experiência têm pouco histórico.
export class Hybrid {
    name = "hibrida";

    constructor({ collaborative, content, features, alpha }) {
        Object.assign(this, { collaborative, content, features, alpha });
    }

    weight(traveler, experience) {
        const nu = this.features.users.get(traveler.id) ?? 0;
        const ni = this.features.items.get(experience.id)?.n ?? 0;
        return this.alpha * (nu / (nu + 3)) * (ni / (ni + 3));
    }

    async predict(requests) {
        const cf = this.collaborative.predict(requests);
        const cb = this.content.predict(requests);
        return requests.map((r, i) => {
            const w = this.weight(r.traveler, r.experience);
            return w * cf[i] + (1 - w) * cb[i];
        });
    }

    rankScores(requests) {
        return this.predict(requests);
    }
}
