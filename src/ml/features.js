import { CATEGORY_IDS, CRITERIA_IDS, ENVIRONMENTS, PURPOSES } from "../domain/catalog.js";

export const scale = (rating) => (rating - 1) / 4;
export const unscale = (value) => Math.min(5, Math.max(1, value * 4 + 1));
export const tagsOf = (e) => [e.category, ...e.subcategories];

const SHRINK = 5;

/**
 * Estatísticas e normalizadores ajustados SOMENTE no conjunto de treino.
 */
export class Features {
    constructor(dataset, train) {
        this.experiences = new Map(dataset.experiences.map((e) => [e.id, e]));
        this.travelers = new Map(dataset.travelers.map((t) => [t.id, t]));
        this.maxLogPrice = Math.log1p(Math.max(...train.map((i) => this.experiences.get(i.experienceId).price)));
        this.maxLogBudget = Math.log1p(Math.max(...train.map((i) => i.budget)));

        const sum = () => ({ n: 0, overall: 0, ...Object.fromEntries(CRITERIA_IDS.map((c) => [c, 0])) });
        this.global = sum();
        this.items = new Map();
        this.users = new Map();
        const affinity = new Map();
        for (const it of train) {
            const item = this.items.get(it.experienceId) ?? sum();
            for (const target of [item, this.global]) {
                target.n++;
                target.overall += it.overall;
                for (const c of CRITERIA_IDS) target[c] += it.ratings[c];
            }
            this.items.set(it.experienceId, item);
            this.users.set(it.travelerId, (this.users.get(it.travelerId) ?? 0) + 1);
        }
        const mean = this.global.overall / this.global.n;
        for (const it of train) {
            for (const tag of tagsOf(this.experiences.get(it.experienceId))) {
                const key = `${it.purpose}|${tag}`;
                const cell = affinity.get(key) ?? { n: 0, residual: 0 };
                cell.n++;
                cell.residual += it.overall - mean;
                affinity.set(key, cell);
            }
        }
        this.affinity = new Map([...affinity].map(([k, v]) => [k, v.residual / (v.n + SHRINK)]));
    }

    get globalMean() {
        return this.global.overall / this.global.n;
    }

    /** Médias históricas do item; `exclude` remove a própria linha no treino (evita vazamento). */
    itemStats(experienceId, exclude) {
        const item = this.items.get(experienceId);
        const n = (item?.n ?? 0) - (exclude ? 1 : 0);
        const value = (key, own) => {
            const prior = this.global[key] / this.global.n;
            const total = (item?.[key] ?? 0) - (exclude ? own : 0);
            return (total + SHRINK * prior) / (n + SHRINK);
        };
        return {
            n,
            overall: value("overall", exclude?.overall),
            criteria: CRITERIA_IDS.map((c) => value(c, exclude?.ratings[c])),
        };
    }

    contextVector(traveler, context, month) {
        const angle = (2 * Math.PI * (month ?? 1)) / 12;
        return [
            ...PURPOSES.map((p) => (context.purpose === p ? 1 : 0)),
            context.group.children > 0 ? 1 : 0,
            (context.group.adults + context.group.children) / 5,
            Math.sin(angle),
            Math.cos(angle),
        ];
    }

    vector(traveler, experience, context, month, exclude) {
        const tags = tagsOf(experience);
        const interests = CATEGORY_IDS.map((c) => traveler.interests[c] ?? 0);
        const matches = tags.map((t) => traveler.interests[t] ?? 0);
        const stats = this.itemStats(experience.id, exclude);
        const highSeason = experience.seasonality.bestMonths.includes(month) ? 1 : 0;
        const affinity = tags.map((t) => this.affinity.get(`${context.purpose}|${t}`) ?? 0);
        return [
            ...CATEGORY_IDS.map((c) => (tags.includes(c) ? 1 : 0)),
            ...ENVIRONMENTS.map((v) => (experience.environment === v ? 1 : 0)),
            Math.log1p(experience.price) / this.maxLogPrice,
            experience.difficulty / 5,
            Math.log1p(experience.durationHours) / 4,
            experience.requiresGuide ? 1 : 0,
            experience.guide ? 1 : 0,
            experience.accessibility.wheelchair ? 1 : 0,
            experience.childFriendly ? 1 : 0,
            ...interests,
            Math.log1p(context.budget) / this.maxLogBudget,
            traveler.tolerances.queues,
            traveler.tolerances.travel,
            traveler.tolerances.difficulty / 5,
            traveler.needsAccessibility ? 1 : 0,
            traveler.age / 80,
            Math.max(...matches),
            matches.reduce((a, b) => a + b, 0) / matches.length,
            Math.min(2, experience.price / context.budget),
            Math.max(0, experience.difficulty - traveler.tolerances.difficulty) / 4,
            highSeason,
            highSeason * (1 - traveler.tolerances.queues),
            Math.max(...affinity),
            affinity.reduce((a, b) => a + b, 0) / affinity.length,
            scale(stats.overall),
            ...stats.criteria.map(scale),
            Math.log1p(stats.n) / 6,
        ];
    }
}
