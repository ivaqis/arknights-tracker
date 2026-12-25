<script lang="ts">
    import { page } from "$app/stores";
    import { goto } from "$app/navigation";
    import { t } from "$lib/i18n";
    import { onMount } from "svelte";
    import { browser } from "$app/environment";
    import { pullData } from "$lib/stores/pulls";
    import { currentLocale, currentUiLocale, normalizeLocale } from "$lib/stores/locale";
    import { characters } from "$lib/data/characters";
    import { weapons } from "$lib/data/weapons";
    import { changelogData } from "$lib/data/versions";
    import { manualPotentials } from "$lib/stores/potentials";
    import { weaponEssences } from "$lib/stores/weaponEssences";
    import { accountStore } from "$lib/stores/accounts";
    import { levels as weaponLevelUpTable } from "$lib/data/weaponLevelUpTable";
    import { getRarityColor } from "$lib/utils/colorUtils";
    import { interpolateBlackboard } from "$lib/utils/blackboardUtils";
    import { copyTableToClipboard, formatNumberForSelection as formatNumForSelection } from "$lib/utils/clipboardUtils";
    import { loadLocaleItem } from "$lib/utils/localeLoader";
    import { getImagePath } from "$lib/utils/imageUtils";
    import { goBackOr } from "$lib/utils/linkUtils";
    import { essences } from "$lib/data/items/essences";
    import { locations } from "$lib/data/locations";
    import { enemies, enemyVariantMap } from "$lib/data/enemies";
    import { parseRichText, hyperlinkAction } from "$lib/utils/richText";
    import { items } from "$lib/data/items/items";

    import Icon from "$lib/components/Icon.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import ItemCard from "$lib/components/cards/ItemCard.svelte";
    import Button from "$lib/components/Button.svelte";
    import Image from "$lib/components/Image.svelte";
    import NotFound from "$lib/components/NotFound.svelte";
    import TableModal from "$lib/components/modals/TableModal.svelte";
    import MapPreview from "$lib/components/MapPreview.svelte";
    import OperatorCard from "$lib/components/cards/OperatorCard.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import ImageActionButtons from "$lib/components/ImageActionButtons.svelte";
    import ImageLightbox from "$lib/components/ImageLightbox.svelte";

    export let id = "";
    export let showBackButton = true;
    export let onZoomImage: ((code: string | null) => void) | undefined = undefined;
    export let onZoomWeaponImage: ((variant: string) => void) | undefined = undefined;

    function openImageZoom(variant: string) {
        if (onZoomWeaponImage) {
            onZoomWeaponImage(variant);
        } else {
            selectedImageVariant = variant;
        }
    }

    let showPotHint = false;

    $: formatNumberForSelection = (num: number) => formatNumForSelection(num, $currentUiLocale);

    onMount(() => {
        if (browser) {
            const hasSeenHint = localStorage.getItem("hasSeenPotHint");
            if (!hasSeenHint) {
                setTimeout(() => {
                    showPotHint = true;
                }, 500);
            }
        }
    });

    function closePotHint() {
        showPotHint = false;
        if (browser) {
            localStorage.setItem("hasSeenPotHint", "true");
        }
    }

    function tOrFallback(key: string, fallback: string) {
        const translated = $t(key);
        return translated === key ? fallback : translated;
    }

    const localeModules: Record<string, Record<string, () => Promise<any>>> = {
        en: import.meta.glob("/src/lib/locales/en/weapons.json"),
        ru: import.meta.glob("/src/lib/locales/ru/weapons.json"),
        de: import.meta.glob("/src/lib/locales/de/weapons.json"),
        es: import.meta.glob("/src/lib/locales/es/weapons.json"),
        fr: import.meta.glob("/src/lib/locales/fr/weapons.json"),
        id: import.meta.glob("/src/lib/locales/id/weapons.json"),
        it: import.meta.glob("/src/lib/locales/it/weapons.json"),
        ja: import.meta.glob("/src/lib/locales/ja/weapons.json"),
        ko: import.meta.glob("/src/lib/locales/ko/weapons.json"),
        pt: import.meta.glob("/src/lib/locales/pt/weapons.json"),
        th: import.meta.glob("/src/lib/locales/th/weapons.json"),
        vi: import.meta.glob("/src/lib/locales/vi/weapons.json"),
        zhcn: import.meta.glob("/src/lib/locales/zhcn/weapons.json"),
        zhtw: import.meta.glob("/src/lib/locales/zhtw/weapons.json"),
    };

    const dataModules = import.meta.glob("/src/lib/data/weaponsData/*.json");

    $: weaponBase = (Object.values(weapons).find((w) => w.id === id) || {
        rarity: 5,
        type: "sword",
    }) as any;

    let weaponData: any = {};
    let weaponLocale: any = {};
    let selectedImageVariant: string | null = null;
    let isDraggingRank = false;
    let activeDraggingSkill: string | null = null;
    let draggingContainerRect: DOMRect | null = null;

    function startDraggingRank(e: MouseEvent, skillKey: string) {
        if (e.button === 0 || e.button === 2) {
            isDraggingRank = true;
            activeDraggingSkill = skillKey;
            const container = e.currentTarget as HTMLElement;
            draggingContainerRect = container.getBoundingClientRect();
            if (browser) document.body.classList.add("dragging-rank");
            updateRankFromX(e.clientX, skillKey);
        }
    }

    function updateRankFromX(clientX: number, skillKey: string) {
        if (!draggingContainerRect) return;
        const rect = draggingContainerRect;
        const relativeX = clientX - rect.left;
        const percentage = Math.min(1, Math.max(0, relativeX / rect.width));
        const rank = Math.min(9, Math.max(1, Math.ceil(percentage * 9)));
        manualSkillRanks = {
            ...manualSkillRanks,
            [skillKey]: rank,
        };
    }

    function handleWindowMouseMove(e: MouseEvent) {
        if (isDraggingRank && activeDraggingSkill) {
            updateRankFromX(e.clientX, activeDraggingSkill);
        }
    }

    function stopDraggingRank() {
        isDraggingRank = false;
        activeDraggingSkill = null;
        draggingContainerRect = null;
        if (browser) document.body.classList.remove("dragging-rank");
    }

    $: loadWeaponData(id, $currentLocale);

    async function loadWeaponData(targetId: string, lang: string) {
        if (!targetId) return;

        lang = lang || "en";

        const safeLang = lang.toLowerCase().startsWith("en") ? "en" : lang.toLowerCase().replace("-", "");

        const dataPath = `/src/lib/data/weaponsData/${targetId}.json`;
        if (dataModules[dataPath]) {
            const mod: any = await dataModules[dataPath]();
            weaponData = mod.default || mod;
        } else {
            console.warn(`Weapon data not found for ID: ${targetId}`);
            weaponData = {};
        }

        const localePath = `/src/lib/locales/${safeLang}/weapons.json`;
        const fallbackPath = `/src/lib/locales/en/weapons.json`;

        let localeLoader = localeModules[safeLang]?.[localePath];

        if (!localeLoader && safeLang !== "en") {
            localeLoader = localeModules["en"]?.[fallbackPath];
        }

        if (localeLoader) {
            const mod = await localeLoader();
            const allWeaponsLocale = mod.default || mod;
            weaponLocale = allWeaponsLocale[targetId] || {};
        } else {
            weaponLocale = {};
        }
    }

    $: weaponName = tOrFallback(`weaponsList.${id}`, weaponLocale.name || id);
    $: safeWeaponType = weaponBase?.weapon || "sword";
    $: weaponTypeLabel = tOrFallback(
        `weapons.${safeWeaponType}`,
        safeWeaponType,
    );

    const { selectedId } = accountStore;
    $: currentAccountId = $selectedId;
    $: accountPots = $manualPotentials[currentAccountId] || {};

    $: gachaPulls = (() => {
        if (!$pullData) return 0;
        let count = 0;
        Object.entries($pullData).forEach(([_, banner]) => {
            const pulls = banner?.pulls || [];
            const matches = pulls.filter(
                (p: any) =>
                    p.id === id ||
                    p.name === id ||
                    p.itemId === id ||
                    (p.name &&
                        weaponLocale.name &&
                        p.name.toLowerCase() ===
                            weaponLocale.name.toLowerCase()),
            );
            count += matches.length;
        });
        return count;
    })();

    $: basePot = gachaPulls > 0 ? gachaPulls - 1 : -1;

    $: currentPot = accountPots[id] !== undefined ? accountPots[id] : basePot;
    $: isOwned = currentPot >= 0;

    $: accountEssences = $weaponEssences[currentAccountId] || {};
    $: currentEssence = accountEssences[id] || 0;

    let showEssenceDropdown = false;

    function selectEssence(value: number) {
        weaponEssences.update((ess) => {
            const currentAccEss = ess[currentAccountId] || {};
            const newAccEss = { ...currentAccEss };
            if (value === 0) {
                delete newAccEss[id];
            } else {
                newAccEss[id] = value;
            }
            return {
                ...ess,
                [currentAccountId]: newAccEss,
            };
        });
        showEssenceDropdown = false;
    }

    function getEssenceColor(level: number) {
        if (level === 1) return "#EF4444";
        if (level === 2) return "#F97316";
        if (level === 3) return "#22C55E";
        return "";
    }

    $: essenceOptions = [
        {
            value: 0,
            label: $t("stats.none"),
            textColor: "text-muted",
            iconColor: "text-muted",
        },
        {
            value: 1,
            label: $t("stats.essence") + " (1/3)",
            textColor: "text-red-500 dark:text-red-400",
            iconColor: "text-red-500",
        },
        {
            value: 2,
            label: $t("stats.essence") + " (2/3)",
            textColor: "text-orange-500 dark:text-orange-400",
            iconColor: "text-orange-500",
        },
        {
            value: 3,
            label: $t("stats.essence") + " (3/3)",
            textColor: "text-green-500 dark:text-green-400",
            iconColor: "text-green-500",
        },
    ];

    let isEditingPot = false;
    let draftPot = 0;

    function startEditing() {
        draftPot = currentPot;
        isEditingPot = true;
    }

    function changeDraft(delta: number) {
        let newPot = draftPot + delta;
        if (newPot < -1) newPot = -1;
        if (newPot > 9999) newPot = 9999;
        draftPot = newPot;
    }

    function savePot() {
        manualPotentials.update((pots) => {
            const currentAccPots = pots[currentAccountId] || {};
            return {
                ...pots,
                [currentAccountId]: { ...currentAccPots, [id]: draftPot },
            };
        });
        isEditingPot = false;
    }

    function cancelEdit() {
        isEditingPot = false;
    }

    function resetPot() {
        manualPotentials.update((pots) => {
            const currentAccPots = pots[currentAccountId] || {};
            const newAccPots = { ...currentAccPots };
            delete newAccPots[id];
            return { ...pots, [currentAccountId]: newAccPots };
        });
        isEditingPot = false;
    }

    let level = 90;
    const maxLevel = 90;
    let showStatsTable = false;
    let isTableCopied = false;
    let showAscension = true;
    let isCumulative = true;

    $: baseAtk = weaponData.levels?.baseAtk
        ? weaponData.levels.baseAtk[level - 1] || 0
        : 0;

    $: effectivePot = isOwned ? Math.min(Math.max(0, currentPot), 5) : 0;
    $: potSkillIndex = weaponData.potSkill || 3;

    let previewPot = 0;
    let lastEffectivePot = -1;
    let isPotDropdownOpen = false;

    let loadedId: string | null = null;
    let loadedLevelParam: string | null = null;
    let loadedRefineParam: string | null = null;
    let loadedSkillsParam: string | null = null;

    $: if (browser && ($page.url.searchParams || id)) {
        const paramId = id;
        const urlParams = $page.url.searchParams;
        const pLevel = urlParams.get("level");
        const pRefine = urlParams.get("refine");
        const pSkills = urlParams.get("skills");
        if (
            paramId !== loadedId ||
            pLevel !== loadedLevelParam ||
            pRefine !== loadedRefineParam ||
            pSkills !== loadedSkillsParam
        ) {
            loadedId = paramId;
            loadedLevelParam = pLevel;
            loadedRefineParam = pRefine;
            loadedSkillsParam = pSkills;
            if (pLevel !== null) {
                const parsedLevel = parseInt(pLevel);
                if (
                    !isNaN(parsedLevel) &&
                    parsedLevel >= 1 &&
                    parsedLevel <= maxLevel
                ) {
                    level = parsedLevel;
                    targetLevel = parsedLevel;
                }
            }
            if (pRefine !== null) {
                const parsedRefine = parseInt(pRefine);
                if (
                    !isNaN(parsedRefine) &&
                    parsedRefine >= 0 &&
                    parsedRefine <= 5
                ) {
                    previewPot = parsedRefine;
                }
            }
            if (pSkills !== null) {
                const parsedSkills = pSkills.split(",").map((s) => parseInt(s));
                const ranks: Record<string, number> = {};
                parsedSkills.forEach((val, idx) => {
                    if (!isNaN(val) && val >= 1 && val <= 9) {
                        ranks[`skill${idx + 1}`] = val;
                    }
                });
                manualSkillRanks = ranks;
            }
            lastLevel = level;
            lastPreviewPot = previewPot;
        }
    }

    $: if (effectivePot !== lastEffectivePot) {
        const urlParams = browser ? $page.url.searchParams : null;
        const hasUrlRefine = urlParams && urlParams.has("refine");
        if (!hasUrlRefine) {
            previewPot = effectivePot;
        }
        lastEffectivePot = effectivePot;
    }

    let manualSkillRanks: Record<string, number> = {};
    let lastLevel = -1;
    let lastPreviewPot = -1;

    $: {
        if (level !== lastLevel || previewPot !== lastPreviewPot) {
            manualSkillRanks = {};
            lastLevel = level;
            lastPreviewPot = previewPot;
        }
    }

    $: getSkillState = (
        skillIndex: number,
        currentLevel: number,
        currentPreviewPot: number,
        manualOverrides: Record<string, number>,
    ) => {
        const skillKey = `skill${skillIndex}`;
        const tiers = weaponData.skillLevels?.[skillKey];
        if (!tiers) return { rank: 1, upper: 3 };

        let activeTier = tiers[0];
        for (const t of tiers) {
            if (currentLevel >= t.level) activeTier = t;
        }

        let rank = activeTier.lower;
        let upper = activeTier.upper;

        if (skillIndex === potSkillIndex) {
            rank += currentPreviewPot;
            upper += currentPreviewPot;
        }

        if (rank > upper) rank = upper;
        if (rank > 9) rank = 9;
        if (upper > 9) upper = 9;

        if (manualOverrides && manualOverrides[skillKey]) {
            rank = manualOverrides[skillKey];
        }

        return { rank, upper };
    };

    $: getSkillBb = (skillIndex: number, rank: number) => {
        const skillKey = `skill${skillIndex}`;
        if (!weaponData.blackboard || !weaponData.blackboard[skillKey])
            return {};
        const bb = weaponData.blackboard[skillKey];
        const res: Record<string, any> = {};
        for (const [k, v] of Object.entries(bb)) {
            const arr = v as any[];
            const index = Math.min(Math.max(0, rank - 1), arr.length - 1);
            res[k] = arr[index];
        }
        return res;
    };

    $: neededMaterials = (() => {
        if (!weaponData) return [];
        const required: Record<string, number> = {};

        if (showAscension && weaponData.materials) {
            let phasesNeeded = [];
            const ascensions = [
                { cap: 20, key: "breakthrough2" },
                { cap: 40, key: "breakthrough3" },
                { cap: 60, key: "breakthrough4" },
                { cap: 80, key: "breakthrough5" },
            ];

            if (isCumulative) {
                ascensions.forEach((asc) => {
                    if (level >= asc.cap) phasesNeeded.push(asc.key);
                });
            } else {
                const exactAsc = ascensions.find((a) => a.cap === level);
                if (exactAsc) phasesNeeded.push(exactAsc.key);
            }

            phasesNeeded.forEach((key) => {
                const mats = weaponData.materials[key];
                if (mats) {
                    mats.forEach((mat: any) => {
                        if (!required[mat.name]) required[mat.name] = 0;
                        required[mat.name] += mat.amount;
                    });
                }
            });
        }

        if (typeof weaponLevelUpTable !== "undefined") {
            const curveKey = `weapon_upgrade_curve_${weaponBase.rarity || 5}star`;
            const curveData = weaponLevelUpTable[curveKey]?.list;

            if (curveData && level > 1) {
                let totalExp = 0;
                let totalGold = 0;
                const currentIndex = level - 1;

                if (isCumulative) {
                    totalExp = curveData[currentIndex]?.lvUpExpSum || 0;
                    totalGold = curveData[currentIndex]?.lvUpGoldSum || 0;
                } else {
                    const currentExpSum =
                        curveData[currentIndex]?.lvUpExpSum || 0;
                    const prevExpSum =
                        curveData[currentIndex - 1]?.lvUpExpSum || 0;
                    const currentGoldSum =
                        curveData[currentIndex]?.lvUpGoldSum || 0;
                    const prevGoldSum =
                        curveData[currentIndex - 1]?.lvUpGoldSum || 0;

                    totalExp = currentExpSum - prevExpSum;
                    totalGold = currentGoldSum - prevGoldSum;
                }

                if (totalGold > 0) {
                    required["item_gold"] = (required["item_gold"] || 0) + totalGold;
                }

                if (totalExp > 0) {
                    const expItems = [
                        { id: "item_weapon_expcard_high", val: 10000 },
                        { id: "item_weapon_expcard_mid", val: 1000 },
                        { id: "item_weapon_expcard_low", val: 200 },
                    ];

                    let remaining = totalExp;
                    for (const item of expItems) {
                        if (remaining <= 0) break;
                        const count = Math.floor(remaining / item.val);
                        if (count > 0) {
                            required[item.id] =
                                (required[item.id] || 0) + count;
                            remaining -= count * item.val;
                        }
                    }
                    if (remaining > 0 && expItems.length > 0) {
                        const smallest = expItems[expItems.length - 1];
                        required[smallest.id] =
                            (required[smallest.id] || 0) + 1;
                    }
                }
            }
        }

        if (Object.keys(required).length === 0) return [];

        return Object.entries(required)
            .map(([itemId, amount]) => {
                const fromItems = items[itemId];
                const itemData = {
                    id: itemId,
                    name: itemId,
                    rarity: fromItems?.rarity || 1,
                };
                return { ...itemData, amount };
            })
            .sort((a, b) => {
                if (a.id === "item_gold") return -1;
                if (b.id === "item_gold") return 1;
                return (b.rarity || 1) - (a.rarity || 1);
            });
    })();

    function getOperatorObj(opId: string) {
        if (!opId) return null;
        const found = Object.values(characters || {}).find(
            (c) => c.id === opId || c.gameId === opId,
        );
        return found || { id: opId, name: opId, rarity: 4 };
    }

    $: skillOps = (weaponData?.rOps?.skill || [])
        .map(getOperatorObj)
        .filter(Boolean);
    $: attrOps = (weaponData?.rOps?.attr || [])
        .map(getOperatorObj)
        .filter(Boolean);

    function getEnemyObj(rawEnemyId: string) {
        const mapping = enemyVariantMap[rawEnemyId];
        const baseId = mapping ? mapping.baseId : rawEnemyId;
        const variant = mapping ? mapping.postfix : undefined;
        const found = enemies[baseId] || enemies[rawEnemyId];
        return {
            id: rawEnemyId,
            baseId,
            variant,
            rarity: found?.rarity || 4,
        };
    }

    function getSortedEnemies(enemyIds: string[]) {
        if (!enemyIds || enemyIds.length === 0) return [];
        return enemyIds
            .map((rawId: string) => getEnemyObj(rawId))
            .sort((a: any, b: any) => (b.rarity || 0) - (a.rarity || 0));
    }

    const regionColors: Record<string, string> = {
        theBase: "#BCE200",
        wuling: "#00B4A8",
        default: "#00B4A8",
    };

    function getRegionColor(regionId: string) {
        return regionColors[regionId] || regionColors["default"];
    }

    $: essenceLocationsList = (() => {
        if (!weaponBase?.skills || weaponBase.skills.length === 0) return [];
        const foundLocs: any[] = [];
        Object.entries(locations || {}).forEach(([locId, locData]) => {
            const dungeonEssences = Object.values(essences || {}).filter(
                (e: any) => e.obtain && e.obtain.includes(locId),
            );
            const allCovered = weaponBase.skills.every((skillId: string) =>
                dungeonEssences.some((e: any) =>
                    e.skills.some((es: any) => es.id === skillId),
                ),
            );
            if (allCovered) {
                foundLocs.push({ id: locId, ...locData });
            }
        });
        return foundLocs;
    })();

    $: rarityColor = getRarityColor(weaponBase.rarity);
    $: addedVersion = changelogData.find((v) => v.weapons?.includes(id))?.version || (weapons[id] ? "1.0" : null);

    async function copyStatsTable() {
        const headers = [
            tOrFallback("stats.level", "Level"),
            tOrFallback("stats.baseAtk", "Base ATK"),
        ];
        const rows = Array.from({ length: 90 }, (_, i) => [
            i + 1,
            weaponData.levels?.baseAtk ? weaponData.levels.baseAtk[i] : 0,
        ]);
        if (await copyTableToClipboard(headers, rows)) {
            isTableCopied = true;
            setTimeout(() => {
                isTableCopied = false;
            }, 2000);
        }
    }
    function setMinAll() {
        level = 1;
        targetLevel = 1;
        previewPot = 0;
        lastLevel = 1;
        lastPreviewPot = 0;
        manualSkillRanks = {};
    }
    function setMaxAll() {
        level = maxLevel;
        targetLevel = maxLevel;
        previewPot = 5;
        lastLevel = maxLevel;
        lastPreviewPot = 5;
        let maxRanks: Record<string, number> = {};
        if (weaponLocale.skills) {
            weaponLocale.skills.forEach((_: any, idx: number) => {
                maxRanks[`skill${idx + 1}`] = 9;
            });
        }
        manualSkillRanks = maxRanks;
    }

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
</script>

