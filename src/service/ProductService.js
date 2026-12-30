export class ProductService {
    #products;

    async getProducts() {
        this.#products ??= fetch("./data/experiences.json").then((r) => r.json());
        return await this.#products;
    }

    async getProductById(id) {
        const products = await this.getProducts();
        return products.find((product) => product.id === id);
    }

    async getProductsByIds(ids) {
        const products = await this.getProducts();
        return products.filter((product) => ids.includes(product.id));
    }
}
