<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/stores";
    import Button from "$lib/components/Button.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import BannerModal from "$lib/components/modals/BannerModal.svelte";
    import MultiSelect from "$lib/components/MultiSelect.svelte";
    import FilterPills from "$lib/components/FilterPills.svelte";
    import AnalyticsCharts from "$lib/components/records/AnalyticsCharts.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import { banners } from "$lib/data/banners";
    import { bannerTypes } from "$lib/data/bannerTypes";
    import { characters } from "$lib/data/characters";
    import { weapons } from "$lib/data/weapons";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import { currentUiLocale, normalizeLocale } from "$lib/stores/locale";
    import { pullData } from "$lib/stores/pulls";
    import { isDarkMode } from "$lib/stores/theme";
    import { splitEquipmentView, timeFormat } from "$lib/stores/settings";
    import { formatDate } from "$lib/utils/dateUtils";
    import { getRarityColor, getWeaponBg } from "$lib/utils/colorUtils";
    import { openItemModal } from "$lib/stores/itemModal";
    import { collectMilestoneTokens, getWeaponCategory, isWeaponBanner } from "$lib/utils/importUtils";
    import { PullDateHelper } from "$lib/classes/pulls/PullDateHelper";
    import { PullPityCalculator } from "$lib/classes/pulls/PullPityCalculator";
    import { onMount } from "svelte";

    $: bannerType = $page.params.type || "";
    let selectedBanner: any = null;
    $: isAllWeaponCategory = bannerType === "weap-special" || bannerType === "weap-standard" || bannerType === "weapon_rerun" || bannerType === "weap-rerun";
    $: bannerData = (() => {
        if (isAllWeaponCategory) {
            const subBannerIds = Object.keys($pullData).filter(
                (key) => getWeaponCategory(key) === bannerType
            );
            
            let combinedPulls: any[] = [];
            subBannerIds.forEach(id => {
                const store = $pullData[id];
                if (store && Array.isArray(store.pulls)) {
                    combinedPulls = [...combinedPulls, ...store.pulls];
                }
            });
            
            combinedPulls.sort((a: any, b: any) => {
                const tDiff = new Date(a.time).getTime() - new Date(b.time).getTime();
                if (tDiff !== 0) return tDiff;
                return (Number(a.seqId) || 0) - (Number(b.seqId) || 0);
            });

            const total = combinedPulls.length;
            const pulls6 = combinedPulls.filter((p: any) => p.rarity === 6);
            const pulls5 = combinedPulls.filter((p: any) => p.rarity === 5);
            
            const count6 = pulls6.length;
            const count5 = pulls5.length;
            const percent6 = total > 0 ? ((count6 / total) * 100).toFixed(2) : "0.00";
            const percent5 = total > 0 ? ((count5 / total) * 100).toFixed(2) : "0.00";
            let sumPity6 = 0;
            let sumPity5 = 0;
            let p6Counters: Record<string, number> = {};
            let p5Counters: Record<string, number> = {};

            combinedPulls.forEach((p: any) => {
                const banner = getBannerForPull(p, bannerType);
                const bid = banner ? banner.id : "other";

                if (!p6Counters[bid]) p6Counters[bid] = 0;
                if (!p5Counters[bid]) p5Counters[bid] = 0;

                if (p.isFree) return;
                
                if (p.rarity === 6) {
                    sumPity6 += p6Counters[bid] + 1;
                    p6Counters[bid] = 0;
                    p5Counters[bid] = 0;
                } else if (p.rarity === 5) {
                    sumPity5 += p5Counters[bid] + 1;
                    p5Counters[bid] = 0;
                    p6Counters[bid]++;
                } else {
                    p6Counters[bid]++;
                    p5Counters[bid]++;
                }
            });

            const avg6 = count6 > 0 ? (sumPity6 / count6).toFixed(1) : "0.0";
            const avg5 = count5 > 0 ? (sumPity5 / count5).toFixed(1) : "0.0";

            let won = 0;
            let total5050 = 0;
            pulls6.forEach((p: any) => {
                const status = p.status || p.gachaStatus;
                if (status === "won") {
                    won++;
                    total5050++;
                } else if (status === "lost") {
                    total5050++;
                }
            });
            const winRatePercent = total5050 > 0 ? Math.round((won / total5050) * 100) : 0;
            const winRate = { won, total: total5050, percent: winRatePercent };

            return {
                pulls: combinedPulls,
                stats: {
                    total,
                    count6,
                    count5,
                    percent6,
                    percent5,
                    avg6,
                    avg5,
                    winRate,
                    pity6: 0,
                    pity5: 0,
                    guarantee120: 0,
                    hasReceivedRateUp: true,
                    mileage: {
                        show: false,
                        current: 0,
                        max: 0,
                        label: ""
                    }
                }
            };
        } else {
            return $pullData[bannerType] || { pulls: [], stats: {} };
        }
    })();
    $: rawPulls = bannerData.pulls || [];
    $: stats = bannerData.stats || {};
    $: isNewPlayer = bannerType === "new-player" || bannerType === "new_player";
    $: isSpecialBanner = bannerType === "special";
    $: mileage = stats.mileage || {
        show: false,
        current: 0,
        max: 0,
        label: "",
    };
    $: weaponGuaranteeProgress = stats.guarantee120 || 0;
    $: hasReceivedRateUp = stats.hasReceivedRateUp || false;
    $: isStandardWeapon = bannerType.includes("constant");

    const { accounts, selectedId } = accountStore;

    $: currentAccount = $accounts.find((a) => a.id === $selectedId) as any;
    $: currentServerId = currentAccount?.serverId || "3";

    $: isAsia = String(currentServerId) === "2";

    $: serverOffset =
        currentServerId === "2" || currentServerId === "1" ? 8 : -5;

    function getBannerDates(b: any) {
        if (!b) return { startStr: null, endStr: null };
        const startStr =
            isAsia && b.startTimeAsia ? b.startTimeAsia : b.startTime;
        const endStr = isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime;
        return { startStr, endStr };
    }

    function parseServerDate(dateStr: any) {
        if (!dateStr) return null;
        if (dateStr instanceof Date) return dateStr;
        if (dateStr.includes("Z") || dateStr.includes("+"))
            return new Date(dateStr);

        const offset = serverOffset;
        const sign = offset >= 0 ? "+" : "-";
        const pad = (n: number) => String(Math.abs(n)).padStart(2, "0");
        const isoStr = dateStr.replace(" ", "T") + `${sign}${pad(offset)}:00`;
        return new Date(isoStr);
    }

    onMount(() => {});
    function getMileageLabel(label: string) {
        if (label === "selector_6") return $t("stats.selector");
        if (label === "guaranteed_6") return $t("stats.guaranteed");
        if (label === "bonus_copy_6") return $t("stats.bonus_copy");
        if (label === "arms_offering") return $t("stats.arms_offering");
        if (label === "featured_guarantee") return $t("stats.featured_guarantee");
        return label;
    }

    $: isWeaponType =
        bannerType.includes("weap") || bannerType.includes("wepon");
    $: hasRateUp = bannerType === "special" || bannerType === "rerun" || isWeaponType;
    $: maxPity6 = isNewPlayer ? 40 : 80;
    $: statsBannerStub = {
        id: "summary",
        type: bannerType,
        featured6: [],
        featured5: [],
    };

    const normalize = (str: string) => str?.toLowerCase().replace(/\s+/g, "") || "";
    const bannerById = new Map(banners.map((b) => [b.id, b]));
    const itemMap = { ...characters, ...weapons };
    const lookupMap = Object.values(itemMap).reduce((acc: Record<string, any>, item: any) => {
        if (item.name) acc[normalize(item.name)] = item;
        if (item.id) acc[normalize(item.id)] = item;
        return acc;
    }, {});

    $: totalCount = stats.total || rawPulls.length || 0;
    $: billableCount = tableData
        ? tableData.filter((p: any) => !p.isFree && !p.isToken).length
        : 0;
    $: spent = (billableCount * 500).toLocaleString(normalizeLocale($currentUiLocale));
    $: currentPity6 = stats.pity6 || 0;
    $: currentPity5 = stats.pity5 || 0;
    $: guarantee6 = stats.guarantee120 || 0;
    $: progress120 = stats.guarantee120 || 0;
    $: left120 = Math.max(0, 120 - progress120);
    $: avg6 = stats.avg6 || "0.0";
    $: avg5 = stats.avg5 || "0.0";
    $: avg6Max = isWeaponType || isNewPlayer ? 40 : 80;
    $: avg5Max = 10;
    $: avgMax = 0;
    $: avg = 0;
    $: freeCount6 = isWeaponType ? 0 : rawPulls.filter((p: any) => p.isFree && p.rarity === 6).length;
    $: totalCount6 = (stats.count6 || 0) + freeCount6;
    $: percent6WithFree = totalCount > 0 ? ((totalCount6 / totalCount) * 100).toFixed(2) : (stats.percent6 || "0.00");
    $: freePercent6 = totalCount6 > 0 ? ((freeCount6 / totalCount6) * 100).toFixed(1) : "0.0";
    $: showFreeStats = !isWeaponType && freeCount6 > 0;
    $: statsRows = [
        {
            label: "6",
            count: totalCount6,
            percent: percent6WithFree,
            avg: avg6 || "0.0",
            winRate: stats.winRate || { won: 0, total: 0, percent: 0 },
            avgMax: avg6Max,
        },
        {
            label: "5",
            count: stats.count5 || 0,
            percent: stats.percent5 || "0.00",
            avg: avg5 || "0.0",
            winRate: { won: 0, total: 0, percent: 0 },
            avgMax: avg5Max,
        },
    ];

    function getBannerForPull(pull: any, pageType: string) {
        if (!pull) return null;

        const rawId = pull.rawPoolId || pull.bannerId;
        if (rawId && !PullDateHelper.isGenericBannerId(rawId)) {
            const exactMatch = bannerById.get(rawId);
            if (exactMatch) return exactMatch;
        }

        const pullTime = pull.time;
        const itemName = pull.name;
        const pTime = new Date(pullTime).getTime();

        const pType = pageType.toLowerCase();
        const isWeaponPage = pType.includes("weap") || pType.includes("wepon");
        const isNewPlayerPage =
            pType.includes("new-player") || pType.includes("new_player");
        const isStandardPage =
            (pType.includes("standard") || pType.includes("constant")) &&
            !isNewPlayerPage;
        const isRerunPage = pType.includes("rerun");
        const isJointPage = pType.includes("joint");

        const candidates = banners.filter((b) => {
            const bId = (b.id || "").toLowerCase();
            const bType = (b.type || "").toLowerCase();
            const isBannerWeapon =
                bType === "weapon" ||
                bType === "weapon_rerun" ||
                bType === "weap-rerun" ||
                bId.includes("weap") ||
                bId.includes("wepon") ||
                bId.includes("wpn");

            if (isWeaponPage !== isBannerWeapon) return false;

            if (isNewPlayerPage) return bType === "new-player" || bId.includes("new_player");
            if (bType === "new-player" || bId.includes("new_player")) return false;

            if (isJointPage) return bType === "joint" || bId.includes("joint");
            if (bType === "joint" || bId.includes("joint")) return false;

            if (isRerunPage) return bType === "rerun" || bType === "weapon_rerun" || bType === "weap-rerun" || bId.includes("rerun");
            if (bType === "rerun" || bType === "weapon_rerun" || bType === "weap-rerun" || bId.includes("rerun")) return false;

            const isBannerStandard =
                bType === "standard" ||
                bType === "constant" ||
                bId.includes("constant") ||
                bId.includes("standard");
            if (isStandardPage) return isBannerStandard;
            return !isBannerStandard;
        });

        let matches = candidates.filter((b) => {
            const dates = getBannerDates(b);
            const start = parseServerDate(dates.startStr)?.getTime() ?? 0;
            const end = dates.endStr
                ? (parseServerDate(dates.endStr)?.getTime() ?? Infinity)
                : Infinity;

            return pTime >= start && pTime <= end;
        });

        if (matches.length > 1) {
            if (itemName) {
                const normName = normalize(itemName);
                const itemObj = lookupMap[normName];
                const searchId = itemObj ? itemObj.id : normName;
                const exactMatch = matches.find((b) => {
                    if (!b.featured6) return false;
                    return b.featured6.some((fid) => {
                        const nFid = normalize(fid);
                        const nSearch = normalize(searchId);
                        return (
                            nFid === nSearch ||
                            nFid.includes(nSearch) ||
                            nSearch.includes(nFid)
                        );
                    });
                });
                if (exactMatch) return exactMatch;
            }

            const contextMatch = matches.find((b) => b.id === pageType);
            if (contextMatch) return contextMatch;

            matches.sort((a, b) => {
                const datesA = getBannerDates(a);
                const datesB = getBannerDates(b);

                const durationA =
                    (datesA.endStr
                        ? (parseServerDate(datesA.endStr)?.getTime() ?? 4102444800000)
                        : 4102444800000) -
                    (parseServerDate(datesA.startStr)?.getTime() ?? 0);
                const durationB =
                    (datesB.endStr
                        ? (parseServerDate(datesB.endStr)?.getTime() ?? 4102444800000)
                        : 4102444800000) -
                    (parseServerDate(datesB.startStr)?.getTime() ?? 0);

                if (durationA !== durationB) return durationA - durationB;
                return (
                    (parseServerDate(datesB.startStr)?.getTime() ?? 0) -
                    (parseServerDate(datesA.startStr)?.getTime() ?? 0)
                );
            });
            return matches[0];
        }

        if (matches.length === 1) {
            return matches[0];
        }

        const pastBanners = candidates
            .filter((b) => {
                const dates = getBannerDates(b);
                return (parseServerDate(dates.startStr)?.getTime() ?? 0) <= pTime;
            })
            .sort((a, b) => {
                const datesA = getBannerDates(a);
                const datesB = getBannerDates(b);
                return (
                    (parseServerDate(datesB.startStr)?.getTime() ?? 0) -
                    (parseServerDate(datesA.startStr)?.getTime() ?? 0)
                );
            });

        return pastBanners[0];
    }

    $: getRowBackground = (rarity: number) => {
        if ($isDarkMode) {
            if (rarity === 6)
                return "linear-gradient(90deg, transparent 0%, rgba(255, 100, 0, 0.5) 100%)";
            if (rarity === 5)
                return "linear-gradient(90deg, transparent 0%, rgba(143, 114, 0, 1) 100%)";
        } else {
            if (rarity === 6)
                return "linear-gradient(90deg, transparent 0%, rgba(217, 98, 0, 0.27) 100%)";
            if (rarity === 5)
                return "linear-gradient(90deg, transparent 0%, rgba(255, 211, 89, 0.27) 100%)";
        }
        return "transparent";
    };

    function getAvgColor(val: any, max: number) {
        const num = parseFloat(val) || 0;
        const p = (num / max) * 100;
        if (p <= 35) return "#5DBE5A";
        if (p <= 50) return "#3CAF38";
        if (p <= 65) return "#D4AD3D";
        if (p <= 80) return "#C55E2F";
        return "#B03E09";
    }

    const isFeatured = (itemName: string, banner: any, rarity: number) => {
        if (!banner) return false;
        const list = rarity === 6 ? banner.featured6 : banner.featured5;
        if (!list || !Array.isArray(list)) return false;
        const normName = normalize(itemName);
        return list.some((f: string) => {
            const normF = normalize(f);
            return (
                normF === normName ||
                normF === normalize(lookupMap[normName]?.id)
            );
        });
    };

    $: tableData = (() => {
        const _ = serverOffset;
        const sorted = [...rawPulls].sort((a: any, b: any) => PullDateHelper.sortPulls(a, b));
        const freeFlags = PullPityCalculator.resolveFreeFlags(sorted, bannerType, currentServerId);
        let p6 = 0,
            p5 = 0;
        let p6Counters: Record<string, number> = {};
        let p5Counters: Record<string, number> = {};
        let bannerCounts: Record<string, number> = {};

        let rateUpCounters: Record<string, number> = {};
        let rateUpObtained: Record<string, boolean> = {};

        const isWeapon = isWeaponBanner(bannerType);
        const isJoint = bannerType.includes("joint");
        const hardPityLimit = isWeapon ? 80 : 120;

        let processed = sorted.map((pull, i) => {
            const p = { ...pull };
            p.pullNumber = i + 1;
            const banner = getBannerForPull(p, bannerType);
            p._banner = banner || null;
            p._bannerId = banner ? banner.id : "other";
            const bid = banner
                ? banner.id
                : PullDateHelper.getDistinctBannerId(p, currentServerId);

            if (!bannerCounts[bid]) bannerCounts[bid] = 0;
            if (rateUpCounters[bid] === undefined) rateUpCounters[bid] = 0;
            if (rateUpObtained[bid] === undefined) rateUpObtained[bid] = false;

            const isFree = freeFlags[i];

            p.isFree = isFree;

            bannerCounts[bid]++;
            if (!isFree) {
                if (p.rarity === 6) {
                    if (isWeapon) {
                        if (!p6Counters[bid]) p6Counters[bid] = 0;
                        p.pity = p6Counters[bid] + 1;
                        p6Counters[bid] = 0;
                        p5Counters[bid] = 0;
                    } else {
                        p.pity = p6 + 1;
                        p6 = 0;
                        p5 = 0;
                    }
                } else if (p.rarity === 5) {
                    if (isWeapon) {
                        if (!p5Counters[bid]) p5Counters[bid] = 0;
                        if (!p6Counters[bid]) p6Counters[bid] = 0;
                        p.pity = p5Counters[bid] + 1;
                        p5Counters[bid] = 0;
                        p6Counters[bid]++;
                    } else {
                        p.pity = p5 + 1;
                        p5 = 0;
                        p6++;
                    }
                } else {
                    if (isWeapon) {
                        if (!p6Counters[bid]) p6Counters[bid] = 0;
                        if (!p5Counters[bid]) p5Counters[bid] = 0;
                        p6Counters[bid]++;
                        p5Counters[bid]++;
                    } else {
                        p6++;
                        p5++;
                    }
                    p.pity = 1;
                }
            } else {
                p.pity = 1;
            }

            let isHardPityTriggered = false;
            const alreadyGuaranteed = !isWeapon && !isJoint && rateUpObtained[bid];
            if (!isFree) {
                if (!alreadyGuaranteed && rateUpCounters[bid] >= hardPityLimit - 1) {
                    isHardPityTriggered = true;
                }
                rateUpCounters[bid]++;
            }

            if (p.rarity >= 5) {
                if (bannerType !== "standard" && bannerType !== "new-player") {
                    if (!banner) {
                        p.status = "won";
                        if (p.rarity === 6) p.isGuaranteed = false;
                    } else {
                        const hasFeatured5 =
                            banner.featured5 && banner.featured5.length > 0;

                        if (p.rarity !== 5 || hasFeatured5) {
                            const featured = isFeatured(p.name, banner, p.rarity);

                            if (featured) {
                                if (isHardPityTriggered && p.rarity === 6) {
                                    p.status = "guaranteed";
                                    p.isGuaranteed = true;
                                } else {
                                    p.status = "won";
                                    if (p.rarity === 6) p.isGuaranteed = false;
                                }
                                if (p.rarity === 6) {
                                    rateUpCounters[bid] = 0;
                                    if (!isWeapon && !isJoint) {
                                        rateUpObtained[bid] = true;
                                    }
                                }
                            } else {
                                p.status = "lost";
                                if (p.rarity === 6) p.isGuaranteed = false;
                            }
                        }
                    }
                }
            }

            return p;
        });

        let batches: any[][] = [];
        let currentBatch: any[] = [];

        processed.forEach((p, i) => {
            const prev = processed[i - 1];
            if (
                prev &&
                Math.abs(new Date(prev.time).getTime() - new Date(p.time).getTime()) > 1000
            ) {
                batches.push(currentBatch);
                currentBatch = [];
            }
            currentBatch.push(p);
        });
        if (currentBatch.length) batches.push(currentBatch);
        batches.forEach((batch) => {
            if (batch.length >= 2) {
                const midIndex = Math.floor((batch.length - 1) / 2);
                batch.forEach((p, i) => {
                    p.isBatch = true;
                    p.batchStart = i === 0;
                    p.batchEnd = i === batch.length - 1;
                    p.showBatchLabel = i === midIndex;
                });
            }
        });

        let finalRows = processed;
        if (bannerType === "special" || bannerType === "rerun") {
            const awards = collectMilestoneTokens(processed, {
                bannerType,
                serverId: currentServerId,
                resolveBanner: (p) => p._banner,
            });
            if (awards.length > 0) {
                const awardQueue = [...awards];
                const pendingBatchAwards: any[] = [];
                const merged: any[] = [];
                for (const p of processed) {
                    merged.push(p);
                    const pTime = new Date(p.time).getTime();
                    const pSeq = Number(p.seqId) || 0;
                    while (
                        awardQueue.length > 0 &&
                        new Date(awardQueue[0].time).getTime() === pTime &&
                        Math.floor(awardQueue[0].seqId) === pSeq
                    ) {
                        const a = awardQueue.shift()!;
                        pendingBatchAwards.push({
                            name: a.charName,
                            rarity: 6,
                            type: "character",
                            time: a.time,
                            seqId: a.seqId,
                            rawPoolId: a.bannerId,
                            bannerId: a.bannerId,
                            _banner: bannerById.get(a.bannerId) || null,
                            _bannerId: a.bannerId || "other",
                            isFree: false,
                            isToken: true,
                            tokenItemId: a.tokenItemId,
                            milestoneCount: a.milestoneCount,
                            pullNumber: null,
                            pity: null,
                            status: null,
                        });
                    }
                    if (pendingBatchAwards.length > 0 && (!p.isBatch || p.batchEnd)) {
                        merged.push(...pendingBatchAwards);
                        pendingBatchAwards.length = 0;
                    }
                }
                if (pendingBatchAwards.length > 0) {
                    merged.push(...pendingBatchAwards);
                }
                finalRows = merged;
            }
        }

        return finalRows.reverse();
    })();

    let selectedRarities = [6, 5, 4];

    const rarityPillOptions = [6, 5, 4].map((rarity) => ({
        id: rarity,
        label: String(rarity),
        icon: "star",
        color: getRarityColor(rarity),
    }));

    let selectedBanners: string[] = [];
    $: {
        if (bannerType) {
            selectedBanners = [];
        }
    }

    function formatBannerDate(dateStr: string, locale: string) {
        if (!dateStr) return "";
        const parsed = new Date(dateStr.replace(" ", "T"));
        if (isNaN(parsed.getTime())) return "";
        let loc = normalizeLocale(locale);
        try {
            return new Intl.DateTimeFormat(loc, {
                day: "2-digit",
                month: "2-digit",
                year: "2-digit"
            }).format(parsed);
        } catch (e) {
            const y = String(parsed.getFullYear()).slice(-2);
            const m = String(parsed.getMonth() + 1).padStart(2, '0');
            const d = String(parsed.getDate()).padStart(2, '0');
            return `${d}.${m}.${y}`;
        }
    }

    $: bannerOptions = (() => {
        const seenBanners = new Set();
        let hasOther = false;
        (tableData || []).forEach((row: any) => {
            if (row._bannerId && row._bannerId !== "other") seenBanners.add(row._bannerId);
            else hasOther = true;
        });

        const list = banners.filter(b => {
            if (isAllWeaponCategory) {
                return getWeaponCategory(b.id) === bannerType;
            }
            return b.type === bannerType;
        });

        const opts = list
            .filter(b => seenBanners.has(b.id))
            .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
            .map(b => {
                const label = getBannerLabel(b);
                const startFormatted = formatBannerDate(b.startTime, $currentUiLocale);
                const endFormatted = b.endTime ? formatBannerDate(b.endTime, $currentUiLocale) : $t("timer.permanent");
                const subLabel = startFormatted && endFormatted ? `${startFormatted} - ${endFormatted}` : "";
                return {
                    value: b.id,
                    label,
                    subLabel,
                    iconId: b.miniIcon ? b.miniIcon.replace(/\.[^/.]+$/, "") : b.id
                };
            });

        if (hasOther) {
            opts.push({
                value: "other",
                label: $t("systemNames.other"),
                subLabel: "",
                iconId: ""
            });
        }
        return opts;
    })();

    $: filteredTableData = (tableData || []).filter((row) => {
        const matchesRarity = selectedRarities.includes(row.rarity);
        if (!matchesRarity) return false;

        if (selectedBanners.length === 0) return true;

        return selectedBanners.includes(row._bannerId || "other");
    });

    const CHUNK_SIZE = 80;
    let visibleCount = CHUNK_SIZE;
    let lastFilterSig = "";

    $: filterSig = `${bannerType}|${selectedRarities.join(",")}|${selectedBanners.join(",")}`;
    $: if (filterSig !== lastFilterSig) {
        lastFilterSig = filterSig;
        visibleCount = CHUNK_SIZE;
    }

    $: visibleTableData = (() => {
        if (filteredTableData.length <= visibleCount) return filteredTableData;
        let end = visibleCount;
        while (end < filteredTableData.length && filteredTableData[end - 1]?.isBatch && !filteredTableData[end - 1]?.batchStart) {
            end++;
        }
        return filteredTableData.slice(0, end);
    })();

    $: hasMoreRows = visibleTableData.length < filteredTableData.length;

    function observeSentinel(node: HTMLElement) {
        if (typeof IntersectionObserver === "undefined") return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting) && visibleCount < filteredTableData.length) {
                    visibleCount = Math.min(filteredTableData.length, visibleCount + CHUNK_SIZE);
                }
            },
            { rootMargin: "800px 0px" }
        );
        observer.observe(node);
        return {
            destroy() {
                observer.disconnect();
            }
        };
    }

    $: showBatches = selectedRarities.length === 3;

    $: homeBanners = [...bannerTypes]
        .filter((b) => b.showOnHome)
        .sort((a, b) => a.order - b.order);

    function getBannerLabel(banner: any) {
        if (!banner) return "";
        const key = `banners.${banner.id}`;
        const translated = $t(key);
        return translated !== key ? translated : banner.name;
    }

    function getBannerImage(id: string) {
        const b = bannerById.get(id);
        if (b && b.miniIcon) {
            return `/images/banners/miniIcon/${b.miniIcon}`;
        }
        if (id.includes("constant")) {
            const num = id.replace(/[^0-9]/g, "");
            const cleanNum = parseInt(num, 10);
            return `/images/banners/miniIcon/weaponbox_constant_${cleanNum}.png`;
        }
        if (b) {
            return `/images/banners/miniIcon/${b.id}.png`;
        }
        return null;
    }

    $: dateFormatters = (() => {
        const loc = normalizeLocale($currentUiLocale);
        const hourCycle = $timeFormat === "24" ? "h23" : $timeFormat === "12" ? "h12" : undefined;
        try {
            return {
                short: new Intl.DateTimeFormat(loc, {
                    day: "2-digit",
                    month: "2-digit",
                    year: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                    ...(hourCycle ? { hourCycle } : {})
                }),
                full: new Intl.DateTimeFormat(loc, {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                    ...(hourCycle ? { hourCycle } : {})
                })
            };
        } catch {
            return null;
        }
    })();

    function formatDateShort(time: any, locale: string) {
        if (!time) return "";
        if (dateFormatters) {
            const d = time instanceof Date ? time : new Date(typeof time === "string" && time.includes(" ") ? time.replace(" ", "T") : time);
            if (!Number.isNaN(d.getTime())) return dateFormatters.short.format(d);
        }
        return formatDate(time, { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }, { locale });
    }

    function formatDateFull(time: any, locale: string) {
        if (!time) return "";
        if (dateFormatters) {
            const d = time instanceof Date ? time : new Date(typeof time === "string" && time.includes(" ") ? time.replace(" ", "T") : time);
            if (!Number.isNaN(d.getTime())) return dateFormatters.full.format(d);
        }
        return formatDate(time, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }, { locale });
    }

    $: bannerTitle = (() => {
        const typeTrans = $t(`bannerTypes.${bannerType}`);
        if (typeTrans !== `bannerTypes.${bannerType}`) return typeTrans;
        const bannerTrans = $t(`banners.${bannerType}`);
        if (bannerTrans !== `banners.${bannerType}`) return bannerTrans;
        return typeTrans;
    })();

    $: pageTitle = bannerTitle ? `${bannerTitle} - ${$t("pages.records")} - Goyfield` : `${$t("pages.records")} - Goyfield`;
    $: pageDescription = $t("seo.descriptions.recordsType", { name: bannerTitle || "" });
