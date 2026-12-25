import { writable, derived, get } from "svelte/store";
import { browser } from "$app/environment";
import {
    mergePulls,
    mergePullsWithReport,
    isWeaponBanner,
    calculatePity,
    calculateBannerStats,
    validateAccountConsistency,
    findLCSMatches,
    canonicalizeName
} from "$lib/utils/importUtils";
import { accountStore } from "./accounts";
import { uploadLocalData, user } from "$lib/stores/cloudStore";
import {
    readAccountPullData,
    writeAccountPullData,
    readAccountManualPullData,
    writeAccountManualPullData,
    removeAccountManualPullData
} from "$lib/utils/pullStorage";

export interface PullIndex {
    byExact: Map<string, Set<number>>;
    byLowerName: Map<string, Set<number>>;
    isEmpty: boolean;
}

export interface SmartImportReport {
    status: string;
    addedCount: Record<string, number>;
    totalAdded: number;
}

const defaultData: Record<string, { pulls: any[]; stats: Record<string, any> }> = {
    "standard": { pulls: [], stats: {} },
    "special": { pulls: [], stats: {} },
    "new-player": { pulls: [], stats: {} },
    "joint": { pulls: [], stats: {} },
    "rerun": { pulls: [], stats: {} }
};

function createPullStore() {
    const { subscribe, set, update } = writable<Record<string, any>>(JSON.parse(JSON.stringify(defaultData)));
    const manualStore = writable<Record<string, { pulls: any[] }>>({});

    let currentAccountId: string | null = null;
    let currentServerId = "3";
    let importedData: Record<string, any> = JSON.parse(JSON.stringify(defaultData));
    let manualData: Record<string, { pulls: any[] }> = {};

    const resetStore = () => {
        importedData = JSON.parse(JSON.stringify(defaultData));
        manualData = {};
        manualStore.set({});
        set(JSON.parse(JSON.stringify(defaultData)));
    };

    const migrateLegacyRerunPulls = (data: Record<string, any>): boolean => {
        if (!data || typeof data !== "object") return false;

        let modified = false;

        if (data.special && Array.isArray(data.special.pulls)) {
            const charRerunPullsToMove: any[] = [];
            const weaponRerunPullsToMove: any[] = [];
            const remainingSpecialPulls: any[] = [];

            for (const p of data.special.pulls) {
                const rawPool = String(p.rawPoolId || "").toLowerCase();
                const bannerId = String(p.bannerId || "").toLowerCase();
                const isWeapon = p.type === "weapon" || isWeaponBanner(p.rawPoolId) || isWeaponBanner(p.bannerId);

                const isRerunPull =
                    rawPool === "special_1_5_2" ||
                    rawPool === "rerun_chr_yvonne" ||
                    rawPool === "rerun_wpn_yvonne" ||
                    rawPool === "weponbox_1_5_2" ||
                    rawPool.includes("rerun") ||
                    bannerId === "special_1_5_2" ||
                    bannerId === "rerun_chr_yvonne" ||
                    bannerId === "rerun_wpn_yvonne" ||
                    bannerId === "weponbox_1_5_2" ||
                    bannerId.includes("rerun");

                if (isRerunPull) {
                    if (isWeapon) {
                        p.bannerId = "rerun_wpn_yvonne";
                        weaponRerunPullsToMove.push(p);
                    } else {
                        p.bannerId = "rerun";
                        charRerunPullsToMove.push(p);
                    }
                    modified = true;
                } else {
                    remainingSpecialPulls.push(p);
                }
            }

            if (charRerunPullsToMove.length > 0 || weaponRerunPullsToMove.length > 0) {
                data.special.pulls = remainingSpecialPulls;
            }

            if (charRerunPullsToMove.length > 0) {
                if (!data.rerun) data.rerun = { pulls: [], stats: {} };
                data.rerun.pulls = mergePulls(data.rerun.pulls || [], charRerunPullsToMove);
            }

            if (weaponRerunPullsToMove.length > 0) {
                if (!data["rerun_wpn_yvonne"]) data["rerun_wpn_yvonne"] = { pulls: [], stats: {} };
                data["rerun_wpn_yvonne"].pulls = mergePulls(data["rerun_wpn_yvonne"].pulls || [], weaponRerunPullsToMove);
            }
        }

        if (data.rerun && Array.isArray(data.rerun.pulls)) {
            const weaponsInRerun: any[] = [];
            const charsInRerun: any[] = [];

            for (const p of data.rerun.pulls) {
                const rawPool = String(p.rawPoolId || "").toLowerCase();
                const bannerId = String(p.bannerId || "").toLowerCase();
                const isWeapon = p.type === "weapon" || isWeaponBanner(rawPool) || isWeaponBanner(bannerId);

                if (isWeapon) {
                    p.bannerId = "rerun_wpn_yvonne";
                    weaponsInRerun.push(p);
                    modified = true;
                } else {
                    charsInRerun.push(p);
                }
            }

            if (weaponsInRerun.length > 0) {
                data.rerun.pulls = charsInRerun;
                if (!data["rerun_wpn_yvonne"]) data["rerun_wpn_yvonne"] = { pulls: [], stats: {} };
                data["rerun_wpn_yvonne"].pulls = mergePulls(data["rerun_wpn_yvonne"].pulls || [], weaponsInRerun);
            }
        }

        if (data["special_1_5_2"] && Array.isArray(data["special_1_5_2"].pulls)) {
            const charPullsToMove = data["special_1_5_2"].pulls.map((p: any) => ({
                ...p,
                bannerId: "rerun"
            }));
            if (!data.rerun) data.rerun = { pulls: [], stats: {} };
            data.rerun.pulls = mergePulls(data.rerun.pulls || [], charPullsToMove);
            delete data["special_1_5_2"];
            modified = true;
        }

        if (data["weponbox_1_5_2"] && Array.isArray(data["weponbox_1_5_2"].pulls)) {
            const weaponPullsToMove = data["weponbox_1_5_2"].pulls.map((p: any) => ({
                ...p,
                bannerId: "rerun_wpn_yvonne",
                rawPoolId: p.rawPoolId === "weponbox_1_5_2" ? "rerun_wpn_yvonne" : p.rawPoolId
            }));

            if (!data["rerun_wpn_yvonne"]) data["rerun_wpn_yvonne"] = { pulls: [], stats: {} };
            data["rerun_wpn_yvonne"].pulls = mergePulls(data["rerun_wpn_yvonne"].pulls || [], weaponPullsToMove);
            delete data["weponbox_1_5_2"];
            modified = true;
        }

        return modified;
    };

    const restoreDatesAndStats = (data: Record<string, any>, serverId?: string) => {
        if (!data || typeof data !== "object") return;

        migrateLegacyRerunPulls(data);

        Object.keys(data).forEach((key) => {
            if (data[key] && Array.isArray(data[key].pulls)) {
                data[key].pulls = data[key].pulls.filter((p: any) => {
                    if (!p || !p.name || p.name === "undefined" || p.name === "null") return false;
                    if (!p.time) return false;
                    const d = new Date(p.time);
                    if (Number.isNaN(d.getTime()) || d.getFullYear() < 2000) return false;
                    return true;
                });

                data[key].pulls.forEach((p: any) => {
                    p.time = new Date(p.time);
                    p.name = canonicalizeName(p.name);
                });

                data[key].pulls = mergePulls(data[key].pulls, []);

                if (serverId) {
                    data[key].pulls = calculatePity(data[key].pulls, key, serverId);
                }

                data[key].stats = calculateBannerStats(data[key].pulls, key, serverId);
            }
        });
    };

    const sanitizeManualData = (data: Record<string, any> | null | undefined): Record<string, { pulls: any[] }> => {
        const clean: Record<string, { pulls: any[] }> = {};
        if (!data || typeof data !== "object") return clean;

        Object.entries(data).forEach(([key, value]) => {
            if (!value || !Array.isArray(value.pulls)) return;
            const validPulls = value.pulls
                .filter((p: any) => {
                    if (!p || !p.name || p.name === "undefined" || p.name === "null") return false;
                    if (!p.time) return false;
                    const d = new Date(p.time);
                    return !Number.isNaN(d.getTime()) && d.getFullYear() >= 2000;
                })
                .map((p: any) => ({
                    ...p,
                    time: new Date(p.time),
                    name: canonicalizeName(p.name),
                    isManual: true
                }));

            if (validPulls.length > 0) {
                clean[key] = { pulls: mergePulls(validPulls, []) };
            }
        });

        return clean;
    };

    const buildCombinedData = (
        imported: Record<string, any>,
        manual: Record<string, { pulls: any[] }>,
        serverId?: string
    ): Record<string, any> => {
        const combined: Record<string, any> = JSON.parse(JSON.stringify(defaultData));
        const allKeys = new Set<string>([
            ...Object.keys(defaultData),
            ...Object.keys(imported || {}),
            ...Object.keys(manual || {})
        ]);

        allKeys.forEach((key) => {
            const impPulls = Array.isArray(imported?.[key]?.pulls)
                ? imported[key].pulls.map((p: any) => ({ ...p, time: new Date(p.time) }))
                : [];
            const manPulls = Array.isArray(manual?.[key]?.pulls)
                ? manual[key].pulls.map((p: any) => ({ ...p, time: new Date(p.time), isManual: true }))
                : [];

            const mergedPulls = mergePulls(impPulls, manPulls);
            const pullsWithPity = serverId ? calculatePity(mergedPulls, key, serverId) : mergedPulls;
            combined[key] = {
                pulls: pullsWithPity,
                stats: calculateBannerStats(pullsWithPity, key, serverId)
            };
        });

        return combined;
    };

    const saveDataToStorage = (id: string | null, data: Record<string, any>) => {
        if (browser && id) {
            try {
                writeAccountPullData(id, data);
            } catch (e) {
                console.error("Failed to save to localStorage:", e);
            }
        }
    };

    const saveManualToStorage = (id: string | null, data: Record<string, { pulls: any[] }>) => {
        if (browser && id) {
            try {
                const hasAny = Object.values(data).some((cat) => Array.isArray(cat?.pulls) && cat.pulls.length > 0);
                if (hasAny) {
                    writeAccountManualPullData(id, data);
                } else {
                    removeAccountManualPullData(id);
                }
            } catch (e) {
                console.error("Failed to save manual pulls to localStorage:", e);
            }
        }
    };

    const loadDataForAccount = (id: string, serverId = "3") => {
        if (!browser) return;

        currentAccountId = id;
        currentServerId = serverId;

        try {
            const parsed = readAccountPullData<Record<string, any>>(id);
            const parsedManual = readAccountManualPullData<Record<string, any>>(id);
            manualData = sanitizeManualData(parsedManual);
            manualStore.set(manualData);

            if (parsed) {
                const wasMigrated = migrateLegacyRerunPulls(parsed);

                restoreDatesAndStats(parsed, serverId);
                importedData = parsed;
                set(buildCombinedData(importedData, manualData, serverId));

                if (wasMigrated) {
                    saveDataToStorage(id, importedData);
                }
            } else {
                const legacyData = localStorage.getItem("ark_tracker_pulls");

                if (legacyData && id === "main") {
                    const parsedLegacy = JSON.parse(legacyData);

                    restoreDatesAndStats(parsedLegacy, serverId);
                    importedData = parsedLegacy;
                    set(buildCombinedData(importedData, manualData, serverId));

                    saveDataToStorage(id, importedData);
                    localStorage.removeItem("ark_tracker_pulls");
                } else {
                    importedData = JSON.parse(JSON.stringify(defaultData));
                    set(buildCombinedData(importedData, manualData, serverId));
                }
            }
        } catch (e) {
            console.error("Critical error loading account data:", e);
            resetStore();
        }
    };

    if (browser) {
        accountStore.selectedId.subscribe((id) => {
            if (id) {
                const allAccounts = get(accountStore.accounts);
                const currentAcc = allAccounts.find((a) => a.id === id);
                const sId = currentAcc?.serverId || "3";
                loadDataForAccount(id, sId);
            }
        });

        window.addEventListener("ark_tracker_clear_data", (e: Event) => {
            const ce = e as CustomEvent<{ id?: string }>;
            if (ce.detail && ce.detail.id === currentAccountId) {
                resetStore();
            }
        });
    }

    return {
        subscribe,
        set,
        update,
        manual: { subscribe: manualStore.subscribe },
        getManualData: (): Record<string, { pulls: any[] }> => manualData,
        saveManualPulls: (
            nextManualData: Record<string, { pulls: any[] }>,
            serverId?: string
        ): void => {
            if (!browser) return;
            const resolvedServerId = serverId || currentServerId || "3";
            manualData = sanitizeManualData(nextManualData);
            manualStore.set(manualData);
            saveManualToStorage(currentAccountId, manualData);
            set(buildCombinedData(importedData, manualData, resolvedServerId));
            localStorage.setItem("ark_last_sync", Date.now().toString());
            if (get(user)) {
                uploadLocalData();
            }
        },
        importManualPulls: (
            newPulls: any[],
            serverId?: string
        ): SmartImportReport => {
            const report: SmartImportReport = {
                status: "up_to_date",
                addedCount: {},
                totalAdded: 0
            };
            if (!browser || !Array.isArray(newPulls) || newPulls.length === 0) {
                return report;
            }
            const resolvedServerId = serverId || currentServerId || "3";
            const nextManual: Record<string, { pulls: any[] }> = sanitizeManualData(manualData);

            const incomingByBanner: Record<string, any[]> = {};
            newPulls.forEach((p: any) => {
                const bid = p.bannerId || "standard";
                const isKnownKey = nextManual[bid]
                    || bid === "standard"
                    || bid === "special"
                    || bid === "new-player"
                    || bid === "joint"
                    || bid === "rerun";
                const targetKey = (isKnownKey || isWeaponBanner(bid)) ? bid : "standard";
                if (!incomingByBanner[targetKey]) incomingByBanner[targetKey] = [];
                incomingByBanner[targetKey].push({
                    ...p,
                    bannerId: targetKey,
                    name: canonicalizeName(p.name),
                    isManual: true
                });
            });

            Object.entries(incomingByBanner).forEach(([targetKey, incomeList]) => {
                const oldList = nextManual[targetKey]?.pulls || [];
                const { merged, addedCount } = mergePullsWithReport(oldList, incomeList);
                if (addedCount > 0) {
                    nextManual[targetKey] = { pulls: merged.map((p: any) => ({ ...p, isManual: true })) };
                    report.addedCount[targetKey] = (report.addedCount[targetKey] || 0) + addedCount;
                    report.totalAdded += addedCount;
                }
            });

            if (report.totalAdded > 0) {
                report.status = "updated";
                manualData = sanitizeManualData(nextManual);
                manualStore.set(manualData);
                saveManualToStorage(currentAccountId, manualData);
                set(buildCombinedData(importedData, manualData, resolvedServerId));
                localStorage.setItem("ark_last_sync", Date.now().toString());
                if (get(user)) {
                    uploadLocalData();
                }
            }

            return report;
        },
        smartImport: async (
            newPulls: any[],
            serverId = "3",
            commit = true,
            isRecoveryEnabled = false
        ): Promise<SmartImportReport | undefined> => {
            if (!browser) return undefined;

            const cleanIncoming = (newPulls || []).map((p: any) => ({
                ...p,
                name: canonicalizeName(p.name)
            }));

            return new Promise<SmartImportReport>((resolve, reject) => {
                update((currentData) => {
                    try {
                        const newData: Record<string, any> = JSON.parse(JSON.stringify(importedData));

                        restoreDatesAndStats(newData, serverId);

                        const report: SmartImportReport = {
                            status: "up_to_date",
                            addedCount: {},
                            totalAdded: 0
                        };

                        const allCurrentPulls: any[] = [];

                        Object.values(newData).forEach((val: any) => {
                            if (val && Array.isArray(val.pulls)) {
                                allCurrentPulls.push(...val.pulls);
                            }
                        });

                        if (allCurrentPulls.length > 0) {
                            validateAccountConsistency(allCurrentPulls, cleanIncoming, isRecoveryEnabled);
                        }

                        const incomingByBanner: Record<string, any[]> = {};

                        cleanIncoming.forEach((p: any) => {
                            const bid = p.bannerId || "standard";
                            if (!incomingByBanner[bid]) incomingByBanner[bid] = [];
                            incomingByBanner[bid].push(p);
                        });

                        let hasUpdates = false;

                        Object.keys(incomingByBanner).forEach((bannerId) => {
                            let targetKey = bannerId;

                            const isKnownKey = newData[bannerId]
                                || bannerId === "standard"
                                || bannerId === "special"
                                || bannerId === "new-player"
                                || bannerId === "joint"
                                || bannerId === "rerun";
                            const isWeaponKey = isWeaponBanner(bannerId);

                            if (!isKnownKey && !isWeaponKey) {
                                targetKey = "standard";
                            }

                            if (!newData[targetKey]) {
                                newData[targetKey] = { pulls: [], stats: {} };
                            }

                            const oldList = newData[targetKey].pulls;
                            const incomeList = incomingByBanner[bannerId];
                            const hasLegacyPulls = Array.isArray(oldList) && oldList.some((p: any) => !p.seqId || String(p.id || "").startsWith("import_"));
                            let hasLegacyUpgraded = false;

                            if (hasLegacyPulls) {
                                const matches = findLCSMatches(oldList, incomeList);

                                matches.forEach((m: any) => {
                                    const oldP = m.oldPull;
                                    const newP = m.newPull;

                                    const isOldLegacy = !oldP.seqId || String(oldP.id || "").startsWith("import_");
                                    if (!isOldLegacy) return;

                                    oldP.id = newP.id;
                                    oldP.time = newP.time;
                                    oldP.seqId = newP.seqId;
                                    oldP.rawPoolId = newP.rawPoolId;
                                    oldP.isNew = newP.isNew;
                                    oldP.isFree = newP.isFree;
                                    oldP.type = newP.type;
                                    hasLegacyUpgraded = true;
                                });
                            }

                            const {
                                merged: mergedList,
                                addedCount,
                                hasEnriched
                            } = mergePullsWithReport(oldList, incomeList);

                            if (addedCount > 0 || hasEnriched || isRecoveryEnabled || hasLegacyUpgraded) {
                                const pullsWithPity = calculatePity(mergedList, targetKey, serverId);

                                newData[targetKey].pulls = pullsWithPity;
                                newData[targetKey].stats = calculateBannerStats(pullsWithPity, targetKey, serverId);

                                report.addedCount[targetKey] = (report.addedCount[targetKey] || 0) + addedCount;
                                report.totalAdded += addedCount;
                                hasUpdates = true;
                            }
                        });

                        if (hasUpdates) {
                            report.status = "updated";

                            if (commit) {
                                importedData = newData;
                                saveDataToStorage(currentAccountId, importedData);
                                if (browser) {
                                    localStorage.setItem("ark_last_sync", Date.now().toString());
                                }

                                if (get(user)) {
                                    uploadLocalData();
                                }

                                resolve(report);
                                return buildCombinedData(importedData, manualData, serverId);
                            } else {
                                resolve(report);
                                return currentData;
                            }
                        } else {
                            resolve(report);
                            return currentData;
                        }
                    } catch (error) {
                        console.error("Smart Import Error:", error);
                        reject(error);
                        return currentData;
                    }
                });
            });
        }
    };
}

