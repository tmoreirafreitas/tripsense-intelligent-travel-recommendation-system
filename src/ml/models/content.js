import { CATEGORY_IDS, ENVIRONMENTS } from "../../domain/catalog.js";
import { tagsOf } from "../features.js";

// Baseada em conteúdo: similaridade entre o perfil (interesses declarados e
// histórico do próprio viajante) e os atributos da experiência.
export function itemVector(e) {
    const tags = tagsOf(e);
    return [
        ...CATEGORY_IDS.map((c) => (tags.includes(c) ? 1 : 0)),
        ...ENVIRONMENTS.map((v) => (e.environment === v ? 0.5 : 0)),
        e.difficulty / 5,
        e.priceRange / 4,
        e.requiresGuide ? 0.5 : 0,
        e.accessibility.wheelchair ? 0.5 : 0,
        e.childFriendly ? 0.5 : 0,
    ];
}

const cosine = (a, b) => {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
};

const HISTORY_PIVOT = 3.5;

export class ContentBased {
    name = "conteudo";

    fit({ features, train }) {
        this.vectors = new Map([...features.experiences].map(([id, e]) => [id, itemVector(e)]));
        this.history = new Map();
        for (const it of train) {
            const list = this.history.get(it.travelerId) ?? [];
            list.push({ experienceId: it.experienceId, weight: it.overall - HISTORY_PIVOT });
            this.history.set(it.travelerId, list);
        }

        // Calibração linear similaridade -> nota, com o item avaliado fora do perfil.
        const pairs = train.map((it) => [
            cosine(this.profile(features.travelers.get(it.travelerId), [], it.experienceId), this.vectors.get(it.experienceId)),
            it.overall,
        ]);
        const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
        const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
        const cov = pairs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0);
        const varx = pairs.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
        this.slope = varx ? cov / varx : 0;
        this.intercept = my - this.slope * mx;
        return this;
    }

    /** `extra` são itens escolhidos na sessão (sinal implícito positivo). */
    profile(traveler, extra = [], without) {
        const size = this.vectors.values().next().value.length;
        const profile = new Array(size).fill(0);
        const entries = [...(this.history.get(traveler.id) ?? []), ...extra.map((experienceId) => ({ experienceId, weight: 1 }))].filter(
            (h) => h.experienceId !== without && this.vectors.has(h.experienceId)
        );
        const total = entries.reduce((s, h) => s + Math.abs(h.weight), 0);
        for (const h of entries) {
            const v = this.vectors.get(h.experienceId);
            for (let i = 0; i < size; i++) profile[i] += (h.weight * v[i]) / (total || 1);
        }
        CATEGORY_IDS.forEach((c, i) => (profile[i] += traveler.interests[c] ?? 0));
        return profile;
    }

    rankScores(requests) {
        const cache = new Map();
        return requests.map(({ traveler, experience, extra }) => {
            if (!cache.has(traveler.id)) cache.set(traveler.id, this.profile(traveler, extra));
            return cosine(cache.get(traveler.id), this.vectors.get(experience.id));
        });
    }

    predict(requests) {
        return this.rankScores(requests).map((s) => Math.min(5, Math.max(1, this.intercept + this.slope * s)));
    }
}
