// Gerador determinístico de dados SINTÉTICOS de turismo.
// Os campos prefixados com "latent" existem apenas dentro do gerador: nenhum
// modelo os recebe. Eles evitam que os modelos consigam "ler a fórmula".
import { CATEGORY_IDS, CRITERIA_IDS } from "../domain/catalog.js";
import { createRng } from "./rng.js";
import { justify } from "./justifications.js";
import { PLACES } from "./places.js";

export const DEFAULTS = { seed: 42, experiences: 800, travelers: 2000, interactions: 20000 };

const START = Date.UTC(2023, 0, 1);
const END = Date.UTC(2026, 10, 30);
const DAY = 86400000;
const LAUNCH = START + (END - START) * 0.88; // itens/usuários lançados tarde (cold start)

const ACTIVITIES = {
    guiado: ["Tour guiado pelos ícones", "Visita comentada aos cartões-postais", "Passeio panorâmico com guia"],
    cultural: ["Roteiro pelo centro histórico", "Circuito de museus", "Caminhada pelo patrimônio colonial"],
    descanso: ["Dia de spa e relaxamento", "Retiro de bem-estar", "Refúgio de praia e descanso"],
    solo: ["Free walking tour", "Imersão para viajantes solo", "Noite de encontros entre mochileiros"],
    aventura: ["Trilha e rapel", "Expedição de ecoturismo", "Rafting e tirolesa"],
    romantico: ["Passeio de barco ao pôr do sol", "Jantar à luz de velas", "Escapada a dois"],
    familia: ["Dia em parque temático", "Aventura em família no aquário", "Fazendinha interativa"],
    trabalho: ["City tour express executivo", "Networking e café de negócios", "Coworking com vista e visita rápida"],
    gastronomico: ["Rota de sabores locais", "Aula de culinária regional", "Degustação em produtores"],
    religioso: ["Peregrinação ao santuário", "Circuito de igrejas e templos", "Caminho de fé"],
    natureza: ["Observação de fauna e flora", "Passeio por parque nacional", "Flutuação em águas cristalinas"],
    esportivo: ["Visita a estádio e jogo", "Clínica de surfe", "Cicloturismo"],
    luxo: ["Experiência premium privativa", "Sobrevoo de helicóptero", "Alta gastronomia com anfitrião"],
    acessivel: ["Roteiro sensorial acessível", "Passeio adaptado sem barreiras", "Visita inclusiva mediada"],
    educacional: ["Oficina de ciência e história", "Imersão educativa em comunidade", "Visita técnica a centro de pesquisa"],
};

const PRICE_BASE = {
    guiado: 140, cultural: 90, descanso: 320, solo: 70, aventura: 260, romantico: 380,
    familia: 180, trabalho: 160, gastronomico: 220, religioso: 60, natureza: 180,
    esportivo: 200, luxo: 1100, acessivel: 110, educacional: 100,
};

const COMPATIBLE = {
    guiado: ["cultural", "educacional", "acessivel", "solo"],
    cultural: ["guiado", "educacional", "religioso", "acessivel"],
    descanso: ["romantico", "luxo", "natureza", "familia"],
    solo: ["guiado", "aventura", "gastronomico", "cultural"],
    aventura: ["natureza", "esportivo", "solo", "guiado"],
    romantico: ["luxo", "gastronomico", "descanso", "natureza"],
    familia: ["educacional", "natureza", "acessivel", "descanso"],
    trabalho: ["gastronomico", "cultural", "guiado", "luxo"],
    gastronomico: ["cultural", "romantico", "guiado", "trabalho"],
    religioso: ["cultural", "guiado", "acessivel", "educacional"],
    natureza: ["aventura", "familia", "educacional", "descanso"],
    esportivo: ["aventura", "familia", "solo", "natureza"],
    luxo: ["romantico", "gastronomico", "descanso", "trabalho"],
    acessivel: ["cultural", "familia", "guiado", "educacional"],
    educacional: ["cultural", "familia", "guiado", "natureza"],
};

