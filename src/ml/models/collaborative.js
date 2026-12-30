// Filtragem colaborativa por fatoração de matrizes com vieses (TensorFlow.js).
export class Collaborative {
    name = "colaborativa";

    constructor(config) {
        this.config = config;
    }

    async fit({ tf, features, train, rng, onEpoch, seed }) {
        const { factors, epochs, batchSize, learningRate, regularization } = this.config;
        this.userIndex = new Map([...features.travelers.keys()].map((id, i) => [id, i]));
        this.itemIndex = new Map([...features.experiences.keys()].map((id, i) => [id, i]));
        const users = this.userIndex.size;
        const items = this.itemIndex.size;
        this.mean = features.globalMean;

        // Cada linha guarda os fatores latentes e, na última coluna, o viés.
        const init = (rows, s) => tf.tidy(() => tf.variable(tf.concat([tf.randomNormal([rows, factors], 0, 0.05, "float32", s), tf.zeros([rows, 1])], 1)));
        const P = init(users, seed);
        const Q = init(items, seed + 1);
        const optimizer = tf.train.adam(learningRate);
        // Seleção de linhas por produto com one-hot: o gradiente de tf.gather é
        // cerca de 20x mais lento no backend CPU em JavaScript.
        const lookup = (table, ids) => tf.matMul(tf.oneHot(tf.tensor1d(ids, "int32"), table.shape[0]).toFloat(), table);

        try {
            for (let epoch = 1; epoch <= epochs; epoch++) {
                const rows = rng.shuffle(train);
                let total = 0;
                for (let start = 0; start < rows.length; start += batchSize) {
                    const batch = rows.slice(start, start + batchSize);
                    const loss = tf.tidy(() =>
                        optimizer.minimize(() => {
                            const pu = lookup(P, batch.map((r) => this.userIndex.get(r.travelerId)));
                            const qi = lookup(Q, batch.map((r) => this.itemIndex.get(r.experienceId)));
                            const y = tf.tensor1d(batch.map((r) => r.overall - this.mean));
                            const [fu, bu] = [pu.slice([0, 0], [-1, factors]), pu.slice([0, factors], [-1, 1]).squeeze([1])];
                            const [fi, bi] = [qi.slice([0, 0], [-1, factors]), qi.slice([0, factors], [-1, 1]).squeeze([1])];
                            const prediction = fu.mul(fi).sum(1).add(bu).add(bi);
                            const penalty = pu.square().sum(1).add(qi.square().sum(1)).mean();
                            return prediction.sub(y).square().mean().add(penalty.mul(regularization));
                        }, true)
                    );
                    total += (await loss.data())[0] * batch.length;
                    loss.dispose();
                }
                await onEpoch?.({ model: this.name, epoch, loss: total / rows.length });
            }
            const userRows = await P.array();
            const itemRows = await Q.array();
            this.P = userRows.map((r) => r.slice(0, factors));
            this.Q = itemRows.map((r) => r.slice(0, factors));
            this.bu = userRows.map((r) => r[factors]);
            this.bi = itemRows.map((r) => r[factors]);
        } finally {
            tf.dispose([P, Q]);
            optimizer.dispose();
        }

        // Sem histórico no treino não há fator latente: fica apenas a média (cold start).
        for (const [id, i] of this.userIndex) {
            if (!features.users.has(id)) {
                this.P[i].fill(0);
                this.bu[i] = 0;
            }
        }
        for (const [id, i] of this.itemIndex) {
            if (!features.items.has(id)) {
                this.Q[i].fill(0);
                this.bi[i] = 0;
            }
        }
        return this;
    }

    predict(requests) {
        return requests.map(({ traveler, experience }) => {
            const u = this.userIndex.get(traveler.id);
            const i = this.itemIndex.get(experience.id);
            let value = this.mean + (this.bu[u] ?? 0) + (this.bi[i] ?? 0);
            if (u !== undefined && i !== undefined) {
                for (let f = 0; f < this.P[u].length; f++) value += this.P[u][f] * this.Q[i][f];
            }
            return Math.min(5, Math.max(1, value));
        });
    }

    rankScores(requests) {
        return this.predict(requests);
    }

    toJSON() {
        return { P: this.P, Q: this.Q, bu: this.bu, bi: this.bi, mean: this.mean, users: [...this.userIndex], items: [...this.itemIndex] };
    }

    restore(state) {
        Object.assign(this, { P: state.P, Q: state.Q, bu: state.bu, bi: state.bi, mean: state.mean });
        this.userIndex = new Map(state.users);
        this.itemIndex = new Map(state.items);
        return this;
    }
}