<svelte:window
    on:keydown={(e) => {
        if (e.key === "Escape") showStatsTable = false;
    }}
    on:click={(e) => {
        if (!(e.target as HTMLElement | null)?.closest(".pot-dropdown-container"))
            isPotDropdownOpen = false;
    }}
    on:mouseup={stopDraggingRank}
    on:mousemove={handleWindowMouseMove}
    on:keydown={handleKeydown}
    on:keyup={handleKeyup}
/>

{#if !weapons[id]}
    <NotFound />
{:else}
    <div
        class="{showBackButton
            ? 'min-h-screen md:px-8 md:py-3'
            : 'md:px-1 md:py-1 pb-10'} font-sans transition-colors"
    >
        {#if showBackButton}
            <div class="w-full max-w-[1500px] mx-auto mb-6">
                <Button
                    variant="roundSmall"
                    color="white"
                    onClick={() => goBackOr("/weapons")}
                >
                    <Icon name="arrowLeft" class="w-5 h-5" />
                </Button>
            </div>
        {/if}

        {#snippet weaponCardSnippet()}
            <div
                class="bg-surface-alt rounded-3xl flex flex-col overflow-hidden border border-line transition-colors"
            >
                <div
                    class="relative min-h-[210px] flex p-6 overflow-hidden bg-surface-alt"
                >
                    <div
                        class="absolute inset-0 z-0 pointer-events-none card-gradient pointer-events-none"
                        style="--rarity-color: {rarityColor};"
                    ></div>

                    <button
                        type="button"
                        class="absolute right-[-50px] md:right-[0px] top-1/2 -translate-y-1/2 w-[300px] h-[300px] pt-10 z-10 cursor-zoom-in"
                        on:click={() => openImageZoom("weapon-icon")}
                    >
                        <Image
                            {id}
                            variant="weapon-icon"
                            interactive={true}
                            className="w-full h-full object-contain drop-shadow-xl blur-[0.3px] rotate-[0.01deg] backface-hidden transform-gpu scale-100"
                            alt={weaponName}
                        />
                    </button>

                    <div
                        class="relative z-20 flex flex-col gap-4 h-full w-[65%]"
                    >
                        <div
                            class="flex items-start gap-3 w-full max-w-full min-h-[36px]"
                        >
                            {#if !isEditingPot}
                                <h1
                                    class="font-sdk text-3xl md:text-4xl font-bold text-primary leading-tight shrink drop-shadow-sm break-words transition-opacity duration-200"
                                >
                                    {weaponName}
                                </h1>

                                {#if weaponBase.isForesight}
                                    <div
                                        class="px-2 py-0.5 self-center rounded text-[11px] font-bold bg-[#00E5FF]/20 text-[#00B8D4] dark:text-[#00E5FF] border border-[#00E5FF]/40 leading-none shrink-0"
                                    >
                                        {$t("systemNames.foresight")}
                                    </div>
                                {/if}

                                {#if !weaponBase.isForesight}
                                    <div
                                        class="flex items-center shrink-0 mt-2 relative"
                                    >
                                        <div
                                            class="flex items-center gap-1 transition-opacity"
                                        >
                                            {#if isOwned}
                                                <div
                                                    class="mr-1 bg-gradient-to-br from-[#F9B90C] to-[#E3A000] text-white text-[13px] font-black px-2 py-0.5 rounded shadow-sm border border-white/20 leading-none"
                                                >
                                                    P{currentPot}
                                                </div>
                                            {/if}

                                            <Tooltip
                                                text={$t("stats.editPotential")}
                                            >
                                                <button
                                                    on:click={() => {
                                                        startEditing();
                                                        closePotHint();
                                                    }}
                                                    class="w-7 h-7 flex items-center justify-center rounded-lg bg-surface-muted text-secondary border border-line hover:bg-surface-hover transition-all"
                                                >
                                                    <Icon
                                                        name="pen"
                                                        class="w-3.5 h-3.5 opacity-80"
                                                    />
                                                </button>
                                            </Tooltip>

                                            <div class="relative">
                                                <Tooltip
                                                    text={$t("stats.addEssence")}
                                                >
                                                    <button
                                                        on:click={() =>
                                                            (showEssenceDropdown =
                                                                !showEssenceDropdown)}
                                                        class="w-7 h-7 flex items-center justify-center rounded-lg bg-surface-muted text-secondary border border-line hover:bg-surface-hover transition-all"
                                                    >
                                                        <Icon
                                                            name="essence"
                                                            class="w-4 h-4 opacity-80"
                                                            style="color: {getEssenceColor(
                                                                currentEssence,
                                                            ) ||
                                                                'currentColor'}"
                                                        />
                                                    </button>
                                                </Tooltip>

                                                {#if showEssenceDropdown}
                                                    <!-- svelte-ignore a11y_click_events_have_key_events -->
                                                    <!-- svelte-ignore a11y_no_static_element_interactions -->
                                                    <div
                                                        class="absolute top-full mt-2 left-0 w-44 bg-surface border border-line rounded-lg shadow-xl py-1 z-[150] animate-fadeIn text-xs"
                                                    >
                                                        {#each essenceOptions as opt}
                                                            <button
                                                                on:click={() =>
                                                                    selectEssence(
                                                                        opt.value,
                                                                    )}
                                                                class="w-full text-left px-3 py-2 hover:bg-surface-hover font-bold flex items-center gap-2 transition-colors {opt.textColor}"
                                                            >
                                                                <Icon
                                                                    name="essence"
                                                                    class="w-3.5 h-3.5"
                                                                    style="color: {getEssenceColor(
                                                                        opt.value,
                                                                    ) ||
                                                                        'currentColor'}"
                                                                />
                                                                <span
                                                                    >{opt.label}</span
                                                                >
                                                                {#if currentEssence === opt.value}
                                                                    <Icon
                                                                        name="check"
                                                                        class="w-3.5 h-3.5 text-green-500 ml-auto"
                                                                    />
                                                                {/if}
                                                            </button>
                                                        {/each}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        class="fixed inset-0 z-[140] cursor-default bg-transparent w-full h-full border-none p-0 m-0 outline-none block"
                                                        aria-label="Close menu"
                                                        on:click={() =>
                                                            (showEssenceDropdown = false)}
                                                    ></button>
                                                {/if}
                                            </div>

                                            {#if showPotHint}
                                                <div
                                                    class="absolute top-full mt-3 right-0 w-52 bg-gray-900 dark:bg-[#1E1E1E] text-white text-xs rounded-lg shadow-2xl p-2.5 z-[150] animate-fadeIn border border-gray-700/50"
                                                >
                                                    <span
                                                        class="absolute bottom-full right-2.5 border-[5px] border-transparent border-b-gray-900 dark:border-b-[#1E1E1E]"
                                                    ></span>

                                                    <div
                                                        class="flex items-start justify-between gap-2"
                                                    >
                                                        <span
                                                            class="leading-relaxed font-medium tracking-wide"
                                                        >
                                                            {$t(
                                                                "hints.editPotential",
                                                            )}
                                                        </span>
                                                        <button
                                                            on:click={closePotHint}
                                                            class="text-gray-400 hover:text-white shrink-0 p-0.5 rounded transition-colors focus:outline-none"
                                                        >
                                                            <Icon
                                                                name="close"
                                                                class="w-3.5 h-3.5"
                                                            />
                                                        </button>
                                                    </div>
                                                </div>
                                            {/if}
                                        </div>
                                    </div>
                                {/if}
                            {:else}
                                <div
                                    class="flex items-center gap-1 bg-surface border border-line p-1.5 rounded-lg shadow-sm animate-fadeIn"
                                >
                                    {#if accountPots[id] !== undefined}
                                        <Tooltip
                                            text={$t("stats.reset")}
                                        >
                                            <button
                                                on:click={resetPot}
                                                class="w-8 h-8 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 flex items-center justify-center transition-colors"
                                            >
                                                <Icon
                                                    name="refresh"
                                                    class="w-4 h-4"
                                                />
                                            </button>
                                        </Tooltip>
                                        <div
                                            class="w-[1px] h-6 bg-gray-300 dark:bg-gray-600 mx-1"
                                        ></div>
                                    {/if}

                                    <button
                                        on:click={() => changeDraft(-1)}
                                        class="w-8 h-8 rounded bg-surface-hover hover:bg-surface-hover flex items-center justify-center transition-colors disabled:opacity-50 text-secondary"
                                        disabled={draftPot === -1}
                                    >
                                        <span
                                            class="font-bold text-lg leading-none"
                                            >-</span
                                        >
                                    </button>

                                    <span
                                        class="font-nums font-bold px-2 text-center text-primary uppercase tracking-wider"
                                    >
                                        {draftPot === -1 ? "" : `P${draftPot}`}
                                    </span>

                                    <button
                                        on:click={() => changeDraft(1)}
                                        class="w-8 h-8 rounded bg-surface-hover hover:bg-surface-hover flex items-center justify-center transition-colors disabled:opacity-50 text-secondary"
                                        disabled={draftPot >= 9999}
                                    >
                                        <span
                                            class="font-bold text-lg leading-none"
                                            >+</span
                                        >
                                    </button>

                                    <div
                                        class="w-[1px] h-6 bg-gray-300 dark:bg-gray-600 mx-1"
                                    ></div>

                                    <Tooltip
                                        text={$t("settings.account.cancel")}
                                    >
                                        <button
                                            on:click={cancelEdit}
                                            class="w-8 h-8 rounded text-gray-500 hover:bg-surface-hover flex items-center justify-center transition-colors"
                                        >
                                            <Icon
                                                name="close"
                                                class="w-4 h-4"
                                            />
                                        </button>
                                    </Tooltip>

                                    <Tooltip
                                        text={$t("settings.account.save")}
                                    >
                                        <button
                                            on:click={savePot}
                                            class="w-8 h-8 ml-1 rounded bg-[#FFC107] hover:bg-[#F9B90C] text-black flex items-center justify-center transition-colors"
                                        >
                                            <Icon name="save" class="w-4 h-4" />
                                        </button>
                                    </Tooltip>
                                </div>
                            {/if}
                        </div>

                        <div class="flex items-center gap-3">
                            <Tooltip text={weaponTypeLabel}>
                                <div
                                    class="w-9 h-9 rounded bg-[#21272C] flex items-center justify-center shadow-sm"
                                >
                                    <Icon
                                        name={safeWeaponType}
                                        class="w-6 h-6 text-white"
                                    />
                                </div>
                            </Tooltip>
                            <div
                                class="w-[2px] h-6 bg-gray-300 dark:bg-[#555] rounded"
                            ></div>
                            <div class="flex">
                                {#each Array(weaponBase.rarity || 5) as _}
                                    <Icon
                                        name="star"
                                        class="w-8 h-8"
                                        style="color: {rarityColor};"
                                    />
                                {/each}
                            </div>
                        </div>

                        {#if !weaponBase.isForesight}
                            <div class="flex items-center gap-3 mt-auto">
                                <div
                                    class="w-9 h-9 rounded bg-[#8F8F8F] flex items-center justify-center shadow-sm"
                                >
                                    <Icon name="atk" class="w-5 h-5 text-white" />
                                </div>
                                <span
                                    class="text-[15px] font-bold text-primary"
                                    >{tOrFallback(
                                        "stats.baseAtk",
                                        "Base ATK",
                                    )}</span
                                >
                                <span
                                    class="text-3xl font-sdk font-bold text-primary leading-none ml-2 drop-shadow-sm"
                                    style="text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);"
                                    >{@html formatNumberForSelection(baseAtk)}</span
                                >
                            </div>
                        {/if}
                    </div>
                </div>

                {#if !weaponBase.isForesight}
                    <div
                        class="px-6 pt-5 bg-surface flex flex-col md:flex-row items-start md:items-center gap-5 md:gap-4 border-t border-line transition-colors"
                    >
                        <div
                            class="flex items-center gap-1 shrink-0 w-full md:w-auto justify-between md:justify-start"
                        >
                            <div class="flex items-center gap-1.5">
                                <div
                                    class="flex flex-col gap-1 shrink-0 h-full justify-center"
                                >
                                    <button
                                        on:click={setMaxAll}
                                        class="text-[9px] font-bold px-2.5 py-[4px] bg-surface-hover hover:bg-surface-hover rounded text-primary hover:text-primary uppercase leading-none transition-colors border border-gray-200 dark:border-transparent shadow-sm"
                                        >MAX</button
                                    >
                                    <button
                                        on:click={setMinAll}
                                        class="text-[9px] font-bold px-2.5 py-[4px] bg-surface-hover hover:bg-surface-hover rounded text-primary hover:text-primary uppercase leading-none transition-colors border border-gray-200 dark:border-transparent shadow-sm"
                                        >MIN</button
                                    >
                                </div>
                                <div
                                    class="bg-surface-hover w-[75px] rounded-md px-3 py-1.5 flex items-baseline gap-1 shadow-sm shrink-0"
                                >
                                    <span
                                        class="text-[28px] font-bold text-primary font-nums leading-none"
                                        >{level}</span
                                    >
                                    <span
                                        class="text-[11px] font-bold text-secondary uppercase tracking-widest"
                                        >LV.</span
                                    >
                                </div>
                            </div>

                            <div class="relative pot-dropdown-container">
                                <button
                                    on:click={() =>
                                        (isPotDropdownOpen = !isPotDropdownOpen)}
                                    class="flex h-[40px] items-center gap-3 bg-surface-hover text-[16px] font-bold rounded-md px-3 py-1.5 outline-none border border-gray-200 dark:border-transparent cursor-pointer hover:bg-surface-hover transition-colors shadow-sm"
                                >
                                    <span class="text-primary"
                                        >P{previewPot}</span
                                    >
                                    <Icon
                                        name="arrowDown"
                                        class="pt-0.5 w-3 h-3 text-primary transition-transform {isPotDropdownOpen
                                            ? 'rotate-180'
                                            : ''}"
                                    />
                                </button>

                                {#if isPotDropdownOpen}
                                    <div
                                        class="absolute top-full right-0 md:left-0 mt-1 w-full min-w-[120px] bg-white dark:bg-[#2C2C2C] border border-line rounded-md shadow-[0_8px_20px_rgba(0,0,0,0.3)] overflow-hidden z-[60] animate-fadeIn"
                                    >
                                        {#each Array(6) as _, i}
                                            <button
                                                class="w-full text-left px-3 py-2 text-[13px] font-bold font-nums transition-colors hover:bg-surface-hover {previewPot ===
                                                i
                                                    ? 'bg-surface-muted text-[#F9B90C]'
                                                    : 'text-secondary'}"
                                                on:click={() => {
                                                    previewPot = i;
                                                    isPotDropdownOpen = false;
                                                }}
                                            >
                                                P{i}
                                            </button>
                                        {/each}
                                    </div>
                                {/if}
                            </div>
                        </div>

                        <div class="flex items-center gap-4 w-full flex-1">
                            <div class="flex-1 relative flex items-center md:px-4">
                                <input
                                    type="range"
                                    min="1"
                                    max={maxLevel}
                                    step="1"
                                    value={targetLevel}
                                    on:input={handleInput}
                                    class="touch-none w-full h-2 bg-track rounded-lg appearance-none cursor-pointer accent-[#F9B90C] outline-none"
                                />
                            </div>

                            <button
                                on:click={() => (showStatsTable = true)}
                                class="shrink-0 flex items-center gap-1.5 bg-surface-hover hover:bg-surface-hover px-4 py-2 rounded-md text-[13px] text-primary font-medium transition-colors shadow-sm"
                            >
                                <Icon name="table" class="w-4 h-4" />
                                <span>{tOrFallback("stats.table", "Table")}</span>
                            </button>
                        </div>
                    </div>
                {/if}

                <div
                    class="p-6 flex flex-col gap-3 bg-surface transition-colors"
                >
                    {#if weaponLocale.skills}
                        {#each weaponLocale.skills as skillData, index}
                            {#if weaponBase.isForesight}
                                <div class="flex items-center gap-2 py-0.5">
                                    <Icon
                                        name="circle"
                                        class="w-3 h-3 text-[#888888]"
                                    />
                                    <h3
                                        class="font-medium text-primary text-[15px] leading-tight"
                                    >
                                        {skillData.name}
                                    </h3>
                                </div>
                            {:else}
                                {@const skillIndex = index + 1}
                                {@const skillKey = `skill${skillIndex}`}
                                {@const state = getSkillState(
                                    skillIndex,
                                    level,
                                    previewPot,
                                    manualSkillRanks,
                                )}
                                {@const bb = getSkillBb(skillIndex, state.rank)}

                                <div class="flex flex-col gap-1">
                                    <div
                                        class="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2 items-start w-full"
                                    >
                                        <div
                                            class="flex items-center gap-2 shrink-0"
                                        >
                                            <Icon
                                                name="circle"
                                                class="w-3 h-3 text-[#888888]"
                                            />
                                            <div class="flex gap-1 items-center">
                                                <h3
                                                    class="font-medium text-primary text-[15px] leading-tight"
                                                >
                                                    {skillData.name}
                                                </h3>
                                                <span
                                                    class="pt-1 block sm:hidden min-w-[40px] flex text-xs font-bold text-muted font-nums tracking-wider"
                                                >
                                                    (Lv. {state.rank})
                                                </span>
                                            </div>
                                        </div>

                                        <div class="hidden sm:block flex-1"></div>

                                        <div
                                            class="flex items-center gap-3 w-full sm:w-auto pl-5 sm:pl-0 mt-1 sm:mt-0"
                                        >
                                            <!-- svelte-ignore a11y_no_static_element_interactions -->
                                            <div
                                                class="hidden sm:flex gap-[4px] bg-surface-muted px-3 py-1.5 rounded-full border border-line select-none"
                                                on:mousedown={(e) =>
                                                    startDraggingRank(e, skillKey)}
                                                on:contextmenu|preventDefault
                                            >
                                                {#each Array(9) as _, i}
                                                    <button
                                                        type="button"
                                                        aria-label="Set level {i +
                                                            1}"
                                                        title="Level {i + 1}"
                                                        class="w-[7px] h-[13px] rounded-full transform rotate-[30deg] border-[1.5px] transition-all duration-200 cursor-pointer outline-none shrink-0 flex items-center justify-center hover:scale-110 focus:ring-1 focus:ring-[#F9B90C]
                {i < state.rank
                                                            ? 'bg-[#21272C] border-[#21272C] dark:bg-white dark:border-white shadow-sm'
                                                            : i < state.upper
                                                              ? 'bg-gray-300 border-line dark:bg-[#555]'
                                                              : 'bg-transparent border-gray-400 dark:border-[#666] hover:bg-surface-hover'}"
                                                        on:click={() =>
                                                            (manualSkillRanks = {
                                                                ...manualSkillRanks,
                                                                [skillKey]: i + 1,
                                                            })}
                                                    ></button>
                                                {/each}
                                            </div>

                                            <div class="block sm:hidden w-full">
                                                <input
                                                    type="range"
                                                    min="1"
                                                    max="9"
                                                    step="1"
                                                    value={manualSkillRanks[
                                                        skillKey
                                                    ] ||
                                                        state.rank ||
                                                        1}
                                                    on:input={(e) =>
                                                        (manualSkillRanks = {
                                                            ...manualSkillRanks,
                                                            [skillKey]: parseInt(
                                                                (e.target as HTMLInputElement).value,
                                                            ),
                                                        })}
                                                    class="touch-none w-full h-2 bg-track rounded-lg appearance-none cursor-pointer accent-[#F9B90C]"
                                                />
                                            </div>

                                            <div
                                                class="hidden sm:flex text-subtle text-xs font-bold pl-1"
                                            >
                                                |
                                            </div>

                                            <span
                                                class="hidden sm:flex text-[14px] font-bold text-primary font-nums w-8 text-center shrink-0"
                                            >
                                                {state.rank}/{state.upper}
                                            </span>
                                        </div>
                                    </div>

                                    <div
                                        class="text-[14px] text-gray-700 dark:text-[#A0A0A0] leading-relaxed pl-[20px] whitespace-pre-wrap"
                                        use:hyperlinkAction
                                    >
                                        {@html parseRichText(
                                            interpolateBlackboard(
                                                skillData.description,
                                                bb,
                                            ),
                                        )}
                                    </div>
                                </div>
                            {/if}
                        {/each}
                    {/if}
                </div>

                <div
                    class="px-6 py-3 border-t border-line bg-surface transition-colors flex flex-col gap-2"
                >
                    {#if weaponLocale.decoDesc}
                        <p
                            class="text-[13px] text-gray-500 dark:text-[#888] leading-relaxed text-justify"
                        >
                            {weaponLocale.decoDesc}
                        </p>
                    {/if}

                    {#if addedVersion}
                        <div class="flex justify-end pt-1 pb-1">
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
        {/snippet}

        {#snippet recOpsCardSnippet()}
            <div
                class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-4 transition-colors"
            >
                <h2
                    class="text-2xl font-bold text-primary font-sdk border-b border-line-subtle pb-3"
                >
                    {$t("stats.recommendedOperators")}
                </h2>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    <div class="flex flex-col gap-3">
                        <div
                            class="flex items-center gap-2 text-sm font-bold text-secondary"
                        >
                            <span>{$t("stats.matchingSkills")}</span>
                        </div>
                        {#if skillOps.length > 0}
                            <div class="flex flex-wrap gap-3">
                                {#each skillOps as opObj}
                                    <OperatorCard
                                        operator={opObj}
                                        variant="small"
                                    />
                                {/each}
                            </div>
                        {:else}
                            <div class="text-gray-400 text-xs italic">
                                {$t("global.noData")}
                            </div>
                        {/if}
                    </div>

                    <div
                        class="flex flex-col gap-3 md:border-l md:border-gray-200 md:dark:border-[#444] md:pl-6"
                    >
                        <div
                            class="flex items-center gap-2 text-sm font-bold text-secondary"
                        >
                            <span>{$t("stats.matchingStats")}</span>
                        </div>
                        {#if attrOps.length > 0}
                            <div class="flex flex-wrap gap-3">
                                {#each attrOps as opObj}
                                    <OperatorCard
                                        operator={opObj}
                                        variant="small"
                                    />
                                {/each}
                            </div>
                        {:else}
                            <div class="text-gray-400 text-xs italic">
                                {$t("global.noData")}
                            </div>
                        {/if}
                    </div>
                </div>
            </div>
        {/snippet}

        {#snippet essenceLocsCardSnippet()}
            <div
                class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-4 transition-colors"
            >
                <div
                    class="flex items-center justify-between border-b border-line-subtle pb-3 gap-3 flex-wrap"
                >
                    <h2
                        class="text-2xl font-bold text-primary font-sdk"
                    >
                        {$t("stats.essenceLocations")} (3/3)
                    </h2>
                    <a
                        href="/essences?weapons={id}"
                        class="text-[11px] font-bold text-secondary hover:text-[#FACC15] dark:hover:text-[#FACC15] transition-colors flex items-center gap-1 group mr-2 cursor-pointer"
                    >
                        <span>{$t("stats.goToEssences")}</span>
                        <span>→</span>
                    </a>
                </div>

                <div class="flex flex-col gap-3 pt-1">
                    {#each essenceLocationsList as loc (loc.id)}
                        {@const rColor = getRegionColor(loc.region)}
                        {@const locTitle = $t(`energyPoints.${loc.id}`)}
                        <div
                            class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-surface-input/70 border border-line"
                        >
                            <div class="flex flex-col gap-2.5 min-w-0 flex-1">
                                <div class="flex items-center gap-2.5">
                                    <Icon
                                        name={loc.region || "theHub"}
                                        class="w-6 h-6 shrink-0"
                                        style="color: {rColor};"
                                    />
                                    <span
                                        class="font-bold text-base text-primary leading-snug break-words"
                                    >
                                        {locTitle}
                                    </span>
                                </div>

                                {#if loc.enemyIds && loc.enemyIds.length > 0}
                                    <div
                                        class="flex flex-col gap-1.5 pl-0.5 pt-1"
                                    >
                                        <span
                                            class="text-xs font-semibold text-secondary shrink-0"
                                        >
                                            {$t("pages.enemies")}:
                                        </span>
                                        <div
                                            class="flex items-center gap-2 flex-wrap"
                                        >
                                            {#each getSortedEnemies(loc.enemyIds) as enemyObj}
                                                <WeaponCard
                                                    weapon={enemyObj}
                                                    isEnemy={true}
                                                    variant="small"
                                                    hidePot={true}
                                                    hideDarkness={true}
                                                />
                                            {/each}
                                        </div>
                                    </div>
                                {/if}
                            </div>
                            <MapPreview
                                url={loc.url}
                                title={locTitle}
                                variant="mini"
                                onZoom={onZoomImage}
                            />
                        </div>
                    {/each}
                </div>
            </div>
        {/snippet}

        {#snippet materialsCardSnippet()}
            <div
                class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-4 transition-colors"
            >
                <div
                    class="flex flex-col md:flex-row md:items-center justify-between border-b border-line-subtle pb-3 gap-4"
                >
                    <div class="flex items-center gap-2">
                        <h2
                            class="text-2xl font-bold text-primary font-sdk"
                        >
                            {tOrFallback("stats.materials", "Материалы")}
                        </h2>
                    </div>

                    <div class="flex items-center gap-4 flex-wrap">
                        <label
                            class="flex items-center gap-1.5 text-xs md:text-sm font-medium text-secondary cursor-pointer select-none hover:text-black dark:hover:text-white transition-colors"
                        >
                            <input
                                type="checkbox"
                                bind:checked={showAscension}
                                class="accent-[#F9B90C] w-3.5 h-3.5 md:w-4 md:h-4 cursor-pointer rounded"
                            />
                            {tOrFallback("stats.ascension", "Возвышение")}
                        </label>
                        <label
                            class="flex items-center gap-1.5 text-xs md:text-sm font-medium text-secondary cursor-pointer select-none hover:text-black dark:hover:text-white transition-colors"
                        >
                            <input
                                type="checkbox"
                                bind:checked={isCumulative}
                                class="accent-[#F9B90C] w-3.5 h-3.5 md:w-4 md:h-4 cursor-pointer rounded"
                            />
                            {tOrFallback("stats.cumulative", "Кумулятивно")}
                        </label>
                    </div>
                </div>

                <div class="flex flex-wrap gap-2 pt-1">
                    {#if neededMaterials.length > 0}
                        {#each neededMaterials as mat (mat.id)}
                            <ItemCard item={mat} amount={mat.amount} />
                        {/each}
                    {:else}
                        <div
                            class="w-full text-center text-secondary text-sm py-4 italic"
                        >
                            {level === 1
                                ? tOrFallback(
                                      "systemNames.noMaterialsNeeded",
                                      "Материалы не требуются",
                                  )
                                : tOrFallback(
                                      "stats.maxed",
                                      "Достигнут максимальный уровень",
                                  )}
                        </div>
                    {/if}
                </div>
            </div>
        {/snippet}

        {#snippet imagesCardSnippet()}
            <div
                class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-4 transition-colors"
            >
                <h2
                    class="text-2xl font-bold text-primary font-sdk border-b border-line-subtle pb-3"
                >
                    {tOrFallback("menu.images", "Images")}
                </h2>

                <div
                    class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 items-start"
                >
                    <div
                        class="relative group flex flex-col bg-[#111] dark:bg-surface-input rounded-2xl overflow-hidden border border-gray-800 dark:border-line {weaponBase.isForesight ? 'w-full max-w-[260px]' : ''}"
                    >
                        <div
                            role="button"
                            tabindex="0"
                            class="relative w-full aspect-square flex items-center justify-center group-hover:bg-black/10 p-8 cursor-zoom-in outline-none focus:bg-white/5 transition-colors"
                            on:click={() => openImageZoom("weapon-icon")}
                            on:keydown={(e) =>
                                (e.key === "Enter" || e.key === " ") &&
                                openImageZoom("weapon-icon")}
                        >
                            <Image
                                {id}
                                interactive={true}
                                variant="weapon-icon"
                                className="w-full h-full object-contain drop-shadow-2xl"
                                alt="{weaponName} Icon"
                            />
                        </div>

                        <div
                            class="absolute top-3 left-3 bg-black/60 backdrop-blur text-white text-[10px] font-bold px-2.5 py-1 rounded-full pointer-events-none"
                        >
                            Icon
                        </div>

                        <ImageActionButtons
                            src={getImagePath(id, "weapon-icon")}
                            filename={`${id}_icon`}
                            className="absolute top-3 right-3 z-20"
                        />
                    </div>

                    {#if !weaponBase.isForesight}
                        <div
                            class="relative group flex flex-col bg-[#111] dark:bg-surface-input rounded-2xl overflow-hidden border border-gray-800 dark:border-line"
                        >
                            <div
                                role="button"
                                tabindex="0"
                                class="relative w-full h-[400px] aspect-square group-hover:bg-black/10 cursor-zoom-in outline-none focus:bg-white/5 transition-colors overflow-hidden"
                                on:click={() => openImageZoom("weapons-big")}
                                on:keydown={(e) =>
                                    (e.key === "Enter" || e.key === " ") &&
                                    openImageZoom("weapons-big")}
                            >
                                <div
                                    class="absolute inset-4 flex items-center justify-center [&_img]:max-w-full [&_img]:max-h-full [&_img]:object-contain [&_img]:w-auto [&_img]:h-auto"
                                >
                                    <Image
                                        {id}
                                        interactive={true}
                                        variant="weapons-big"
                                        className="w-full h-full drop-shadow-2xl"
                                        alt="{weaponName} Full"
                                    />
                                </div>
                            </div>

                            <div
                                class="absolute top-3 left-3 bg-black/60 backdrop-blur text-white text-[10px] font-bold px-2.5 py-1 rounded-full pointer-events-none"
                            >
                                Full Art
                            </div>

                            <ImageActionButtons
                                src={getImagePath(id, "weapons-big")}
                                filename={`${id}_big`}
                                className="absolute top-3 right-3 z-20"
                            />
                        </div>
                    {/if}
                </div>
            </div>
        {/snippet}

        {#snippet descCardSnippet()}
            {#if !weaponBase.isForesight && weaponLocale.description}
                <div
                    class="bg-surface-alt p-6 rounded-3xl border border-line flex flex-col gap-4 transition-colors"
                >
                    <h2
                        class="text-2xl font-bold text-primary font-sdk border-b border-line-subtle pb-3"
                    >
                        {tOrFallback("menu.description", "Описание")}
                    </h2>
                    <div
                        class="text-gray-700 dark:text-[#A0A0A0] whitespace-pre-wrap text-[14.5px] leading-relaxed"
                    >
                        {weaponLocale.description}
                    </div>
                </div>
            {/if}
        {/snippet}

        {#if showBackButton}
            <div
                class="w-full max-w-[1500px] mx-auto flex flex-col gap-6 xl:hidden"
            >
                {@render weaponCardSnippet()}
                {@render materialsCardSnippet()}
                {#if skillOps.length > 0 || attrOps.length > 0}
                    {@render recOpsCardSnippet()}
                {/if}
                {#if essenceLocationsList.length > 0}
                    {@render essenceLocsCardSnippet()}
                {/if}
                {@render imagesCardSnippet()}
                {@render descCardSnippet()}
            </div>

            <div
                class="w-full max-w-[1500px] mx-auto hidden xl:grid xl:grid-cols-12 gap-8 items-start"
            >
                <div class="col-span-7 flex flex-col gap-6 md:min-w-[500px]">
                    {@render weaponCardSnippet()}
                    {#if skillOps.length > 0 || attrOps.length > 0}
                        {@render recOpsCardSnippet()}
                    {/if}
                    {#if essenceLocationsList.length > 0}
                        {@render essenceLocsCardSnippet()}
                    {/if}
                </div>

                <div class="col-span-5 flex flex-col gap-6">
                    {@render materialsCardSnippet()}
                    {@render imagesCardSnippet()}
                    {@render descCardSnippet()}
                </div>
            </div>
        {:else}
            <div class="flex flex-col gap-6 w-full">
                {@render weaponCardSnippet()}
                {@render materialsCardSnippet()}
                {#if skillOps.length > 0 || attrOps.length > 0}
                    {@render recOpsCardSnippet()}
                {/if}
                {#if essenceLocationsList.length > 0}
                    {@render essenceLocsCardSnippet()}
                {/if}
                {@render imagesCardSnippet()}
                {@render descCardSnippet()}
            </div>
        {/if}
    </div>
{/if}

<TableModal
    bind:isOpen={showStatsTable}
    title={tOrFallback("stats.attributesTable", "Attributes Table")}
    {isTableCopied}
    maxWidthClass="max-w-sm"
    on:copy={copyStatsTable}
>
    <table class="w-full text-center border-collapse">
        <thead
            class="bg-surface-header font-bold sticky top-0 shadow-sm text-sm text-secondary"
        >
            <tr>
                <th
                    class="py-3 px-4 border-b border-line"
                    >{tOrFallback("stats.level", "Уровень")}</th
                >
                <th
                    class="py-3 px-4 border-b border-line"
                    >{tOrFallback("stats.baseAtk", "Base ATK")}</th
                >
            </tr>
        </thead>
        <tbody class="text-sm font-nums text-gray-800 dark:text-gray-300">
            {#each Array(90) as _, i}
                <tr
                    class="hover:bg-surface-hover transition-colors even:bg-surface-input/50"
                >
                    <td class="py-2 px-4 text-secondary"
                        >{i + 1}</td
                    >
                    <td
                        class="py-2 px-4 font-bold text-primary"
                    >
                        {weaponData.levels?.baseAtk
                            ? weaponData.levels.baseAtk[i]
                            : 0}
                    </td>
                </tr>
            {/each}
        </tbody>
    </table>
</TableModal>
<ImageLightbox
    isOpen={Boolean(selectedImageVariant)}
    imageId={id}
    imageVariant={selectedImageVariant || ""}
    alt="{weaponName} Full"
    filename={selectedImageVariant === "weapons-big" ? `${id}_big` : `${id}_icon`}
    on:close={() => (selectedImageVariant = null)}
/>

<style>
    :global(body.dragging-rank),
    :global(body.dragging-rank *) {
        cursor: pointer !important;
        user-select: none !important;
        -webkit-user-select: none !important;
    }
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