const ARCHETYPES = {
    aventureiro: { interests: ["aventura", "natureza", "esportivo"], purpose: "aventura", budget: 700, queues: 0.5, difficulty: 4.5, weights: { seguranca: 2, roteiro: 2 } },
    conforto: { interests: ["luxo", "descanso", "romantico"], purpose: "ferias", budget: 1800, queues: 0.15, difficulty: 2, weights: { infraestrutura: 3, filasLotacao: 2 } },
    economico: { interests: ["cultural", "solo", "natureza"], purpose: "ferias", budget: 180, queues: 0.8, difficulty: 3, weights: { custoBeneficio: 4 } },
    casal_romantico: { interests: ["romantico", "gastronomico", "descanso"], purpose: "lua_de_mel", budget: 1100, queues: 0.3, difficulty: 2.5, weights: { roteiro: 2, filasLotacao: 2 } },
    familia_criancas: { interests: ["familia", "educacional", "natureza"], purpose: "familia", budget: 450, queues: 0.2, difficulty: 2, weights: { seguranca: 3, infraestrutura: 2, filasLotacao: 2 } },
    viajante_solo: { interests: ["solo", "aventura", "gastronomico"], purpose: "solo", budget: 400, queues: 0.6, difficulty: 3.5, weights: { seguranca: 2, guia: 2 } },
    negocios: { interests: ["trabalho", "gastronomico", "cultural"], purpose: "trabalho", budget: 600, queues: 0.1, difficulty: 2, weights: { organizacao: 4, filasLotacao: 2 } },
    cultural_historia: { interests: ["cultural", "guiado", "religioso"], purpose: "cultural", budget: 420, queues: 0.55, difficulty: 2.5, weights: { guia: 3, roteiro: 2 } },
    gastronomia: { interests: ["gastronomico", "cultural", "romantico"], purpose: "gastronomica", budget: 650, queues: 0.4, difficulty: 2, weights: { roteiro: 2, custoBeneficio: 1.5 } },
    acessibilidade: { interests: ["acessivel", "cultural", "natureza"], purpose: "ferias", budget: 500, queues: 0.3, difficulty: 1.5, weights: { infraestrutura: 4, seguranca: 2 } },
};

// Finalidades secundárias: a mesma pessoa viaja por motivos diferentes.
const SECONDARY_PURPOSES = ["ferias", "cultural", "gastronomica", "religiosa", "esportiva", "educacional", "solo", "trabalho"];

export const PURPOSE_AFFINITY = {
    ferias: ["descanso", "natureza", "guiado"],
    aventura: ["aventura", "natureza", "esportivo"],
    lua_de_mel: ["romantico", "luxo", "descanso"],
    familia: ["familia", "educacional", "natureza"],
    solo: ["solo", "aventura", "guiado"],
    trabalho: ["trabalho", "gastronomico"],
    cultural: ["cultural", "guiado", "educacional"],
    gastronomica: ["gastronomico", "cultural"],
    religiosa: ["religioso", "cultural"],
    esportiva: ["esportivo", "aventura"],
    educacional: ["educacional", "cultural"],
};

const FIRST_NAMES = ["Ana", "Bruno", "Camila", "Diego", "Eduarda", "Felipe", "Gabriela", "Henrique", "Isabela", "João", "Larissa", "Marcos", "Natália", "Otávio", "Patrícia", "Rafael", "Sofia", "Thiago", "Vitória", "Wagner", "Yasmin", "Caio", "Helena", "Lucas", "Marina", "Pedro"];
const LAST_NAMES = ["Lima", "Ferreira", "Souza", "Almeida", "Nunes", "Barbosa", "Cardoso", "Dias", "Freire", "Gomes", "Moreira", "Oliveira", "Pereira", "Ramos", "Rocha", "Santos", "Teixeira", "Vieira", "Castro", "Melo"];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const toRating = (v) => Math.round(clamp(v, 1, 5) * 10) / 10;
const iso = (time) => new Date(time).toISOString().slice(0, 10);

