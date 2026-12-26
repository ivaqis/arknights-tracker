<script lang="ts">
    import { t } from "$lib/i18n";
    import { currentLocale, currentUiLocale, normalizeLocale } from "$lib/stores/locale";
    import { enemies, enemyVariantMap } from "$lib/data/enemies";
    import { enemyVariants } from "$lib/data/enemyVariants";
    import { changelogData } from "$lib/data/versions";
    import { getRarityColor } from "$lib/utils/colorUtils";
    import { copyTableToClipboard, formatNumberForSelection as formatNumForSelection } from "$lib/utils/clipboardUtils";
    import { loadLocaleItem } from "$lib/utils/localeLoader";
    import { getImagePath } from "$lib/utils/imageUtils";
    import { goBackOr } from "$lib/utils/linkUtils";
    import { replaceState } from "$app/navigation";

    import Icon from "$lib/components/Icon.svelte";
    import ItemCard from "$lib/components/cards/ItemCard.svelte";
    import Button from "$lib/components/Button.svelte";
    import Image from "$lib/components/Image.svelte";
    import ImageActionButtons from "$lib/components/ImageActionButtons.svelte";
    import ImageLightbox from "$lib/components/ImageLightbox.svelte";
    import NotFound from "$lib/components/NotFound.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import TableModal from "$lib/components/modals/TableModal.svelte";

    export let id = "";
    export let initialLevel: number | undefined = undefined;
    export let initialVariant: string | undefined = undefined;
    export let showBackButton = true;

    $: mapping = enemyVariantMap[id];
    $: baseId = mapping ? mapping.baseId : id;

    let selectedStatVariant = initialVariant || mapping?.postfix || null;
    let prevInitialVariant = initialVariant;
    let selectedImageId = baseId;
    let previousPropId = "";

    $: if (initialVariant !== prevInitialVariant) {
        prevInitialVariant = initialVariant;
        selectedStatVariant = initialVariant || null;
    }

    $: if (id !== previousPropId) {
        previousPropId = id;
        selectedImageId = baseId;
        selectedStatVariant = initialVariant || mapping?.postfix || null;
    }

    function selectStatVariant(postfix: string | null) {
        selectedStatVariant = postfix;
        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            if (postfix) {
                url.searchParams.set("variant", postfix);
            } else {
                url.searchParams.delete("variant");
            }
            replaceState(url.toString(), {});
        }
    }

    $: variantsList = enemyVariants[baseId] || [];
    $: currentVariantIndex = variantsList.findIndex((v: any) => v.id === selectedImageId);

    function prevVariant() {
        if (currentVariantIndex > 0) {
            selectedImageId = variantsList[currentVariantIndex - 1].id;
        }
    }

    function nextVariant() {
        if (currentVariantIndex < variantsList.length - 1) {
            selectedImageId = variantsList[currentVariantIndex + 1].id;
        }
    }

    function tOrFallback(key: string, fallback: string) {
        const translated = $t(key);
        return translated === key ? fallback : translated;
    }

    $: formatNumberForSelection = (num: number) => formatNumForSelection(num, $currentUiLocale);

    let showImageZoom = false;
    let showStatsTable = false;
    let isTableCopied = false;

    $: enemyData = enemies[baseId] || ({} as typeof enemies[string]);
    $: statVariantsList = enemyData.variants || [];
    $: activeVariantObj = statVariantsList.find((v) => v.postfix === selectedStatVariant || v.id === selectedStatVariant);
    $: activeStatData = (activeVariantObj || enemyData) as typeof enemies[string];

    $: resistances = [
        { key: "Physical", val: activeStatData.PhysicalDamageTakenScalar ?? enemyData.PhysicalDamageTakenScalar, locKey: "physRez" },
        { key: "Fire", val: activeStatData.FireDamageTakenScalar ?? enemyData.FireDamageTakenScalar, locKey: "heatRez" },
        { key: "Pulse", val: activeStatData.PulseDamageTakenScalar ?? enemyData.PulseDamageTakenScalar, locKey: "elecrtoRez" },
        { key: "Crystal", val: activeStatData.CrystDamageTakenScalar ?? enemyData.CrystDamageTakenScalar, locKey: "cryoRez" },
        { key: "Natural", val: activeStatData.NaturalDamageTakenScalar ?? enemyData.NaturalDamageTakenScalar, locKey: "narureRez" }
    ].filter((r): r is { key: string; val: number; locKey: string } => r.val !== undefined);

    $: maxLevel = (activeStatData.hp || enemyData.hp) ? (activeStatData.hp || enemyData.hp).length : 1;
    let level = initialLevel || 90;
    let prevInitialLevel = initialLevel;
    let prevEnemyId = "";

    $: if (initialLevel !== prevInitialLevel) {
        prevInitialLevel = initialLevel;
        if (initialLevel) level = initialLevel;
    }

    $: if (baseId !== prevEnemyId) {
        prevEnemyId = baseId;
        if (initialLevel) {
            level = initialLevel;
        }
    }

    $: if (level > maxLevel) level = maxLevel;
    $: if (level < 1) level = 1;
    $: currentHp = (activeStatData.hp || enemyData.hp) ? (activeStatData.hp || enemyData.hp)[level - 1] : 0;
    $: currentAtk = (activeStatData.atk || enemyData.atk) ? (activeStatData.atk || enemyData.atk)[level - 1] : 0;
    $: currentDef = (activeStatData.def || enemyData.def) ? (activeStatData.def || enemyData.def)[level - 1] : 0;
    let enemyLocale: any = {};
    $: loadEnemyData(baseId, $currentLocale);

    async function loadEnemyData(targetId: string, lang: string) {
        enemyLocale = await loadLocaleItem("enemies", targetId, lang);
    }

    $: enemyName = enemyLocale.name || baseId;
    $: enemyAbilities = enemyLocale.abilities || [];
    $: enemyDescription = enemyLocale.description || "";
    $: rarityColor = getRarityColor(enemyData.rarity || 4);
    $: addedVersion = changelogData.find((v) => v.enemies?.includes(baseId))?.version || (enemies[baseId] ? "1.0" : null);

    function getResColorClass(val: number) {
        const percent = Math.round(val * 100);
        if (percent > 100) return "text-green-500";
        if (percent === 100) return "text-primary";
        if (percent <= 40) return "text-[#800020] dark:text-[#ff6b8b]";
        if (percent < 70) return "text-orange-500 dark:text-orange-400";
        return "text-amber-500 dark:text-amber-300";
    }
    $: statVal = (field: string, fallback = 0) => (activeStatData as any)[field] ?? (enemyData as any)[field] ?? fallback;
    $: poiseKnots = (activeStatData.poiseKnotPctList ?? enemyData.poiseKnotPctList) as number[] | undefined;
    $: advancedStats = [
        { key: "stats.enemyProps.staggerHP", val: statVal("staggerHP") },
        { key: "stats.enemyProps.staggerRecovery", val: statVal("staggerRecovery") },
        { key: "stats.enemyProps.finisherATKMultiplier", val: statVal("finisherATKMultiplier") },
        { key: "stats.enemyProps.attackRange", val: statVal("AttackRange") },
        { key: "stats.enemyProps.weight", val: statVal("weight") },
        { key: "stats.enemyProps.criticalDamage", val: statVal("CriticalDamageIncrease") },
        ...((activeStatData.BaseEnergy ?? enemyData.BaseEnergy) !== undefined
            ? [{ key: "stats.enemyProps.baseEnergy", val: activeStatData.BaseEnergy ?? enemyData.BaseEnergy }]
            : []),
        { key: "stats.enemyProps.initialSuperArmor", val: statVal("initialSuperArmor") },
        { key: "stats.enemyProps.maxResilience", val: statVal("maxResilience") },
        { key: "stats.enemyProps.zeroPoiseSuperArmor", val: statVal("zeroPoiseSuperArmor") },
        { key: "stats.enemyProps.attackValueAgainstTower", val: statVal("attackValueAgainstTower") },
        { key: "stats.enemyProps.pushedBackCoefficient", val: statVal("pushedBackCoefficient") },
        { key: "stats.enemyProps.superArmorWhenResilienceZero", val: statVal("superArmorWhenResilienceZero") },
        { key: "stats.enemyProps.poiseThresholds", val: poiseKnots && poiseKnots.length > 0 ? poiseKnots.join(" / ") : "—" },
        { key: "stats.enemyProps.breakingAttackedAtbObtain", val: statVal("breakingAttackedAtbObtain") },
        { key: "stats.enemyProps.resilienceDecreaseWhenHurt", val: statVal("resilienceDecreaseWhenHurt") },
        { key: "stats.enemyProps.resilienceFullRecoverTime", val: statVal("resilienceFullRecoverTime") },
        { key: "stats.enemyProps.resilienceRecover", val: statVal("resilienceRecover") },
        { key: "stats.enemyProps.resilienceRecoverInterval", val: statVal("resilienceRecoverInterval") },
        { key: "stats.enemyProps.criticalRate", val: statVal("CriticalRate") },
        { key: "stats.enemyProps.aoiRadius", val: statVal("aoiRadius") }
    ];
    
    let shiftPressed = false;
    let targetLevel = level;

    function handleKeydown(e: KeyboardEvent) {
        if (e.key === "Shift") shiftPressed = true;
    }

    function handleKeyup(e: KeyboardEvent) {
        if (e.key === "Shift") shiftPressed = false;
    }

    function handleInput(e: Event) {
        const val = parseInt((e.target as HTMLInputElement).value);
        if (shiftPressed) {
            const diff = val - level;
            if (Math.abs(diff) >= 5) {
                const change = diff > 0 ? 10 : -10;
                let nextLevel = Math.round(level / 10) * 10 + change;
                if (nextLevel < 1) nextLevel = 1;
                if (nextLevel > maxLevel) nextLevel = maxLevel;
                level = nextLevel;
            }
        } else {
            level = val;
        }
        targetLevel = val;
    }

    $: if (!shiftPressed) {
        targetLevel = level;
    }

    function setMinAll() {
        level = 1;
    }

    function setMaxAll() {
        level = maxLevel;
    }

    async function copyStatsTable() {
        const headers = [tOrFallback("stats.level", "Level"), "HP", "ATK", "DEF"];
        const hpArr = activeStatData.hp || enemyData.hp || [];
        const atkArr = activeStatData.atk || enemyData.atk || [];
        const defArr = activeStatData.def || enemyData.def || [];
        const rows = Array.from({ length: maxLevel }, (_, i) => [
            i + 1,
            hpArr[i] ?? 0,
            atkArr[i] ?? 0,
            defArr[i] ?? 0
        ]);
        if (await copyTableToClipboard(headers, rows)) {
            isTableCopied = true;
            setTimeout(() => {
                isTableCopied = false;
            }, 2000);
        }
    }
