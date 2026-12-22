import { writable, get } from "svelte/store";
import LZString from "lz-string";
import { getFirebaseAuth, getFirebaseDb, logAnalyticsEvent } from "$lib/firebase";
import { accountStore } from "$lib/stores/accounts";
import { t } from "$lib/i18n";
import { addNotification } from "$lib/stores/notifications";
import { manualPotentials } from "$lib/stores/potentials";
import { weaponEssences } from "$lib/stores/weaponEssences";
import { compactLegacyPullStorage, readAccountPullData, writeAccountPullData } from "$lib/utils/pullStorage";

export const user = writable(null);
export const syncStatus = writable("idle");
export const cloudDataBuffer = writable(null);
export const justSynced = writable(false);

let hasShownFirebaseError = false;
let authListenerPromise = null;

async function hasExistingFirebaseSession() {
    if (typeof window === "undefined") return false;
    try {
        if (localStorage.getItem("ark_firebase_logged_in") === "1" || localStorage.getItem("ark_last_sync")) {
            return true;
        }
        if (typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
            const dbs = await indexedDB.databases();
            return dbs.some((d) => d.name === "firebaseLocalStorageDb");
        }
    } catch {
    }
    return false;
}

function attachAuthListener() {
    if (!authListenerPromise) {
        authListenerPromise = getFirebaseAuth()
            .then(({ auth, onAuthStateChanged }) => {
                onAuthStateChanged(auth, (u) => {
                    user.set(u);
                    if (typeof window !== "undefined") {
                        if (u) {
                            localStorage.setItem("ark_firebase_logged_in", "1");
                        } else {
                            localStorage.removeItem("ark_firebase_logged_in");
                        }
                    }
                    if (u) checkSync(u);
                });
            })
            .catch((e) => {
                authListenerPromise = null;
                console.error(e);
            });
    }
    return authListenerPromise;
}

