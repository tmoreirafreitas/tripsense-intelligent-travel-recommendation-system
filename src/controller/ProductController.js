import { buildContext, isEligible } from "../ml/constraints.js";

const PAGE_SIZE = 40;

export class ProductController {
    #productView;
    #userService;
    #productService;
    #events;
    #currentUser = null;
    constructor({ productView, userService, productService, events }) {
        this.#productView = productView;
        this.#userService = userService;
        this.#productService = productService;
        this.#events = events;
        this.init();
    }

    static init(deps) {
        return new ProductController(deps);
    }

    async init() {
        this.setupCallbacks();
        await this.#productView.ready;
        if (!this.#currentUser) await this.renderCatalog();
    }

    setupCallbacks() {
        this.#productView.registerBuyProductCallback(this.handleBooking.bind(this));
        this.#events.onUserSelected(async (user) => {
            this.#currentUser = user;
            await this.renderCatalog(user);
        });
        this.#events.onRecommendationsReady(({ user, recommendations }) => {
            // Descarta resposta atrasada de um viajante que não está mais selecionado.
            if (user.id !== this.#currentUser?.id) return;
            this.#productView.render(recommendations, false);
        });
    }

    /** Sem viajante: início do catálogo. Com viajante: só o que atende às restrições. */
    async renderCatalog(user) {
        await this.#productView.ready;
        const experiences = await this.#productService.getProducts();
        const eligible = user?.group
            ? experiences.filter((e) => isEligible(e, buildContext(user, { month: new Date().getMonth() + 1 })))
            : experiences;
        this.#productView.render(eligible.slice(0, PAGE_SIZE), !user);
    }

    async handleBooking(product) {
        const userId = this.#currentUser?.id;
        if (!userId) return;
        const user = await this.#userService.getUserById(userId);
        this.#events.dispatchPurchaseAdded({ user, product });
    }
}
