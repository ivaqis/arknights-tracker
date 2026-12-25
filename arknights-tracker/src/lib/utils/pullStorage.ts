import LZString from "lz-string";

const KEY_PREFIX = "ark_tracker_data_";
const MANUAL_KEY_PREFIX = "ark_tracker_manual_data_";
const EXTRA_COMPACT_KEYS = ["tracked_achievements"];
const LZ_PREFIX = "LZ1:";

function isQuotaError(err: unknown): boolean {
    const e = err as { name?: string; code?: number } | null | undefined;
    return e?.name === "QuotaExceededError"
        || e?.name === "NS_ERROR_DOM_QUOTA_REACHED"
        || e?.code === 22
        || e?.code === 1014;
}

export function getAccountStorageKey(id: string): string {
    return `${KEY_PREFIX}${id}`;
}

export function getAccountManualStorageKey(id: string): string {
    return `${MANUAL_KEY_PREFIX}${id}`;
}

export function readCompressedJson<T = any>(key: string): T | null {
    if (typeof window === "undefined" || !key) return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const json = raw.startsWith(LZ_PREFIX)
        ? LZString.decompressFromUTF16(raw.slice(LZ_PREFIX.length))
        : raw;
    if (!json) return null;
    return JSON.parse(json) as T;
}

export function readAccountPullData<T = any>(id: string): T | null {
    if (!id) return null;
    return readCompressedJson<T>(getAccountStorageKey(id));
}

export function readAccountManualPullData<T = any>(id: string): T | null {
    if (!id) return null;
    return readCompressedJson<T>(getAccountManualStorageKey(id));
}

export function compactLegacyPullStorage(): void {
    if (typeof window === "undefined") return;
    for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(KEY_PREFIX) && !key.startsWith(MANUAL_KEY_PREFIX) && !EXTRA_COMPACT_KEYS.includes(key)) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.startsWith(LZ_PREFIX)) continue;
        try {
            const compressed = LZ_PREFIX + LZString.compressToUTF16(raw);
            if (compressed.length < raw.length) {
                localStorage.setItem(key, compressed);
            }
        } catch {}
    }
}

export function writeCompressedJson(key: string, data: unknown): void {
    if (typeof window === "undefined" || !key) return;
    const serialized = JSON.stringify(data);
    const payload = LZ_PREFIX + LZString.compressToUTF16(serialized);
    try {
        localStorage.setItem(key, payload);
    } catch (err) {
        if (!isQuotaError(err)) throw err;
        compactLegacyPullStorage();
        localStorage.setItem(key, payload);
    }
}

export function writeAccountPullData(id: string, data: unknown): void {
    if (!id) return;
    writeCompressedJson(getAccountStorageKey(id), data);
}

export function writeAccountManualPullData(id: string, data: unknown): void {
    if (!id) return;
    writeCompressedJson(getAccountManualStorageKey(id), data);
}

export function removeAccountManualPullData(id: string): void {
    if (typeof window === "undefined" || !id) return;
    localStorage.removeItem(getAccountManualStorageKey(id));
}
