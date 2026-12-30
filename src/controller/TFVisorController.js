export class TFVisorController {
    #tfVisorView;
    #events;
    constructor({ tfVisorView, events }) {
        this.#tfVisorView = tfVisorView;
        this.#events = events;
        this.setupCallbacks();
    }

    static init(deps) {
        return new TFVisorController(deps);
    }

    setupCallbacks() {
        this.#events.onTrainModel(() => this.#tfVisorView.resetDashboard());
        this.#events.onTFVisLogs((log) => this.#tfVisorView.handleTrainingLog(log));
        this.#events.onTFVisorData((data) => this.#tfVisorView.renderData(data));
    }
}
