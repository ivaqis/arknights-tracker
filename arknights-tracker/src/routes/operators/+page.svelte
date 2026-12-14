<script lang="ts">
    import { FieldValueComparator } from "$lib/classes/comparators/FieldValueComparator";
    import type { IComparator } from "$lib/classes/comparators/IComparator";
    import type { IFieldValueComparator } from "$lib/classes/comparators/IFieldValueComparator";
    import type { ILocaleComparator } from "$lib/classes/comparators/ILocaleComparator";
    import type { IReactiveComparator } from "$lib/classes/comparators/IReactiveComparator";
    import { LocaleComparator } from "$lib/classes/comparators/LocaleComparator";
    import { NumberComparator } from "$lib/classes/comparators/NumberComparator";
    import { ReactiveNamedComparatorChain } from "$lib/classes/comparators/ReactiveNamedComparatorChain";
    import type { IFilter } from "$lib/classes/filters/IFilter";
    import type { IReactiveFilterChain } from "$lib/classes/filters/IReactiveFilterChain";
    import type { ISearchFilter } from "$lib/classes/filters/ISearchFilter";
    import { ReactiveFilterChain } from "$lib/classes/filters/ReactiveFilterChain";
    import { SearchFilter } from "$lib/classes/filters/SearchFilter";
    import type { NamedGroupEntry } from "$lib/classes/NamedGroupEntry";
    import type { Rarity } from "$lib/classes/Rarity";
    import type { SortDirection } from "$lib/classes/SortDirection";
    import OperatorCard from "$lib/components/cards/OperatorCard.svelte";
    import DataToolbar from "$lib/components/dataToolbarV2/DataToolbar.svelte";
    import OperatorFilterDropdown from "$lib/components/dataToolbarV2/filterDropdowns/OperatorFilterDropdown.svelte";
    import type { GroupSelectEvent } from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectEvent";
    import GroupSelectorDropdown from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectorDropdown.svelte";
    import OperatorSortDropdown from "$lib/components/dataToolbarV2/sortDropdowns/OperatorSortDropdown.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { characters } from "$lib/data/characters.js";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import type {
        OperatorAttribute,
        OperatorDetails,
        OperatorFilterGroup,
        OperatorGroupField,
        OperatorGroupOption,
        OperatorItem,
        OperatorSkillMaterialType,
        OperatorSortField,
        OperatorSortParams
    } from "$lib/stores/filters/operators/OperatorTypes";
    import {
        getDefaultOperatorSortParams,
        getOperatorFilters,
        operatorGroupMode,
        operatorGroupOption,
        operatorGroupSort,
        operatorOwnedOnly,
        operatorSearch,
        operatorSortParams
    } from "$lib/stores/filterStore";
    import { currentLocale, normalizeLocale } from "$lib/stores/locale";
    import { manualPotentials } from "$lib/stores/potentials";
    import { getPullCount, pullIndex } from "$lib/stores/pulls";
    import { groupPreservingOrderAndName, isListItemsEqual } from "$lib/utils/collectionUtils";

    const allOperators: OperatorItem[] = (Object.values(characters || {}) as unknown as OperatorItem[]).filter(
        (op) => Boolean(op && op.id)
    );

    const charOrderMap: Record<string, number> = Object.keys(characters || {}).reduce(
        (acc: Record<string, number>, key, idx) => {
            acc[key] = idx;
            return acc;
        },
        {}
    );

    const defaultSortParams: OperatorSortParams = getDefaultOperatorSortParams();

    $: {
        const isSortParamsCorrect = $operatorSortParams
            ? checkSortParams($operatorSortParams, defaultSortParams)
            : true;

        if (!isSortParamsCorrect) {
            resetSort();
        }
    }

    const { selectedId } = accountStore;

    const characterDataModules = import.meta.glob("/src/lib/data/charactersData/*.json", { eager: false });
    let characterDetailsMap: Record<string, OperatorDetails> = {};
    let isDataLoaded = false;
    let loadingPromise: Promise<void> | null = null;

    async function loadCharacterData() {
        if (isDataLoaded) return;
        if (loadingPromise) return loadingPromise;

        loadingPromise = (async () => {
            const promises = Object.entries(characterDataModules).map(async ([_, importFn]) => {
                const mod = await importFn() as { default?: OperatorDetails } & OperatorDetails;
                const charData = mod.default || mod;
                if (charData && charData.id) {
                    characterDetailsMap[charData.id] = charData;
                }
            });
            await Promise.all(promises);
            isDataLoaded = true;
            characterDetailsMap = { ...characterDetailsMap };
        })();

        return loadingPromise;
    }

    loadCharacterData();

    let selectedSkillMaterialType: OperatorSkillMaterialType = "any";

    function getSkillMaterialCount(
        opId: string,
        matId: string | null,
        category: OperatorSkillMaterialType
    ): number {
        if (!matId) return 0;
        const charDetails = characterDetailsMap[opId];
        if (!charDetails || !charDetails.materials) return 0;

        const materials = charDetails.materials;
        let total = 0;

        const keysToCheck: string[] = [];
        const isAny = !category || category === "any";

        if (isAny || category === "basic_combo") {
            for (let r = 2; r <= 12; r++) {
                keysToCheck.push(`basicAttackRank${r}`);
                keysToCheck.push(`comboSkillRank${r}`);
            }
        }
        if (isAny || category === "battle_ultimate") {
            for (let r = 2; r <= 12; r++) {
                keysToCheck.push(`battleSkillRank${r}`);
                keysToCheck.push(`ultimateRank${r}`);
            }
        }
        if (isAny || category === "ascension") {
            for (let r = 1; r <= 10; r++) {
                keysToCheck.push(`ascention${r}`);
            }
        }

        keysToCheck.forEach(key => {
            const list = materials[key];
            if (Array.isArray(list)) {
                list.forEach(item => {
                    if (item.name === matId) {
                        total += item.amount;
                    }
                });
            }
        });

        return total;
    }

    function isOperatorOwned(op: OperatorItem): boolean {
        if (op.id === "endministrator1" || op.id === "endministrator2") {
            return true;
        }

        const activeId = $selectedId;
        const manualPots = ($manualPotentials as Record<string, Record<string, number>>)[activeId] || {};

        const pullsCount = getPullCount($pullIndex, op.id, op.name);
        const basePot = pullsCount > 0 ? pullsCount - 1 : -1;
        const finalPot = manualPots[op.id] !== undefined ? manualPots[op.id] : basePot;
        return finalPot >= 0;
    }

    const operatorFiltersObj = getOperatorFilters(
        (opId) => characterDetailsMap[opId],
        getSkillMaterialCount,
        () => selectedSkillMaterialType
    );

    const rarityFilter = operatorFiltersObj.rarity;
    const classFilter = operatorFiltersObj.class;
    const elementFilter = operatorFiltersObj.element;
    const weaponFilter = operatorFiltersObj.weapon;
    const baseSkillFilter = operatorFiltersObj.baseSkill;
    const mainAttributeFilter = operatorFiltersObj.mainAttribute;
    const secondaryAttributeFilter = operatorFiltersObj.secondaryAttribute;
    const skillMaterialFilter = operatorFiltersObj.skillMaterial;

    const locNameFilter: ISearchFilter<OperatorItem> = new SearchFilter(op => $t(`characters.${op.id}`));
    const engNameFilter: ISearchFilter<OperatorItem> = new SearchFilter(op => op.name);
    const idFilter: ISearchFilter<OperatorItem> = new SearchFilter(op => op.id);

    const searchChain: IReactiveFilterChain<OperatorItem> = new ReactiveFilterChain()
        .or(locNameFilter)
        .or(engNameFilter)
        .or(idFilter);

    const filterChain: IReactiveFilterChain<OperatorItem> = new ReactiveFilterChain()
        .and(searchChain)
        .and(rarityFilter)
        .and(classFilter)
        .and(elementFilter)
        .and(weaponFilter)
        .and(baseSkillFilter)
        .and(mainAttributeFilter)
        .and(secondaryAttributeFilter)
        .and(skillMaterialFilter);

    $: {
        searchChain.beginManual();

        locNameFilter.searchString = $operatorSearch;
        engNameFilter.searchString = $operatorSearch;
        idFilter.searchString = $operatorSearch;

        searchChain.endManual();
    }

    $: {
        filterChain.beginManual();

        rarityFilter.paramList = $operatorSortParams.sortFieldParams.rarity;
        classFilter.paramList = $operatorSortParams.sortFieldParams.class;
        elementFilter.paramList = $operatorSortParams.sortFieldParams.element;
        weaponFilter.paramList = $operatorSortParams.sortFieldParams.weapon;
        mainAttributeFilter.paramList = $operatorSortParams.sortFieldParams.mainAttribute;
        secondaryAttributeFilter.paramList = $operatorSortParams.sortFieldParams.secondaryAttribute;

        filterChain.endManual();
    }

    const rarityComparator: IFieldValueComparator<OperatorItem, Rarity> = new FieldValueComparator(op => op.rarity);
    const releaseComparator = new NumberComparator<OperatorItem>(op => charOrderMap[op.id] ?? 0, $operatorSortParams.sortFieldParams.release);
    const classComparator: IFieldValueComparator<OperatorItem, string> = new FieldValueComparator(op => (op.class ?? "").toLowerCase());
    const elementComparator: IFieldValueComparator<OperatorItem, string> = new FieldValueComparator(op => (op.element ?? "").toLowerCase());
    const weaponComparator: IFieldValueComparator<OperatorItem, string> = new FieldValueComparator(op => op.weapon ?? "");
    const mainAttrComparator: IFieldValueComparator<OperatorItem, OperatorAttribute> = new FieldValueComparator(
        op => (characterDetailsMap[op.id]?.mainAttribute ?? "") as OperatorAttribute
    );
    const secAttrComparator: IFieldValueComparator<OperatorItem, OperatorAttribute> = new FieldValueComparator(
        op => (characterDetailsMap[op.id]?.secondaryAttribute ?? "") as OperatorAttribute
    );
    const nameComparator: ILocaleComparator<OperatorItem> = new LocaleComparator(
        op => $t(`characters.${op.id}`),
        normalizeLocale($currentLocale)
    );

    const comparatorChain = new ReactiveNamedComparatorChain<OperatorItem, OperatorSortField>(getComparator);

    $: {
        comparatorChain.beginManual();

        comparatorChain.setOrderAliased($operatorSortParams.sortFieldOrder);
        rarityComparator.setValueOrder($operatorSortParams.sortFieldParams.rarity);
        releaseComparator.direction = $operatorSortParams.sortFieldParams.release;
        classComparator.setValueOrder($operatorSortParams.sortFieldParams.class);
        elementComparator.setValueOrder($operatorSortParams.sortFieldParams.element);
        weaponComparator.setValueOrder($operatorSortParams.sortFieldParams.weapon);
        mainAttrComparator.setValueOrder($operatorSortParams.sortFieldParams.mainAttribute);
        secAttrComparator.setValueOrder($operatorSortParams.sortFieldParams.secondaryAttribute);
        nameComparator.order = $operatorSortParams.sortFieldParams.localeName;

        comparatorChain.endManual();
    }

    $: nameComparator.locale = normalizeLocale($currentLocale);

    function getComparator(name: OperatorSortField): IReactiveComparator<OperatorItem> {
        switch (name) {
            case "rarity":
                return rarityComparator;
            case "release":
                return releaseComparator;
            case "class":
                return classComparator;
            case "element":
                return elementComparator;
            case "weapon":
                return weaponComparator;
            case "mainAttribute":
                return mainAttrComparator;
            case "secondaryAttribute":
                return secAttrComparator;
            case "localeName":
                return nameComparator;
        }
    }

    let sortDirection: SortDirection = "asc";
    let reverseMultiplier = 1;

    $: reverseMultiplier = sortDirection === "desc" ? -1 : 1;

    $: selectedMaterial = $skillMaterialFilter.paramList.find(p => $skillMaterialFilter.isSelected(p)) ?? null;
    $: activeBaseSkillFilters = new Set($baseSkillFilter.paramList.filter(p => $baseSkillFilter.isSelected(p)));

    let filteredOperators: OperatorItem[] = [];

    $: {
        void [characterDetailsMap, selectedSkillMaterialType, $selectedId, $manualPotentials, $pullIndex];
        filteredOperators = getFilteredOperators(allOperators, $comparatorChain, reverseMultiplier, $filterChain, $operatorOwnedOnly);
    }

    function getFilteredOperators(
        operators: readonly OperatorItem[],
        comparator: IComparator<OperatorItem>,
        multiplier: number,
        filter: IFilter<OperatorItem>,
        ownedOnly: boolean
    ): OperatorItem[] {
        const result = operators.filter(op => {
            if (ownedOnly && !isOperatorOwned(op)) return false;
            return filter.satisfies(op);
        });

        result.sort((a, b) => {
            const cmp = comparator.compare(a, b) * multiplier;
            if (cmp !== 0) return cmp;
            return (charOrderMap[b.id] ?? 0) - (charOrderMap[a.id] ?? 0);
        });

        return result;
    }

    function resetSort() {
        $operatorSortParams = getDefaultOperatorSortParams();
    }

    function resetFilters() {
        filterChain.beginManual();

        rarityFilter.clear();
        classFilter.clear();
        elementFilter.clear();
        weaponFilter.clear();
        baseSkillFilter.clear();
        mainAttributeFilter.clear();
        secondaryAttributeFilter.clear();
        skillMaterialFilter.clear();

        filterChain.endManual();

        $operatorOwnedOnly = false;
        selectedSkillMaterialType = "any";
    }

    function resetGroup() {
        $operatorGroupSort = false;
        $operatorGroupOption = "inherit_sort";
    }

    function checkSortParams(current: OperatorSortParams, defaults: OperatorSortParams): boolean {
        if (!current || !current.sortFieldOrder || !current.sortFieldParams) {
            return false;
        }

        if (!isListItemsEqual(current.sortFieldOrder, defaults.sortFieldOrder)) {
            return false;
        }

        const { localeName, release, ...rest } = defaults.sortFieldParams;
        const keys = Object.keys(rest) as OperatorFilterGroup[];

        if (current.sortFieldParams.release !== "asc" && current.sortFieldParams.release !== "desc") {
            return false;
        }

        for (const key of keys) {
            if (!(key in current.sortFieldParams)) {
                return false;
            }

            if (!isListItemsEqual(current.sortFieldParams[key] as readonly unknown[], defaults.sortFieldParams[key] as readonly unknown[])) {
                return false;
            }
        }

        return true;
    }

    let isFilterActive = false;

    $: isFilterActive = !$rarityFilter.isEmpty
        || !$classFilter.isEmpty
        || !$elementFilter.isEmpty
        || !$weaponFilter.isEmpty
        || !$baseSkillFilter.isEmpty
        || !$mainAttributeFilter.isEmpty
        || !$secondaryAttributeFilter.isEmpty
        || !$skillMaterialFilter.isEmpty
        || $operatorOwnedOnly;

    const groupOptions: readonly OperatorGroupOption[] = [
        "inherit_sort",
        "rarity",
        "class",
        "element",
        "weapon",
        "mainAttribute",
        "secondaryAttribute",
        "localeName"
    ];

    function getGroupOptionTitle(option: OperatorGroupOption): string {
        switch (option) {
            case "mainAttribute":
                return $t("stats.mainAttr");
            case "secondaryAttribute":
                return $t("stats.secAttr");
            case "localeName":
                return $t("sort.localeNameTitle");
            default:
                return $t(`sort.${option}`);
        }
    }

    let groupField: OperatorGroupField;

    $: if ($operatorGroupOption === "inherit_sort") {
        const firstField = $operatorSortParams.sortFieldOrder[0];
        groupField = firstField === "release" ? "rarity" : firstField;
    } else {
        groupField = $operatorGroupOption;
    }

    const groupRarityComparator: IFieldValueComparator<NamedGroupEntry<OperatorItem, Rarity>, Rarity> = new FieldValueComparator(entry => entry.key);
    const groupClassComparator: IFieldValueComparator<NamedGroupEntry<OperatorItem, string>, string> = new FieldValueComparator(entry => entry.key);
    const groupElementComparator: IFieldValueComparator<NamedGroupEntry<OperatorItem, string>, string> = new FieldValueComparator(entry => entry.key);
    const groupWeaponComparator: IFieldValueComparator<NamedGroupEntry<OperatorItem, string>, string> = new FieldValueComparator(entry => entry.key);
    const groupMainAttrComparator: IFieldValueComparator<NamedGroupEntry<OperatorItem, OperatorAttribute>, OperatorAttribute> = new FieldValueComparator(entry => entry.key);
    const groupSecAttrComparator: IFieldValueComparator<NamedGroupEntry<OperatorItem, OperatorAttribute>, OperatorAttribute> = new FieldValueComparator(entry => entry.key);
    const groupNameComparator: ILocaleComparator<NamedGroupEntry<OperatorItem, string>> = new LocaleComparator(entry => entry.key, normalizeLocale($currentLocale));

    $: {
        groupRarityComparator.setValueOrder($operatorSortParams.sortFieldParams.rarity);
        groupClassComparator.setValueOrder($operatorSortParams.sortFieldParams.class);
        groupElementComparator.setValueOrder($operatorSortParams.sortFieldParams.element);
        groupWeaponComparator.setValueOrder($operatorSortParams.sortFieldParams.weapon);
        groupMainAttrComparator.setValueOrder($operatorSortParams.sortFieldParams.mainAttribute);
        groupSecAttrComparator.setValueOrder($operatorSortParams.sortFieldParams.secondaryAttribute);
        groupNameComparator.order = $operatorSortParams.sortFieldParams.localeName;
    }

    $: groupNameComparator.locale = normalizeLocale($currentLocale);

    function groupOperators(
        operators: Iterable<OperatorItem>,
        field: OperatorGroupField,
        detailsMap: Record<string, OperatorDetails>
    ): NamedGroupEntry<OperatorItem, string | Rarity>[] {
        switch (field) {
            case "rarity":
                return groupPreservingOrderAndName(operators, op => op.rarity, key => String(key));
            case "class":
                return groupPreservingOrderAndName(operators, op => (op.class ?? "").toLowerCase(), key => $t(`classes.${key}`));
            case "element":
                return groupPreservingOrderAndName(operators, op => (op.element ?? "").toLowerCase(), key => $t(`elements.${key}`));
            case "weapon":
                return groupPreservingOrderAndName(operators, op => op.weapon ?? "", key => $t(`weapons.${key}`));
            case "mainAttribute":
                return groupPreservingOrderAndName(
                    operators,
                    op => detailsMap[op.id]?.mainAttribute ?? "",
                    key => key ? $t(`stats.${key}`) : "-"
                );
            case "secondaryAttribute":
                return groupPreservingOrderAndName(
                    operators,
                    op => detailsMap[op.id]?.secondaryAttribute ?? "",
                    key => key ? $t(`stats.${key}`) : "-"
                );
            case "localeName":
                return groupPreservingOrderAndName(operators, op => ($t(`characters.${op.id}`).at(0) ?? "#").toUpperCase(), key => key);
        }
    }

    let groupOperatorsAndSort: (
        operators: Iterable<OperatorItem>,
        field: OperatorGroupField,
        detailsMap: Record<string, OperatorDetails>
    ) => NamedGroupEntry<OperatorItem, string | Rarity>[];

    $: groupOperatorsAndSort = (operators, field, detailsMap) => {
        switch (field) {
            case "rarity":
                return groupPreservingOrderAndName(operators, op => op.rarity, key => String(key))
                    .sort((a, b) => $groupRarityComparator.compare(a, b) * reverseMultiplier);
            case "class":
                return groupPreservingOrderAndName(operators, op => (op.class ?? "").toLowerCase(), key => $t(`classes.${key}`))
                    .sort((a, b) => $groupClassComparator.compare(a, b) * reverseMultiplier);
            case "element":
                return groupPreservingOrderAndName(operators, op => (op.element ?? "").toLowerCase(), key => $t(`elements.${key}`))
                    .sort((a, b) => $groupElementComparator.compare(a, b) * reverseMultiplier);
            case "weapon":
                return groupPreservingOrderAndName(operators, op => op.weapon ?? "", key => $t(`weapons.${key}`))
                    .sort((a, b) => $groupWeaponComparator.compare(a, b) * reverseMultiplier);
            case "mainAttribute":
                return groupPreservingOrderAndName(
                    operators,
                    op => (detailsMap[op.id]?.mainAttribute ?? "") as OperatorAttribute,
                    key => key ? $t(`stats.${key}`) : "-"
                ).sort((a, b) => $groupMainAttrComparator.compare(a, b) * reverseMultiplier);
            case "secondaryAttribute":
                return groupPreservingOrderAndName(
                    operators,
                    op => (detailsMap[op.id]?.secondaryAttribute ?? "") as OperatorAttribute,
                    key => key ? $t(`stats.${key}`) : "-"
                ).sort((a, b) => $groupSecAttrComparator.compare(a, b) * reverseMultiplier);
            case "localeName":
                return groupPreservingOrderAndName(operators, op => ($t(`characters.${op.id}`).at(0) ?? "#").toUpperCase(), key => key)
                    .sort((a, b) => $groupNameComparator.compare(a, b) * reverseMultiplier);
        }
    };

    let groupedOperators: NamedGroupEntry<OperatorItem, string | Rarity>[] = [];

    $: groupedOperators = $operatorGroupSort
        ? groupOperatorsAndSort(filteredOperators, groupField, characterDetailsMap)
        : groupOperators(filteredOperators, groupField, characterDetailsMap);

    function onGroupSelect(event: GroupSelectEvent<OperatorGroupOption>) {
        if (event.previousOption === event.newOption) {
            $operatorGroupMode = !$operatorGroupMode;
        } else {
            $operatorGroupMode = true;
        }
    }
