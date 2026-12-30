import { createRng } from "../data/rng.js";
import { chronologicalSplit } from "./split.js";
import { Features } from "./features.js";
import { Popularity } from "./models/popularity.js";
import { ContentBased } from "./models/content.js";
import { Collaborative } from "./models/collaborative.js";
import { Hybrid } from "./models/hybrid.js";
import { Contextual } from "./models/contextual.js";

export const ALGORITHMS = ["popularidade", "colaborativa", "conteudo", "hibrida", "contextual"];

export function prepare(dataset, config) {
    const split = chronologicalSplit(dataset.interactions, config.split);
    return { split, features: new Features(dataset, split.train) };
}

export async function trainModels({ tf, dataset, config, seed = config.seed, onEpoch }) {
    const { split, features } = prepare(dataset, config);
    const data = { tf, features, train: split.train, validation: split.validation, onEpoch, seed };
    const timings = {};
    const timed = async (model) => {
        const start = performance.now();
        await model.fit({ ...data, rng: createRng(seed) });
        timings[model.name] = Math.round(performance.now() - start);
        return model;
    };

    const popularity = await timed(new Popularity());
    const content = await timed(new ContentBased());
    const collaborative = await timed(new Collaborative(config.collaborative));
    const contextual = await timed(new Contextual(config.contextual));
    const hybrid = new Hybrid({ collaborative, content, features, alpha: config.hybrid.alpha });

    const models = { popularidade: popularity, colaborativa: collaborative, conteudo: content, hibrida: hybrid, contextual };
    return { split, features, models, timings };
}
