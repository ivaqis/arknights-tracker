import { banners, type BannerData } from "$lib/data/banners";
import { bannersGameData } from "$lib/data/bannersGameData";
import { characters } from "$lib/data/characters";
import { weapons } from "$lib/data/weapons";
import { PullDateHelper } from "$lib/classes/pulls/PullDateHelper";
import { PullNameCanonicalizer } from "$lib/classes/pulls/PullNameCanonicalizer";
import type { PullRecord } from "$lib/classes/pulls/PullTypes";

export interface ManualDraftPull {
    uid: string;
    id: string;
    bannerId: string;
    itemId: string;
    name: string;
    rarity: number;
    type: "character" | "weapon";
    manualDate: string;
    existingTimeMs?: number;
}

export interface ManualBannerDiff {
    bannerId: string;
    added: number;
    removed: number;
    modified: boolean;
}

export interface ManualDraftDiffSummary {
    hasChanges: boolean;
    hasMissingDates: boolean;
    outOfRangeDatesCount: number;
    bannerChanges: ManualBannerDiff[];
}

export function isWeaponBannerData(banner: BannerData | null | undefined): boolean {
    if (!banner) return false;
    return banner.type === "weapon" || banner.type === "weapon_rerun" || banner.type === "weap-rerun";
}

const bannerGameDataById = new Map(bannersGameData.map((b) => [b.id, b]));

export function getAllowedGameIdsForBanner(banner: BannerData | null | undefined): Set<string> | null {
    if (!banner) return null;
    const gameData = bannerGameDataById.get(banner.id)
        || (banner.gameId ? bannerGameDataById.get(banner.gameId) : undefined);

    if (gameData && Array.isArray(gameData.allowed) && gameData.allowed.length > 0) {
        return new Set(gameData.allowed.map((entry) => entry.itemId));
    }

    if (banner.type === "special") {
        const standardPool = bannerGameDataById.get("standard")?.allowed || [];
        const allowed = new Set<string>(standardPool.map((entry) => entry.itemId));

        const specialBanners = banners
            .filter((b) => b.type === "special")
            .sort((a, b) => (new Date(a.startTime.replace(" ", "T")).getTime() || 0) - (new Date(b.startTime.replace(" ", "T")).getTime() || 0));

        const idx = specialBanners.findIndex((b) => b.id === banner.id);
        const relatedBanners = idx >= 0
            ? specialBanners.slice(Math.max(0, idx - 2), idx + 1)
            : [banner];

        relatedBanners.forEach((b) => {
            (b.featured6 || []).forEach((charId) => {
                const gid = characters[charId]?.gameId;
                if (gid) allowed.add(gid);
            });
            (b.featured5 || []).forEach((charId) => {
                const gid = characters[charId]?.gameId;
                if (gid) allowed.add(gid);
            });
        });

        return allowed.size > 0 ? allowed : null;
    }

    return null;
}

export function getStoreKeyForBanner(banner: BannerData): string {
    if (isWeaponBannerData(banner)) return banner.id;
    if (banner.type === "standard") return "standard";
    if (banner.type === "new-player") return "new-player";
    if (banner.type === "rerun") return "rerun";
    if (banner.type === "joint") return "joint";
    return "special";
}