function uint8ArrayToBase64(bytes) {
    let binary = '';
    const len = bytes.byteLength;
    const chunkSize = 8192;
    for (let i = 0; i < len; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
        binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
}

function base64ToUint8Array(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export async function compressCloudPayload(jsonStr) {
    if (typeof CompressionStream !== 'undefined') {
        try {
            const stream = new Blob([jsonStr]).stream().pipeThrough(new CompressionStream('gzip'));
            const response = new Response(stream);
            const buffer = await response.arrayBuffer();
            return 'gz:' + uint8ArrayToBase64(new Uint8Array(buffer));
        } catch (err) {
            console.warn('[Firebase] CompressionStream failed, falling back to LZString', err);
        }
    }
    return 'lz:' + LZString.compressToBase64(jsonStr);
}

export async function decompressCloudPayload(data) {
    if (!data || typeof data !== 'string') return null;
    const trimmed = data.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        return data;
    }
    if (trimmed.startsWith('gz:')) {
        try {
            const base64 = trimmed.slice(3);
            const bytes = base64ToUint8Array(base64);
            const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
            const response = new Response(stream);
            return await response.text();
        } catch (err) {
            console.error('[Firebase] DecompressionStream failed', err);
        }
    }
    if (trimmed.startsWith('lz:')) {
        try {
            return LZString.decompressFromBase64(trimmed.slice(3));
        } catch (err) {
            console.error('[Firebase] LZString decompression failed', err);
        }
    }
    try {
        const lz = LZString.decompressFromBase64(trimmed);
        if (lz && (lz.trim().startsWith('{') || lz.trim().startsWith('['))) {
            return lz;
        }
    } catch (e) {}
    return data;
}


function compressDataForCloud(fullBackup) {
    const compressed = {
        meta: fullBackup.meta,
        data: {},
        potentials: fullBackup.potentials || {},
        essences: fullBackup.essences || {}
    };

    Object.entries(fullBackup.data).forEach(([accId, accData]) => {
        compressed.data[accId] = {};
        Object.entries(accData).forEach(([cat, catData]) => {
            if (catData?.pulls) {
                compressed.data[accId][cat] = {
                    pulls: catData.pulls.map(p => ({
                        n: p.name,
                        t: p.time ? new Date(p.time).getTime() : p.timestamp,
                        r: p.rarity,
                        p: p.pity,
                        s: p.seqId,
                        g: p.gachaStatus,
                        id: p.id,
                        rpid: p.rawPoolId,
                        type: p.type ?? p.itemType,
                        isNew: p.isNew,
                        b: p.bannerId,
                        f: p.isFree
                    }))
                };
            }
        });
    });
    return compressed;
}

function countAllLocalPulls() {
    if (typeof window === 'undefined') return 0;
    let accounts = [];
    try { const raw = localStorage.getItem("ark_tracker_accounts"); if (raw) accounts = JSON.parse(raw).accounts; } catch (e) { console.error(e); }
    if (!accounts || !accounts.length) accounts = [{ id: 'main' }];
    let total = 0;
    accounts.forEach(acc => {
        try {
            const data = readAccountPullData(acc.id);
            if (data) {
                Object.values(data).forEach(catData => {
                    if (catData?.pulls) total += catData.pulls.length;
                });
            }
        } catch (e) { console.error(e); }
    });
    return total;
}

export function initAuth() {
    if (typeof window === "undefined" || authListenerPromise) return;
    hasExistingFirebaseSession().then((hasSession) => {
        if (hasSession) {
            attachAuthListener();
        }
    });
}

export async function login() {
    try {
        await attachAuthListener();
        const { auth, provider, signInWithPopup } = await getFirebaseAuth();
        await signInWithPopup(auth, provider);
    } catch (e) { console.error(e); }
}

export async function logout() {
    try {
        const { auth, signOut } = await getFirebaseAuth();
        await signOut(auth);
    } catch (e) { console.error(e); }
    user.set(null);
    syncStatus.set("idle");
    cloudDataBuffer.set(null);
    if (typeof window !== 'undefined') {
        localStorage.removeItem("ark_last_sync");
        localStorage.removeItem("ark_firebase_logged_in");
    }
}

export async function checkSync(currentUser, freshSnapshot = null) {
    if (!currentUser) return;
    syncStatus.set("checking");

    try {
        const localLastUpdated = parseInt(localStorage.getItem("ark_last_sync") || "0");

        let localTotal = 0;
        let accounts = [];
        let selectedId = 'main';
        try {
            if (accountStore.accounts) accounts = get(accountStore.accounts);
            if (accountStore.selectedId) selectedId = get(accountStore.selectedId);
        } catch (e) { console.error(e); }

        if (!accounts || !accounts.length) {
            try { const raw = localStorage.getItem("ark_tracker_accounts"); if (raw) { const p = JSON.parse(raw); accounts = p.accounts; selectedId = p.selectedId; } } catch (e) { console.error(e); }
        }
        if (!accounts || !accounts.length) accounts = [{ id: 'main' }];

        accounts.forEach(acc => {
            if (acc.id === selectedId && freshSnapshot) {
                Object.values(freshSnapshot).forEach(catData => {
                    if (catData?.pulls) localTotal += catData.pulls.length;
                });
            } else {
                try {
                    const data = readAccountPullData(acc.id);
                    if (data) {
                        Object.values(data).forEach(catData => {
                            if (catData?.pulls) localTotal += catData.pulls.length;
                        });
                    }
                } catch (e) { console.error(e); }
            }
        });

        const { db, doc, getDoc } = await getFirebaseDb();
        const userRef = doc(db, "users", currentUser.uid);
        const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 5000));
        const docSnap = await Promise.race([getDoc(userRef), timeoutPromise]);

        if (docSnap.exists()) {
            const cloudData = docSnap.data();
            const cloudLastUpdated = cloudData.lastUpdated?.toMillis() || 0;
            const cloudTotal = cloudData.stats?.totalPulls || 0;
            let cloudFullBackup = null;
            try {
                const rawJson = await decompressCloudPayload(cloudData.jsonData);
                if (rawJson) {
                    cloudFullBackup = JSON.parse(rawJson);
                }
            } catch (e) { console.error(e); }

            console.log(`[Firebase] Check: Local(${localTotal}) vs Cloud(${cloudTotal}).`);

            if (localTotal === 0 && cloudTotal === 0) {
                syncStatus.set("synced");
                hasShownFirebaseError = false;
                return;
            }

            if (localTotal === cloudTotal) {
                if (localLastUpdated === 0 && cloudLastUpdated > 0) localStorage.setItem("ark_last_sync", cloudLastUpdated.toString());
                syncStatus.set("synced");
                hasShownFirebaseError = false;
                return;
            }

            if (localTotal > cloudTotal) {
                setConflict(cloudFullBackup, cloudLastUpdated, cloudTotal, "local_newer");
                hasShownFirebaseError = false;
                return;
            }
            if (cloudTotal > localTotal) {
                setConflict(cloudFullBackup, cloudLastUpdated, cloudTotal, "conflict_cloud_newer");
                hasShownFirebaseError = false;
                return;
            }
            const diff = cloudLastUpdated - localLastUpdated;
            if (Math.abs(diff) > 10000) {
                if (diff > 0) setConflict(cloudFullBackup, cloudLastUpdated, cloudTotal, "conflict_cloud_newer");
                else setConflict(cloudFullBackup, cloudLastUpdated, cloudTotal, "local_newer");
                hasShownFirebaseError = false;
                return;
            }
            syncStatus.set("synced");
        } else {
            syncStatus.set("local_newer");
        }
        hasShownFirebaseError = false;
    } catch (e) {
        console.warn("Sync warn:", e);
        syncStatus.set("error");
        if (!hasShownFirebaseError) {
            hasShownFirebaseError = true;
            addNotification("error", get(t)("settings.cloud.connectionFailed"));
        }
    }
}

