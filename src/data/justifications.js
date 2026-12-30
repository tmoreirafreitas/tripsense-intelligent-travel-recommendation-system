// Frases por critério e faixa de nota: [ruim (<2.5), regular (<3.5), bom (<4.5), excelente].
const PHRASES = {
    guia: [
        ["orientação confusa e com informações erradas", "guia desatento e pouco preparado"],
        ["explicações superficiais e pouca interação", "orientação apenas razoável"],
        ["boas explicações e atendimento atencioso", "orientação clara na maior parte do percurso"],
        ["excelente conhecimento e comunicação", "orientação excepcional, rica em detalhes"],
    ],
    custoBeneficio: [
        ["preço muito acima do que é entregue", "valor injustificável para o serviço"],
        ["preço elevado em relação aos serviços oferecidos", "custo apenas aceitável"],
        ["preço justo para o que é oferecido", "bom retorno pelo valor pago"],
        ["ótimo valor, superou o preço pago", "custo-benefício excelente"],
    ],
    infraestrutura: [
        ["instalações precárias e mal conservadas", "faltou estrutura básica"],
        ["estrutura limitada, com pontos a melhorar", "instalações apenas razoáveis"],
        ["instalações adequadas e bem conservadas", "boa estrutura de apoio"],
        ["estrutura impecável e muito confortável", "instalações excelentes e completas"],
    ],
    roteiro: [
        ["roteiro desorganizado e cansativo", "programação frustrante"],
        ["roteiro previsível, com tempo mal distribuído", "percurso apenas mediano"],
        ["roteiro interessante e bem planejado", "boa sequência de atividades"],
        ["roteiro memorável do início ao fim", "programação excelente e equilibrada"],
    ],
    filasLotacao: [
        ["tempo de espera excessivo nas principais atrações", "lotação insuportável"],
        ["filas e aglomeração incomodaram", "espera acima do desejável"],
        ["filas curtas e bem administradas", "movimento tranquilo na maior parte do tempo"],
        ["praticamente sem espera e sem aglomeração", "fluxo excelente, muito confortável"],
    ],
    seguranca: [
        ["sensação de insegurança e falta de orientação de risco", "protocolos de segurança ausentes"],
        ["segurança apenas básica", "alguns pontos de atenção na segurança"],
        ["ambiente seguro e bem sinalizado", "boas práticas de segurança"],
        ["segurança exemplar em todas as etapas", "equipe preparada e protocolos excelentes"],
    ],
    organizacao: [
        ["atrasos e desorganização generalizada", "comunicação péssima sobre horários"],
        ["organização irregular, com alguns atrasos", "pequenas falhas de coordenação"],
        ["bem organizado e pontual", "coordenação eficiente"],
        ["organização impecável", "tudo ocorreu exatamente como combinado"],
    ],
};

export function ratingBand(rating) {
    if (rating < 2.5) return 0;
    if (rating < 3.5) return 1;
    if (rating < 4.5) return 2;
    return 3;
}

export function justify(criterion, rating, rng, { waitMinutes } = {}) {
    const text = rng.pick(PHRASES[criterion][ratingBand(rating)]);
    const detail =
        criterion === "filasLotacao" && waitMinutes !== undefined
            ? ` (espera de cerca de ${waitMinutes} min)`
            : "";
    return `${text[0].toUpperCase()}${text.slice(1)}${detail}.`;
}

export { PHRASES };
