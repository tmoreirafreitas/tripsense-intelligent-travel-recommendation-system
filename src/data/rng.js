// Gerador pseudoaleatório com semente (mulberry32), para reprodutibilidade.
export function createRng(seed) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const rng = {
        next,
        float: (min, max) => min + next() * (max - min),
        int: (min, max) => Math.floor(rng.float(min, max + 1)),
        bool: (p = 0.5) => next() < p,
        pick: (list) => list[Math.floor(next() * list.length)],
        normal: (mean = 0, sd = 1) => {
            const u = 1 - next();
            const v = next();
            return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
        },
        shuffle: (list) => {
            const copy = [...list];
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(next() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        },
        sample: (list, n) => rng.shuffle(list).slice(0, n),
        weighted: (list, weights) => {
            let total = 0;
            for (const w of weights) total += w;
            let r = next() * total;
            for (let i = 0; i < list.length; i++) {
                r -= weights[i];
                if (r <= 0) return list[i];
            }
            return list[list.length - 1];
        },
    };
    return rng;
}
