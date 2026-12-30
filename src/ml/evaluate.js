import { RELEVANCE_THRESHOLD } from "../domain/catalog.js";
import { buildContext, isEligible } from "./constraints.js";
import { tagsOf } from "./features.js";
import * as metrics from "./metrics.js";

/** Erro de previsão de nota, com recortes de cold start e por finalidade. */
export async function evaluateRatings(model, features, rows) {
    const requests = rows.map((it) => ({
        traveler: features.travelers.get(it.travelerId),
        experience: features.experiences.get(it.experienceId),
        context: { purpose: it.purpose, budget: it.budget, group: it.group },
        month: Number(it.date.slice(5, 7)),
    }));
    const predicted = await model.predict(requests);
    const pairs = rows.map((it, i) => [predicted[i], it.overall]);
    const subset = (filter) => {
        const selected = pairs.filter((_, i) => filter(rows[i]));
        return selected.length ? { n: selected.length, rmse: metrics.rmse(selected), mae: metrics.mae(selected) } : { n: 0 };
    };
    return {
        rmse: metrics.rmse(pairs),
        mae: metrics.mae(pairs),
        coldUser: subset((it) => !features.users.has(it.travelerId)),
        coldItem: subset((it) => !features.items.has(it.experienceId)),
        byPurpose: Object.fromEntries([...new Set(rows.map((r) => r.purpose))].sort().map((p) => [p, subset((it) => it.purpose === p)])),
    };
}

/** Grupos (viajante, finalidade) do teste, com os itens relevantes de cada um. */
export function rankingGroups(rows) {
    const groups = new Map();
    for (const it of rows) {
        if (it.overall < RELEVANCE_THRESHOLD) continue;
        const key = `${it.travelerId}|${it.purpose}`;
        const group = groups.get(key) ?? { travelerId: it.travelerId, purpose: it.purpose, relevant: new Set(), date: it.date };
        group.relevant.add(it.experienceId);
        if (it.date > group.date) group.date = it.date;
        groups.set(key, group);
    }
    return [...groups.values()];
}

export async function rankCandidates(model, { features, traveler, context, month, exclude = new Set(), extra, limit }) {
    const requests = [];
    for (const experience of features.experiences.values()) {
        if (exclude.has(experience.id) || !isEligible(experience, context)) continue;
        requests.push({ traveler, experience, context, month, extra });
    }
    if (!requests.length) return [];
    const scores = await model.rankScores(requests);
    return requests
        .map((r, i) => ({ experience: r.experience, score: scores[i] }))
        .sort((a, b) => b.score - a.score || a.experience.id - b.experience.id)
        .slice(0, limit);
}

export async function evaluateRanking(model, { features, history, groups, k, onProgress }) {
    const seen = new Map();
    for (const it of history) {
        const set = seen.get(it.travelerId) ?? new Set();
        set.add(it.experienceId);
        seen.set(it.travelerId, set);
    }
    const popularity = new Map([...features.items].map(([id, s]) => [id, s.n]));
    const recommendedItems = new Set();
    const rows = [];
    for (const [index, group] of groups.entries()) {
        const traveler = features.travelers.get(group.travelerId);
        const context = buildContext(traveler, { purpose: group.purpose, date: group.date });
        const ranked = await rankCandidates(model, {
            features,
            traveler,
            context,
            month: Number(group.date.slice(5, 7)),
            exclude: seen.get(traveler.id),
            limit: k,
        });
        const ids = ranked.map((r) => r.experience.id);
        ids.forEach((id) => recommendedItems.add(id));
        rows.push({
            purpose: group.purpose,
            cold: !features.users.has(traveler.id),
            precision: metrics.precisionAtK(ids, group.relevant, k),
            recall: metrics.recallAtK(ids, group.relevant, k),
            ndcg: metrics.ndcgAtK(ids, group.relevant, k),
            diversity: metrics.diversity(ranked.map((r) => tagsOf(r.experience))),
            novelty: metrics.novelty(ids, popularity, features.users.size),
        });
        if (index % 100 === 0) await onProgress?.(index / groups.length);
    }
    const average = (list) =>
        list.length
            ? { n: list.length, ...Object.fromEntries(["precision", "recall", "ndcg", "diversity", "novelty"].map((key) => [key, list.reduce((s, r) => s + r[key], 0) / list.length])) }
            : { n: 0 };
    return {
        ...average(rows),
        coverage: recommendedItems.size / features.experiences.size,
        coldUser: average(rows.filter((r) => r.cold)),
        byPurpose: Object.fromEntries([...new Set(rows.map((r) => r.purpose))].sort().map((p) => [p, average(rows.filter((r) => r.purpose === p))])),
    };
}
