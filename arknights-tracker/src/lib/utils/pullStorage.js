import LZString from "lz-string";

const KEY_PREFIX = "ark_tracker_data_";
const EXTRA_COMPACT_KEYS = ["tracked_achievements"];
const LZ_PREFIX = "LZ1:";

function isQuotaError(err) {
    return err?.name === "QuotaExceededError"
        || err?.name === "NS_ERROR_DOM_QUOTA_REACHED"
        || err?.code === 22
        || err?.code === 1014;
}

export function getAccountStorageKey(id) {
    return `${KEY_PREFIX}${id}`;
}

export function readCompressedJson(key) {
    if (typeof window === "undefined" || !key) return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const json = raw.startsWith(LZ_PREFIX)
        ? LZString.decompressFromUTF16(raw.slice(LZ_PREFIX.length))
        : raw;
    if (!json) return null;
    return JSON.parse(json);
}

export function readAccountPullData(id) {
    if (!id) return null;
    return readCompressedJson(getAccountStorageKey(id));
}

export function compactLegacyPullStorage() {
    if (typeof window === "undefined") return;
    for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(KEY_PREFIX) && !EXTRA_COMPACT_KEYS.includes(key)) continue;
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

export function writeCompressedJson(key, data) {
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

export function writeAccountPullData(id, data) {
    if (!id) return;
    writeCompressedJson(getAccountStorageKey(id), data);
}
