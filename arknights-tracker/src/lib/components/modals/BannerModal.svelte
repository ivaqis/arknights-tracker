<script lang="ts">
    import { browser } from "$app/environment";
    import { replaceState } from "$app/navigation";
    import { CardSize } from "$lib/components/cards/CardSize";
    import ItemStackCard from "$lib/components/cards/ItemStackCard.svelte";
    import OperatorCard from "$lib/components/cards/OperatorCard.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import EventBadge from "$lib/components/events/EventBadge.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import ImageLightbox from "$lib/components/ImageLightbox.svelte";
    import ItemTags from "$lib/components/ItemTags.svelte";
    import BannerStats from "$lib/components/modals/BannerStats.svelte";
    import Modal from "$lib/components/modals/Modal.svelte";
    import { characters } from "$lib/data/characters";
    import { items } from "$lib/data/items/items";
    import { weapons } from "$lib/data/weapons";
    import { itemStorage } from "$lib/dataStorages/items/itemStorage";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import { openItemModal } from "$lib/stores/itemModal";
    import { activeBannerModalData, openLocalBannerId } from "$lib/stores/bannerModal";
    import { currentUiLocale } from "$lib/stores/locale";
    import { parseWithServerOffset, formatDate } from "$lib/utils/dateUtils";
    import { getWeaponBg } from "$lib/utils/colorUtils";
    import { pullData } from "$lib/stores/pulls";
    import { createEventDispatcher, onDestroy, onMount } from "svelte";

    export const bannerId = undefined;
    /**
     * @type {any}
     */
    export let banner = null;
    /**
     * @type {string | null}
     */
    export let pageContext = null;

    const dispatch = createEventDispatcher();

    const { accounts, selectedId } = accountStore;

    let currentServerId = "3";

    $: isAsia = currentServerId === "2";

    let showServerTime = false;
    let isBannerZoomOpen = false;

    onMount(() => {
        if (typeof window !== "undefined") {
            if (banner && banner.id) {
                replaceState(`#banner-${banner.id}`, {});
            }
        }
        if (browser) {
            currentServerId = localStorage.getItem("ark_server_id") || "3";

            const savedTimePref = localStorage.getItem("show_server_time");
            if (savedTimePref !== null) {
                showServerTime = savedTimePref === "true";
            }

            if (banner && banner.id) {
                replaceState(`#banner-${banner.id}`, {});
            }
        }
    });

    function normalize(str: any) {
        return String(str || "")
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");
    }

    function formatTime(d: any, loc: any) {
        if (!d) return "";
        return formatDate(d, {
            day: "numeric",
            month: showServerTime ? "short" : "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }, { locale: loc, serverId: currentServerId, showServerTime });
    }

    function close() {
        isBannerZoomOpen = false;
        if (typeof window !== "undefined" && window.location.hash) {
            replaceState(window.location.pathname + window.location.search, {});
        }
        dispatch("close");
    }

    let trackedLocalId: string | null = null;

    $: isGlobalInstance = Boolean(banner && banner === $activeBannerModalData);

    $: if (!isGlobalInstance) {
        const nextId = banner?.id || null;
        if (nextId !== trackedLocalId) {
            if (trackedLocalId && $openLocalBannerId === trackedLocalId) {
                openLocalBannerId.set(null);
            }
            trackedLocalId = nextId;
            if (trackedLocalId) {
                openLocalBannerId.set(trackedLocalId);
            }
        }
    } else if (trackedLocalId) {
        if ($openLocalBannerId === trackedLocalId) {
            openLocalBannerId.set(null);
        }
        trackedLocalId = null;
    }

    $: if (!isGlobalInstance && banner && $activeBannerModalData) {
        close();
    }

    onDestroy(() => {
        if (trackedLocalId && $openLocalBannerId === trackedLocalId) {
            openLocalBannerId.set(null);
        }
    });

    $: isEvent =
        banner?.type === "web" ||
        banner?.type === "ingame" ||
        banner?.originalType === "ingame" ||
        banner?.originalType === "web" ||
        (typeof banner?.id === "string" && banner?.id.startsWith("ev"));

    $: imageVariant = isEvent ? "event-icon" : "banner-icon";
    $: bannerImageId = banner?.icon || banner?.id || null;
    $: bannerAlt = banner
        ? (isEvent && banner.title
            ? ($t(banner.title) !== banner.title ? $t(banner.title) : banner.name || banner.title)
            : banner.name || banner.id || "")
        : "";
    $: if (!banner) {
        isBannerZoomOpen = false;
    }

    $: isWeaponBanner = (() => {
        if (!banner) return false;
        const id = (banner.id || "").toLowerCase();
        const type = (banner.type || "").toLowerCase();
        const origType = (banner.originalType || "").toLowerCase();
        const ctx = (pageContext || "").toLowerCase();
        return (
            type === "weapon" ||
            type === "weap-special" ||
            type === "weap-standard" ||
            type === "weap-rerun" ||
            type === "weapon_rerun" ||
            origType === "weapon" ||
            origType === "weap-special" ||
            origType === "weap-standard" ||
            origType === "weap-rerun" ||
            origType === "weapon_rerun" ||
            id.includes("weap") ||
            id.includes("wepon") ||
            id.includes("wpn") ||
            ctx.includes("weap") ||
            ctx.includes("wepon") ||
            banner.isWeapon === true ||
            (Array.isArray(banner.passWeapons) && banner.passWeapons.length > 0) ||
            (Array.isArray(banner.featuredWeapons) && banner.featuredWeapons.length > 0)
        );
    })();

    $: categoryPulls = (() => {
        if (!banner || !$pullData) return [];

        let keysToCheck = [];

        const id = (banner.id || "").toLowerCase();
        const type = (banner.type || "").toLowerCase();

        if (isWeaponBanner) {
            if (banner.id) keysToCheck.push(banner.id);
            if (
                id.includes("constant") ||
                id.includes("standard") ||
                type === "weap-standard"
            ) {
                keysToCheck.push(
                    "weap-standard",
                    "weapon-standard",
                    "wepon-standard",
                    "standard-weapon"
                );
            } else if (type === "weap-rerun" || type === "weapon_rerun" || id.includes("rerun")) {
                keysToCheck.push(
                    "weap-rerun",
                    "weapon_rerun",
                    "weapon-rerun",
                    "rerun-weapon"
                );
            } else {
                keysToCheck.push(
                    "weap-special",
                    "weapon-special",
                    "wepon-special",
                    "special-weapon",
                    "weapon",
                    "wepon"
                );
            }
        } else {
            if (
                id === "standard" ||
                id.includes("standard") ||
                type === "standard"
            ) {
                keysToCheck = ["standard"];
            } else if (id.includes("new") || type === "new-player") {
                keysToCheck = ["new-player", "new"];
            } else if (id.includes("joint") || type === "joint") {
                keysToCheck = ["joint"];
            } else if (id.includes("rerun") || type === "rerun") {
                keysToCheck = ["rerun"];
            } else {
                keysToCheck = ["special"];
            }
            if (banner.id) keysToCheck.push(banner.id);
        }

        for (const key of keysToCheck) {
            const data = $pullData[key];
            if (data && Array.isArray(data.pulls) && data.pulls.length > 0) {
                return data.pulls;
            }
        }
        return [];
    })();

    const itemMap = { ...characters, ...weapons };

    $: featuredItems = (() => {
        if (!banner) return [];
        const ids = [
            ...(banner.featured6 || []),
            ...(banner.featured5 || []),
            ...(banner.passWeapons || []),
            ...(banner.featuredWeapons || []),
        ];
        return ids
            .map((id) => {
                const item = itemMap[id];
                if (!item) return null;
                return { ...item, isWeapon: !!weapons[id] };
            })
            .filter(Boolean);
    })();

    $: featuredList = (() => {
        if (!banner) return [];
        return [
            ...(banner.featured6 || []),
            ...(banner.featured5 || []),
            ...(banner.passWeapons || []),
            ...(banner.featuredWeapons || []),
        ];
    })();

    const checkIsFeatured = (itemName: any) => {
        const normItem = normalize(itemName);
        return featuredList.some((fid) => {
            const c = characters[fid];
            if (c && normalize(c.name) === normItem) return true;
            const w = weapons[fid];
            if (w && normalize(w.name) === normItem) return true;
            if (normalize(fid) === normItem) return true;
            return false;
        });
    };

    $: startStr =
        banner && isAsia && banner.startTimeAsia
            ? banner.startTimeAsia
            : banner?.startTime;
    $: endStr =
        banner && isAsia && banner.endTimeAsia
            ? banner.endTimeAsia
            : banner?.endTime;

    $: realStart = startStr ? parseWithServerOffset(startStr, currentServerId) : new Date();
    $: realEnd = endStr ? parseWithServerOffset(endStr, currentServerId) : null;

    $: bannerData = (() => {
        if (!banner || !categoryPulls.length || isEvent) {
            return { pulls: [], stats: {} };
        }

        const bStart = realStart.getTime();
        const bEnd = realEnd ? realEnd.getTime() : Infinity;

        const fullHistory = [...categoryPulls].sort((a, b) => {
            const tA = new Date(a.time).getTime();
            const tB = new Date(b.time).getTime();
            if (tA !== tB) return tA - tB;
            return (a.seqId || 0) - (b.seqId || 0);
        });

        let simPity5 = 0;
        let simPity6 = 0;

        const historyWithPity = fullHistory.map((pull) => {
            const p = { ...pull };
            const isFree = p.isFree === true || String(p.isFree) === "true";
            if (!isFree) {
                simPity5++;
                simPity6++;
            }

            p.calculatedPity6 =
                p.pity !== undefined && p.pity !== null
                    ? Number(p.pity)
                    : isFree
                      ? 1
                      : simPity6;
            p.calculatedPity5 = isFree ? 1 : simPity5;
            if (p.rarity === 6 && !isFree) simPity6 = 0;
            if (p.rarity === 5 && !isFree) simPity5 = 0;

            return p;
        });

        const filtered = historyWithPity.filter((pull) => {
            if (pull.rawPoolId === banner.id || pull.bannerId === banner.id)
                return true;

            const pullTime = new Date(pull.time).getTime();
            const timeMatch = pullTime >= bStart && pullTime <= bEnd;
            if (!timeMatch) return false;

            const isGenericType = [
                "special",
                "standard",
                "weapon",
                "weap-special",
                "weap-standard",
                "weap-rerun",
                "weapon_rerun",
                "rerun",
                "new-player",
                "joint",
            ].some((t) => pull.bannerId?.includes(t));

            const typesMatch = isWeaponBanner
                ? pull.type === "weapon"
                : pull.type === "character";

            if (
                !isWeaponBanner &&
                (banner.id === "standard" || banner.id === "1")
            ) {
                return pull.bannerId === "standard" || pull.bannerId === "1";
            }

            return isGenericType && typesMatch;
        });

        if (filtered.length === 0) return { pulls: [], stats: {} };
        const isJointBanner =
            banner?.type === "joint" || banner?.id?.includes("joint");
        const hardPityLimit = isWeaponBanner || isJointBanner ? 80 : 120;
        let count6 = 0,
            count5 = 0;
        let sumPity6 = 0,
            sumPity5 = 0;
        let total5050 = 0,
            won5050 = 0;
        let localRateUpCounter = 0;

        const processed = filtered
            .map((pull) => {
                const p = { ...pull };
                const isFree = p.isFree === true || String(p.isFree) === "true";

                if (!isFree) {
                    localRateUpCounter++;
                }
                const isHardPityTriggered = localRateUpCounter >= hardPityLimit;

                if (p.rarity === 6) {
                    if (!isFree) {
                        count6++;
                        sumPity6 += p.calculatedPity6;
                    }

                    p.realPity = p.calculatedPity6;
                    const isFeatured = checkIsFeatured(p.name);

                    if (!isFree) {
                        if (isFeatured) {
                            if (!isHardPityTriggered) {
                                total5050++;
                                won5050++;
                            }
                            localRateUpCounter = 0;
                        } else {
                            if (!isHardPityTriggered) {
                                total5050++;
                            }
                        }
                    }
                } else if (p.rarity === 5) {
                    if (!isFree) {
                        count5++;
                        sumPity5 += p.calculatedPity5;
                    }
                    p.realPity = p.calculatedPity5;
                } else {
                    p.realPity = 1;
                }
                return p;
            })
            .reverse();

        const total = processed.length;

        return {
            pulls: processed,
            stats: {
                total,
                count6,
                count5,
                percent6:
                    total > 0 ? ((count6 / total) * 100).toFixed(2) : "0.00",
                percent5:
                    total > 0 ? ((count5 / total) * 100).toFixed(2) : "0.00",
                avg6: count6 > 0 ? (sumPity6 / count6).toFixed(1) : "0.0",
                avg5: count5 > 0 ? (sumPity5 / count5).toFixed(1) : "0.0",
                winRate: {
                    won: won5050,
                    total: total5050,
                    percent:
                        total5050 > 0
                            ? ((won5050 / total5050) * 100).toFixed(0)
                            : 0,
                },
            },
        };
    })();

    $: bannerPulls = bannerData.pulls;
    $: bannerStats = bannerData.stats;
    $: now = new Date();
    $: isEnded = realEnd && now > realEnd;
    $: isActive = now >= realStart && (!realEnd || now <= realEnd);
    $: isUpcoming = now < realStart;
    $: diff = (() => {
        if (!banner || !realStart) return 0;
        if (!realEnd && isActive) return now.getTime() - realStart.getTime();
        if (isActive && realEnd) return realEnd.getTime() - now.getTime();
        if (isEnded && realEnd) return now.getTime() - realEnd.getTime();
        if (isUpcoming) return realStart.getTime() - now.getTime();
        return 0;
    })();

    $: timeData = diff
        ? {
              days: Math.floor(diff / 86400000),
              hours: Math.floor((diff / 3600000) % 24),
              minutes: Math.floor((diff / 60000) % 60),
          }
        : { days: 0, hours: 0, minutes: 0 };

    const charactersByGameId = Object.fromEntries(
        Object.values(characters)
            .filter((c) => c?.gameId)
            .map((c) => [c.gameId, c]),
    );
    const weaponsByGameId = Object.fromEntries(
        Object.values(weapons)
            .filter((w) => w?.gameId)
            .map((w) => [w.gameId, w]),
    );

    function findCharacterReward(id: string) {
        return characters[id] || charactersByGameId[id] || null;
    }

    function findWeaponReward(id: string) {
        return weapons[id] || weaponsByGameId[id] || null;
    }

    $: isGroupedRewards =
        Array.isArray(banner?.rewards) &&
        banner.rewards.length > 0 &&
        (banner.rewards[0]?.day !== undefined ||
            banner.rewards[0]?.items !== undefined ||
            banner.rewards[0]?.label !== undefined);

    function sortRewardList(list: any[]) {
        return [...list].sort((a, b) => {
            const charA = findCharacterReward(a.id);
            const charB = findCharacterReward(b.id);
            const wpnA = findWeaponReward(a.id);
            const wpnB = findWeaponReward(b.id);
            const typeRankA = charA ? 2 : wpnA ? 1 : 0;
            const typeRankB = charB ? 2 : wpnB ? 1 : 0;
            if (typeRankB !== typeRankA) return typeRankB - typeRankA;
            const itemA = itemStorage.byGameId.get(a.id);
            const itemB = itemStorage.byGameId.get(b.id);
            const rarityA = charA?.rarity ?? wpnA?.rarity ?? itemA?.rarity ?? items?.[a.id]?.rarity ?? 3;
            const rarityB = charB?.rarity ?? wpnB?.rarity ?? itemB?.rarity ?? items?.[b.id]?.rarity ?? 3;
            if (rarityB !== rarityA) return rarityB - rarityA;
            const countA = Number(a.count) || 0;
            const countB = Number(b.count) || 0;
            if ((countB > 0) !== (countA > 0)) return countB > 0 ? 1 : -1;
            return countB - countA;
        });
    }

    $: isGroupedUniqueRewards =
        Array.isArray(banner?.uniqueRewards) &&
        banner.uniqueRewards.length > 0 &&
        (banner.uniqueRewards[0]?.day !== undefined ||
            banner.uniqueRewards[0]?.items !== undefined ||
            banner.uniqueRewards[0]?.label !== undefined);

    $: sortedUniqueRewards = !isGroupedUniqueRewards && Array.isArray(banner?.uniqueRewards)
        ? sortRewardList(banner.uniqueRewards)
        : [];

    $: sortedFlatRewards = !isGroupedRewards && Array.isArray(banner?.rewards)
        ? sortRewardList(banner.rewards)
        : [];

    function marquee(node: HTMLElement, _dep?: any) {
        let anim: Animation | null = null;

        function start() {
            const parent = node.parentElement;
            if (!parent) return;

            const overflow = node.scrollWidth - parent.clientWidth;
            if (overflow <= 2) return;

            if (anim) {
                anim.cancel();
            }

            const duration = Math.max(2000, overflow * 40);

            anim = node.animate(
                [
                    { transform: "translateX(0)", offset: 0 },
                    { transform: "translateX(0)", offset: 0.15 },
                    { transform: `translateX(-${overflow + 4}px)`, offset: 0.85 },
                    { transform: `translateX(-${overflow + 4}px)`, offset: 1 },
                ],
                {
                    duration,
                    iterations: Infinity,
                    direction: "alternate",
                    easing: "ease-in-out",
                },
            );
        }

        function stop() {
            if (anim) {
                anim.cancel();
                anim = null;
            }
            node.style.transform = "";
        }

        const anchor = node.closest("a") || node.parentElement;
        if (anchor) {
            anchor.addEventListener("mouseenter", start);
            anchor.addEventListener("mouseleave", stop);
            anchor.addEventListener("touchstart", start, { passive: true });
            anchor.addEventListener("touchend", stop, { passive: true });
        }

        return {
            update() {
                stop();
            },
            destroy() {
                stop();
                if (anchor) {
                    anchor.removeEventListener("mouseenter", start);
                    anchor.removeEventListener("mouseleave", stop);
                    anchor.removeEventListener("touchstart", start);
                    anchor.removeEventListener("touchend", stop);
                }
            },
        };
    }
</script>

<Modal isOpen={!!banner} on:close={close}>
    <div
        class="bg-surface rounded-2xl shadow-2xl max-w-md w-full overflow-hidden relative animate-in zoom-in-95 duration-200 flex flex-col cursor-auto"
    >
            {#if banner}
                <div class="absolute top-3 left-3 z-20 pointer-events-none">
                    <EventBadge event={banner} />
                </div>
            {/if}

            <button
                class="hover:bg-[#FACC15] text-white hover:text-[#21272C] absolute top-3 right-3 z-20 p-2 bg-black/30 text-white rounded-full transition-colors backdrop-blur-md cursor-pointer"
                on:click={close}
            >
                <Icon name="close" class="w-5 h-5" />
            </button>

            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="aspect-[32/9] w-full relative bg-gray-100 group {bannerImageId ? 'cursor-zoom-in' : ''}"
                on:click={() => {
                    if (bannerImageId) isBannerZoomOpen = true;
                }}
            >
                <Image
                    item={banner}
                    interactive={true}
                    variant={imageVariant}
                    className="w-full h-full"
                    alt={bannerAlt}
                    style="object-fit: cover;"
                />
                <div
                    class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none"
                ></div>
                <div
                    class="absolute bottom-0 left-0 right-0 p-5 cursor-auto"
                    on:click|stopPropagation
                >
                    <h3
                        class="text-white font-bold text-2xl leading-tight drop-shadow-lg mb-1"
                    >
                        {#if isEvent && banner.title}
                            {$t(banner.title) !== banner.title
                                ? $t(banner.title)
                                : banner.name || banner.title || banner.id}
                        {:else}
                            {$t(`banners.${banner.id}`) !==
                            `banners.${banner.id}`
                                ? $t(`banners.${banner.id}`)
                                : banner.name || banner.id}
                        {/if}
                    </h3>
                    <div class="flex items-center justify-between gap-2">
                        <div
                            class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-bold backdrop-blur-md border border-white/10 shadow-sm {isActive
                                ? 'bg-green-500/20 text-green-300'
                                : ''} {isEnded
                                ? 'bg-gray-500/40 text-gray-300'
                                : ''} {isUpcoming
                                ? 'bg-blue-500/20 text-blue-300'
                                : ''}"
                        >
                            <span
                                class="w-1.5 h-1.5 rounded-full {isActive
                                    ? 'bg-green-400 animate-pulse'
                                    : isEnded
                                      ? 'bg-gray-400'
                                      : 'bg-blue-400'}"
                            ></span>
                            {#if isActive}{$t("status.active")}{:else if isEnded}{$t("status.ended")}{:else}{$t("status.upcoming")}{/if}
                        </div>

                        {#if banner.version}
                            <div
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium backdrop-blur-md border border-white/10 shadow-sm bg-gray-500/40 text-gray-300"
                            >
                                {String(banner.version).startsWith("v") ? banner.version : `v${banner.version}`}
                            </div>
                        {/if}
                    </div>
                </div>
            </div>

            <div
                class="py-4 px-6 space-y-6 overflow-y-auto max-h-[70vh] custom-scrollbar"
            >
                <div class="space-y-3">
                    <div class="flex justify-between items-start text-sm">
                        <div class="flex flex-col gap-0.5">
                            <span
                                class="text-muted text-sm font-bold"
                                >{$t("systemNames.start")}</span
                            >
                            <span
                                class="font-nums font-medium text-primary"
                                >{formatTime(realStart, $currentUiLocale)}</span
                            >
                        </div>
                        <div class="flex flex-col gap-0.5 text-right">
                            <span
                                class="text-muted text-sm font-bold"
                                >{$t("systemNames.end")}</span
                            >
                            <span
                                class="font-nums font-medium text-primary"
                                >{banner.isPermanent || !realEnd
                                    ? "∞"
                                    : formatTime(realEnd, $currentUiLocale)}</span
                            >
                        </div>
                    </div>

                    <div
                        class="p-3 bg-surface-input rounded-xl border border-line-subtle text-center"
                    >
                        {#if !realEnd}
                            <div
                                class="text-secondary text-xs mb-0.5"
                            >
                                {$t("systemNames.status")}
                            </div>
                            <div
                                class="text-blue-600 font-bold font-nums text-lg leading-none"
                            >
                                {$t("timer.ongoing_active", {
                                    n: timeData.days,
                                })}
                            </div>
                        {:else if isUpcoming}
                            <div
                                class="text-secondary text-xs mb-0.5"
                            >
                                {$t("systemNames.startsIn")}
                            </div>
                            <div
                                class="text-blue-600 dark:text-blue-500 font-bold font-nums text-lg leading-none"
                            >
                                {#if timeData.days > 0}
                                    {$t("timer.starts_in_d_h", {
                                        d: timeData.days,
                                        h: timeData.hours,
                                    })}
                                {:else if timeData.hours > 0}
                                    {$t("timer.starts_in_h_m", {
                                        h: timeData.hours,
                                        m: timeData.minutes,
                                    })}
                                {:else}
                                    {$t("timer.starts_in_m", {
                                        m: timeData.minutes,
                                    })}
                                {/if}
                            </div>
                        {:else if banner.isPermanent}
                            <div
                                class="text-secondary text-xs mb-0.5"
                            >
                                {$t("systemNames.status")}
                            </div>
                            <div
                                class="text-secondary font-bold font-nums text-lg leading-none uppercase tracking-wide"
                            >
                                {$t("timer.permanent")}
                            </div>
                        {:else if isActive}
                            <div
                                class="text-secondary text-xs mb-0.5"
                            >
                                {$t("systemNames.timeRemaining")}
                            </div>
                            <div
                                class="text-green-600 dark:text-green-500 font-bold font-nums text-lg leading-none"
                            >
                                {#if timeData.days > 0}
                                    {$t("timer.left_d_h", {
                                        d: timeData.days,
                                        h: timeData.hours,
                                    })}
                                {:else if timeData.hours > 0}
                                    {$t("timer.left_h_m", {
                                        h: timeData.hours,
                                        m: timeData.minutes,
                                    })}
                                {:else}
                                    {$t("timer.left_m", {
                                        m: timeData.minutes,
                                    })}
                                {/if}
                            </div>
                        {:else if isEnded}
                            <div
                                class="text-secondary text-xs mb-0.5"
                            >
                                {$t("status.ended")}
                            </div>
                            <div
                                class="text-gray-400 font-bold font-nums text-base leading-none"
                            >
                                {$t("timer.days_ago", { n: timeData.days })}
                            </div>
                        {/if}
                    </div>
                    {#if banner.webUrl}
                        <a
                            href={banner.webUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="group flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-line hover:border-[#E9CF49] hover:dark:border-[#77776A] hover:dark:bg-[#4E4E45] hover:bg-[#fff9f5] transition-all duration-200"
                        >
                            <div class="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                                <div
                                    class="w-8 h-8 shrink-0 rounded-full bg-surface-muted group-hover:bg-[#E9CF49]/10 flex items-center justify-center text-secondary group-hover:text-[#D4BE48] transition-colors"
                                >
                                    <Icon name="link" class="w-4 h-4" />
                                </div>
                                <div class="flex flex-col min-w-0 flex-1 overflow-hidden leading-tight">
                                    <div class="overflow-hidden w-full">
                                        <span
                                            use:marquee={$currentUiLocale}
                                            class="font-bold text-sm text-primary group-hover:text-[#E9CF49] transition-colors whitespace-nowrap block w-fit"
                                            >{$t("page.openWebEvent")}</span
                                        >
                                    </div>
                                    <div class="overflow-hidden w-full mt-0.5">
                                        <span
                                            use:marquee={$currentUiLocale}
                                            class="text-xs text-gray-400 whitespace-nowrap block w-fit"
                                            >{$t("page.detailsWebEvent")}</span
                                        >
                                    </div>
                                </div>
                            </div>
                            <Icon name="sendToLink" class="w-3.5 h-3.5 shrink-0 text-gray-400 group-hover:text-[#D4BE48] transition-colors ml-2" />
                        </a>
                    {/if}

                    {#if banner.officialUrl || banner.url}
                        <div class="grid {banner.officialUrl && banner.url ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-2">
                            {#if banner.officialUrl}
                                <a
                                    href={banner.officialUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="group flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-line hover:border-[#E9CF49] hover:dark:border-[#77776A] hover:dark:bg-[#4E4E45] hover:bg-[#fff9f5] transition-all duration-200 min-w-0"
                                >
                                    <div class="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                                        <div
                                            class="w-8 h-8 shrink-0 rounded-full bg-surface-muted group-hover:bg-[#E9CF49]/10 flex items-center justify-center text-primary group-hover:text-[#D4BE48] transition-colors"
                                        >
                                            <Icon name="gryphline" class="w-4 h-4" />
                                        </div>
                                        <div class="flex flex-col min-w-0 flex-1 overflow-hidden leading-tight">
                                            <div class="overflow-hidden w-full">
                                                <span
                                                    use:marquee={$currentUiLocale}
                                                    class="font-bold text-sm text-primary group-hover:text-[#E9CF49] transition-colors whitespace-nowrap block w-fit"
                                                    >{$t("page.openOfficialSource")}</span
                                                >
                                            </div>
                                            <div class="overflow-hidden w-full mt-0.5">
                                                <span
                                                    use:marquee={$currentUiLocale}
                                                    class="text-xs text-gray-400 whitespace-nowrap block w-fit"
                                                    >{$t("page.detailsOfficialSource")}</span
                                                >
                                            </div>
                                        </div>
                                    </div>
                                    <Icon name="sendToLink" class="w-3.5 h-3.5 shrink-0 text-gray-400 group-hover:text-[#D4BE48] transition-colors ml-2" />
                                </a>
                            {/if}

                            {#if banner.url}
                                <a
                                    href={banner.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="group flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-line hover:border-[#E9CF49] hover:dark:border-[#77776A] hover:dark:bg-[#4E4E45] hover:bg-[#fff9f5] transition-all duration-200 min-w-0"
                                >
                                    <div class="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                                        <div
                                            class="w-8 h-8 shrink-0 rounded-full bg-surface-muted group-hover:bg-[#E9CF49]/10 flex items-center justify-center text-primary group-hover:text-[#D4BE48] transition-colors"
                                        >
                                            <Icon name="twitter" class="w-4 h-4" />
                                        </div>
                                        <div class="flex flex-col min-w-0 flex-1 overflow-hidden leading-tight">
                                            <div class="overflow-hidden w-full">
                                                <span
                                                    use:marquee={$currentUiLocale}
                                                    class="font-bold text-sm text-primary group-hover:text-[#E9CF49] transition-colors whitespace-nowrap block w-fit"
                                                    >{$t("page.openXSource")}</span
                                                >
                                            </div>
                                            <div class="overflow-hidden w-full mt-0.5">
                                                <span
                                                    use:marquee={$currentUiLocale}
                                                    class="text-xs text-gray-400 whitespace-nowrap block w-fit"
                                                    >{$t("page.detailsXSource")}</span
                                                >
                                            </div>
                                        </div>
                                    </div>
                                    <Icon name="sendToLink" class="w-3.5 h-3.5 shrink-0 text-gray-400 group-hover:text-[#D4BE48] transition-colors ml-2" />
                                </a>
                            {/if}
                        </div>
                    {/if}
                </div>

                {#if banner.uniqueRewards && banner.uniqueRewards.length > 0}
                    <div class="space-y-3">
                        <div class="flex items-center gap-2">
                            <span
                                class="text-gray-400 text-[10px] font-bold uppercase tracking-widest"
                            >
                                {$t("systemNames.uniqueRewards")}
                            </span>
                            <div
                                class="h-px flex-1 bg-surface-hover"
                            ></div>
                        </div>

                        {#if isGroupedUniqueRewards}
                            <div class="space-y-1.5">
                                {#each banner.uniqueRewards as group, index}
                                    {@const groupItems = sortRewardList(
                                        group.items ||
                                            group.rewards ||
                                            (group.id ? [group] : []),
                                    )}
                                    <div class="flex flex-col items-start gap-2 py-2 px-3 rounded-xl bg-surface-muted/80 border border-gray-100 dark:border-[#444444]/60">
                                        <span class="shrink-0 min-w-[56px] text-center px-2 py-0.5 rounded-lg text-[11px] font-bold bg-gray-200/80 dark:bg-[#444444] text-primary select-none">
                                            {#if group.label}
                                                {$t(group.label) !== group.label ? $t(group.label) : group.label}
                                            {:else if group.name}
                                                {$t(group.name) !== group.name ? $t(group.name) : group.name}
                                            {:else}
                                                {$t("systemNames.dayN", {
                                                    n: group.day ?? index + 1,
                                                })}
                                            {/if}
                                        </span>
                                        <div class="flex flex-wrap gap-1.5 items-end">
                                            {#each groupItems as reward (reward.id)}
                                                {@const sItem = itemStorage.byGameId.get(reward.id)}
                                                {#if sItem}
                                                    <button
                                                        type="button"
                                                        class="shrink-0 cursor-pointer text-left focus:outline-none"
                                                        on:click={() => openItemModal(reward.id)}
                                                    >
                                                        <ItemStackCard
                                                            item={sItem}
                                                            amount={reward.count && Number(reward.count) > 0 ? Number(reward.count) : null}
                                                            size={CardSize.MICRO}
                                                            showTooltip={true}
                                                            showHoverEffect={true}
                                                        />
                                                    </button>
                                                {:else}
                                                    <ItemTags size="md" rewards={[reward]} />
                                                {/if}
                                            {/each}
                                        </div>
                                    </div>
                                {/each}
                            </div>
                        {:else}
                            <div class="flex flex-wrap gap-1.5 items-end">
                                {#each sortedUniqueRewards as reward (reward.id)}
                                    {@const sItem = itemStorage.byGameId.get(reward.id)}
                                    {#if sItem}
                                        <button
                                            type="button"
                                            class="shrink-0 cursor-pointer text-left focus:outline-none"
                                            on:click={() => openItemModal(reward.id)}
                                        >
                                            <ItemStackCard
                                                item={sItem}
                                                amount={reward.count && Number(reward.count) > 0 ? Number(reward.count) : null}
                                                size={CardSize.MICRO}
                                                showTooltip={true}
                                                showHoverEffect={true}
                                            />
                                        </button>
                                    {:else}
                                        <ItemTags size="md" rewards={[reward]} />
                                    {/if}
                                {/each}
                            </div>
                        {/if}
                    </div>
                {/if}

                {#if banner.rewards && banner.rewards.length > 0}
                    <div class="space-y-3">
                        <div class="flex items-center gap-2">
                            <span
                                class="text-gray-400 text-[10px] font-bold uppercase tracking-widest"
                            >
                                {$t("systemNames.rewards")}
                            </span>
                            <div
                                class="h-px flex-1 bg-surface-hover"
                            ></div>
                        </div>

                        {#if isGroupedRewards}
                            <div class="space-y-1.5">
                                {#each banner.rewards as group, index}
                                    {@const isTierGroup = Boolean(group.label || group.name)}
                                    <div
                                        class="flex {isTierGroup
                                            ? 'flex-col items-start gap-2 py-2 px-3'
                                            : 'items-center gap-2.5 flex-wrap sm:flex-nowrap py-1.5 px-2.5'} rounded-xl bg-surface-muted/80 border border-gray-100 dark:border-[#444444]/60"
                                    >
                                        <span class="shrink-0 min-w-[56px] text-center px-2 py-0.5 rounded-lg text-[11px] font-bold bg-gray-200/80 dark:bg-[#444444] text-primary select-none">
                                            {#if group.label}
                                                {$t(group.label) !== group.label ? $t(group.label) : group.label}
                                            {:else if group.name}
                                                {$t(group.name) !== group.name ? $t(group.name) : group.name}
                                            {:else if group.day !== undefined}
                                                {$t("systemNames.dayN", {
                                                    n: group.day,
                                                })}
                                            {:else}
                                                {$t("systemNames.dayN", {
                                                    n: index + 1,
                                                })}
                                            {/if}
                                        </span>
                                        <ItemTags
                                            size="md"
                                            rewards={group.items ||
                                                group.rewards ||
                                                (group.id ? [group] : [])}
                                        />
                                    </div>
                                {/each}
                            </div>
                        {:else}
                            <div class="flex flex-wrap gap-1.5 items-end">
                                {#each sortedFlatRewards as reward (reward.id)}
                                    {@const charReward = findCharacterReward(reward.id)}
                                    {@const weaponReward = !charReward ? findWeaponReward(reward.id) : null}
                                    {@const sItem = !charReward && !weaponReward ? itemStorage.byGameId.get(reward.id) : null}
                                    {#if charReward}
                                        <OperatorCard
                                            operator={charReward}
                                            variant="small"
                                            className="w-[60px] h-[75px]"
                                        />
                                    {:else if weaponReward}
                                        <WeaponCard
                                            weapon={weaponReward}
                                            variant="small"
                                            asLink={false}
                                            onClick={() => openItemModal(weaponReward.id)}
                                            hideDarkness={true}
                                            className="w-[60px] h-[60px]"
                                        />
                                    {:else if sItem}
                                        <button
                                            type="button"
                                            class="shrink-0 cursor-pointer text-left focus:outline-none"
                                            on:click={() => openItemModal(reward.id)}
                                        >
                                            <ItemStackCard
                                                item={sItem}
                                                amount={reward.count && Number(reward.count) > 0 ? Number(reward.count) : null}
                                                size={CardSize.MICRO}
                                                showTooltip={true}
                                                showHoverEffect={true}
                                            />
                                        </button>
                                    {:else}
                                        <ItemTags size="md" rewards={[reward]} />
                                    {/if}
                                {/each}
                            </div>
                        {/if}
                    </div>
                {/if}

                {#if featuredItems.length > 0}
                    <div class="space-y-3">
                        <div class="flex items-center gap-2">
                            <span
                                class="text-gray-400 text-[10px] font-bold uppercase tracking-widest"
                            >
                                {#if isWeaponBanner || featuredItems.every((item) => item?.isWeapon)}
                                    {$t("page.banner.featuredWeapons")}
                                {:else}
                                    {$t("systemNames.featuredCharacters")}
                                {/if}
                            </span>
                            <div
                                class="h-px flex-1 bg-surface-hover"
                            ></div>
                        </div>

                        <div class="flex flex-wrap gap-2 justify-center">
                            {#each featuredItems as item}
                                {#if item?.isWeapon}
                                    <WeaponCard
                                        weapon={item}
                                        variant="small"
                                        asLink={false}
                                        onClick={() => item && openItemModal(item.id)}
                                        hideDarkness={true}
                                        className="w-[80px] h-[80px]"
                                    />
                                {:else}
                                    <OperatorCard
                                        operator={item}
                                        variant="small"
                                        className="w-[80px] h-[100px]"
                                    />
                                {/if}
                            {/each}
                        </div>
                    </div>
                {/if}

                {#if bannerPulls.length > 0}
                    <BannerStats
                        pulls={bannerPulls}
                        {banner}
                        stats={bannerStats}
                    />
                {/if}
            </div>
    </div>
</Modal>

<ImageLightbox
    isOpen={isBannerZoomOpen && Boolean(banner && bannerImageId)}
    imageId={bannerImageId}
    imageVariant={imageVariant}
    alt={bannerAlt}
    filename={banner?.id || "banner"}
    on:close={() => (isBannerZoomOpen = false)}
/>
