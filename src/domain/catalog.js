// Vocabulário do domínio, compartilhado por gerador, modelos, interface e testes.

export const CATEGORIES = {
    guiado: "Pontos turísticos com guia",
    cultural: "Turismo cultural e histórico",
    descanso: "Férias e descanso",
    solo: "Viagens solo",
    aventura: "Aventura e ecoturismo",
    romantico: "Lua de mel e viagens românticas",
    familia: "Viagens em família",
    trabalho: "Viagens a trabalho",
    gastronomico: "Turismo gastronômico",
    religioso: "Turismo religioso",
    natureza: "Turismo de natureza",
    esportivo: "Turismo esportivo",
    luxo: "Turismo de luxo",
    acessivel: "Turismo acessível",
    educacional: "Turismo educacional",
};
export const CATEGORY_IDS = Object.keys(CATEGORIES);

// Em todos os critérios, nota maior = experiência melhor.
// Em "filasLotacao", nota alta significa pouca fila e pouca lotação.
export const CRITERIA = {
    guia: "Qualidade do guia ou da orientação",
    custoBeneficio: "Custo-benefício",
    infraestrutura: "Infraestrutura",
    roteiro: "Qualidade do roteiro",
    filasLotacao: "Controle de filas e lotação",
    seguranca: "Segurança",
    organizacao: "Organização geral",
};
export const CRITERIA_IDS = Object.keys(CRITERIA);

export const PURPOSES = [
    "ferias",
    "aventura",
    "lua_de_mel",
    "familia",
    "solo",
    "trabalho",
    "cultural",
    "gastronomica",
    "religiosa",
    "esportiva",
    "educacional",
];

export const ENVIRONMENTS = ["interno", "externo", "misto"];

export const RELEVANCE_THRESHOLD = 4.0;
