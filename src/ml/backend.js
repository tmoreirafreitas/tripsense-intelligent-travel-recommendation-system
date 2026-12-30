// Seleção do backend do TensorFlow.js. Um backend só é aceito depois de
// executar uma operação real; renderizador por software conta como CPU.
export const BROWSER_ORDER = ["webgpu", "webgl", "cpu"];
export const NODE_ORDER = ["tensorflow", "cpu"];

const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;

async function smokeTest(tf) {
    const result = tf.tidy(() => tf.matMul(tf.tensor2d([[1, 2], [3, 4]]), tf.tensor2d([[5, 6], [7, 8]])));
    const values = await result.data();
    result.dispose();
    const expected = [19, 22, 43, 50];
    if (!expected.every((v, i) => Math.abs(values[i] - v) < 1e-3)) throw new Error("resultado incorreto na operação de teste");
}

/** Nome do dispositivo efetivamente usado pelo backend (quando o navegador informa). */
export async function describeDevice(tf, name) {
    try {
        if (name === "webgpu") {
            const info = tf.backend().device?.adapterInfo;
            return [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(" ") || "adaptador WebGPU";
        }
        if (name === "webgl") {
            const gl = tf.backend().gpgpu.gl;
            const ext = gl.getExtension("WEBGL_debug_renderer_info");
            return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        }
    } catch {
        return "desconhecido";
    }
    return name === "tensorflow" ? "libtensorflow (CPU nativa)" : "CPU (JavaScript)";
}

export async function selectBackend(tf, { order, requested, gpuBackends = ["webgpu", "webgl"] } = {}) {
    const start = performance.now();
    const attempts = [];
    const candidates = requested ? [requested, ...order.filter((b) => b !== requested)] : order;
    for (const name of candidates) {
        try {
            if (!(await tf.setBackend(name))) throw new Error("backend indisponível neste ambiente");
            await tf.ready();
            await smokeTest(tf);
            const device = await describeDevice(tf, name);
            const isGpu = gpuBackends.includes(name);
            if (isGpu && SOFTWARE.test(device) && name !== requested) throw new Error(`renderizador por software (${device})`);
            return {
                backend: name,
                processing: isGpu && !SOFTWARE.test(device) ? "GPU" : "CPU",
                device,
                initMs: Math.round(performance.now() - start),
                requested: requested ?? null,
                failures: attempts,
            };
        } catch (error) {
            attempts.push({ backend: name, error: error.message });
        }
    }
    throw new Error(`Nenhum backend funcional: ${JSON.stringify(attempts)}`);
}