function buildExperience(id, rng) {
    // Os primeiros itens percorrem todas as categorias, garantindo cobertura.
    const category = id <= CATEGORY_IDS.length ? CATEGORY_IDS[id - 1] : rng.pick(CATEGORY_IDS);
    const subcategories = rng.sample(COMPATIBLE[category], rng.int(1, 2));
    const tags = [category, ...subcategories];
    const [city, region, country, lat, lon, priceIndex] = rng.pick(PLACES);
    const has = (c) => tags.includes(c);

    const price = Math.max(20, Math.round(PRICE_BASE[category] * priceIndex * Math.exp(rng.normal(0, 0.35)) * (has("luxo") && category !== "luxo" ? 2 : 1)));
    const difficulty = has("aventura") || has("esportivo") ? rng.int(2, 5) : has("acessivel") || has("descanso") ? 1 : rng.int(1, 3);
    const environment = has("aventura") || has("natureza") ? "externo" : has("trabalho") || has("gastronomico") ? rng.pick(["interno", "misto"]) : rng.pick(["interno", "externo", "misto"]);
    const requiresGuide = has("guiado") || (has("aventura") && rng.bool(0.85)) || rng.bool(0.25);
    const guided = requiresGuide || rng.bool(0.35);
    const accessible = has("acessivel") || (difficulty <= 2 && rng.bool(0.35));
    const childFriendly = has("familia") || (difficulty <= 3 && !has("romantico") && rng.bool(0.55));
    const launchedLate = id > CATEGORY_IDS.length && rng.bool(0.05);

    const allMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const months = environment === "externo" && rng.bool(0.3) ? allMonths.filter((m) => !rng.sample(allMonths, 3).includes(m)) : allMonths;
    const bestStart = rng.int(1, 12);
    const bestMonths = [0, 1, 2, 3].map((i) => ((bestStart - 1 + i) % 12) + 1);

    return {
        public: {
            id,
            name: `${rng.pick(ACTIVITIES[category])} em ${city} #${id}`,
            description: `Experiência de ${category} em ${city} (${region}), ambiente ${environment}, ${guided ? "com acompanhamento de guia" : "autoguiada"}.`,
            country,
            region,
            city,
            coordinates: { lat: +(lat + rng.normal(0, 0.05)).toFixed(4), lon: +(lon + rng.normal(0, 0.05)).toFixed(4) },
            category,
            subcategories,
            price,
            priceRange: price < 100 ? 1 : price < 300 ? 2 : price < 800 ? 3 : 4,
            durationHours: rng.pick([2, 3, 4, 6, 8, 24, 48]),
            difficulty,
            environment,
            requiresGuide,
            guide: guided ? { type: "presencial", languages: ["português", ...(rng.bool(0.6) ? ["inglês"] : []), ...(rng.bool(0.3) ? ["espanhol"] : [])], specialization: category } : null,
            infrastructure: rng.sample(["banheiros", "estacionamento", "alimentação", "wi-fi", "guarda-volumes", "transporte", "primeiros socorros"], rng.int(2, 5)),
            accessibility: { wheelchair: accessible, visual: accessible && rng.bool(0.5), hearing: accessible && rng.bool(0.5) },
            childFriendly,
            minAge: childFriendly ? 0 : rng.pick([12, 16, 18]),
            groupFriendly: rng.bool(0.8),
            capacity: rng.pick([2, 6, 10, 20, 40, 100, 300]),
            seasonality: { bestMonths },
            availability: { months, launchDate: iso(launchedLate ? LAUNCH : START) },
        },
        latent: {
            quality: Object.fromEntries(CRITERIA_IDS.map((c) => [c, clamp(rng.normal(3.8, 0.55), 1.8, 5)])),
            // Popularidade é sorteada à parte da qualidade: o mais popular nem sempre é o melhor.
            popularity: Math.exp(rng.normal(0, 1.2)),
            intensity: rng.normal(0, 1),
        },
    };
}

