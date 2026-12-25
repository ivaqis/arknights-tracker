<script lang="ts">
    import { t } from "$lib/i18n";
    import { characters } from "$lib/data/characters";
    import { weapons } from "$lib/data/weapons";
    import { currentUiLocale, normalizeLocale } from "$lib/stores/locale";
    import { getWeaponBg } from "$lib/utils/colorUtils";
    import { collectMilestoneTokens } from "$lib/utils/importUtils";
    import { openItemModal } from "$lib/stores/itemModal";
    
    import Icon from "$lib/components/Icon.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import Image from "$lib/components/Image.svelte";

    export let pulls: any[] = [];
    export let banner: any = null;
    export let stats: any = {};

    $: isSpecial = banner?.type === "special" || banner?.type === "rerun";
    $: isNewPlayer =
        banner?.type === "new-player" || banner?.type === "new_player";
    $: isWeaponBanner =
        banner?.type === "weapon" ||
        banner?.type === "weap-rerun" ||
        banner?.type === "weapon_rerun" ||
        banner?.type === "weap-special" ||
        banner?.type === "weap-standard" ||
        banner?.id?.includes("weap") ||
        banner?.id?.includes("wepon") ||
        banner?.id?.includes("wpn");
    $: hasRateUp = isSpecial || isWeaponBanner;
    $: billableCount = (() => {
        if (isWeaponBanner || isNewPlayer) return 0;
        return pulls.filter((p) => !p.isFree).length;
    })();

    $: total = stats.total || 0;
    $: spent = (billableCount * 500).toLocaleString(normalizeLocale($currentUiLocale));
    $: freeCount6 = isWeaponBanner ? 0 : pulls.filter((p) => p.isFree && p.rarity === 6).length;
    $: count6 = (stats.count6 || 0) + freeCount6;
    $: count5 = stats.count5 || 0;
    $: percent6 = total > 0 ? ((count6 / total) * 100).toFixed(2) : (stats.percent6 || "0.00");
    $: percent5 = stats.percent5 || "0.00";
    $: freePercent6 = count6 > 0 ? ((freeCount6 / count6) * 100).toFixed(1) : "0.0";
    $: showFreeStats = !isWeaponBanner && freeCount6 > 0;
    $: avg6 = stats.avg6 || "0.0";
    $: avg5 = stats.avg5 || "0.0";
    $: avg6Max = isWeaponBanner || isNewPlayer ? 40 : 80;
    $: avg5Max = 10;
    $: avgMax = 0;
    $: avg = 0;
    $: winRateStats = stats.winRate || { won: 0, total: 0, percent: 0 };
    $: statsRows = [
        {
            label: "6",
            count: count6,
            percent: percent6,
            avg: avg6,
            winRate: winRateStats,
            avgMax: avg6Max,
        },
        {
            label: "5",
            count: count5,
            percent: percent5,
            avg: avg5,
            winRate: { won: 0, total: 0, percent: 0 },
            avgMax: avg5Max,
        },
    ];

    const normalize = (str: any) => str?.toLowerCase().replace(/\s+/g, "") || "";
    const itemMap: Record<string, any> = { ...characters, ...weapons };
    const lookupMap = Object.values(itemMap).reduce((acc: Record<string, any>, item: any) => {
        if (item.name) acc[normalize(item.name)] = item;
        acc[normalize(item.id)] = item;
        return acc;
    }, {});

    $: icons = (() => {
        const pullIcons = pulls
            .filter((p) => p.rarity === 6)
            .map((p) => {
                const lookupKey = normalize(p.name);
                const itemData = lookupMap[lookupKey];
                const itemId = itemData?.id || normalize(p.name);
                const isWeaponItem = itemData
                    ? !!weapons[itemData.id]
                    : isWeaponBanner;

                return {
                    id: itemId,
                    pity: typeof p.pity === "number" ? p.pity : "?",
                    name: p.name,
                    isWeapon: isWeaponItem,
                    isFree: p.isFree,
                    isGuaranteed: p.isGuaranteed || p.status === "guaranteed",
                    isToken: false,
                    tokenItemId: "",
                    milestoneCount: 0,
                    timeMs: new Date(p.time).getTime(),
                    seqId: Number(p.seqId) || 0,
                };
            });

        const tokenIcons = isSpecial && banner
            ? collectMilestoneTokens(pulls, { forcedBanner: banner }).map((award) => ({
                id: award.charId,
                pity: 0,
                name: award.charName,
                isWeapon: false,
                isFree: false,
                isGuaranteed: false,
                isToken: true,
                tokenItemId: award.tokenItemId,
                milestoneCount: award.milestoneCount,
                timeMs: new Date(award.time).getTime(),
                seqId: award.seqId,
            }))
            : [];

        return [...pullIcons, ...tokenIcons].sort((a, b) => {
            if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
            return a.seqId - b.seqId;
        });
    })();

    function getPityColor(pity: any, isWeapon: boolean) {
        if (!pity || pity === "?") return "#21272C";
        const max = isWeapon ? 80 : 80;

        const p = (pity / max) * 100;

        if (p <= 25) return "#5DBE5A";
        if (p <= 40) return "#3CAF38";
        if (p <= 60) return "#D4AD3D";
        if (p <= 85) return "#C55E2F";
        return "#9A3404";
    }

    function getAvgColor(val: any, max: number) {
        const num = parseFloat(val) || 0;
        const p = (num / max) * 100;
        if (p <= 35) return "#5DBE5A";
        if (p <= 50) return "#3CAF38";
        if (p <= 65) return "#D4AD3D";
        if (p <= 80) return "#C55E2F";
        return "#B03E09";
    }
