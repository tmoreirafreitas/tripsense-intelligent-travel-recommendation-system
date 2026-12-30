// Uso: npm run generate -- --seed=42 --experiences=800 --travelers=2000 --interactions=20000
import { writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { generateDataset, summarize, DEFAULTS } from "../src/data/generator.js";

const options = {};
for (const arg of process.argv.slice(2)) {
    const [key, value] = arg.replace(/^--/, "").split("=");
    if (!(key in DEFAULTS)) throw new Error(`Opção desconhecida: ${key}`);
    options[key] = Number(value);
}

const dataset = generateDataset(options);
const interactionsJson = JSON.stringify(dataset.interactions);
const manifest = {
    ...summarize(dataset),
    notice: "Dados sintéticos, destinados exclusivamente à experimentação acadêmica.",
    version: createHash("sha256").update(JSON.stringify(dataset)).digest("hex").slice(0, 12),
};

// Perfis de demonstração exibidos na interface: dois de cada perfil, com histórico recente.
const byId = new Map(dataset.experiences.map((e) => [e.id, e]));
const demo = dataset.travelers.slice(0, 20).map((t) => ({
    ...t,
    name: `${t.name} (${t.profile.replaceAll("_", " ")})`,
    purchases: dataset.interactions
        .filter((i) => i.travelerId === t.id)
        .slice(-6)
        .map((i) => {
            const e = byId.get(i.experienceId);
            return { id: e.id, name: e.name, category: e.category, price: e.price, city: e.city };
        }),
}));

mkdirSync("data", { recursive: true });
writeFileSync("data/experiences.json", JSON.stringify(dataset.experiences));
writeFileSync("data/travelers.json", JSON.stringify(dataset.travelers));
writeFileSync("data/interactions.json", interactionsJson);
writeFileSync("data/demo-travelers.json", JSON.stringify(demo, null, 2));
writeFileSync("data/manifest.json", JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