</script>

<svelte:head>
    <title>{pageTitle}</title>
    <meta name="description" content={pageDescription} />
    <meta property="og:title" content={pageTitle} />
    <meta property="og:description" content={pageDescription} />
</svelte:head>

<div class="max-w-[1600px] justify-start min-h-screen">
    <div class="flex items-center gap-4 mb-5">
        <Button
            variant="roundSmall"
            color="white"
            onClick={() => goto("/records")}
        >
            <Icon name="arrowLeft" class="w-5 h-5" />
        </Button>

        <h1
            class="font-sdk text-primary flex flex-col items-start gap-0 md:flex-row md:items-center md:gap-3"
        >
            <span class="text-2xl md:text-5xl tracking-wide">
                {$t("page.title")}
            </span>

            <span class="text-gray-400 text-lg md:text-3xl font-normal whitespace-nowrap">
                / {bannerTitle}
            </span>
        </h1>
    </div>

    <div
        class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_480px] 2xl:grid-cols-[minmax(0,1fr)_680px] gap-6 items-start"
    >
        <div
            class="flex mt-3 xl:mt-11 flex-col gap-6 w-full order-1 xl:order-2 min-w-0"
        >
            <div class="flex flex-wrap gap-6 items-stretch">
                <div class="bg-surface rounded-xl shadow-sm border border-line-subtle p-5 flex-1 min-w-[315px]">
                    <div class="space-y-2.5">
                        <div class="flex justify-between items-center">
                            <span class="text-primary"
                                >{$t("page.banner.total")}</span
                            >
                            <span
                                class="font-bold text-xl font-nums text-primary"
                            >
                                {totalCount}
                            </span>
                        </div>

                        {#if !isNewPlayer && !isWeaponType}
                            <div class="flex justify-between items-center">
                                <span class="text-primary">
                                    {$t("page.banner.spent")}
                                </span>
                                <span class="font-bold text-primary flex items-center gap-0.5 font-nums text-xl">
                                    <Image
                                        id="item_diamond"
                                        variant="item-game"
                                        size={25}
                                    />
                                    {spent}
                                </span>
                            </div>
                        {/if}

                        {#if !isAllWeaponCategory}
                            <div class="flex justify-between items-center">
                                <div class="flex items-center gap-1 text-primary">
                                    <span class="font-bold">6</span>
                                    <Icon name="star" class="w-4 h-4" />
                                    <span>{$t("page.banner.pity6")}</span>
                                </div>
                                <span class="font-bold text-xl font-nums text-primary">
                                    {currentPity6}
                                    <span class="text-sm text-muted">
                                        /{maxPity6}
                                    </span>
                                </span>
                            </div>

                            {#if mileage.show}
                                <div class="flex justify-between items-center">
                                    <div class="flex items-center gap-1 text-primary">
                                        <span class="font-bold">6</span>
                                        <Icon name="star" class="w-4 h-4" />
                                        <span>
                                            {getMileageLabel(mileage.label)}
                                        </span>
                                    </div>
                                    <span class="font-bold text-xl font-nums text-primary">
                                        {mileage.current}
                                        <span class="text-sm text-muted">
                                            /{mileage.max}
                                        </span>
                                    </span>
                                </div>
                            {/if}

                            {#if isWeaponType && !hasReceivedRateUp}
                                <div class="flex justify-between items-center">
                                    <div class="flex items-center gap-1 text-primary">
                                        <span class="font-bold">6</span>
                                        <Icon name="star" class="w-4 h-4" />
                                        <span>
                                            {$t("page.banner.guarantee_rateup")}
                                        </span>
                                    </div>
                                    <span class="font-bold text-xl font-nums text-primary">
                                        {weaponGuaranteeProgress}
                                        <span class="text-sm text-muted">
                                            /80
                                        </span>
                                    </span>
                                </div>
                            {/if}

                            <div class="flex justify-between items-center">
                                <div
                                    class="flex items-center gap-1 text-primary"
                                >
                                    <span class="font-bold">5</span>
                                    <Icon name="star" class="w-4 h-4" />
                                    <span>{$t("page.banner.pity5")}</span>
                                </div>
                                <span
                                    class="font-bold text-xl font-nums text-primary"
                                >
                                    {currentPity5}<span
                                        class="text-sm text-muted"
                                        >/10</span
                                    >
                                </span>
                            </div>
                        {/if}
                    </div>
                </div>

                <div
                    class="bg-surface rounded-xl shadow-sm border border-line-subtle p-5 flex-1 min-w-[315px]"
                >
                    <h4
                        class="font-bold text-sm mb-3 text-primary"
                    >
                        {$t("page.banner.stats")}
                    </h4>

                    <div
                        class="grid grid-cols-4 text-xs text-secondary mb-1 font-medium"
                    >
                        <div>{$t("page.banner.rarity")}</div>
                        <div class="text-right">{$t("page.banner.count")}</div>
                        <div class="text-right">
                            {$t("page.banner.percent")}
                        </div>
                        <div class="text-right">{$t("page.banner.avg")}</div>
                    </div>

                    <div class="border-t border-line-subtle">
                        {#each statsRows as row}
                            <div
                                class="border-b border-line-subtle last:border-0"
                            >
                                <div
                                    class="grid grid-cols-4 text-sm items-center py-1.5"
                                >
                                    <div
                                        class="font-bold text-primary flex items-center gap-1 font-nums"
                                    >
                                        {row.label}
                                        <Icon name="star" class="w-4 h-4" />
                                    </div>
                                    <div
                                        class="text-right font-bold font-nums text-primary"
                                    >
                                        {row.count}
                                    </div>
                                    <div
                                        class="text-right text-secondary font-nums"
                                    >
                                        {row.percent}%
                                    </div>
                                    <div
                                        class="text-right font-bold font-nums"
                                        style="color: {getAvgColor(
                                            row.avg,
                                            row.avgMax,
                                        )}"
                                    >
                                        {row.avg}
                                    </div>
                                </div>

                                {#if hasRateUp && row.winRate.total > 0}
                                    <div
                                        class="grid grid-cols-4 border-t border-line-subtle text-sm items-center pb-1.5 pt-1.5"
                                    >
                                        <div
                                            class="text-primary text-xs pl-6 col-span-1"
                                        >
                                            {#if isWeaponType}
                                                25:75
                                            {:else}
                                                50:50
                                            {/if}
                                        </div>
                                        <div
                                            class="text-right font-nums text-primary col-span-1"
                                        >
                                            {row.winRate.won}/{row.winRate
                                                .total}
                                        </div>
                                        <div
                                            class="text-right text-secondary font-nums col-span-1"
                                        >
                                            {row.winRate.percent}%
                                        </div>
                                        <div class="col-span-1"></div>
                                    </div>
                                {/if}

                                {#if showFreeStats && row.label === "6"}
                                    <div
                                        class="grid grid-cols-4 border-t border-line-subtle text-sm items-center pb-1.5 pt-1.5"
                                    >
                                        <div class="text-primary text-xs pl-6 col-span-1">
                                            FREE
                                        </div>
                                        <div class="text-right font-nums text-primary col-span-1">
                                            {freeCount6}/{totalCount6}
                                        </div>
                                        <div class="text-right text-secondary font-nums col-span-1">
                                            {freePercent6}%
                                        </div>
                                        <div class="col-span-1"></div>
                                    </div>
                                {/if}
                            </div>
                        {/each}
                </div>
                </div>
            </div>

            <div class="min-w-0">
                <AnalyticsCharts {rawPulls} {bannerType} />
            </div>
        </div>
        <div class="flex flex-col gap-3 order-2 xl:order-1 min-w-0">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
                <FilterPills
                    options={rarityPillOptions}
                    bind:selected={selectedRarities}
                />

                {#if bannerOptions.length > 1}
                    <div class="w-full sm:w-80">
                        <MultiSelect
                            options={bannerOptions}
                            bind:value={selectedBanners}
                            placeholder={$t("systemNames.banners")}
                            maxVisibleTags={1}
                            resetLabel={$t("sort.reset")}
                        />
                    </div>
                {/if}
            </div>
            <div
                class="w-full bg-surface rounded-xl shadow-sm border border-line-subtle overflow-hidden order-2 xl:order-1"
            >
                <div class="overflow-x-auto w-full">
                    <div class="min-w-[340px] sm:min-w-[600px]">
                        <div
                            class="records-grid px-2 sm:px-4 py-2 sm:py-3 border-b border-line-subtle bg-surface-alt dark:bg-surface-hover text-xs sm:text-sm font-bold text-primary pl-4 sm:pl-6"
                        >
                            <div class="whitespace-nowrap text-center text-[10px] sm:text-sm">
                                {$t("systemNames.pull")}
                            </div>
                            <Tooltip
                                text={$t("systemNames.rarity")}
                                class="justify-center"
                            >
                                <div
                                    class="whitespace-nowrap flex items-center justify-center"
                                >
                                    <Icon name="star" class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </div>
                            </Tooltip>
                            <div class="whitespace-nowrap text-[10px] sm:text-sm">
                                {#if isWeaponType}
                                    {$t("sort.weapon")}
                                {:else}
                                    {$t("systemNames.operator")}
                                {/if}
                            </div>
                            <div
                                class="flex items-center justify-center whitespace-nowrap text-[10px] sm:text-sm"
                            >
                                {$t("systemNames.pity")}
                            </div>
                            <div class="whitespace-nowrap text-[10px] sm:text-sm">
                                {$t("systemNames.date")}
                            </div>
                            <div class="text-right whitespace-nowrap text-[10px] sm:text-sm">
                                {$t("systemNames.banner")}
                            </div>
                        </div>

                        <div>
                            {#if filteredTableData.length === 0}
                                <div
                                    class="h-64 flex flex-col items-center justify-center text-gray-400"
                                >
                                    <Icon name="noData" class="w-4 h-4" />
                                    <p class="text-sm">
                                        {$t("emptyState.noData")}
                                    </p>
                                </div>
                            {:else}
                                {#each visibleTableData as row, index (row.isToken ? `token_${row.seqId}_${row.tokenItemId}` : `${row.pullNumber}_${row.seqId ?? index}`)}
                                    {@const currentBanner = row._banner}

                                    {@const itemData =
                                        lookupMap[normalize(row.name)]}
                                    {@const itemId =
                                        itemData?.id || normalize(row.name)}
                                    {@const isWeapon =
                                        (itemData && !!weapons[itemData.id]) ||
                                        row.type === "weapon" ||
                                        isWeaponType}
                                    {@const bracketColor = row.isFree
                                        ? "#5DBE5A"
                                        : "#D0926E"}

                                    {@const translatedName = row.isToken
                                        ? $t(`itemNames.${row.tokenItemId}`)
                                        : $t(
                                            isWeapon
                                                ? `weaponsList.${itemId}`
                                                : `characters.${itemId}`,
                                        )}

                                    <div class="relative group/row pull-row">
                                        {#if showBatches && row.isBatch}
                                            {#if row.batchEnd}
                                                <div
                                                    class="absolute left-[14px] sm:left-[18px] top-1/2 bottom-0 w-[10px] border-l-2 border-t-2 z-20 pointer-events-none"
                                                    style="border-color: {bracketColor};"
                                                ></div>
                                            {:else if row.batchStart}
                                                <div
                                                    class="absolute left-[14px] sm:left-[18px] top-0 bottom-1/2 w-[10px] border-l-2 border-b-2 z-20 pointer-events-none"
                                                    style="border-color: {bracketColor};"
                                                ></div>
                                            {:else}
                                                <div
                                                    class="absolute left-[14px] sm:left-[18px] top-0 bottom-0 w-[10px] border-l-2 z-20 pointer-events-none"
                                                    style="border-color: {bracketColor};"
                                                ></div>
                                            {/if}

                                            {#if row.showBatchLabel}
                                                <div
                                                    class="absolute z-30 font-bold text-[10px] tracking-wider select-none pointer-events-none flex items-center justify-center whitespace-nowrap bg-transparent py-1"
                                                    style="
                                            left: 2px;
                                            top: 50%; 
                                            transform: translateY(-50%) rotate(180deg); 
                                            writing-mode: vertical-lr;
                                            color: {bracketColor};
                                            height: 120px;
                                            text-align: center;
                                        "
                                                >
                                                    {row.isFree
                                                        ? "FREE x10"
                                                        : "x10"}
                                                </div>
                                            {/if}
                                        {/if}

                                        <div
                                            class="records-grid items-center px-2 sm:px-4 py-1 sm:py-1.5 border-b border-gray-50 last:border-0 hover:bg-gray-50 transition relative pl-5 sm:pl-6"
                                            style="background: {getRowBackground(row.rarity)}"
                                        >
                                            <div
                                                class="font-nums text-muted text-xs text-center justify-center flex items-center"
                                            >
                                                {row.isToken ? "—" : row.pullNumber}
                                            </div>

                                            <div
                                                class="text-sm sm:text-lg flex items-center justify-center font-nums"
                                                style="color: {getRarityColor(
                                                    row.rarity,
                                                )}"
                                            >
                                                {row.rarity}
                                            </div>

                                            <div
                                                class="flex items-center min-w-0 pr-1 sm:pr-2"
                                            >
                                                <div
                                                    role="button"
                                                    tabindex="0"
                                                    on:click={() => row.isToken ? openItemModal(row.tokenItemId) : (isWeapon ? openItemModal(itemId) : goto(`/operators/${itemId}`))}
                                                    on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && (row.isToken ? openItemModal(row.tokenItemId) : (isWeapon ? openItemModal(itemId) : goto(`/operators/${itemId}`)))}
                                                    class="relative inline-flex items-center max-w-full cursor-pointer group/item outline-none"
                                                >
                                                    <div
                                                        class="relative z-10 flex-shrink-0"
                                                    >
                                                        <div
                                                            class="w-8 h-8 sm:w-10 sm:h-10 rounded-full overflow-hidden border sm:border-2 shadow-sm relative transition-all duration-200 group-hover/item:shadow-md group-hover/item:opacity-90
                                                            {isWeapon ? getWeaponBg(row.rarity) : 'bg-transparent'}"
                                                            style="border-color: {getRarityColor(
                                                                row.rarity,
                                                            )}"
                                                        >
                                                            <Image
                                                                id={itemId}
                                                                variant={isWeapon
                                                                    ? "weapon-icon"
                                                                    : "operator-icon"}
                                                                alt={row.name}
                                                                className="w-full h-full object-cover transform {isWeapon
                                                                    ? 'scale-[1.45]'
                                                                    : 'scale-110'}"
                                                            />
                                                        </div>
                                                        {#if row.isNew}
                                                            <div
                                                                class="absolute -top-1 -right-1 bg-[#D84C38]/85 text-white text-[7px] sm:text-[8px] leading-none font-bold px-1 sm:px-1.5 py-0.5 rounded sm:rounded-md z-20 pointer-events-none"
                                                            >
                                                                NEW
                                                            </div>
                                                        {/if}
                                                    </div>

                                                    <div
                                                        class="relative bg-transparent -ml-4 pl-6 pr-2 sm:-ml-5 sm:pl-7 sm:pr-3 rounded-r-full border-y sm:border-y-2 border-r sm:border-r-2 border-l-0 min-w-0 w-full max-w-[280px] flex items-center h-8 sm:h-10 transition-colors duration-200 group-hover/item:bg-gray-100/50 dark:group-hover/item:bg-white/5"
                                                        style="border-color: {getRarityColor(
                                                            row.rarity,
                                                        )}"
                                                    >
                                                        <span
                                                            class="text-primary text-xs sm:text-sm font-medium leading-tight block w-full truncate cursor-pointer group-hover/item:text-yellow-600 dark:group-hover/item:text-yellow-400 transition-all duration-200"
                                                            title={translatedName}
                                                        >
                                                            {translatedName}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div
                                                class="flex items-center justify-center font-nums text-xs sm:text-base gap-0.5 sm:gap-1"
                                                style="color: {getRarityColor(
                                                    row.rarity,
                                                )}"
                                            >
                                                {#if row.isToken}
                                                    <Tooltip text={`${$t("stats.bonus_copy")} (${row.milestoneCount})`}>
                                                        <div class="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center">
                                                            <Image
                                                                id={row.tokenItemId}
                                                                variant="item-icon"
                                                                size="100%"
                                                                alt={translatedName}
                                                                className="w-full h-full object-contain"
                                                            />
                                                        </div>
                                                    </Tooltip>
                                                {:else if row.isFree}
                                                    <span class="text-[#5DBE5A] font-bold text-[10px] sm:text-xs">FREE</span>
                                                {:else}
                                                <span>{row.pity}</span>

                                                {#if row.rarity >= 5 && row.status && !row.isFree}
                                                    {#if row.rarity === 6 || !isWeapon}
                                                        {#if row.status === "won"}
                                                            {#if isWeaponType || (!bannerType.includes("standard") && !bannerType.includes("new"))}
                                                                <Tooltip
                                                                    textKey={isWeaponType
                                                                        ? "status.wonWeapon"
                                                                        : "status.won"}
                                                                >
                                                                    <Icon
                                                                        name="star"
                                                                        class="w-3 h-3 sm:w-4 sm:h-4 text-[#D0926E]"
                                                                    />
                                                                </Tooltip>
                                                            {/if}
                                                        {:else if row.status === "lost"}
                                                            <Tooltip
                                                                textKey={isWeaponType
                                                                    ? "status.lostWeapon"
                                                                    : "status.lost"}
                                                            >
                                                                <Icon
                                                                    name="lost"
                                                                    class="w-3 h-3 sm:w-4 sm:h-4 text-[#D0926E]"
                                                                />
                                                            </Tooltip>
                                                        {:else if row.status === "guaranteed" && !isAllWeaponCategory}
                                                            <Tooltip
                                                                textKey={`${$t("status.guaranteed")} ${isWeapon ? "80" : "120"}`}
                                                            >
                                                                <Icon
                                                                    name="guaranteed"
                                                                    class="w-3 h-3 sm:w-4 sm:h-4 text-[#D0926E]"
                                                                />
                                                            </Tooltip>
                                                        {/if}
                                                    {/if}
                                                {/if}
                                                {/if}
                                            </div>

                                            <div
                                                class="text-secondary font-nums text-[10px] sm:text-xs whitespace-nowrap"
                                            >
                                                <span class="block sm:hidden">{formatDateShort(row.time, $currentUiLocale)}</span>
                                                <span class="hidden sm:block">
                                                    {formatDateFull(row.time, $currentUiLocale)}
                                                </span>
                                            </div>

                                            <div class="flex justify-end">
                                                {#if currentBanner}
                                                    <button
                                                        class="group relative h-7 w-12 sm:h-10 sm:w-20 rounded sm:rounded-md shadow-sm border border-gray-200 dark:border-[#7A7A7A] overflow-hidden hover:ring-2 hover:ring-[#e44e25] transition-all focus:outline-none bg-gray-100"
                                                        on:click={() =>
                                                            (selectedBanner =
                                                                currentBanner)}
                                                        title={getBannerLabel(currentBanner)}
                                                    >
                                                        <img
                                                            src={getBannerImage(
                                                                currentBanner.id,
                                                            ) ||
                                                                "/images/banners/unknown.jpg"}
                                                            alt={currentBanner.name}
                                                            loading="lazy"
                                                            decoding="async"
                                                            class="h-full w-full object-cover transition-transform"
                                                            on:error={(e) =>
                                                                ((e.currentTarget as HTMLImageElement).style.display =
                                                                    "none")}
                                                        />

                                                        <div
                                                            class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors"
                                                        ></div>
                                                    </button>
                                                {:else}
                                                    <div
                                                        class="h-6 w-10 sm:h-6 sm:w-12 bg-gray-50 rounded border border-gray-100 flex items-center justify-center"
                                                    >
                                                        <span
                                                            class="text-[10px] text-gray-300"
                                                            >-</span
                                                        >
                                                    </div>
                                                {/if}
                                            </div>
                                        </div>
                                    </div>
                                {/each}
                                {#if hasMoreRows}
                                    <div use:observeSentinel class="h-1 w-full"></div>
                                {/if}
                            {/if}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
<BannerModal
    banner={selectedBanner}
    pageContext={bannerType}
    on:close={() => (selectedBanner = null)}
/>

<style>
    .records-grid {
        display: grid;
        gap: 0.25rem;
        align-items: center;
        grid-template-columns: 28px 24px minmax(70px, 1fr) 32px 100px 50px;
    }

    .pull-row {
        content-visibility: auto;
        contain-intrinsic-size: auto 52px;
    }

    @media (min-width: 640px) {
        .records-grid {
            gap: 0.5rem;
            grid-template-columns: 40px 40px minmax(140px, 1fr) 60px 160px 80px;
        }
    }
</style>
