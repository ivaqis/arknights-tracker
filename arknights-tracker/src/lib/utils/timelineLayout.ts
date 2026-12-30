const MAX_BACK_TO_BACK_GAP_MS = 2 * 60 * 60 * 1000;
const MIN_VISUAL_DURATION_MS = 12 * 60 * 60 * 1000;
const DEFAULT_DURATION_MS = 24 * 60 * 60 * 1000;

export interface TimelineLayoutItem {
    readonly id?: string;
    readonly type?: string | null;
    readonly originalType?: string | null;
    readonly isWeapon?: boolean;
    readonly isPermanent?: boolean;
    readonly featured6?: readonly string[];
    readonly realStartTime: Date | null;
    readonly realEndTime: Date | null;
}

interface BandClassification {
    band: number;
    priority: number;
    subtype: string;
}

interface PlacedSegment {
    startMs: number;
    endMs: number;
    rawEndMs: number;
    subtype: string;
}

export function classifyTimelineItem(item: TimelineLayoutItem): BandClassification {
    const type = String(item.type || "").toLowerCase();
    const origType = String(item.originalType || "").toLowerCase();
    const id = String(item.id || "").toLowerCase();

    if (type === "web" || origType === "web") {
        return { band: 0, priority: 0, subtype: "web" };
    }

    if (type === "signin" || origType === "signin") {
        return { band: 0, priority: 1, subtype: "signIn" };
    }

    if (type === "protopass" || origType === "protopass") {
        return { band: 5, priority: 0, subtype: "protoPass" };
    }

    const isWeapon =
        type === "weapon" ||
        type === "weapon_rerun" ||
        type === "weap-special" ||
        type === "weap-standard" ||
        type === "weap-rerun" ||
        origType === "weapon" ||
        origType === "weapon_rerun" ||
        origType === "weap-special" ||
        origType === "weap-standard" ||
        origType === "weap-rerun" ||
        id.includes("weap") ||
        id.includes("wepon") ||
        id.includes("wpn") ||
        item.isWeapon === true;

    if (isWeapon) {
        const isRerun =
            type.includes("rerun") ||
            origType.includes("rerun") ||
            id.includes("rerun");
        return isRerun
            ? { band: 4, priority: 0, subtype: "weapon_rerun" }
            : { band: 3, priority: 0, subtype: "weapon" };
    }

    const isCharBanner =
        type === "banner" ||
        type === "special" ||
        type === "rerun" ||
        type === "joint" ||
        type === "standard" ||
        type === "new-player" ||
        type === "headhunting" ||
        origType === "special" ||
        origType === "rerun" ||
        origType === "joint" ||
        origType === "standard" ||
        origType === "new-player" ||
        origType === "headhunting" ||
        Boolean(item.featured6 && item.featured6.length > 0);

    if (isCharBanner) {
        const isRerun =
            type === "rerun" || origType === "rerun" || id.includes("rerun");
        const isJoint =
            type === "joint" || origType === "joint" || id.includes("joint");
        if (isRerun || isJoint) {
            return {
                band: 2,
                priority: isRerun ? 0 : 1,
                subtype: isRerun ? "rerun" : "joint",
            };
        }
        return { band: 1, priority: 0, subtype: "special" };
    }

    const isPermanent =
        type === "ingamepermanent" ||
        origType === "ingamepermanent" ||
        Boolean(item.isPermanent);
    const isMail = type === "mailevent" || origType === "mailevent";

    if (isPermanent) {
        return { band: 0, priority: 3, subtype: "inGamePermanent" };
    }
    if (isMail) {
        return { band: 0, priority: 4, subtype: "mailEvent" };
    }
    return { band: 0, priority: 2, subtype: "inGame" };
}

function fitsInLane(lane: readonly PlacedSegment[], startMs: number, endMs: number): boolean {
    for (const seg of lane) {
        if (startMs < seg.endMs && seg.startMs < endMs) {
            return false;
        }
    }
    return true;
}

function findBackToBackMatch(
    lane: readonly PlacedSegment[],
    startMs: number,
    rawEndMs: number,
    subtype: string,
): { any: boolean; sameSubtype: boolean } {
    let any = false;
    let sameSubtype = false;
    for (const seg of lane) {
        const gapAfter = startMs - seg.rawEndMs;
        const gapBefore = seg.startMs - rawEndMs;
        const touches =
            (gapAfter >= 0 && gapAfter <= MAX_BACK_TO_BACK_GAP_MS) ||
            (gapBefore >= 0 && gapBefore <= MAX_BACK_TO_BACK_GAP_MS);
        if (touches) {
            any = true;
            if (seg.subtype === subtype) {
                sameSubtype = true;
            }
        }
    }
    return { any, sameSubtype };
}

export function assignTimelineLayers<T extends TimelineLayoutItem>(
    items: readonly T[],
): Array<T & { layer: number }> {
    if (items.length === 0) return [];

    const byBand = new Map<
        number,
        Array<{
            item: T;
            startMs: number;
            endMs: number;
            rawEndMs: number;
            priority: number;
            subtype: string;
        }>
    >();

    for (const item of items) {
        const startMs = item.realStartTime ? item.realStartTime.getTime() : 0;
        const rawEndMs = item.realEndTime
            ? item.realEndTime.getTime()
            : startMs + DEFAULT_DURATION_MS;
        const endMs = Math.max(rawEndMs, startMs + MIN_VISUAL_DURATION_MS);
        const { band, priority, subtype } = classifyTimelineItem(item);

        let group = byBand.get(band);
        if (!group) {
            group = [];
            byBand.set(band, group);
        }
        group.push({ item, startMs, endMs, rawEndMs, priority, subtype });
    }

    const sortedBands = Array.from(byBand.keys()).sort((a, b) => a - b);
    const assignedLayers = new Map<T, number>();
    let layerOffset = 0;

    for (const band of sortedBands) {
        const entries = byBand.get(band)!;
        entries.sort((a, b) => {
            if (a.priority !== b.priority) return a.priority - b.priority;
            if (a.startMs !== b.startMs) return a.startMs - b.startMs;
            if (a.endMs !== b.endMs) return b.endMs - a.endMs;
            return String(a.item.id || "").localeCompare(String(b.item.id || ""));
        });

        const lanes: PlacedSegment[][] = [];

        for (const entry of entries) {
            const freeIndices: number[] = [];
            for (let i = 0; i < lanes.length; i++) {
                if (fitsInLane(lanes[i], entry.startMs, entry.endMs)) {
                    freeIndices.push(i);
                }
            }

            let chosen: number | undefined;
            if (freeIndices.length > 0) {
                chosen =
                    freeIndices.find(
                        (i) =>
                            findBackToBackMatch(
                                lanes[i],
                                entry.startMs,
                                entry.rawEndMs,
                                entry.subtype,
                            ).sameSubtype,
                    ) ??
                    freeIndices[0];
            }

            const segment: PlacedSegment = {
                startMs: entry.startMs,
                endMs: entry.endMs,
                rawEndMs: entry.rawEndMs,
                subtype: entry.subtype,
            };

            if (chosen === undefined) {
                chosen = lanes.length;
                lanes.push([segment]);
            } else {
                lanes[chosen].push(segment);
            }

            assignedLayers.set(entry.item, layerOffset + chosen);
        }

        layerOffset += lanes.length;
    }

    return items.map((item) => ({
        ...item,
        layer: assignedLayers.get(item) ?? 0,
    }));
}