export const pullData = createPullStore();

export const pullIndex = derived(pullData, ($pullData): PullIndex => {
    const byExact = new Map<string, Set<number>>();
    const byLowerName = new Map<string, Set<number>>();
    let isEmpty = true;
    let idx = 0;

    if ($pullData && typeof $pullData === "object") {
        for (const key in $pullData) {
            const pulls = $pullData[key]?.pulls;
            if (!Array.isArray(pulls) || pulls.length === 0) continue;
            isEmpty = false;
            for (let i = 0; i < pulls.length; i++) {
                const p = pulls[i];
                const pullIdx = idx++;
                if (p.id) {
                    let set = byExact.get(p.id);
                    if (!set) { set = new Set(); byExact.set(p.id, set); }
                    set.add(pullIdx);
                }
                if (p.itemId) {
                    let set = byExact.get(p.itemId);
                    if (!set) { set = new Set(); byExact.set(p.itemId, set); }
                    set.add(pullIdx);
                }
                if (p.name) {
                    let set = byExact.get(p.name);
                    if (!set) { set = new Set(); byExact.set(p.name, set); }
                    set.add(pullIdx);

                    const lower = p.name.toLowerCase();
                    let lcSet = byLowerName.get(lower);
                    if (!lcSet) { lcSet = new Set(); byLowerName.set(lower, lcSet); }
                    lcSet.add(pullIdx);
                }
            }
        }
    }

    return { byExact, byLowerName, isEmpty };
});

export function getPullCount(index: PullIndex | null | undefined, id?: string | null, name?: string | null): number {
    if (!index || index.isEmpty) return 0;
    const s1 = id ? index.byExact.get(id) : undefined;
    const s2 = name ? index.byLowerName.get(name.toLowerCase()) : undefined;
    if (!s1 && !s2) return 0;
    if (s1 && !s2) return s1.size;
    if (!s1 && s2) return s2.size;
    let count = s1!.size;
    for (const v of s2!) {
        if (!s1!.has(v)) count++;
    }
    return count;
}