export function formatLocalDateTimeInput(date: Date): string {
    if (Number.isNaN(date.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function parseLocalDateTimeInput(value: string): Date | null {
    if (!value || !value.trim()) return null;
    const trimmed = value.trim();

    const dmy = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed);
    if (dmy) {
        const [, dd, mm, yyyy, hh = "0", min = "0", ss = "0"] = dmy;
        const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(min), Number(ss));
        return Number.isNaN(d.getTime()) || d.getFullYear() < 2000 ? null : d;
    }

    const d = new Date(trimmed);
    if (Number.isNaN(d.getTime()) || d.getFullYear() < 2000) return null;
    return d;
}

export interface DateMaskConfig {
    order: Array<"day" | "month" | "year">;
    dateSep: string;
    template: string;
}

export function getDateMaskConfig(locale: string): DateMaskConfig {
    const fallbackOrder: Array<"day" | "month" | "year"> = ["day", "month", "year"];
    let order: Array<"day" | "month" | "year"> = [];
    let dateSep = ".";

    try {
        const parts = new Intl.DateTimeFormat(locale, {
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(new Date(2026, 0, 22));

        let foundSep = false;
        for (const part of parts) {
            if (part.type === "day" || part.type === "month" || part.type === "year") {
                if (!order.includes(part.type)) order.push(part.type);
            } else if (part.type === "literal" && !foundSep && order.length === 1) {
                const trimmed = part.value.trim();
                if (trimmed === "." || trimmed === "/" || trimmed === "-") {
                    dateSep = trimmed;
                    foundSep = true;
                }
            }
        }
    } catch {
        order = fallbackOrder;
    }

    if (order.length !== 3) {
        order = fallbackOrder;
        dateSep = ".";
    }

    const tokenMap = { day: "dd", month: "mm", year: "yyyy" };
    const datePart = order.map((k) => tokenMap[k]).join(dateSep);
    return {
        order,
        dateSep,
        template: `${datePart} hh:mm:ss`
    };
}

export function formatDigitsWithMask(rawDigits: string, config: DateMaskConfig): string {
    const digits = rawDigits.replace(/\D/g, "").slice(0, 14);
    if (!digits) return "";

    let out = "";
    let dIdx = 0;
    for (let i = 0; i < config.template.length && dIdx < digits.length; i++) {
        const ch = config.template[i];
        if (/[dmyhs]/.test(ch)) {
            out += digits[dIdx++];
        } else {
            out += ch;
        }
    }
    return out;
}

export function formatIsoToMaskedDisplay(isoDate: string, config: DateMaskConfig): string {
    if (!isoDate) return "";
    const parsed = parseLocalDateTimeInput(isoDate);
    if (!parsed) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    const values = {
        day: pad(parsed.getDate()),
        month: pad(parsed.getMonth() + 1),
        year: String(parsed.getFullYear()).padStart(4, "0")
    };
    const dateDigits = config.order.map((k) => values[k]).join("");
    const timeDigits = `${pad(parsed.getHours())}${pad(parsed.getMinutes())}${pad(parsed.getSeconds())}`;
    return formatDigitsWithMask(dateDigits + timeDigits, config);
}

export function parseMaskedDigitsToIso(rawDigits: string, config: DateMaskConfig): string | null {
    const digits = rawDigits.replace(/\D/g, "");
    if (digits.length < 8) return null;

    let cursor = 0;
    const dateParts: Record<"day" | "month" | "year", number> = { day: 1, month: 1, year: 2000 };
    for (const part of config.order) {
        const len = part === "year" ? 4 : 2;
        dateParts[part] = Number(digits.slice(cursor, cursor + len));
        cursor += len;
    }

    const timeDigits = digits.slice(8, 14).padEnd(6, "0");
    const hour = Number(timeDigits.slice(0, 2));
    const min = Number(timeDigits.slice(2, 4));
    const sec = Number(timeDigits.slice(4, 6));

    if (
        dateParts.year < 1900 ||
        dateParts.month < 1 || dateParts.month > 12 ||
        dateParts.day < 1 || dateParts.day > 31 ||
        hour > 23 || min > 59 || sec > 59
    ) {
        return null;
    }

    const d = new Date(dateParts.year, dateParts.month - 1, dateParts.day, hour, min, sec);
    if (
        Number.isNaN(d.getTime()) ||
        d.getFullYear() !== dateParts.year ||
        d.getMonth() !== dateParts.month - 1 ||
        d.getDate() !== dateParts.day
    ) {
        return null;
    }

    return formatLocalDateTimeInput(d);
}

export function formatManualDateDisplay(manualDate: string, locale: string): string {
    if (!manualDate) return "";
    const config = getDateMaskConfig(locale);
    return formatIsoToMaskedDisplay(manualDate, config) || manualDate;
}

export function resolveItemMeta(
    name: string,
    preferWeapon: boolean
): { itemId: string; name: string; rarity: number; type: "character" | "weapon" } {
    const canonical = PullNameCanonicalizer.canonicalize(name);
    const norm = canonical.toLowerCase().replace(/[^a-z0-9]/g, "");

    const findChar = () =>
        Object.values(characters).find(
            (c) =>
                c.name.toLowerCase() === canonical.toLowerCase() ||
                c.id.toLowerCase() === norm ||
                c.name.toLowerCase().replace(/[^a-z0-9]/g, "") === norm
        );

    const findWeapon = () =>
        Object.values(weapons).find(
            (w) =>
                w.name.toLowerCase() === canonical.toLowerCase() ||
                w.id.toLowerCase() === norm ||
                w.name.toLowerCase().replace(/[^a-z0-9]/g, "") === norm
        );

    if (preferWeapon) {
        const w = findWeapon();
        if (w) return { itemId: w.id, name: w.name, rarity: w.rarity, type: "weapon" };
        const c = findChar();
        if (c) return { itemId: c.id, name: c.name, rarity: c.rarity, type: "character" };
    } else {
        const c = findChar();
        if (c) return { itemId: c.id, name: c.name, rarity: c.rarity, type: "character" };
        const w = findWeapon();
        if (w) return { itemId: w.id, name: w.name, rarity: w.rarity, type: "weapon" };
    }

    return {
        itemId: norm || canonical,
        name: canonical,
        rarity: 4,
        type: preferWeapon ? "weapon" : "character"
    };
}

export function resolveBannerIdForManualPull(
    pull: PullRecord,
    storeKey: string,
    serverId?: string | null
): string {
    if (pull.rawPoolId) {
        const exact = banners.find((b) => b.id === pull.rawPoolId);
        if (exact) return exact.id;
    }
    const byStoreKey = banners.find((b) => b.id === storeKey);
    if (byStoreKey) return byStoreKey.id;

    if (pull.time) {
        const byTime = PullDateHelper.findBannerConfigByTime(pull.time, storeKey, serverId);
        if (byTime) return byTime.id;
    }

    const fallback = banners.find((b) => getStoreKeyForBanner(b) === storeKey);
    return fallback ? fallback.id : banners[0].id;
}

export function loadDraftsFromManualStorage(
    manualData: Record<string, { pulls: PullRecord[] }> | null | undefined,
    serverId?: string | null
): Record<string, ManualDraftPull[]> {
    const byBanner: Record<string, ManualDraftPull[]> = {};
    if (!manualData || typeof manualData !== "object") return byBanner;

    Object.entries(manualData).forEach(([storeKey, bucket]) => {
        if (!bucket || !Array.isArray(bucket.pulls)) return;
        bucket.pulls.forEach((p, idx) => {
            const bannerId = resolveBannerIdForManualPull(p, storeKey, serverId);
            const banner = banners.find((b) => b.id === bannerId);
            const preferWeapon = isWeaponBannerData(banner) || p.type === "weapon";
            const meta = resolveItemMeta(p.name, preferWeapon);
            const timeObj = new Date(p.time);
            const timeMs = Number.isNaN(timeObj.getTime()) ? Date.now() : timeObj.getTime();
            const uid = p.id || `manual_${bannerId}_${timeMs}_${idx}`;

            if (!byBanner[bannerId]) byBanner[bannerId] = [];
            byBanner[bannerId].push({
                uid,
                id: p.id || uid,
                bannerId,
                itemId: meta.itemId,
                name: meta.name,
                rarity: p.rarity || meta.rarity,
                type: meta.type,
                manualDate: p.hasAutoDate ? "" : formatLocalDateTimeInput(timeObj),
                existingTimeMs: timeMs
            });
        });
    });

    Object.keys(byBanner).forEach((bannerId) => {
        byBanner[bannerId].sort((a, b) => (b.existingTimeMs || 0) - (a.existingTimeMs || 0));
    });

    return byBanner;
}

export function computeDraftRowMetrics(
    draftsNewestFirst: ManualDraftPull[],
    bannerType?: string
): Array<{ pullNumber: number; pity: number; isFree: boolean }> {
    const total = draftsNewestFirst.length;
    const result: Array<{ pullNumber: number; pity: number; isFree: boolean }> = new Array(total);
    let pityCounter = 0;

    for (let i = total - 1; i >= 0; i--) {
        const chronologicalIndex = total - 1 - i;
        let isFree = false;
        if (bannerType === "special" || bannerType === "joint") {
            isFree = chronologicalIndex >= 30 && chronologicalIndex < 40;
        } else if (bannerType === "rerun") {
            isFree = (chronologicalIndex >= 30 && chronologicalIndex < 40)
                || (chronologicalIndex >= 60 && chronologicalIndex < 70)
                || (chronologicalIndex >= 90 && chronologicalIndex < 100);
        }

        if (!isFree) {
            pityCounter++;
        }

        const currentPity = isFree ? 1 : pityCounter;
        if (draftsNewestFirst[i].rarity === 6 && !isFree) {
            pityCounter = 0;
        }

        result[i] = {
            pullNumber: chronologicalIndex + 1,
            pity: currentPity,
            isFree
        };
    }

    return result;
}

export const MIN_MANUAL_PULL_YEAR = 2026;
export const MIN_MANUAL_PULL_DATE_MS = new Date(2026, 0, 22, 0, 0, 0).getTime();

export type ManualDateValidationStatus = "ok" | "invalid" | "past" | "future";

export function validateManualDateIso(
    manualDate: string,
    nowMs: number = Date.now()
): ManualDateValidationStatus {
    if (!manualDate || !manualDate.trim()) return "ok";
    const parsed = parseLocalDateTimeInput(manualDate);
    if (!parsed) return "invalid";
    if (parsed.getTime() < MIN_MANUAL_PULL_DATE_MS) return "past";
    if (parsed.getTime() > nowMs + 60_000) return "future";
    return "ok";
}

export function isManualDateOutOfBannerRange(
    manualDate: string,
    banner: BannerData | undefined,
    serverId?: string | null
): boolean {
    if (!manualDate || !banner) return false;
    const parsed = parseLocalDateTimeInput(manualDate);
    if (!parsed) return false;

    const { startStr, endStr } = PullDateHelper.getBannerDates(banner, serverId);
    const startDate = PullDateHelper.parseDateWithServer(startStr, serverId);
    const endDate = endStr ? PullDateHelper.parseDateWithServer(endStr, serverId) : null;

    const timeMs = parsed.getTime();
    if (startDate && timeMs < startDate.getTime()) return true;
    if (endDate && timeMs > endDate.getTime()) return true;
    return false;
}

export function computeManualDraftDiff(
    initialByBanner: Record<string, ManualDraftPull[]>,
    currentByBanner: Record<string, ManualDraftPull[]>,
    serverId?: string | null
): ManualDraftDiffSummary {
    const allBannerIds = new Set<string>([
        ...Object.keys(initialByBanner || {}),
        ...Object.keys(currentByBanner || {})
    ]);

    const bannerChanges: ManualBannerDiff[] = [];
    let hasChanges = false;
    let hasMissingDates = false;
    let outOfRangeDatesCount = 0;

    allBannerIds.forEach((bannerId) => {
        const initialList = initialByBanner[bannerId] || [];
        const currentList = currentByBanner[bannerId] || [];
        const banner = banners.find((b) => b.id === bannerId);

        const initialMap = new Map(initialList.map((item, idx) => [item.uid, { item, idx }]));
        const currentMap = new Map(currentList.map((item, idx) => [item.uid, { item, idx }]));

        let added = 0;
        let removed = 0;
        let modified = false;

        currentList.forEach((item, idx) => {
            if (!item.manualDate) {
                hasMissingDates = true;
            } else if (isManualDateOutOfBannerRange(item.manualDate, banner, serverId)) {
                outOfRangeDatesCount++;
            }
            const prev = initialMap.get(item.uid);
            if (!prev) {
                added++;
            } else if (
                prev.idx !== idx ||
                prev.item.itemId !== item.itemId ||
                prev.item.manualDate !== item.manualDate
            ) {
                modified = true;
            }
        });

        initialList.forEach((item) => {
            if (!currentMap.has(item.uid)) {
                removed++;
            }
        });

        if (added > 0 || removed > 0 || modified) {
            hasChanges = true;
            bannerChanges.push({ bannerId, added, removed, modified });
        }
    });

    return { hasChanges, hasMissingDates, outOfRangeDatesCount, bannerChanges };
}

export function resolveBannerAutoDateRange(banner: BannerData | undefined, serverId?: string | null): { startMs: number; endMs: number } {
    const now = Date.now();
    if (!banner) {
        return { startMs: now - 3600_000, endMs: now };
    }
    const { startStr, endStr } = PullDateHelper.getBannerDates(banner, serverId);
    const startDate = PullDateHelper.parseDateWithServer(startStr, serverId);
    const endDate = endStr ? PullDateHelper.parseDateWithServer(endStr, serverId) : null;

    const startMs = startDate ? startDate.getTime() : now - 3600_000;
    const rawEndMs = endDate ? endDate.getTime() : now;
    const endMs = Math.max(startMs + 60_000, Math.min(rawEndMs, Math.max(now, startMs + 60_000)));
    return { startMs, endMs };
}

export function buildManualStorageFromDrafts(
    currentByBanner: Record<string, ManualDraftPull[]>,
    serverId?: string | null
): Record<string, { pulls: PullRecord[] }> {
    const storage: Record<string, { pulls: PullRecord[] }> = {};

    Object.entries(currentByBanner).forEach(([bannerId, draftsNewestFirst]) => {
        if (!Array.isArray(draftsNewestFirst) || draftsNewestFirst.length === 0) return;

        const banner = banners.find((b) => b.id === bannerId);
        const storeKey = banner ? getStoreKeyForBanner(banner) : "standard";
        const { startMs, endMs } = resolveBannerAutoDateRange(banner, serverId);

        const chronological = [...draftsNewestFirst].reverse();
        const count = chronological.length;
        const stepMs = 2000;
        const isWeapon = isWeaponBannerData(banner);

        const baseAutoStart = Math.min(
            startMs + 3600_000,
            Math.max(startMs + stepMs, endMs - (count + 5) * stepMs)
        );

        const parsedManualTimes: Array<number | null> = chronological.map((draft) => {
            const parsed = parseLocalDateTimeInput(draft.manualDate);
            return parsed ? parsed.getTime() : null;
        });

        const resolvedTimes: number[] = new Array(count);
        let idx = 0;
        while (idx < count) {
            if (parsedManualTimes[idx] !== null) {
                resolvedTimes[idx] = parsedManualTimes[idx]!;
                idx++;
                continue;
            }

            const runStart = idx;
            while (idx < count && parsedManualTimes[idx] === null) {
                idx++;
            }
            const runEnd = idx - 1;
            const runLen = runEnd - runStart + 1;

            const prevMs = runStart > 0 ? resolvedTimes[runStart - 1] : null;
            const nextMs = idx < count ? parsedManualTimes[idx] : null;

            if (prevMs !== null && nextMs !== null && nextMs > prevMs) {
                const span = nextMs - prevMs;
                for (let k = 0; k < runLen; k++) {
                    const interpolated = prevMs + Math.floor((span * (k + 1)) / (runLen + 1));
                    resolvedTimes[runStart + k] = Math.max(prevMs + k + 1, Math.min(nextMs - (runLen - k), interpolated));
                }
            } else if (prevMs !== null) {
                for (let k = 0; k < runLen; k++) {
                    let t = prevMs + (k + 1) * stepMs;
                    if (t > endMs) t = endMs - (runLen - 1 - k) * stepMs;
                    resolvedTimes[runStart + k] = t;
                }
            } else if (nextMs !== null) {
                for (let k = 0; k < runLen; k++) {
                    const t = Math.max(startMs + k * stepMs, nextMs - (runLen - k) * stepMs);
                    resolvedTimes[runStart + k] = t;
                }
            } else {
                for (let k = 0; k < runLen; k++) {
                    let t = baseAutoStart + k * stepMs;
                    if (t > endMs) t = endMs - (runLen - 1 - k) * stepMs;
                    resolvedTimes[runStart + k] = t;
                }
            }
        }

        const resolvedRecords: PullRecord[] = chronological.map((draft, i) => {
            const hasAutoDate = parsedManualTimes[i] === null;
            const timeMs = resolvedTimes[i];

            return {
                id: draft.id || `manual_${bannerId}_${timeMs}_${i}`,
                time: new Date(timeMs),
                name: draft.name,
                rarity: draft.rarity,
                bannerId: storeKey,
                rawPoolId: bannerId,
                seqId: 0,
                type: draft.type,
                ...(isWeapon ? { isFree: false } : {}),
                isManual: true,
                hasAutoDate
            };
        });

        if (!storage[storeKey]) {
            storage[storeKey] = { pulls: [] };
        }
        storage[storeKey].pulls.push(...resolvedRecords);
    });

    return storage;
}