</script>

<svelte:window 
    on:keydown={(e) => {
        if (e.key === "Escape") showStatsTable = false;
        handleKeydown(e);
    }} 
    on:keyup={handleKeyup} 
/>

{#if !enemies[baseId]}
    <NotFound />
{:else}
<div class="{showBackButton ? 'min-h-screen md:px-8 md:py-3' : 'md:px-1 md:py-1 pb-10'} font-sans transition-colors">
    {#if showBackButton}
        <div class="w-full max-w-[1500px] mx-auto mb-6">
            <Button variant="roundSmall" color="white" onClick={() => goBackOr("/enemies")}>
                <Icon name="arrowLeft" class="w-5 h-5" />
            </Button>
        </div>
    {/if}

    <div class="w-full max-w-[1500px] mx-auto grid grid-cols-1 {showBackButton ? 'xl:grid-cols-12' : 'grid-cols-1'} gap-8 items-start">
        
        <div class="col-span-1 {showBackButton ? 'xl:col-span-7' : 'w-full'} flex flex-col gap-6">
            
            <div class="bg-surface-alt rounded-3xl flex flex-col overflow-hidden border border-line transition-colors {showBackButton ? 'min-w-[400px]' : ''}">
                <div class="relative min-h-[210px] flex p-6 overflow-hidden bg-surface-alt">
                    <div class="pointer-events-none absolute inset-0 z-0 pointer-events-none card-gradient" style="--rarity-color: {rarityColor};"></div>

                    <button
                        type="button"
                        class="absolute right-[-30px] md:right-[0px] top-1/2 -translate-y-1/2 w-[250px] h-[250px] z-10 cursor-zoom-in"
                        on:click={() => (showImageZoom = true)}
                    >
                        <Image id={selectedImageId} variant="enemy-icon" className="w-full h-full object-contain drop-shadow-xl" interactive={true} alt={enemyName} />
                    </button>

                    <ImageActionButtons
                        src={getImagePath(selectedImageId, "enemy-icon")}
                        filename={`${selectedImageId}_enemy`}
                        direction="col"
                        className="absolute top-4 right-4 z-20"
                    />

                    {#if variantsList.length > 1}
                        <div class="absolute bottom-4 right-4 z-20 flex items-center bg-black/60 backdrop-blur-md rounded-full px-1.5 py-1 text-white shadow-md border border-white/10 select-none">
                            <button
                                type="button"
                                disabled={currentVariantIndex <= 0}
                                class="flex items-center justify-center w-6 h-6 rounded-full hover:bg-white/20 active:scale-90 transition-all text-white/80 hover:text-white cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed disabled:pointer-events-none"
                                on:click|stopPropagation={prevVariant}
                                title="Previous variant"
                            >
                                <Icon name="chevronLeft" class="w-3.5 h-3.5" />
                            </button>

                            <span class="px-2 text-xs font-bold font-nums leading-none">
                                {currentVariantIndex + 1}
                            </span>

                            <button
                                type="button"
                                disabled={currentVariantIndex >= variantsList.length - 1}
                                class="flex items-center justify-center w-6 h-6 rounded-full hover:bg-white/20 active:scale-90 transition-all text-white/80 hover:text-white cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed disabled:pointer-events-none"
                                on:click|stopPropagation={nextVariant}
                                title="Next variant"
                            >
                                <Icon name="chevronRight" class="w-3.5 h-3.5" />
                            </button>
                        </div>
                    {/if}

                    <div class="relative z-20 flex flex-col gap-3 h-full w-[65%]">
                        <h1 class="font-sdk text-3xl md:text-4xl font-bold text-primary leading-tight drop-shadow-sm">
                            {enemyName}
                        </h1>

                        {#if statVariantsList.length > 0}
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <button
                                    type="button"
                                    on:click={() => selectStatVariant(null)}
                                    class="px-2.5 py-0.5 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer {selectedStatVariant === null
                                        ? 'bg-[#FACC15] text-black shadow-sm font-black'
                                        : 'bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 text-secondary'}"
                                >
                                    {$t("stats.default")}
                                </button>
                                {#each statVariantsList as v}
                                    <button
                                        type="button"
                                        on:click={() => selectStatVariant(v.postfix)}
                                        class="px-2.5 py-0.5 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer {selectedStatVariant === v.postfix
                                            ? 'bg-[#FACC15] text-black shadow-sm font-black'
                                            : 'bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 text-secondary'}"
                                    >
                                        {v.postfix}
                                    </button>
                                {/each}
                            </div>
                        {/if}

                        <div class="flex items-center gap-3">
                            {#if enemyData.groupId}
                                <div class="flex items-center gap-3">
                                    <div class="w-9 h-9 rounded bg-[#21272C] flex items-center justify-center shadow-sm min-w-[35px]">
                                        <Icon name={enemyData.groupId.replace('wiki_group_monster_', '')} class="w-6 h-6 text-white" />
                                    </div>
                                    <span class="text-[15px] font-bold text-primary">
                                        {$t(`enemiesGroups.${enemyData.groupId}`) || enemyData.groupId}
                                    </span>
                                </div>
                                <div class="w-[2px] h-6 bg-gray-300 dark:bg-[#555] rounded"></div>
                            {/if}
                            <div class="flex">
                                {#each Array(enemyData.rarity || 4) as _}
                                    <Icon name="star" class="w-8 h-8" style="color: {rarityColor};" />
                                {/each}
                            </div>
                        </div>

                        <div class="flex flex-col gap-3 mt-auto">
                            <div class="flex items-center gap-3">
                                <div class="w-9 h-9 rounded bg-[#8F8F8F] flex items-center justify-center shadow-sm">
                                    <Icon name="hp" class="w-5 h-5 text-white" />
                                </div>
                                <span class="text-[15px] font-bold text-primary">
                                    {tOrFallback("stats.hp", "HP")}
                                </span>
                                <span class="text-3xl font-sdk font-bold text-primary leading-none ml-1 drop-shadow-sm"
                                    style="text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);">
                                    {@html formatNumberForSelection(currentHp)}
                                </span>
                            </div>

                            <div class="flex items-center gap-3">
                                <div class="w-9 h-9 rounded bg-[#8F8F8F] flex items-center justify-center shadow-sm">
                                    <Icon name="atk" class="w-5 h-5 text-white" />
                                </div>
                                <span class="text-[15px] font-bold text-primary">
                                    {tOrFallback("stats.atk", "ATK")}
                                </span>
                                <span class="text-3xl font-sdk font-bold text-primary leading-none ml-1 drop-shadow-sm"
                                    style="text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);">
                                    {@html formatNumberForSelection(currentAtk)}
                                </span>
                            </div>

                            <div class="flex items-center gap-3">
                                <div class="w-9 h-9 rounded bg-[#8F8F8F] flex items-center justify-center shadow-sm">
                                    <Icon name="def" class="w-5 h-5 text-white" />
                                </div>
                                <span class="text-[15px] font-bold text-primary">
                                    {tOrFallback("stats.def", "DEF")}
                                </span>
                                <span class="text-3xl font-sdk font-bold text-primary leading-none ml-1 drop-shadow-sm"
                                    style="text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);">
                                    {@html formatNumberForSelection(currentDef)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="px-6 pt-5 pb-5 bg-surface flex flex-col md:flex-row items-start md:items-center gap-5 md:gap-4 border-t border-line transition-colors">
                    <div class="flex items-center gap-1 shrink-0 w-full md:w-auto justify-between md:justify-start">
                        <div class="flex items-center gap-1.5">
                            <div class="flex flex-col gap-1 shrink-0 h-full justify-center">
                                <button
                                    on:click={setMaxAll}
                                    class="text-[9px] font-bold px-2.5 py-[4px] bg-surface-hover hover:bg-surface-hover rounded text-primary hover:text-primary uppercase leading-none transition-colors border border-gray-200 dark:border-transparent shadow-sm cursor-pointer"
                                    >MAX</button
                                >
                                <button
                                    on:click={setMinAll}
                                    class="text-[9px] font-bold px-2.5 py-[4px] bg-surface-hover hover:bg-surface-hover rounded text-primary hover:text-primary uppercase leading-none transition-colors border border-gray-200 dark:border-transparent shadow-sm cursor-pointer"
                                    >MIN</button
                                >
                            </div>
                            <div class="bg-surface-hover rounded-md px-3 py-1.5 flex items-baseline gap-1 shadow-sm shrink-0 {level === 100 ? 'w-[95px]' : 'w-[75px]'}">
                                <span class="text-[28px] font-bold text-primary font-nums leading-none">{level}</span>
                                <span class="text-[11px] font-bold text-secondary uppercase tracking-widest">LV.</span>
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center gap-4 w-full flex-1">
                        <div class="flex-1 relative flex items-center md:px-4">
                            <input 
                                type="range" min="1" max={maxLevel} step="1" value={targetLevel}
                                on:input={handleInput}
                                class="touch-none w-full h-2 bg-track rounded-lg appearance-none cursor-pointer accent-[#F9B90C] outline-none"
                            />
                        </div>

                        <button
                            on:click={() => (showStatsTable = true)}
                            class="shrink-0 flex items-center gap-1.5 bg-surface-hover hover:bg-surface-hover px-4 py-2 rounded-md text-[13px] text-primary font-medium transition-colors shadow-sm cursor-pointer"
                        >
                            <Icon name="table" class="w-4 h-4" />
                            <span>{tOrFallback("stats.table", "Table")}</span>
                        </button>
                    </div>
                </div>


                <div class="px-6 pb-6 bg-surface flex flex-col gap-3">
                    <div>
                        <h2 class="text-xl font-bold text-primary font-sdk pb-2 mb-2">
                            {tOrFallback("stats.vulnerable", "Vulnerability")}
                            <Tooltip
                                text={$t("stats.enemiesResHint")}
                            >
                                <span
                                    class="text-muted hover:text-gray-600 dark:hover:text-gray-400 mt-0.5 inline-flex items-center"
                                >
                                    <Icon name="info" class="m-0.5 w-4 h-4" />
                                </span>
                            </Tooltip>
                        </h2>
                        <div class="flex flex-wrap gap-x-8 gap-y-5">
                            {#each resistances as res}
                                {@const resPercent = Math.round(res.val * 100)}
                                {@const resLetter = resPercent >= 100 ? 'D' : (resPercent >= 70 ? 'C' : (resPercent > 40 ? 'B' : 'A'))}
                                <div class="flex items-center gap-3">
                                    <Icon name={res.locKey} class="w-8 h-8 text-secondary shrink-0" />
                                    <div class="flex flex-col">
                                        <span class="text-[11px] text-gray-500 dark:text-[#A0A0A0] font-bold uppercase leading-none">
                                            {$t(`resitances.${res.locKey}`) || res.key}
                                        </span>
                                        <div class="flex items-baseline gap-1.5 mt-1.5">
                                            <span class="text-[16px] font-black {getResColorClass(res.val)} leading-none">
                                                {resLetter}
                                            </span>
                                            <Tooltip text={`${$t('stats.resistance')}: 100% - ${resPercent}% = ${100 - resPercent}%`}>
                                                <span class="text-[16px] font-bold {getResColorClass(res.val)} leading-none">
                                                    {resPercent}%
                                                </span>
                                            </Tooltip>
                                        </div>
                                    </div>
                                </div>
                            {/each}
                        </div>
                    </div>

                    {#if enemyAbilities.length > 0}
                        <div>
                            <h2 class="text-xl font-bold text-primary font-sdk pb-2 mt-2">
                                {tOrFallback("stats.abilities", "Abilities")}
                            </h2>
                            <ul class="flex flex-col gap-2">
                                {#each enemyAbilities as ability}
                                    <li class="text-[14px] text-primary leading-relaxed pl-4 relative before:content-[''] before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-[#F9B90C] before:rounded-full">
                                        {ability}
                                    </li>
                                {/each}
                            </ul>
                        </div>
                    {/if}

                    {#if enemyDescription}
                    <div>
                        <div class="text-[14px] text-gray-700 dark:text-[#A0A0A0] whitespace-pre-wrap leading-relaxed border-t border-line-subtle pt-2">
                            {enemyDescription}
                        </div>
                    </div>
                {/if}

                    {#if addedVersion}
                        <div class="flex justify-end pt-1">
                            <a
                                href="/changelog?version={addedVersion}"
                                class="text-xs text-muted hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                            >
                                {$t("systemNames.addedInVersion", { version: addedVersion })}
                            </a>
                        </div>
                    {/if}
                </div>
            </div>

            <div class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-6 transition-colors">
                <div>
                    <h2 class="text-2xl font-bold text-primary font-sdk border-b border-line-subtle pb-3 mb-4">
                        {$t("stats.properties")}
                    </h2>
                    <div class="grid grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-6">
                        {#each advancedStats as stat}
                            <div class="flex flex-col">
                                <span class="text-sm text-gray-500 dark:text-[#A0A0A0] font-bold">{$t(stat.key)}</span>
                                <span class="text-lg font-bold text-primary truncate">{stat.val}</span>
                            </div>
                        {/each}
                    </div>
                </div>
            </div>
        </div>

        <div class="col-span-1 {showBackButton ? 'xl:col-span-5' : 'w-full'} flex flex-col gap-6">
            <div class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-4 transition-colors">
                
                <div class="flex flex-col border-b border-line-subtle pb-3 gap-4">
                    <h2 class="text-2xl font-bold text-primary font-sdk">
                        {tOrFallback("stats.drops", "Drops")}
                    </h2>
                </div>

                <div class="flex flex-wrap gap-2 pt-1">
                    {#if enemyData.drop && enemyData.drop.length > 0}
                        {#each enemyData.drop as dropId}
                            <ItemCard item={{id: dropId}} hideAmount={true} customPath="itemNames" linkToRecipe={true} />
                        {/each}
                    {:else}
                        <div class="w-full text-center text-secondary text-sm py-4 italic">
                            {tOrFallback("emptyState.noData", "No data")}
                        </div>
                    {/if}
                </div>

            </div>
        </div>
    </div>
</div>

<TableModal
    bind:isOpen={showStatsTable}
    title={tOrFallback("stats.attributesTable", "Attributes Table")}
    isTableCopied={isTableCopied}
    maxWidthClass="max-w-sm"
    on:copy={copyStatsTable}
>
    <table class="w-full text-center border-collapse">
        <thead
            class="bg-surface-header font-bold sticky top-0 shadow-sm text-sm text-secondary"
        >
            <tr>
                <th class="py-3 px-4 border-b border-line"
                    >{tOrFallback("stats.level", "Уровень")}</th
                >
                <th class="py-3 px-4 border-b border-line"
                    >{tOrFallback("stats.hp", "HP")}</th
                >
                <th class="py-3 px-4 border-b border-line"
                    >{tOrFallback("stats.atk", "ATK")}</th
                >
                <th class="py-3 px-4 border-b border-line"
                    >{tOrFallback("stats.def", "DEF")}</th
                >
            </tr>
        </thead>
        <tbody
            class="text-sm font-nums text-gray-800 dark:text-gray-300"
        >
            {#each Array(maxLevel) as _, i}
                <tr
                    class="hover:bg-surface-hover transition-colors even:bg-surface-input/50"
                >
                    <td
                        class="py-2 px-4 text-secondary"
                        >{i + 1}</td
                    >
                    <td
                        class="py-2 px-4 font-bold text-primary"
                    >
                        {@html formatNumberForSelection((activeStatData.hp || enemyData.hp) ? (activeStatData.hp || enemyData.hp)[i] : 0)}
                    </td>
                    <td
                        class="py-2 px-4 font-bold text-primary"
                    >
                        {@html formatNumberForSelection((activeStatData.atk || enemyData.atk) ? (activeStatData.atk || enemyData.atk)[i] : 0)}
                    </td>
                    <td
                        class="py-2 px-4 font-bold text-primary"
                    >
                        {@html formatNumberForSelection((activeStatData.def || enemyData.def) ? (activeStatData.def || enemyData.def)[i] : 0)}
                    </td>
                </tr>
            {/each}
        </tbody>
    </table>
</TableModal>
<ImageLightbox
    isOpen={showImageZoom}
    imageId={selectedImageId}
    imageVariant="enemy-icon"
    alt={enemyName}
    filename={`${selectedImageId}_enemy`}
    on:close={() => (showImageZoom = false)}
/>
{/if}
<style>
    .card-gradient {
        background: linear-gradient(
            to right,
            #ffffff 20%,
            var(--rarity-color) 100%
        );
        opacity: 0.9;
    }
    :global(.dark) .card-gradient {
        background: linear-gradient(
            to right,
            rgb(var(--color-bg-surface-alt)) 20%,
            var(--rarity-color) 100%
        );
        opacity: 0.85;
    }
</style>