function setConflict(backup, time, total, status) {
    cloudDataBuffer.set({ fullBackup: backup, timestamp: time, total: total });
    syncStatus.set(status);
}

export function applyCloudData() {
    const buffer = get(cloudDataBuffer);
    if (!buffer || !buffer.fullBackup) return;
    const { meta, data, potentials, essences } = buffer.fullBackup;
    try {
        if (meta && meta.accounts) {
            localStorage.setItem("ark_tracker_accounts", JSON.stringify({ accounts: meta.accounts, selectedId: meta.selectedId || 'main' }));
            try {
                if (accountStore.accounts) accountStore.accounts.set(meta.accounts);
                if (accountStore.selectAccount && meta.selectedId) accountStore.selectAccount(meta.selectedId);
            } catch (err) { console.error(err); }
        }
        if (data) {
            compactLegacyPullStorage();
            Object.entries(data).forEach(([accId, accData]) => {
                const restoredAccData = {};
                
                Object.entries(accData).forEach(([cat, content]) => {
                    restoredAccData[cat] = {
                        pulls: (content.pulls || []).map(p => ({
                            name: p.n ?? p.name,
                            time: p.t ? new Date(p.t) : new Date(p.time || p.timestamp),
                            timestamp: p.t ?? (p.timestamp ?? p.time),
                            rarity: p.r ?? p.rarity,
                            pity: p.p ?? p.pity,
                            seqId: p.s ?? p.seqId,
                            gachaStatus: p.g ?? p.gachaStatus,
                            id: p.id,
                            rawPoolId: p.rpid ?? p.rawPoolId ?? p.pid ?? p.poolId,
                            type: p.type ?? p.it ?? p.itemType,
                            isNew: p.isNew ?? false,
                            bannerId: p.b ?? p.bannerId,
                            isFree: p.f ?? p.isFree
                        })),
                        stats: {}
                    };
                });

                writeAccountPullData(accId, restoredAccData);
            });
        }
        if (potentials) {
            localStorage.setItem("operatorPotentialsByAccount", JSON.stringify(potentials));
            try { manualPotentials.set(potentials); } catch (err) { console.error(err); }
        }
        if (essences) {
            localStorage.setItem("weaponEssencesByAccount", JSON.stringify(essences));
            try { weaponEssences.set(essences); } catch (err) { console.error(err); }
        }
        localStorage.setItem("ark_last_sync", buffer.timestamp.toString());
        syncStatus.set("synced");
        cloudDataBuffer.set(null);
        sessionStorage.setItem("show_sync_toast", "true");
        window.location.reload();
    } catch (e) { console.error("Restore failed", e); }
}