</script>

<svelte:head>
    <title>{$t("pages.operators")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.operators")} />
    <meta property="og:title" content={`${$t("pages.operators")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.operators")} />
</svelte:head>

<div class="max-w-[100%] max-h-[100%] justify-start min-h-screen">

    <div class="flex items-baseline flex-wrap gap-2 md:gap-3 mb-8 font-sdk">
        <h1 class="text-3xl md:text-5xl tracking-wide text-[#21272C] dark:text-[#FDFDFD]">
            {$t("pages.operators")}
        </h1>
        <span class="text-gray-400 text-xl md:text-3xl font-normal">
            / {filteredOperators.length}
        </span>
    </div>

    <div class="w-full xl:w-[70%] mb-4">

        <DataToolbar
            showSortDropdownButton={true}
            showSortDirectionButton={true}
            showFilterDropdownButton={true}
            showGroupDropdownButton={true}
            showSearchInput={true}
            isFilterActive={isFilterActive}
            onFilterReset={resetFilters}
            bind:isGrouped={$operatorGroupMode}
            bind:searchString={$operatorSearch}
            bind:sortDirection={sortDirection}
        >

            <OperatorSortDropdown
                slot="sortDropdown"
                onSortReset={resetSort}
                bind:sortParams={$operatorSortParams}
            />

            <OperatorFilterDropdown
                slot="filterDropdown"
                filters={operatorFiltersObj}
                onFilterReset={resetFilters}
                bind:showOwnedOnly={$operatorOwnedOnly}
                bind:selectedSkillMaterialType={selectedSkillMaterialType}
            />

            <GroupSelectorDropdown
                slot="groupDropdown"
                getLocaleFn={getGroupOptionTitle}
                optionList={groupOptions}
                onResetButtonClick={resetGroup}
                onOptionSelect={onGroupSelect}
                bind:selectedOption={$operatorGroupOption}
                bind:isGroupSortActive={$operatorGroupSort}
            />

        </DataToolbar>

    </div>

    <div class="w-full xl:w-[80%] pb-8">

        {#if filteredOperators.length === 0}

            <div
                class="text-center py-20 text-gray-400 italic flex flex-col items-center justify-center bg-gray-50 dark:bg-[#2C2C2C] rounded-2xl border border-dashed border-gray-200 dark:border-[#444]"
            >
                <Icon name="noData" class="w-10 h-10 mb-3 opacity-30" />
                <p class="text-sm font-medium">
                    {$t("emptyState.noData")}
                </p>
            </div>

        {:else if $operatorGroupMode}

            {#each groupedOperators as group (group.key)}

                <div class="flex flex-col gap-1 pb-6">

                    <div class="flex items-center gap-2 mb-2">

                        <h3 class="text-xl font-bold text-[#21272C] dark:text-[#E4E4E4] font-sdk pl-0.5">
                            {group.title}
                        </h3>

                        {#if groupField === "rarity"}

                            <Icon
                                name="star"
                                class="h-5 w-5 text-[#21272C] dark:text-[#E4E4E4]"
                            />

                        {/if}

                    </div>

                    <div
                        class="grid grid-cols-[repeat(auto-fill,120px)] gap-4 justify-center md:justify-start"
                    >
                        {#each group.list as op (op.id)}
                            <div class="flex justify-center">
                                <OperatorCard
                                    operator={op}
                                    isNew={op.isNew}
                                    materialIcon={selectedMaterial as any}
                                    materialCount={getSkillMaterialCount(op.id, selectedMaterial, selectedSkillMaterialType)}
                                    baseSkills={characterDetailsMap[op.id]?.facSkills as any}
                                    activeBaseSkillFilters={activeBaseSkillFilters as any}
                                />
                            </div>
                        {/each}
                    </div>

                </div>

            {/each}

        {:else}

            <div
                class="grid grid-cols-[repeat(auto-fill,120px)] gap-4 justify-center md:justify-start"
            >
                {#each filteredOperators as op (op.id)}
                    <div class="flex justify-center">
                        <OperatorCard
                            operator={op}
                            isNew={op.isNew}
                            materialIcon={selectedMaterial as any}
                            materialCount={getSkillMaterialCount(op.id, selectedMaterial, selectedSkillMaterialType)}
                            baseSkills={characterDetailsMap[op.id]?.facSkills as any}
                            activeBaseSkillFilters={activeBaseSkillFilters as any}
                        />
                    </div>
                {/each}
            </div>

        {/if}

    </div>
</div>
