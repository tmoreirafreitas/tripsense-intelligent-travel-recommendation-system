// Restrições obrigatórias (excluem). Preferências ficam a cargo dos modelos (pontuam).
export { isEligible } from "../data/generator.js";

export function buildContext(traveler, { purpose, date, month } = {}) {
    return {
        purpose: purpose ?? traveler.tripPurpose,
        budget: traveler.budget,
        group: traveler.group,
        needsAccessibility: traveler.needsAccessibility,
        date,
        month: month ?? undefined,
    };
}