export async function uploadLocalData(freshSnapshot = null) {
    const currentUser = get(user);
    if (!currentUser || typeof window === 'undefined') return;

    console.log("[Firebase] Starting Upload...");

    try {
        let accounts = [];
        let selectedId = 'main';
        try {
            if (accountStore.accounts) accounts = get(accountStore.accounts);
            if (accountStore.selectedId) selectedId = get(accountStore.selectedId);
        } catch (e) { console.error(e); }

        if (!accounts || !accounts.length) {
            const raw = localStorage.getItem("ark_tracker_accounts");
            if (raw) { const p = JSON.parse(raw); accounts = p.accounts; selectedId = p.selectedId; }
            else { accounts = [{ id: 'main', name: 'Main' }]; }
        }

        const fullBackup = {
            meta: { accounts, selectedId },
            data: {},
            potentials: get(manualPotentials),
            essences: get(weaponEssences)
        };
        let totalPulls = 0;
        let sixStars = 0;

        accounts.forEach(acc => {
            if (acc.id === selectedId && freshSnapshot) {
                fullBackup.data[acc.id] = freshSnapshot;
                console.log(`[Firebase] Packed (Memory): ${acc.name}`);
                Object.values(freshSnapshot).forEach(catData => {
                    const list = catData?.pulls || [];
                    totalPulls += list.length;
                    sixStars += list.filter(p => p.rarity === 6).length;
                });
            } else {
                const parsed = readAccountPullData(acc.id);
                if (parsed) {
                    fullBackup.data[acc.id] = parsed;
                    console.log(`[Firebase] Packed (Disk): ${acc.name}`);
                    Object.values(parsed).forEach(catData => {
                        const list = catData?.pulls || [];
                        totalPulls += list.length;
                        sixStars += list.filter(p => p.rarity === 6).length;
                    });
                } else {
                    fullBackup.data[acc.id] = {};
                }
            }
        });

        console.log(`[Firebase] Payload ready. Total: ${totalPulls}`);

        const compressedBackup = compressDataForCloud(fullBackup);
        const jsonString = JSON.stringify(compressedBackup);
        const compressedPayload = await compressCloudPayload(jsonString);

        let sizeInBytes = 0;
        if (typeof window !== 'undefined') {
            sizeInBytes = new Blob([compressedPayload]).size;
            console.log(`[Firebase] Compressed size: ${(sizeInBytes / 1024).toFixed(2)} KB (raw JSON: ${(new Blob([jsonString]).size / 1024).toFixed(2)} KB)`);
        } else {
            sizeInBytes = Buffer.byteLength(compressedPayload, 'utf8');
        }

        if (sizeInBytes > 1048487) {
            throw new Error("[Firebase] Data too large even after compression.");
        }

        const { db, doc, setDoc, serverTimestamp } = await getFirebaseDb();
        const userRef = doc(db, "users", currentUser.uid);

        await setDoc(userRef, {
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
            jsonData: compressedPayload,
            lastUpdated: serverTimestamp(),
            stats: { totalPulls, sixStars, accountCount: accounts.length, lastPullDate: new Date().toISOString() }
        });

        localStorage.setItem("ark_last_sync", Date.now().toString());
        justSynced.set(true);
        syncStatus.set("synced");
        hasShownFirebaseError = false;
        logAnalyticsEvent('sync_upload', { total: totalPulls });

    } catch (e) {
        console.error("[Firebase] Upload error", e);
        syncStatus.set("error");
        if (!hasShownFirebaseError) {
            hasShownFirebaseError = true;
            addNotification("error", get(t)("settings.cloud.connectionFailed"));
        }
    }
}

