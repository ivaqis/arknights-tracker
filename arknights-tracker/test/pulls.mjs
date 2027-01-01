import assert from "node:assert/strict";

export async function verifyPulls(vite) {
    const { PullDateHelper } = await vite.ssrLoadModule("/src/lib/classes/pulls/PullDateHelper.ts");
    const { PullPityCalculator } = await vite.ssrLoadModule("/src/lib/classes/pulls/PullPityCalculator.ts");
    const { PullStatsCalculator } = await vite.ssrLoadModule("/src/lib/classes/pulls/PullStatsCalculator.ts");
    const { PullNameCanonicalizer } = await vite.ssrLoadModule("/src/lib/classes/pulls/PullNameCanonicalizer.ts");
    const { PullMerger } = await vite.ssrLoadModule("/src/lib/classes/pulls/PullMerger.ts");
    const { PullParser } = await vite.ssrLoadModule("/src/lib/classes/pulls/PullParser.ts");
    const { characters } = await vite.ssrLoadModule("/src/lib/data/characters.ts");
    const { weapons } = await vite.ssrLoadModule("/src/lib/data/weapons.ts");

    assert.equal(PullDateHelper.isGenericBannerId("E_CharacterGachaPoolType_Special"), true);
    assert.equal(PullDateHelper.isGenericBannerId("E_CharacterGachaPoolType_Standard"), true);
    assert.equal(PullDateHelper.isGenericBannerId("E_WeaponGachaPoolType_Special"), true);
    assert.equal(PullDateHelper.isGenericBannerId("special_1_4_2"), false);

    assert.equal(
        PullDateHelper.getDistinctBannerId(
            { time: "2026-09-02T02:42:48.998Z", rawPoolId: "E_CharacterGachaPoolType_Special", bannerId: "special" },
            "3"
        ),
        "special_1_5_1"
    );
    assert.equal(
        PullDateHelper.getDistinctBannerId(
            { time: "2026-11-25T08:08:28.812Z", rawPoolId: "E_CharacterGachaPoolType_Special", bannerId: "special" },
            "3"
        ),
        "special_1_7_1"
    );

    const staleAndCrossBanner = [
        ...Array.from({ length: 50 }, (_, i) => ({
            id: `b162_${i}`,
            time: new Date("2026-11-06T10:00:00Z"),
            name: "Akekuri",
            rarity: 4,
            bannerId: "special",
            rawPoolId: "E_CharacterGachaPoolType_Special",
            isFree: false,
            seqId: i + 1
        })),
        ...Array.from({ length: 84 }, (_, i) => ({
            id: `b171_${i}`,
            time: new Date("2026-11-25T08:08:28Z"),
            name: i === 83 ? "Kay" : "Akekuri",
            rarity: i === 83 ? 6 : 4,
            bannerId: "special",
            rawPoolId: "E_CharacterGachaPoolType_Special",
            isFree: false,
            status: i === 83 ? "guaranteed" : undefined,
            isGuaranteed: i === 83 ? true : undefined,
            seqId: 100 + i
        }))
    ];

    const withPity = PullPityCalculator.calculate(staleAndCrossBanner, "special", "3");
    const stats = PullStatsCalculator.calculate(withPity, "special", "3");
    const kayPull = withPity.find((p) => p.id === "b171_83");

    assert.equal(kayPull.status, "won");
    assert.equal(kayPull.isGuaranteed, false);
    assert.equal(kayPull.guaranteePity, 84);
    assert.equal(stats.guarantee120, 0);
    assert.equal(stats.hasReceivedRateUp, true);

    const doubleRateUp = [
        ...Array.from({ length: 10 }, (_, i) => ({
            id: `d1_${i}`,
            time: new Date("2026-11-25T10:00:00Z"),
            name: i === 5 ? "Kay" : "Akekuri",
            rarity: i === 5 ? 6 : 4,
            bannerId: "special",
            rawPoolId: "E_CharacterGachaPoolType_Special",
            seqId: i + 1
        })),
        ...Array.from({ length: 121 }, (_, i) => ({
            id: `d2_${i}`,
            time: new Date("2026-11-26T10:00:00Z"),
            name: i === 120 ? "Kay" : "Akekuri",
            rarity: i === 120 ? 6 : 4,
            bannerId: "special",
            rawPoolId: "E_CharacterGachaPoolType_Special",
            seqId: 100 + i
        }))
    ];

    PullStatsCalculator.calculate(doubleRateUp, "special", "3");
    assert.equal(doubleRateUp.find((p) => p.id === "d1_5").status, "won");
    assert.equal(doubleRateUp.find((p) => p.id === "d1_5").guaranteePity, 6);
    assert.equal(doubleRateUp.find((p) => p.id === "d2_120").status, "won");
    assert.equal(doubleRateUp.find((p) => p.id === "d2_120").isGuaranteed, false);
    assert.equal(doubleRateUp.find((p) => p.id === "d2_120").guaranteePity, undefined);

    const weaponPulls = [
        ...Array.from({ length: 40 }, (_, i) => ({
            id: `w1_${i}`,
            time: new Date("2026-01-23T10:00:00Z"),
            name: i === 39 ? "Khravengger" : "Quencher",
            rarity: i === 39 ? 6 : 4,
            bannerId: "weponbox_1_0_1",
            rawPoolId: "weponbox_1_0_1",
            seqId: i + 1
        })),
        ...Array.from({ length: 40 }, (_, i) => ({
            id: `w2_${i}`,
            time: new Date("2026-01-24T10:00:00Z"),
            name: i === 39 ? "Forgeborn Scathe" : "Quencher",
            rarity: i === 39 ? 6 : 4,
            bannerId: "weponbox_1_0_1",
            rawPoolId: "weponbox_1_0_1",
            seqId: 50 + i
        })),
        ...Array.from({ length: 80 }, (_, i) => ({
            id: `w3_${i}`,
            time: new Date("2026-01-25T10:00:00Z"),
            name: i === 79 ? "Forgeborn Scathe" : "Quencher",
            rarity: i === 79 ? 6 : 4,
            bannerId: "weponbox_1_0_1",
            rawPoolId: "weponbox_1_0_1",
            seqId: 100 + i
        }))
    ];
    PullStatsCalculator.calculate(weaponPulls, "weponbox_1_0_1", "3");
    assert.equal(weaponPulls.find((p) => p.id === "w1_39").guaranteePity, 40);
    assert.equal(weaponPulls.find((p) => p.id === "w2_39").guaranteePity, 80);
    assert.equal(weaponPulls.find((p) => p.id === "w2_39").status, "guaranteed");
    assert.equal(weaponPulls.find((p) => p.id === "w3_79").guaranteePity, undefined);
    assert.equal(weaponPulls.find((p) => p.id === "w3_79").status, "won");

    const constantWeaponPulls = Array.from({ length: 80 }, (_, i) => ({
        id: `wc_${i}`,
        time: new Date("2026-01-23T10:00:00Z"),
        name: i === 79 ? "Khravengger" : "Quencher",
        rarity: i === 79 ? 6 : 4,
        bannerId: "weaponbox_constant_1",
        rawPoolId: "weaponbox_constant_1",
        seqId: i + 1
    }));
    PullStatsCalculator.calculate(constantWeaponPulls, "weaponbox_constant_1", "3");
    assert.equal(constantWeaponPulls.find((p) => p.id === "wc_79").guaranteePity, undefined);
    assert.equal(constantWeaponPulls.find((p) => p.id === "wc_79").status, "won");

    const jointPulls = Array.from({ length: 80 }, (_, i) => ({
        id: `j_${i}`,
        time: new Date("2026-05-15T10:00:00Z"),
        name: i === 79 ? "Laevatain" : "Akekuri",
        rarity: i === 79 ? 6 : 4,
        bannerId: "joint",
        rawPoolId: "joint_1_2_2",
        seqId: i + 1
    }));
    PullStatsCalculator.calculate(jointPulls, "joint", "3");
    assert.equal(jointPulls.find((p) => p.id === "j_79").guaranteePity, undefined);
    assert.equal(jointPulls.find((p) => p.id === "j_79").isGuaranteed, false);
    assert.equal(jointPulls.find((p) => p.id === "j_79").status, "won");

    assert.equal(PullNameCanonicalizer.canonicalize("kay"), "Kay");
    assert.equal(PullNameCanonicalizer.canonicalize("Contingent Measure"), "Prominent Edge");
    for (const c of Object.values(characters)) {
        if (c.name) assert.equal(PullNameCanonicalizer.canonicalize(c.name.toLowerCase()), c.name);
    }
    for (const w of Object.values(weapons)) {
        if (w.name) assert.equal(PullNameCanonicalizer.canonicalize(w.name.toLowerCase()), w.name);
    }

    const oldList = [
        { id: "t1", time: "2026-11-25T08:00:00Z", name: "kay", rarity: 6, bannerId: "special", seqId: 10 },
        { id: "bad", time: "1999-01-01T00:00:00Z", name: "Invalid", rarity: 4, bannerId: "special", seqId: 1 }
    ];
    const newList = [
        { id: "t1", time: "2026-11-25T08:00:00Z", name: "Kay", rarity: 6, bannerId: "special", seqId: 10 },
        { id: "t2", time: "2026-11-25T08:01:00Z", name: "Ember", rarity: 6, bannerId: "special", seqId: 11 }
    ];
    const report = PullMerger.mergePullsWithReport(oldList, newList);
    assert.equal(report.addedCount, 1);
    assert.equal(report.merged.length, 2);
    assert.equal(report.merged[0].name, "Kay");

    assert.equal(PullParser.safeDecodeURIComponent("abc%2Bdef"), "abc+def");
    assert.equal(PullParser.safeDecodeURIComponent("broken%2"), "broken%2");
    assert.ok(PullParser.buildImportUrl("broken%2", "2").includes("server=2"));
    assert.equal(PullParser.isWeaponBanner("weaponbox_1_7_1"), true);
    assert.equal(PullParser.isWeaponBanner("weponbox_1_0_1"), true);
    assert.equal(PullParser.isWeaponBanner("rerun_wpn_yvonne"), true);
    assert.equal(PullParser.isWeaponBanner("special"), false);

    const toolsDevExport = JSON.stringify([
        {
            source: "imported",
            seqId: "899",
            type: "character",
            name: "Fluorite",
            itemId: "chr_0022_bounda",
            banner: "Winter Hunt",
            bannerId: "special_1_5_1",
            rarity: 4,
            time: "2026-09-02T18:37:49.275Z",
            isFree: false
        },
        {
            source: "imported",
            seqId: "330",
            type: "weapon",
            name: "Quencher",
            itemId: "wpn_claym_0009",
            banner: "Crimson Hued Issue",
            bannerId: "weponbox_1_3_2",
            rarity: 4,
            time: "2026-08-08T19:30:24.355Z",
            isFree: true
        }
    ]);
    const parsedToolsDev = PullParser.parseToolsDevJson(toolsDevExport);
    assert.equal(parsedToolsDev.length, 2);
    assert.equal(parsedToolsDev[0].type, "weapon");
    assert.equal(parsedToolsDev[0].bannerId, "weponbox_1_3_2");
    assert.equal(parsedToolsDev[0].rawPoolId, "weponbox_1_3_2");
    assert.equal(parsedToolsDev[0].seqId, 330);
    assert.equal(parsedToolsDev[0].isFree, true);
    assert.equal(parsedToolsDev[1].type, "character");
    assert.equal(parsedToolsDev[1].bannerId, "special");
    assert.equal(parsedToolsDev[1].rawPoolId, "special_1_5_1");
    assert.equal(parsedToolsDev[1].seqId, 899);

    const {
        computeDraftRowMetrics,
        computeManualDraftDiff,
        buildManualStorageFromDrafts,
        loadDraftsFromManualStorage,
        getAllowedGameIdsForBanner,
        isManualDateOutOfBannerRange,
        formatManualDateDisplay,
        getDateMaskConfig,
        formatDigitsWithMask,
        parseMaskedDigitsToIso,
        validateManualDateIso
    } = await vite.ssrLoadModule("/src/lib/utils/manualPullsUtils.ts");
    const { banners } = await vite.ssrLoadModule("/src/lib/data/banners.ts");

    const s101 = banners.find((b) => b.id === "special_1_0_1");
    const allowed101 = getAllowedGameIdsForBanner(s101);
    assert.ok(allowed101);
    assert.equal(allowed101.has(characters.laevatain.gameId), true);
    if (characters.rossi?.gameId) {
        assert.equal(allowed101.has(characters.rossi.gameId), false);
    }
    assert.equal(isManualDateOutOfBannerRange("2026-01-25T12:00:00", s101, "3"), false);
    assert.equal(isManualDateOutOfBannerRange("2026-06-01T12:00:00", s101, "3"), true);
    assert.equal(validateManualDateIso(""), "ok");
    assert.equal(validateManualDateIso("2026-01-25T12:00:00", new Date("2026-06-01T00:00:00").getTime()), "ok");
    assert.equal(validateManualDateIso("2026-01-21T23:59:59", new Date("2026-06-01T00:00:00").getTime()), "past");
    assert.equal(validateManualDateIso("2025-12-31T23:59:59", new Date("2026-06-01T00:00:00").getTime()), "past");
    assert.equal(validateManualDateIso("2027-01-01T00:00:00", new Date("2026-06-01T00:00:00").getTime()), "future");
    assert.ok(formatManualDateDisplay("2026-01-25T12:30:00", "en-US").includes("/"));
    assert.ok(formatManualDateDisplay("2026-01-25T12:30:00", "ru-RU").includes("."));

    const ruMask = getDateMaskConfig("ru-RU");
    assert.equal(ruMask.template, "dd.mm.yyyy hh:mm:ss");
    assert.equal(formatDigitsWithMask("2302202618", ruMask), "23.02.2026 18");
    assert.equal(parseMaskedDigitsToIso("23022026", ruMask), "2026-02-23T00:00:00");
    assert.equal(parseMaskedDigitsToIso("230220261846", ruMask), "2026-02-23T18:46:00");
    assert.equal(parseMaskedDigitsToIso("23022026184640", ruMask), "2026-02-23T18:46:40");
    assert.equal(parseMaskedDigitsToIso("29022026120000", ruMask), null);
    assert.equal(parseMaskedDigitsToIso("31042026120000", ruMask), null);

    const enMask = getDateMaskConfig("en-US");
    assert.equal(enMask.template, "mm/dd/yyyy hh:mm:ss");
    assert.equal(formatDigitsWithMask("0223202618", enMask), "02/23/2026 18");
    assert.equal(parseMaskedDigitsToIso("02232026184640", enMask), "2026-02-23T18:46:40");

    const sampleDrafts = [
        { uid: "m3", id: "m3", bannerId: "special_1_0_1", itemId: "perlica", name: "Perlica", rarity: 5, type: "character", manualDate: "" },
        { uid: "m2", id: "m2", bannerId: "special_1_0_1", itemId: "laevatain", name: "Laevatain", rarity: 6, type: "character", manualDate: "" },
        { uid: "m1", id: "m1", bannerId: "special_1_0_1", itemId: "perlica", name: "Perlica", rarity: 5, type: "character", manualDate: "" }
    ];
    const metrics = computeDraftRowMetrics(sampleDrafts, "special");
    assert.deepEqual(metrics, [
        { pullNumber: 3, pity: 1, isFree: false },
        { pullNumber: 2, pity: 2, isFree: false },
        { pullNumber: 1, pity: 1, isFree: false }
    ]);

    const spec40Drafts = Array.from({ length: 40 }, (_, i) => ({
        uid: `s40_${i}`, id: `s40_${i}`, bannerId: "special_1_0_1", itemId: "perlica", name: "Perlica", rarity: 5, type: "character", manualDate: ""
    }));
    const spec40Metrics = computeDraftRowMetrics(spec40Drafts, "special");
    assert.equal(spec40Metrics[0].isFree, true);
    assert.equal(spec40Metrics[0].pity, 1);

    const tightMixed = [
        { uid: "tm3", id: "tm3", bannerId: "special_1_0_1", itemId: "perlica", name: "Perlica", rarity: 5, type: "character", manualDate: "2026-01-25T10:00:01" },
        { uid: "tm2", id: "tm2", bannerId: "special_1_0_1", itemId: "laevatain", name: "Laevatain", rarity: 6, type: "character", manualDate: "" },
        { uid: "tm1", id: "tm1", bannerId: "special_1_0_1", itemId: "perlica", name: "Perlica", rarity: 5, type: "character", manualDate: "2026-01-25T10:00:00" }
    ];
    const tightBuilt = buildManualStorageFromDrafts({ special_1_0_1: tightMixed }, "3");
    assert.ok(tightBuilt.special.pulls[0].time.getTime() < tightBuilt.special.pulls[1].time.getTime());
    assert.ok(tightBuilt.special.pulls[1].time.getTime() < tightBuilt.special.pulls[2].time.getTime());

    const rerunCharPulls = Array.from({ length: 105 }, (_, i) => ({
        id: `rc_${i}`,
        time: new Date(new Date("2026-09-25T10:00:00Z").getTime() + i * 2000),
        name: i === 104 ? "Yvonne" : "Akekuri",
        rarity: i === 104 ? 6 : 4,
        bannerId: "rerun",
        rawPoolId: "rerun_chr_yvonne",
        seqId: i + 1
    }));
    const rerunCharPity = PullPityCalculator.calculate(rerunCharPulls, "rerun", "3");
    assert.equal(rerunCharPity.filter((p) => p.isFree).length, 30);
    assert.equal(rerunCharPity[104].pity, 75);

    const diffSummary = computeManualDraftDiff(
        { special_1_0_1: [sampleDrafts[2]] },
        { special_1_0_1: [sampleDrafts[0], sampleDrafts[1]] }
    );
    assert.equal(diffSummary.hasChanges, true);
    assert.equal(diffSummary.hasMissingDates, true);
    assert.equal(diffSummary.bannerChanges.length, 1);
    assert.equal(diffSummary.bannerChanges[0].added, 2);
    assert.equal(diffSummary.bannerChanges[0].removed, 1);

    const builtManual = buildManualStorageFromDrafts({ special_1_0_1: sampleDrafts }, "3");
    assert.ok(builtManual.special);
    assert.equal(builtManual.special.pulls.length, 3);
    assert.equal(builtManual.special.pulls[0].isManual, true);
    assert.equal(builtManual.special.pulls[0].hasAutoDate, true);
    assert.ok(builtManual.special.pulls[0].time.getTime() < builtManual.special.pulls[1].time.getTime());
    assert.ok(builtManual.special.pulls[1].time.getTime() < builtManual.special.pulls[2].time.getTime());

    const reloaded = loadDraftsFromManualStorage(builtManual, "3");
    assert.equal(reloaded.special_1_0_1.length, 3);
    assert.equal(reloaded.special_1_0_1[0].uid, "m3");
    assert.equal(reloaded.special_1_0_1[0].manualDate, "");

    const rerunWpnPulls = Array.from({ length: 66 }, (_, i) => ({
        id: `rw_${i}`,
        time: new Date(new Date("2026-09-25T10:00:00Z").getTime() + i * 2000),
        name: "Industry 0.1",
        rarity: 4,
        bannerId: "rerun_wpn_wulfa",
        rawPoolId: "rerun_wpn_wulfa",
        seqId: 0
    }));
    const rerunWpnWithPity = PullPityCalculator.calculate(rerunWpnPulls, "rerun_wpn_wulfa", "3");
    assert.equal(rerunWpnWithPity.some((p) => p.isFree), false);

    const { collectMilestoneTokens } = await vite.ssrLoadModule("/src/lib/utils/importUtils.ts");
    const kayPulls = Array.from({ length: 490 }, (_, i) => ({
        id: `kay_${i}`,
        time: new Date(new Date("2026-11-26T10:00:00Z").getTime() + i * 1000),
        name: "Akekuri",
        rarity: 4,
        bannerId: "special",
        rawPoolId: "special_1_7_1",
        seqId: i + 1
    }));
    const kayWithPity = PullPityCalculator.calculate(kayPulls, "special", "3");
    const kayTokens = collectMilestoneTokens(kayWithPity, { bannerType: "special", serverId: "3" });
    assert.equal(kayTokens.length, 2);
    assert.equal(kayTokens[0].charId, "kay");
    assert.equal(kayTokens[0].tokenItemId, `item_charpotentialup_${characters.kay.gameId}`);
    assert.equal(kayTokens[0].milestoneCount, 240);
    assert.equal(kayTokens[1].milestoneCount, 480);

    const rerun270 = Array.from({ length: 270 }, (_, i) => ({
        id: `ry_${i}`,
        time: new Date(new Date("2026-09-25T10:00:00Z").getTime() + i * 1000),
        name: "Akekuri",
        rarity: 4,
        bannerId: "rerun",
        rawPoolId: "rerun_chr_yvonne",
        seqId: i + 1
    }));
    const rerun270WithPity = PullPityCalculator.calculate(rerun270, "rerun", "3");
    const rerunTokens = collectMilestoneTokens(rerun270WithPity, { bannerType: "rerun", serverId: "3" });
    assert.equal(rerunTokens.length, 1);
    assert.equal(rerunTokens[0].charId, "yvonne");
    assert.equal(rerunTokens[0].tokenItemId, `item_charpotentialup_${characters.yvonne.gameId}`);
    assert.equal(rerunTokens[0].milestoneCount, 240);
    assert.equal(collectMilestoneTokens(kayWithPity, { bannerType: "standard", serverId: "3" }).length, 0);

    const baseTs = new Date("2026-11-26T10:00:00Z").getTime();
    const batchShiftedPulls = [
        ...Array.from({ length: 10 }, (_, i) => ({ id: `bs_b1_${i}`, time: new Date(baseTs), name: "Akekuri", rarity: 4, bannerId: "special", rawPoolId: "special_1_7_1", seqId: i + 1 })),
        ...Array.from({ length: 10 }, (_, i) => ({ id: `bs_b2_${i}`, time: new Date(baseTs + 10000), name: "Akekuri", rarity: 4, bannerId: "special", rawPoolId: "special_1_7_1", seqId: 11 + i })),
        ...Array.from({ length: 10 }, (_, i) => ({ id: `bs_b3_${i}`, time: new Date(baseTs + 20000), name: "Akekuri", rarity: 4, bannerId: "special", rawPoolId: "special_1_7_1", seqId: 21 + i })),
        { id: "bs_single", time: new Date(baseTs + 30000), name: "Akekuri", rarity: 4, bannerId: "special", rawPoolId: "special_1_7_1", seqId: 31, isFree: true },
        ...Array.from({ length: 10 }, (_, i) => ({ id: `bs_free_${i}`, time: new Date(baseTs + 40000), name: "Akekuri", rarity: 4, bannerId: "special", rawPoolId: "special_1_7_1", seqId: 32 + i, isFree: i < 9 }))
    ];
    const healed = PullPityCalculator.calculate(batchShiftedPulls, "special", "3");
    assert.equal(healed[30].isFree, false);
    assert.equal(healed.slice(31, 41).every((p) => p.isFree === true), true);

    return { checkedPulls: withPity.length + doubleRateUp.length };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}`) {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
    try {
        console.log("PASS pulls", await verifyPulls(vite));
    } finally {
        await vite.close();
    }
}

