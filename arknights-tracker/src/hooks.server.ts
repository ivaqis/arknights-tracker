import { dev } from "$app/environment";
import { env } from "$env/dynamic/public";
import type { Handle } from "@sveltejs/kit";

function extractOrigin(raw?: string): string | null {
    if (!raw) return null;
    try {
        return new URL(raw).origin;
    } catch {
        return null;
    }
}

export const handle: Handle = async ({ event, resolve }) => {
    const response = await resolve(event);

    if (!dev) {
        response.headers.set("Strict-Transport-Security", "max-age=31536000");
    }
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
    response.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

    const runtimeOrigins = [
        extractOrigin(env.PUBLIC_API_BASE),
        extractOrigin(env.PUBLIC_AUDIO_BASE),
        extractOrigin(import.meta.env.VITE_API_BASE),
        extractOrigin(import.meta.env.VITE_AUDIO_BASE)
    ].filter((origin): origin is string => Boolean(origin));

    const devHttp = dev ? ["http://localhost:*", "http://127.0.0.1:*"] : [];
    const devWs = dev ? ["ws://localhost:*", "ws://127.0.0.1:*"] : [];

    const imgSrc = [
        "'self'",
        "data:",
        "blob:",
        "https://goyfield.moe",
        "https://*.goyfield.moe",
        "https://cdn.opendfieldmap.org",
        "https://*.skport.com",
        "https://*.googleusercontent.com",
        "https://i.ytimg.com",
        "https://*.google-analytics.com",
        "https://*.googletagmanager.com",
        ...runtimeOrigins,
        ...devHttp
    ];

    const mediaSrc = [
        "'self'",
        "data:",
        "blob:",
        "https://goyfield.moe",
        "https://*.goyfield.moe",
        ...runtimeOrigins,
        ...devHttp
    ];

    const connectSrc = [
        "'self'",
        "https://goyfield.moe",
        "https://*.goyfield.moe",
        "https://*.googleapis.com",
        "https://*.google-analytics.com",
        "https://*.analytics.google.com",
        "https://*.googletagmanager.com",
        "https://goyfield-73.firebaseapp.com",
        "https://*.gstatic.com",
        "https://cdn.opendfieldmap.org",
        "https://fonts.googleapis.com",
        "https://fonts.gstatic.com",
        ...runtimeOrigins,
        ...devHttp,
        ...devWs
    ];

    const cspDirectives = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://*.gstatic.com https://apis.google.com https://goyfield-73.firebaseapp.com",
        "worker-src 'self' blob:",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        `img-src ${[...new Set(imgSrc)].join(" ")}`,
        `media-src ${[...new Set(mediaSrc)].join(" ")}`,
        `connect-src ${[...new Set(connectSrc)].join(" ")}`,
        "frame-src 'self' https://goyfield-73.firebaseapp.com https://apis.google.com https://accounts.google.com https://www.youtube.com https://www.youtube-nocookie.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        ...(dev ? [] : ["upgrade-insecure-requests"])
    ].join("; ");

    response.headers.set("Content-Security-Policy", cspDirectives);

    return response;
};
