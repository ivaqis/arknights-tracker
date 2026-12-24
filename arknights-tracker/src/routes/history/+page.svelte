<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import { t } from "$lib/i18n";
    import { browser } from "$app/environment";
    import { banners } from "$lib/data/banners";
    import { characters } from "$lib/data/characters";
    import { weapons } from "$lib/data/weapons";

    import Image from "$lib/components/Image.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import BannerModal from "$lib/components/modals/BannerModal.svelte";
    import Select from "$lib/components/Select.svelte";

    let now = new Date();
    let timerInterval: ReturnType<typeof setInterval> | undefined;
    let currentTab = "operators"; // 'operators' | 'weapons'
    let sortBy = "max_wait"; // 'max_wait' | 'release'
    let selectedBanner: any = null;

    function parseDate(dateStr: string | null | undefined) {
        if (!dateStr) return new Date();
        if (
            dateStr.includes("Z") ||
            (dateStr.includes("T") && dateStr.includes("+"))
        ) {
            return new Date(dateStr);
        }
        return new Date(dateStr.replace(" ", "T") + "-05:00");
    }

    const excludedBanners = ["new_player_01", "standard_01"];
    const excludedOperators = ["pogranichnik", "ardelia"];

    $: versions = (() => {
        const vMap = new Map();
        banners.forEach((b) => {
            if (
                b.version &&
                !excludedBanners.includes(b.id) &&
                !b.id.startsWith("weaponbox_constant_")
            ) {
                const t = parseDate(b.startTime).getTime();
                if (!vMap.has(b.version) || t < vMap.get(b.version)) {
                    vMap.set(b.version, t);
                }
            }
        });
        return Array.from(vMap.entries())
            .sort((a, b) => a[1] - b[1])
            .map(([version, time], index) => ({ version, time, index }));
    })();

    const op6 = Object.values(characters).filter(
        (c) => c.rarity === 6 && !excludedOperators.includes(c.id),
    );
    const weap6 = Object.values(weapons).filter((w) => w.rarity === 6);

    const sortOptions = [
        {
            value: "max_wait",
            label: $t("systemNames.sortByWait"),
        },
        {
            value: "release",
            label: $t("systemNames.sortByRelease"),
        },
    ];

    $: processedItems = (() => {
        const sourceItems = currentTab === "operators" ? op6 : weap6;
        const validTypes = [
            "banner",
            "standard",
            "special",
            "joint",
            "new-player",
            "weapon",
            "rerun",
            "weapon_rerun",
        ];

        return sourceItems
            .map((item) => {
                const itemBanners = banners
                    .filter(
                        (b) =>
                            validTypes.includes(b.type) &&
                            b.featured6?.includes(item.id),
                    )
                    .filter(
                        (b) =>
                            !excludedBanners.includes(b.id) &&
                            !b.id.startsWith("weaponbox_constant_"),
                    )
                    .map((b) => ({
                        ...b,
                        startMs: parseDate(b.startTime).getTime(),
                        endMs: parseDate(b.endTime).getTime(),
                    }))
                    .filter((b) => b.startMs <= now.getTime())
                    .sort((a, b) => a.startMs - b.startMs)
                    .map((b, idx, arr) => {
                        const startVIndex = Math.max(
                            0,
                            versions.findIndex((v) => v.version === b.version),
                        );
                        let endVIndex = startVIndex;
                        for (let j = versions.length - 1; j >= 0; j--) {
                            if (versions[j].time <= b.endMs - 86400000) {
                                endVIndex = Math.max(startVIndex, j);
                                break;
                            }
                        }
                        let gapDays = 0;
                        let gapVersions = 0;
                        if (idx < arr.length - 1) {
                            const nextB = arr[idx + 1];
                            gapDays = Math.round(
                                (nextB.startMs - b.endMs) / 86400000,
                            );
                            const nextStartVIndex = Math.max(
                                0,
                                versions.findIndex(
                                    (v) => v.version === nextB.version,
                                ),
                            );
                            gapVersions = Math.max(
                                0,
                                nextStartVIndex - endVIndex,
                            );
                        }
                        return {
                            ...b,
                            startVIndex,
                            endVIndex,
                            gapDays,
                            gapVersions,
                        };
                    });

                if (itemBanners.length === 0) return null;

                const lastBanner = itemBanners[itemBanners.length - 1];
                const isCurrentlyActive =
                    now.getTime() >= lastBanner.startMs &&
                    now.getTime() <= lastBanner.endMs;
                const lastVersionIndex = versions.findIndex(
                    (v) => v.version === lastBanner.version,
                );
                const currentVersionIndex = versions.reduce(
                    (latestIdx, v, idx) =>
                        v.time <= now.getTime() ? idx : latestIdx,
                    0,
                );
                const isCurrentVersion = lastVersionIndex === currentVersionIndex;
                const diffMs = now.getTime() - lastBanner.endMs;
                const daysWaiting = Math.round(diffMs / 86400000);
                const daysLeft = isCurrentlyActive
                    ? Math.ceil((lastBanner.endMs - now.getTime()) / 86400000)
                    : 0;
                const daysOngoing = isCurrentlyActive
                    ? Math.floor(
                          (now.getTime() - lastBanner.startMs) / 86400000,
                      )
                    : 0;
                let versionsWaiting = 0;
                if (lastVersionIndex !== -1 && !isCurrentlyActive) {
                    versionsWaiting = Math.max(
                        0,
                        currentVersionIndex - lastVersionIndex,
                    );
                }

                return {
                    ...item,
                    banners: itemBanners,
                    firstStartMs: itemBanners[0].startMs,
                    daysWaiting,
                    versionsWaiting,
                    isCurrentlyActive,
                    daysLeft,
                    daysOngoing,
                    isCurrentVersion,
                };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
    })();

    $: sortedItems = [...processedItems].sort((a: any, b: any) => {
        if (sortBy === "max_wait") {
            if (a.isCurrentlyActive && !b.isCurrentlyActive) return 1;
            if (!a.isCurrentlyActive && b.isCurrentlyActive) return -1;
            return b.daysWaiting - a.daysWaiting;
        } else {
            return a.firstStartMs - b.firstStartMs;
        }
    });

    const BASE_COLUMN_WIDTH = 130;
    const ROW_HEIGHT = 44;
    const minScale = 0.25;
    const maxScale = 1.5;
    const scaleStep = 0.1;

    const STORAGE_KEY = "historyTimelineScale";
    let horizontalScale = 1;
    let scaleLoaded = false;

    function zoomIn() {
        horizontalScale = Math.min(maxScale, +(horizontalScale + scaleStep).toFixed(2));
    }

    function zoomOut() {
        horizontalScale = Math.max(minScale, +(horizontalScale - scaleStep).toFixed(2));
    }

    function resetScale() {
        horizontalScale = 1;
    }

    $: if (browser && scaleLoaded) {
        localStorage.setItem(STORAGE_KEY, String(horizontalScale));
    }

    $: columnWidth = Math.round(BASE_COLUMN_WIDTH * horizontalScale);

    $: timelineEnd = (versions.length - 1) * columnWidth;
    $: totalWidth = timelineEnd + 400;
    $: timelineWidth = getX(now.getTime(), columnWidth);

    function getX(input: string | number | null | undefined, colWidth = columnWidth) {
        if (!input) return 0;

        let timeMs;
        if (typeof input === "string") {
            const v = versions.find((x) => x.version === input);
            timeMs = v ? v.time : 0;
        } else {
            timeMs = input;
        }

        if (!timeMs) return 0;

        let activeIdx = -1;
        for (let i = 0; i < versions.length; i++) {
            if (versions[i].time <= timeMs) {
                activeIdx = i;
            } else {
                break;
            }
        }

        if (activeIdx === -1) {
            return 0;
        }

        const v = versions[activeIdx];
        const nextV = versions[activeIdx + 1];
        const duration = nextV ? nextV.time - v.time : 42 * 86400000;

        const progress = Math.min(1, Math.max(0, (timeMs - v.time) / duration));
        return (activeIdx + progress) * colWidth;
    }

    let bodyContainer: HTMLElement | undefined;

    onMount(() => {
        if (browser) {
            const saved = parseFloat(localStorage.getItem(STORAGE_KEY) || "");
            if (!isNaN(saved)) {
                horizontalScale = Math.min(maxScale, Math.max(minScale, saved));
            }
            scaleLoaded = true;
            timerInterval = setInterval(() => (now = new Date()), 60000);
            setTimeout(() => {
                if (bodyContainer) {
                    bodyContainer.scrollLeft = Math.max(0, timelineEnd - bodyContainer.clientWidth + 220);
                }
            }, 100);
        }
    });

    onDestroy(() => {
        if (timerInterval) clearInterval(timerInterval);
    });
</script>

<svelte:head>
    <title>{$t("pages.bannerHistory")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.history")} />
    <meta property="og:title" content={`${$t("pages.bannerHistory")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.history")} />
</svelte:head>

<div class="relative flex flex-col w-full text-primary">
    <div class="flex items-center gap-4 mb-1 shrink-0 font-sdk">
        <h1
                class="text-3xl md:text-5xl tracking-wide text-primary"
            >
            {$t("pages.bannerHistory")}
        </h1>
    </div>

    <div
        class="flex flex-col xl:flex-row xl:items-end justify-between border-b border-line w-full mb-6 relative z-50 gap-4"
    >
        <div
            class="flex items-end gap-0 overflow-x-auto custom-tab-scroll flex-1 min-w-0"
        >
            {#each [{ id: "operators", label: "systemNames.operators" }, { id: "weapons", label: "systemNames.weapons" }] as tab}
                <button
                    class="px-6 py-3 text-md font-bold transition-all relative border-b-2 whitespace-nowrap shrink-0 {currentTab ===
                    tab.id
                        ? 'text-primary border-[#FFE145]'
                        : 'text-muted hover:text-primary border-transparent hover:bg-surface-hover'}"
                    on:click={() => (currentTab = tab.id)}
                >
                    {$t(tab.label) !== tab.label
                        ? $t(tab.label)
                        : tab.id === "operators"
                          ? "Оперативники"
                          : "Оружие"}
                </button>
            {/each}
        </div>

        <div class="w-full xl:w-[300px] max-w-[300px] shrink-0 pb-2">
            <Select
                options={sortOptions}
                bind:value={sortBy}
                placeholder="Сортировка"
                variant="black"
            />
        </div>
    </div>

    <div class="relative flex-1 w-full">
        <div class="absolute top-2 right-3 z-40 flex flex-col gap-2 items-center">
            <button
                type="button"
                class="flex w-8 h-8 items-center justify-center bg-surface rounded-xl border border-line shadow-sm hover:bg-surface-hover transition-colors cursor-pointer"
                on:click={zoomIn}
            >
                <span class="font-sdk text-xl text-primary leading-none">
                    +
                </span>
            </button>

            <div class="flex items-center justify-center h-32 w-8">
                <input
                    type="range"
                    min={minScale}
                    max={maxScale}
                    step="0.01"
                    bind:value={horizontalScale}
                    class="touch-none w-32 h-2 bg-track rounded-lg appearance-none cursor-pointer accent-[#F9B90C] outline-none -rotate-90"
                />
            </div>

            <button
                type="button"
                class="flex w-8 h-8 items-center justify-center bg-surface rounded-xl border border-line shadow-sm hover:bg-surface-hover transition-colors cursor-pointer"
                on:click={zoomOut}
            >
                <span class="font-sdk text-lg text-primary leading-none">
                    −
                </span>
            </button>

            <button
                type="button"
                class="flex w-8 h-8 items-center justify-center bg-surface rounded-xl border border-line shadow-sm hover:bg-surface-hover transition-colors cursor-pointer"
                on:click={resetScale}
            >
                <Icon
                    name="refresh"
                    class="h-5 w-5 text-primary"
                />
            </button>
        </div>

        <div
            bind:this={bodyContainer}
            class="pl-5 min-h-[700px] flex-1 overflow-auto custom-scrollbar relative w-full outline-none bg-transparent"
        >
        <div
            class=""
            style="width: {totalWidth}px; min-height: 100%; position: relative;"
        >
            <div class="absolute inset-0 z-0 pointer-events-none">
                {#each versions as v}
                    <div
                        class="absolute top-0 bottom-0 border-l border-line"
                        style="left: {getX(v.version, columnWidth)}px;"
                    >
                        <span
                            class="absolute {columnWidth < 65 ? 'text-[9px] px-0.5' : 'text-[11px] px-1'} font-bold text-secondary leading-none bg-canvas py-0.5 truncate"
                            style="transform: translateX(-50%); left: 0; top: 0px; max-width: {Math.max(24, columnWidth - 4)}px;"
                        >
                            {v.version}
                        </span>
                    </div>
                {/each}
            </div>

            <div class="relative w-full pb-8 pt-7 pl-4">
                {#each sortedItems as item}
                    {@const lastBanner = item.banners[item.banners.length - 1]}
                    {@const isLastExpanded = item.isCurrentlyActive}
                    {@const rightColumnX = timelineEnd}
                    <div
                        class="relative flex items-center group"
                        style="height: {ROW_HEIGHT}px;"
                    >
                        <div
                            class="absolute h-[32px] opacity-40 dark:opacity-30 rounded-full"
                            style="left: {getX(item.banners[0].startMs, columnWidth) -
                                16}px; width: {rightColumnX -
                                getX(item.banners[0].startMs, columnWidth) +
                                100}px; background-color: {item.banners[0]
                                .color || '#555555'};"
                        ></div>

                        {#each item.banners as banner, i}
                            {@const isExpanded =
                                (currentTab === "weapons" && banner.endMs > banner.startMs) ||
                                (i === item.banners.length - 1 && item.isCurrentlyActive)}
                            {@const bannerX = getX(banner.startMs, columnWidth)}
                            {@const pillWidth = isExpanded
                                ? (i === item.banners.length - 1 && item.isCurrentlyActive
                                    ? timelineEnd - bannerX + 210
                                    : getX(banner.endMs, columnWidth) - bannerX + 8)
                                : null}
                            {@const nextAnchorX = i < item.banners.length - 1
                                ? getX(item.banners[i + 1].startMs, columnWidth)
                                : rightColumnX + 80}
                            {@const availableSpace = pillWidth !== null ? pillWidth : nextAnchorX - bannerX}
                            {@const showPillText = pillWidth !== null ? pillWidth >= 58 : availableSpace >= 74}
                            {@const isActiveShort = pillWidth !== null && pillWidth < 120}

                            <button
                                on:click={() => (selectedBanner = banner)}
                                class="history-pill cursor-pointer absolute z-20 flex items-center bg-[#21272C] dark:bg-[#1E1E1E] rounded-full h-8 shadow-md outline outline-gray-400 dark:outline-[#444] {showPillText ? 'pr-3' : 'pr-0'} hover:outline-white dark:hover:outline-white transition-colors overflow-hidden"
                                style="left: {bannerX}px; transform: translateX(-16px); {pillWidth
                                    ? `width: ${pillWidth}px;`
                                    : ''}"
                            >
                                <div
                                    class="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-t from-[#591C00] to-[#CA774C] shrink-0"
                                >
                                    <Image
                                        id={item.id}
                                        variant={currentTab === "weapons"
                                            ? "weapon-icon"
                                            : "operator-preview"}
                                        className="scale-[1.35] w-full h-full object-cover"
                                    />
                                </div>

                                {#if showPillText}
                                    {#if i === item.banners.length - 1 && item.isCurrentlyActive}
                                        <div
                                            class="ml-2 flex flex-col justify-center text-white dark:text-gray-200 leading-none text-left gap-0.5 min-w-0"
                                        >
                                            <span
                                                class="text-[10px] font-bold whitespace-nowrap pr-2 truncate"
                                            >
                                                {#if pillWidth !== null && pillWidth < 90}
                                                    {banner.version}
                                                {:else}
                                                    {banner.version}
                                                    • <span class="text-green-400"
                                                        >{$t("status.active")}</span
                                                    >
                                                {/if}
                                            </span>
                                            {#if !isActiveShort}
                                                <span
                                                    class="text-[8px] opacity-75 font-semibold whitespace-nowrap pr-2"
                                                >
                                                    {$t("timer.ongoing_active", {
                                                        n: item.daysOngoing,
                                                    })}
                                                </span>
                                            {/if}
                                        </div>
                                    {:else}
                                        <span
                                            class="ml-2 text-[10px] font-bold text-white dark:text-gray-200 whitespace-nowrap truncate"
                                        >
                                            {banner.version}
                                        </span>
                                    {/if}
                                {/if}
                            </button>

                            {#if i < item.banners.length - 1}
                                {@const nextBanner = item.banners[i + 1]}
                                {@const endOfFirstPill = isExpanded ? getX(banner.endMs, columnWidth) + 16 : bannerX + 16}
                                {@const startOfNextPill = getX(nextBanner.startMs, columnWidth) - 16}
                                {@const centerX = (endOfFirstPill + startOfNextPill) / 2}
                                {#if startOfNextPill - endOfFirstPill >= 28}
                                    <div
                                        class="history-gap-pill absolute z-30 px-2 py-0.5 bg-gray-200/80 dark:bg-[#383838]/85 backdrop-blur-sm rounded-full text-[9px] font-bold text-secondary pointer-events-none shadow-sm border border-gray-300 dark:border-[#4c4c4c]"
                                        style="left: {centerX}px; transform: translateX(-50%);"
                                    >
                                        {banner.gapDays}{$t("systemNames.d")}
                                    </div>
                                {/if}
                            {/if}
                        {/each}

                        <div
                            class="absolute z-20 flex items-center pointer-events-none"
                            style="left: {rightColumnX + 80}px; transform: translateX(-16px);"
                        >
                            {#if !isLastExpanded}
                                <button
                                    class="history-pill pointer-events-auto flex items-center bg-[#21272C] dark:bg-[#1E1E1E] rounded-full h-8 pr-3 outline outline-gray-400 w-[130px] dark:outline-[#444] shadow-md transition-all {item.isCurrentlyActive ||
                                    item.isCurrentVersion
                                        ? 'cursor-pointer hover:outline-white dark:hover:outline-white'
                                        : 'cursor-default'}"
                                    on:click={() => {
                                        if (
                                            item.isCurrentlyActive ||
                                            item.isCurrentVersion
                                        ) {
                                            selectedBanner =
                                                item.banners[
                                                    item.banners.length - 1
                                                ];
                                        }
                                    }}
                                >
                                    <div
                                        class="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-t from-[#591C00] to-[#CA774C] shrink-0"
                                    >
                                        <Image
                                            id={item.id}
                                            variant={currentTab === "weapons"
                                                ? "weapon-icon"
                                                : "operator-preview"}
                                            className="scale-[1.35] w-full h-full object-cover"
                                        />
                                    </div>
                                    <div
                                        class="ml-2 flex flex-col justify-center text-white dark:text-gray-200 leading-none text-left gap-0.5"
                                    >
                                        {#if item.isCurrentlyActive}
                                            <span
                                                class="text-[9px] font-bold text-green-400 whitespace-nowrap"
                                            >
                                                {lastBanner.version} • {$t("status.active")}
                                            </span>
                                            <span
                                                class="text-[9px] font-bold whitespace-nowrap"
                                            >
                                                {$t("timer.ongoing_active", {
                                                    n: item.daysOngoing,
                                                })}
                                            </span>
                                        {:else}
                                            <span
                                                class="text-[9px] font-bold whitespace-nowrap"
                                            >
                                                {lastBanner.version} • {$t("systemNames.versions")} {item.versionsWaiting}
                                            </span>
                                            <span
                                                class="text-[9px] font-bold whitespace-nowrap"
                                            >
                                                {$t("timer.days_ago", {
                                                    n: item.daysWaiting,
                                                })}
                                            </span>
                                        {/if}
                                    </div>
                                </button>
                            {:else}
                                <div class="w-[130px] shrink-0"></div>
                            {/if}

                            <span class="text-sm font-bold whitespace-nowrap text-primary ml-3">
                                {currentTab === "operators"
                                    ? $t(`characters.${item.id}`) !==
                                      `characters.${item.id}`
                                        ? $t(`characters.${item.id}`)
                                        : item.name
                                    : $t(`weaponsList.${item.id}`) !==
                                        `weaponsList.${item.id}`
                                      ? $t(`weaponsList.${item.id}`)
                                      : item.name}
                            </span>
                        </div>
                    </div>
                {/each}
            </div>
        </div>
        </div>
    </div>
</div>

<BannerModal banner={selectedBanner} on:close={() => (selectedBanner = null)} />

<style>
    :global(.oled) .history-pill {
        background-color: #0e0e0e;
        outline-color: #242424;
    }
    :global(.oled) .history-pill.cursor-pointer:hover {
        outline-color: #f5f5f5;
    }
    :global(.oled) .history-gap-pill {
        background-color: rgba(20, 20, 20, 0.9);
        border-color: #282828;
    }
</style>