function buildTraveler(id, rng) {
    const archetypeNames = Object.keys(ARCHETYPES);
    const archetypeName = id <= archetypeNames.length * 2 ? archetypeNames[(id - 1) % archetypeNames.length] : rng.pick(archetypeNames);
    const archetype = ARCHETYPES[archetypeName];

    const interests = Object.fromEntries(archetype.interests.map((c, i) => [c, +(1 - i * 0.2 + rng.normal(0, 0.05)).toFixed(2)]));
    for (const extra of rng.sample(CATEGORY_IDS, rng.int(0, 2))) interests[extra] ??= +rng.float(0.2, 0.6).toFixed(2);

    let budget = Math.round(archetype.budget * Math.exp(rng.normal(0, 0.35)));
    let needsAccessibility = archetypeName === "acessibilidade";
    // Preferências conflitantes: gosto caro com pouco dinheiro, ou aventura com restrição de mobilidade.
    let conflict = null;
    if (id > 20 && rng.bool(0.08)) {
        if (rng.bool()) {
            interests.luxo = 0.9;
            budget = Math.min(budget, 220);
            conflict = "luxo_com_orcamento_baixo";
        } else {
            interests.aventura = 0.9;
            needsAccessibility = true;
            conflict = "aventura_com_acessibilidade";
        }
    }

    const family = archetypeName === "familia_criancas";
    const couple = archetypeName === "casal_romantico" || archetypeName === "conforto";
    const weights = Object.fromEntries(CRITERIA_IDS.map((c) => [c, (archetype.weights[c] ?? 1) * Math.exp(rng.normal(0, 0.2))]));

    return {
        public: {
            id,
            name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`,
            age: rng.int(family ? 28 : 19, family ? 50 : 70),
            profile: archetypeName,
            tripPurpose: archetype.purpose,
            group: { adults: family || couple ? 2 : 1, children: family ? rng.int(1, 3) : 0, youngestChildAge: family ? rng.int(2, 11) : null },
            budget,
            interests,
            tolerances: {
                queues: +clamp(archetype.queues + rng.normal(0, 0.1), 0, 1).toFixed(2),
                travel: +rng.float(0.1, 1).toFixed(2),
                difficulty: +clamp(archetype.difficulty + rng.normal(0, 0.4), 1, 5).toFixed(1),
            },
            needsAccessibility,
            conflict,
        },
        latent: {
            weights,
            leniency: rng.normal(0, 0.25),
            intensityTaste: rng.normal(0, 1),
        },
    };
}

/** Restrições que impedem a experiência de acontecer (mesma regra usada na recomendação). */
export function isEligible(experience, context) {
    if (experience.price > context.budget) return false;
    if (context.needsAccessibility && !experience.accessibility.wheelchair) return false;
    if (context.group.children > 0 && (!experience.childFriendly || experience.minAge > context.group.youngestChildAge)) return false;
    if (context.group.adults + context.group.children > experience.capacity) return false;
    if (context.month && !experience.availability.months.includes(context.month)) return false;
    if (context.date && experience.availability.launchDate > context.date) return false;
    return true;
}

function rate(traveler, experience, context, rng) {
    const t = traveler.public;
    const e = experience.public;
    const q = experience.latent.quality;
    const tags = [e.category, ...e.subcategories];
    const highSeason = e.seasonality.bestMonths.includes(context.month);

    const occupancy = Math.round(clamp(35 + 12 * Math.log1p(experience.latent.popularity) * 2 + (highSeason ? 20 : 0) + rng.normal(0, 10), 5, 100));
    const waitMinutes = Math.round(clamp((occupancy - 40) * 1.1 + rng.normal(8, 8), 0, 120));
    const priceRatio = e.price / context.budget;

    const raw = {
        guia: q.guia + (e.guide ? 0.15 : -0.3),
        custoBeneficio: q.custoBeneficio + 0.6 - 1.4 * priceRatio,
        infraestrutura: q.infraestrutura + (e.priceRange - 2) * 0.2,
        roteiro: q.roteiro + (highSeason ? 0.25 : -0.05),
        filasLotacao: 5.2 - waitMinutes / 28 + (t.tolerances.queues - 0.5) * 0.8,
        seguranca: q.seguranca - Math.max(0, e.difficulty - t.tolerances.difficulty) * 0.25,
        organizacao: q.organizacao,
    };
    const ratings = Object.fromEntries(CRITERIA_IDS.map((c) => [c, toRating(raw[c] + rng.normal(0, 0.3))]));

    let weighted = 0;
    let total = 0;
    for (const c of CRITERIA_IDS) {
        const boost = context.purpose === "trabalho" && c === "organizacao" ? 2.5 : context.purpose === "familia" && c === "seguranca" ? 2 : context.purpose === "lua_de_mel" && c === "filasLotacao" ? 1.8 : 1;
        weighted += ratings[c] * traveler.latent.weights[c] * boost;
        total += traveler.latent.weights[c] * boost;
    }

    const interest = Math.max(0, ...tags.map((c) => t.interests[c] ?? 0));
    const purposeFit = PURPOSE_AFFINITY[context.purpose].some((c) => tags.includes(c)) ? 1 : 0;
    const overall = toRating(
        3.5 +
            0.6 * (weighted / total - 3.7) +
            1.1 * (interest - 0.5) +
            0.7 * (purposeFit - 0.4) -
            0.5 * Math.max(0, priceRatio - 0.6) -
            0.25 * Math.max(0, e.difficulty - t.tolerances.difficulty) +
            0.2 * experience.latent.intensity * traveler.latent.intensityTaste +
            traveler.latent.leniency +
            rng.normal(0, 0.25)
    );
    return { ratings, overall, occupancy, waitMinutes };
}

const COMMENTS = [
    "Não atendeu às expectativas para este tipo de viagem",
    "Experiência mediana para o que eu buscava",
    "Boa experiência, combinou com a viagem",
    "Experiência excelente, exatamente o que eu buscava",
];

export function generateDataset(options = {}) {
    const config = { ...DEFAULTS, ...options };
    const rng = createRng(config.seed);

    const experiences = Array.from({ length: config.experiences }, (_, i) => buildExperience(i + 1, rng));
    const travelers = Array.from({ length: config.travelers }, (_, i) => buildTraveler(i + 1, rng));

    // Quantidade de interações por viajante: cauda longa, com cold start (zero) e usuários esparsos.
    const activity = travelers.map((t, i) => {
        if (i >= 20 && rng.bool(0.03)) return 0;
        if (i >= 20 && rng.bool(0.2)) return 0.12;
        return Math.exp(rng.normal(0, 0.6));
    });
    const lateTraveler = travelers.map((_, i) => i >= 20 && rng.bool(0.05));
    const counts = travelers.map((_, i) => (activity[i] ? 1 : 0));
    let remaining = config.interactions - counts.reduce((a, b) => a + b, 0);
    const indexes = travelers.map((_, i) => i);
    const cumulative = [];
    activity.reduce((sum, a, i) => (cumulative[i] = sum + a), 0);
    const totalActivity = cumulative[cumulative.length - 1];
    while (remaining-- > 0) {
        const r = rng.next() * totalActivity;
        let low = 0;
        let high = indexes.length - 1;
        while (low < high) {
            const mid = (low + high) >> 1;
            if (cumulative[mid] < r) low = mid + 1;
            else high = mid;
        }
        counts[low]++;
    }

    const interactions = [];
    travelers.forEach((traveler, index) => {
        const t = traveler.public;
        const seen = new Set();
        const from = lateTraveler[index] ? LAUNCH : START;
        for (let n = 0; n < counts[index]; n++) {
            const time = from + Math.floor(rng.float(0, (END - from) / DAY)) * DAY;
            const date = iso(time);
            const purpose = rng.bool(0.75) ? t.tripPurpose : rng.pick(SECONDARY_PURPOSES);
            const context = { purpose, month: new Date(time).getUTCMonth() + 1, date, budget: t.budget, group: t.group, needsAccessibility: t.needsAccessibility };

            const candidates = experiences.filter((e) => !seen.has(e.public.id) && isEligible(e.public, context));
            if (!candidates.length) continue; // caso inviável: nada atende às restrições

            // A escolha mistura popularidade e afinidade (viés de seleção proposital).
            const weights = candidates.map((e) => {
                const tags = [e.public.category, ...e.public.subcategories];
                const interest = Math.max(0, ...tags.map((c) => t.interests[c] ?? 0));
                const fit = PURPOSE_AFFINITY[purpose].some((c) => tags.includes(c)) ? 1 : 0;
                return e.latent.popularity * Math.exp(2.6 * interest + 1.6 * fit);
            });
            const experience = rng.weighted(candidates, weights);
            seen.add(experience.public.id);

            const result = rate(traveler, experience, context, rng);
            interactions.push({
                travelerId: t.id,
                experienceId: experience.public.id,
                date,
                purpose,
                group: t.group,
                budget: t.budget,
                preferences: Object.keys(t.interests),
                ratings: result.ratings,
                justifications: Object.fromEntries(CRITERIA_IDS.map((c) => [c, justify(c, result.ratings[c], rng, c === "filasLotacao" ? result : {})])),
                overall: result.overall,
                comment: `${COMMENTS[result.overall < 2.5 ? 0 : result.overall < 3.5 ? 1 : result.overall < 4.5 ? 2 : 3]}.`,
                waitMinutes: result.waitMinutes,
                occupancy: result.occupancy,
            });
        }
    });

    interactions.sort((a, b) => a.date.localeCompare(b.date) || a.travelerId - b.travelerId || a.experienceId - b.experienceId);
    interactions.forEach((it, i) => (it.id = i + 1));

    return {
        config,
        experiences: experiences.map((e) => e.public),
        travelers: travelers.map((t) => t.public),
        interactions,
    };
}

export function summarize({ config, experiences, travelers, interactions }) {
    const perTraveler = new Map();
    const perExperience = new Map();
    const histogram = { "1.0-1.9": 0, "2.0-2.9": 0, "3.0-3.9": 0, "4.0-5.0": 0 };
    const criteriaMeans = Object.fromEntries(CRITERIA_IDS.map((c) => [c, 0]));
    const purposes = {};
    for (const it of interactions) {
        perTraveler.set(it.travelerId, (perTraveler.get(it.travelerId) ?? 0) + 1);
        perExperience.set(it.experienceId, (perExperience.get(it.experienceId) ?? 0) + 1);
        histogram[it.overall < 2 ? "1.0-1.9" : it.overall < 3 ? "2.0-2.9" : it.overall < 4 ? "3.0-3.9" : "4.0-5.0"]++;
        purposes[it.purpose] = (purposes[it.purpose] ?? 0) + 1;
        for (const c of CRITERIA_IDS) criteriaMeans[c] += it.ratings[c] / interactions.length;
    }
    for (const c of CRITERIA_IDS) criteriaMeans[c] = +criteriaMeans[c].toFixed(2);

    const categories = Object.fromEntries(CATEGORY_IDS.map((c) => [c, experiences.filter((e) => e.category === c || e.subcategories.includes(c)).length]));
    return {
        synthetic: true,
        seed: config.seed,
        counts: { experiences: experiences.length, travelers: travelers.length, interactions: interactions.length },
        categories,
        ratingDistribution: histogram,
        criteriaMeans,
        purposes,
        specialCases: {
            travelersWithoutInteractions: travelers.filter((t) => !perTraveler.has(t.id)).length,
            travelersWithUpTo3: [...perTraveler.values()].filter((n) => n <= 3).length,
            experiencesWithUpTo3: experiences.filter((e) => (perExperience.get(e.id) ?? 0) <= 3).length,
            lateLaunchedExperiences: experiences.filter((e) => e.availability.launchDate > iso(START)).length,
            conflictingPreferences: travelers.filter((t) => t.conflict).length,
        },
    };
}
