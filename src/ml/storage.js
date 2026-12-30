// Persistência no navegador: a rede vai pelo model.save() e o restante do
// estado (fatores da colaborativa, métricas) por um pequeno armazém IndexedDB.
const DATABASE = "tripsense";
const STORE = "state";

function open() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function transaction(mode, action) {
    const db = await open();
    try {
        return await new Promise((resolve, reject) => {
            const request = action(db.transaction(STORE, mode).objectStore(STORE));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close();
    }
}

const MODEL_URL = "indexeddb://tripsense-contextual";

export async function saveModels(key, models, extra) {
    await models.contextual.model.save(MODEL_URL);
    await transaction("readwrite", (store) => store.put({ key, collaborative: models.colaborativa.toJSON(), extra }, "latest"));
}

export async function loadState(key) {
    const state = await transaction("readonly", (store) => store.get("latest"));
    return state?.key === key ? state : null;
}

export const loadContextualModel = (tf) => tf.loadLayersModel(MODEL_URL);
