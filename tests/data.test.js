import { test } from "node:test";
import assert from "node:assert/strict";
import { generateDataset, summarize, isEligible } from "../src/data/generator.js";
import { justify, ratingBand, PHRASES } from "../src/data/justifications.js";
import { createRng } from "../src/data/rng.js";
import { CATEGORY_IDS, CRITERIA_IDS } from "../src/domain/catalog.js";

const options = { seed: 1, experiences: 120, travelers: 150, interactions: 1500 };
const dataset = generateDataset(options);

test("a mesma semente reproduz a mesma massa; outra semente muda", () => {
    assert.deepEqual(generateDataset(options), dataset);
    assert.notDeepEqual(generateDataset({ ...options, seed: 2 }).interactions, dataset.interactions);
});

test("todas as categorias estão representadas", () => {
    for (const count of Object.values(summarize(dataset).categories)) assert.ok(count > 0);
    assert.equal(Object.keys(summarize(dataset).categories).length, CATEGORY_IDS.length);
});

test("notas entre 1,0 e 5,0 com uma casa decimal e sete critérios", () => {
    for (const it of dataset.interactions) {
        assert.deepEqual(Object.keys(it.ratings), CRITERIA_IDS);
        for (const value of [...Object.values(it.ratings), it.overall]) {
            assert.ok(value >= 1 && value <= 5);
            assert.ok(Math.abs(value * 10 - Math.round(value * 10)) < 1e-9);
        }
    }
});

test("justificativa pertence à faixa da nota", () => {
    for (const it of dataset.interactions.slice(0, 200)) {
        for (const c of CRITERIA_IDS) {
            const text = it.justifications[c].toLowerCase();
            assert.ok(PHRASES[c][ratingBand(it.ratings[c])].some((p) => text.startsWith(p.toLowerCase())), `${c} ${it.ratings[c]}: ${text}`);
        }
    }
    assert.match(justify("filasLotacao", 2.0, createRng(1), { waitMinutes: 70 }), /70 min/);
});

test("interações respeitam as restrições obrigatórias", () => {
    const experiences = new Map(dataset.experiences.map((e) => [e.id, e]));
    const travelers = new Map(dataset.travelers.map((t) => [t.id, t]));
    for (const it of dataset.interactions) {
        const t = travelers.get(it.travelerId);
        const context = { budget: it.budget, group: it.group, needsAccessibility: t.needsAccessibility, date: it.date, month: Number(it.date.slice(5, 7)) };
        assert.ok(isEligible(experiences.get(it.experienceId), context));
    }
});

test("restrições excluem por orçamento, acessibilidade e crianças", () => {
    const experience = { price: 100, accessibility: { wheelchair: false }, childFriendly: false, minAge: 16, capacity: 2, availability: { months: [1], launchDate: "2023-01-01" } };
    const context = { budget: 100, group: { adults: 2, children: 0 }, needsAccessibility: false, month: 1 };
    assert.ok(isEligible(experience, context));
    assert.ok(!isEligible(experience, { ...context, budget: 99 }));
    assert.ok(!isEligible(experience, { ...context, needsAccessibility: true }));
    assert.ok(!isEligible(experience, { ...context, group: { adults: 1, children: 1, youngestChildAge: 5 } }));
    assert.ok(!isEligible(experience, { ...context, month: 2 }));
});

test("há casos de cold start, usuários esparsos e preferências conflitantes", () => {
    const { specialCases } = summarize(dataset);
    for (const value of Object.values(specialCases)) assert.ok(value > 0, JSON.stringify(specialCases));
});