</script>

<div class="space-y-4">
    <div class="flex items-center gap-2">
        <span
            class="text-gray-400 text-[10px] font-bold uppercase tracking-widest"
        >
            {$t("page.banner.stats")}
        </span>
        <div class="h-px flex-1 bg-surface-hover"></div>
    </div>

    <div
        class="bg-surface-input border-line-subtle border rounded-lg p-3 flex items-center justify-between w-full"
    >
        <div class="flex-1 flex flex-col items-center justify-center">
            <span class="text-secondary text-xs block mb-0.5"
                >{$t("page.banner.total")}</span
            >
            <span
                class="font-bold text-primary font-nums text-lg leading-none"
                >{total}</span
            >
        </div>

        {#if !isNewPlayer && !isWeaponBanner}
            <div class="w-px h-8 bg-gray-300 dark:bg-[#444444] mx-2"></div>
            <div class="flex-1 flex flex-col items-center justify-center">
                <span
                    class="text-secondary text-xs block mb-0.5"
                    >{$t("page.banner.spent")}</span
                >
                <div class="flex items-center gap-1.5">
                    <Image id="item_diamond" variant="item-game" size={18} />
                    <span
                        class="font-bold text-primary font-nums text-lg leading-none"
                        >{spent}</span
                    >
                </div>
            </div>
        {/if}
    </div>

    <div>
        <div
            class="grid grid-cols-4 text-xs text-secondary mb-1 font-medium"
        >
            <div>{$t("page.banner.rarity")}</div>
            <div class="text-right">{$t("page.banner.count")}</div>
            <div class="text-right">{$t("page.banner.percent")}</div>
            <div class="text-right">{$t("page.banner.avg")}</div>
        </div>

        {#each statsRows as row}
            <div
                class="border-b border-line-subtle last:border-0"
            >
                <div class="grid grid-cols-4 text-sm items-center py-1">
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
                        class="text-right font-bold font-nums text-[#1D6F42]"
                        style="color: {getAvgColor(row.avg, row.avgMax)}"
                    >
                        {row.avg}
                    </div>
                </div>

                {#if hasRateUp && row.label === "6" && row.winRate.total > 0}
                    <div class="grid grid-cols-4 text-sm items-center py-1">
                        <div
                            class="text-primary text-xs pl-6"
                        >
                            {#if isWeaponBanner}
                                25:75
                            {:else}
                                50:50
                            {/if}
                        </div>
                        <div
                            class="text-right font-nums text-primary"
                        >
                            {row.winRate.won}/{row.winRate.total}
                        </div>
                        <div
                            class="text-right text-secondary font-nums"
                        >
                            {row.winRate.percent}%
                        </div>
                        <div class="text-right"></div>
                    </div>
                {/if}

                {#if showFreeStats && row.label === "6"}
                    <div class="grid grid-cols-4 text-sm items-center py-1">
                        <div class="text-primary text-xs pl-6">
                            FREE
                        </div>
                        <div class="text-right font-nums text-primary">
                            {freeCount6}/{count6}
                        </div>
                        <div class="text-right text-secondary font-nums">
                            {freePercent6}%
                        </div>
                        <div class="text-right"></div>
                    </div>
                {/if}
            </div>
        {/each}
    </div>

    {#if icons.length > 0}
        <div class="space-y-2">
            <h4
                class="text-xs font-bold text-primary flex items-center gap-1"
            >
                <span>{$t("page.banner.pulled")}</span>
                <span>6</span>
                <Icon name="star" class="w-3 h-3" />
                <span
                    >{$t(
                        isWeaponBanner
                            ? "page.banner.recent_weapons"
                            : "page.banner.operators",
                    )}</span
                >
            </h4>

            <div class="flex flex-wrap gap-2 overflow-visible justify-start">
                {#each icons as icon}
                    <div class="relative inline-flex">
                        <Tooltip
                            text={icon.isToken
                                ? `${$t(`itemNames.${icon.tokenItemId}`)} (${icon.milestoneCount})`
                                : $t(icon.isWeapon ? `weaponsList.${icon.id}` : `characters.${icon.id}`)}
                        >
                            <!-- svelte-ignore a11y-no-noninteractive-element-to-interactive-role -->
                            <div
                                role="button"
                                tabindex="0"
                                on:click={() => icon.isToken && openItemModal(icon.tokenItemId)}
                                on:keydown={(e) => (e.key === "Enter" || e.key === " ") && icon.isToken && openItemModal(icon.tokenItemId)}
                                class="relative w-12 h-12 rounded-full cursor-pointer shadow-sm hover:scale-110 transition-transform"
                            >
                                <div
                                    class="w-full h-full overflow-hidden bg-gradient-to-t from-[#591C00] to-[#CA774C] rounded-full border-2 {icon.isWeapon
                                        ? `border-[#ff6600] ${getWeaponBg(6)}`
                                        : 'border-[#ff6600] bg-gray-100'}"
                                >
                                    <Image
                                        id={icon.id}
                                        variant={icon.isWeapon
                                            ? "weapon-icon"
                                            : "operator-icon"}
                                        size="100%"
                                        alt={icon.name}
                                        className={icon.isWeapon ? "scale-125 transition-transform" : "transition-transform"}
                                    />
                                </div>

                                {#if icon.isToken}
                                    <div
                                        class="absolute -bottom-3 -right-6 w-11 h-11 z-20 pointer-events-none flex items-center justify-center filter drop-shadow-[0_2px_3px_rgba(0,0,0,0.75)]"
                                    >
                                        <Image
                                            id={icon.tokenItemId}
                                            variant="item-icon"
                                            size="100%"
                                            alt={icon.name}
                                            className="w-full h-full object-contain"
                                        />
                                    </div>
                                {:else if icon.isFree}
                                    <div
                                        class="absolute -bottom-1 -right-1 bg-green-500 text-white font-bold rounded px-1 shadow-md z-20 pointer-events-none"
                                        style="font-size: 0.65rem; min-width: 1.7rem; line-height: 1.2rem; text-align: center;"
                                    >
                                        FREE
                                    </div>
                                {:else}
                                    <div
                                        class="absolute -bottom-1 -right-1 min-w-7 px-2 py-1 rounded font-nums leading-none font-bold shadow-lg pointer-events-none flex items-center justify-center"
                                        style="font-size: 0.85rem; min-width: 1.7rem;"
                                    >
                                        <div
                                            class="absolute inset-0 rounded opacity-90"
                                            style="background-color: {getPityColor(
                                                icon.pity,
                                                icon.isWeapon,
                                            )};"
                                        ></div>
                                        <span class="relative text-white z-10">
                                            {icon.pity}
                                        </span>
                                    </div>
                                {/if}
                            </div>
                        </Tooltip>

                        {#if icon.isGuaranteed}
                             <div class="absolute -top-0.5 -right-0.5 z-[50] pointer-events-auto">
                                <Tooltip textKey={`${$t("status.guaranteed")} ${icon.isWeapon ? "80" : "120"}`}>
                                    <Icon
                                        name="guaranteed"
                                        class="w-5 h-5 stroke-[1.1px] text-[#D0926E] filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)] hover:scale-110 transition-transform"
                                    />
                                </Tooltip>
                            </div>
                        {/if}
                    </div>
                {/each}
            </div>
        </div>
    {/if}
</div>
