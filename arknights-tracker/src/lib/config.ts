export const config = {
    API_BASE: getApiBase(),
    AUDIO_BASE: getAudioBase()
} as const;

function getRuntimeConfig(): Record<string, unknown> | undefined {
    if (
        typeof window !== "undefined"
        && "__CONFIG__" in window
        && typeof window.__CONFIG__ === "object"
        && window.__CONFIG__ !== null
    ) {
        return window.__CONFIG__ as Record<string, unknown>;
    }
    return undefined;
}

function getApiBase(): string {
    const runtime = getRuntimeConfig();
    const runtimeBase = runtime && typeof runtime.API_BASE === "string" && runtime.API_BASE
        ? runtime.API_BASE
        : undefined;

    const viteApiBase: string | undefined =
        typeof import.meta.env.VITE_API_BASE === "string"
            ? import.meta.env.VITE_API_BASE
            : undefined;

    const rawBase = runtimeBase
        ?? viteApiBase
        ?? (import.meta.env.PROD ? "" : "http://localhost:3001");

    return rawBase.replace(/\/api\/v2\/?$/, "").replace(/\/$/, "");
}

function getAudioBase(): string {
    const runtime = getRuntimeConfig();
    const runtimeAudioBase = runtime && typeof runtime.AUDIO_BASE === "string" && runtime.AUDIO_BASE
        ? runtime.AUDIO_BASE
        : undefined;

    const viteAudioBase: string | undefined =
        typeof import.meta.env.VITE_AUDIO_BASE === "string"
            ? import.meta.env.VITE_AUDIO_BASE
            : undefined;

    return runtimeAudioBase ?? viteAudioBase ?? "/audio";
}
