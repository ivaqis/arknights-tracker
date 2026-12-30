import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

function parseServerDate(dateStr, offsetHours) {
    if (!dateStr) return null;
    if (dateStr.includes("Z") || dateStr.includes("+")) return new Date(dateStr);
    const sign = offsetHours >= 0 ? "+" : "-";
    const pad = (n) => String(Math.abs(n)).padStart(2, "0");
    return new Date(dateStr.replace(" ", "T") + `${sign}${pad(offsetHours)}:00`);
}

function compareVersions(a, b) {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
    }
    return 0;
}

export async function verifyTimelineLayout(vite) {
    const { assignTimelineLayers, classifyTimelineItem } = await vite.ssrLoadModule(
        "/src/lib/utils/timelineLayout.ts",
    );
    const { rawEvents } = await vite.ssrLoadModule("/src/lib/data/timeline.ts");
    const { banners } = await vite.ssrLoadModule("/src/lib/data/banners.ts");

    assert.deepEqual(assignTimelineLayers([]), []);

    const sampleOrder = assignTimelineLayers([
        { id: "pp", type: "protoPass", originalType: "protoPass", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "wpn", type: "banner", originalType: "weapon", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "wpn_rr", type: "banner", originalType: "weapon_rerun", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "chr", type: "banner", originalType: "special", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "chr_rr", type: "banner", originalType: "rerun", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "ig", type: "inGame", originalType: "inGame", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "si", type: "signIn", originalType: "signIn", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
        { id: "web", type: "web", originalType: "web", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-02-01T00:00:00Z") },
    ]);
    const layerById = Object.fromEntries(sampleOrder.map((e) => [e.id, e.layer]));
    assert.ok(layerById.web < layerById.si);
    assert.ok(layerById.si < layerById.ig);
    assert.ok(layerById.ig < layerById.chr);
    assert.ok(layerById.chr < layerById.chr_rr);
    assert.ok(layerById.chr_rr < layerById.wpn);
    assert.ok(layerById.wpn < layerById.wpn_rr);
    assert.ok(layerById.wpn_rr < layerById.pp);

    const shortOverlap = assignTimelineLayers([
        { id: "s1", type: "inGame", originalType: "inGame", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: new Date("2027-01-01T02:00:00Z") },
        { id: "s2", type: "inGame", originalType: "inGame", realStartTime: new Date("2027-01-01T04:00:00Z"), realEndTime: new Date("2027-01-01T06:00:00Z") },
    ]);
    assert.notEqual(shortOverlap[0].layer, shortOverlap[1].layer);

    const noEnd = assignTimelineLayers([
        { id: "n1", type: "inGame", originalType: "inGame", realStartTime: new Date("2027-01-01T00:00:00Z"), realEndTime: null },
        { id: "n2", type: "inGame", originalType: "inGame", realStartTime: new Date("2027-01-02T00:00:00Z"), realEndTime: null },
    ]);
    assert.equal(noEnd[0].layer, noEnd[1].layer);

    const versions = [
        ...new Set(
            [...rawEvents, ...banners]
                .map((x) => String(x.version))
                .filter((v) => v !== "undefined" && v !== "null"),
        ),
    ].sort(compareVersions);

    let checkedPairs = 0;
    let latestLayers = 0;

    for (const isAsia of [false, true]) {
        const offset = isAsia ? 8 : -5;
        for (let i = 1; i < versions.length; i++) {
            const active = [versions[i - 1], versions[i]];
            const extWeap = i >= 2 ? [versions[i - 2], ...active] : [...active];
            const filterByVersion = (item) => {
                if (!item.version) return true;
                const isWeap =
                    item.type === "weapon" ||
                    item.type === "weapon_rerun" ||
                    item.type === "weap-rerun" ||
                    (item.id && (item.id.includes("weap") || item.id.includes("wpn")));
                return (isWeap ? extWeap : active).includes(String(item.version));
            };

            const items = [
                ...rawEvents.filter(filterByVersion).map((e) => {
                    const startStr = isAsia && e.startTimeAsia ? e.startTimeAsia : e.startTime;
                    const endStr = isAsia && e.endTimeAsia ? e.endTimeAsia : e.endTime;
                    return {
                        ...e,
                        originalType: e.type,
                        type: e.type || "ingame",
                        realStartTime: parseServerDate(startStr, offset),
                        realEndTime: endStr ? parseServerDate(endStr, offset) : null,
                    };
                }),
                ...banners
                    .filter((b) => (isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime) !== null)
                    .filter(filterByVersion)
                    .map((b) => {
                        const startStr = isAsia && b.startTimeAsia ? b.startTimeAsia : b.startTime;
                        const endStr = isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime;
                        return {
                            ...b,
                            originalType: b.type,
                            type: "banner",
                            realStartTime: parseServerDate(startStr, offset),
                            realEndTime: endStr ? parseServerDate(endStr, offset) : null,
                        };
                    }),
            ];

            const laid = assignTimelineLayers(items);
            assert.equal(laid.length, items.length);

            const byLayer = new Map();
            const bandRange = new Map();
            for (const ev of laid) {
                assert.ok(Number.isInteger(ev.layer) && ev.layer >= 0);
                if (!byLayer.has(ev.layer)) byLayer.set(ev.layer, []);
                byLayer.get(ev.layer).push(ev);

                const { band } = classifyTimelineItem(ev);
                const r = bandRange.get(band) || { min: Infinity, max: -Infinity };
                if (ev.layer < r.min) r.min = ev.layer;
                if (ev.layer > r.max) r.max = ev.layer;
                bandRange.set(band, r);
            }

            const presentBands = [...bandRange.keys()].sort((a, b) => a - b);
            for (let b = 0; b < presentBands.length - 1; b++) {
                const cur = bandRange.get(presentBands[b]);
                const next = bandRange.get(presentBands[b + 1]);
                assert.ok(
                    cur.max < next.min,
                    `Band ${presentBands[b]} (max ${cur.max}) must be above band ${presentBands[b + 1]} (min ${next.min}) in ${active.join("+")}`,
                );
            }

            for (const [layer, arr] of byLayer.entries()) {
                arr.sort((a, b) => a.realStartTime.getTime() - b.realStartTime.getTime());
                for (let k = 0; k < arr.length - 1; k++) {
                    assert.ok(
                        arr[k + 1].realStartTime.getTime() >= arr[k].realEndTime.getTime(),
                        `Overlap on layer ${layer} in ${active.join("+")} (${isAsia ? "Asia" : "Global"}): ${arr[k].id} and ${arr[k + 1].id}`,
                    );
                }
            }

            if (!isAsia && i === versions.length - 1) {
                latestLayers = Math.max(...laid.map((e) => e.layer)) + 1;
                const byId = new Map(laid.map((e) => [e.id, e]));
                assert.equal(
                    byId.get("special_2_0_1").layer,
                    byId.get("special_2_0_2").layer,
                    "Sequential special banners must share a layer",
                );
                assert.equal(
                    byId.get("weaponbox_1_6_2").layer,
                    byId.get("weaponbox_2_0_2").layer,
                    "Back-to-back weapon banners must share a layer",
                );
                assert.equal(
                    byId.get("rerun_wpn_aglina").layer,
                    byId.get("rerun_wpn_wulfa").layer,
                    "Sequential weapon reruns must share a layer",
                );
                assert.equal(
                    byId.get("ev7-v2.0").layer,
                    1,
                    "2.0 sign-in should fill layer 1 after 1.7 web event ends",
                );
                assert.equal(
                    byId.get("ev7-v2.0").layer,
                    byId.get("ev8-v2.0").layer,
                    "Sequential 2.0 sign-ins must share layer 1",
                );
            }
            checkedPairs++;
        }
    }

    return { checkedPairs, latestLayers };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
    try {
        console.log("PASS timeline-layout", await verifyTimelineLayout(vite));
    } finally {
        await vite.close();
    }
}
