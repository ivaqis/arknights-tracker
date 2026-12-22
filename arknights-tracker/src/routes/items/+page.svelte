<script module lang="ts">
    import type { IItem } from "$lib/classes/gameData/items/IItem";
    import { ItemGroup } from "$lib/classes/gameData/items/ItemGroup";
    import { ItemType } from "$lib/classes/gameData/items/ItemType";
    import { ImageVariant } from "$lib/classes/icons/ImageVariant";
    import type { Rarity } from "$lib/classes/Rarity";
    import { changelogData } from "$lib/data/versions.js";
    import { weapons } from "$lib/data/weapons.js";
    import { itemStorage } from "$lib/dataStorages/items/itemStorage";
    import type { AllItemsFilters } from "$lib/stores/filters/items/AllItemsTypes";
    import { getAllItemsFilters } from "$lib/stores/filterStore";

    const latestVersion = [...changelogData].sort((a, b) =>
        b.version.localeCompare(a.version, undefined, { numeric: true })
    )[0];
    const latestWeapons = new Set<string>(latestVersion?.weapons || []);

    const weaponVersionMap = new Map<string, string>();
    for (const versionEntry of changelogData) {
        for (const wId of versionEntry.weapons || []) {
            if (!weaponVersionMap.has(wId)) {
                weaponVersionMap.set(wId, versionEntry.version);
            }
        }
    }

    const itemVersionMap = new Map<string, string>();
    const weaponIdSet = new Set<string>();
    const foresightWeaponIdSet = new Set<string>();
    const allItemsList: IItem[] = [];

    for (const versionEntry of changelogData) {
        for (const id of versionEntry.items || []) {
            if (itemVersionMap.has(id)) continue;
            const item = itemStorage.byId.get(id);
            if (!item) continue;
            itemVersionMap.set(item.gameId, versionEntry.version);
            allItemsList.push(item);
        }
    }

    for (const w of Object.values(weapons)) {
        if (itemVersionMap.has(w.id)) continue;
        weaponIdSet.add(w.id);
        if ((w as { isForesight?: boolean }).isForesight) {
            foresightWeaponIdSet.add(w.id);
        }
        itemVersionMap.set(w.id, weaponVersionMap.get(w.id) ?? "1.0");
        allItemsList.push({
            id: w.id,
            gameId: w.id,
            i18nKey: `weaponsList.${w.id}`,
            rarity: w.rarity as Rarity,
            groupId: ItemGroup.OTHER,
            type: ItemType.OTHER,
            material: null,
            icon: {
                iconId: w.id,
                imageVariant: ImageVariant.WEAPON_ICON
            },
            subIcon: null
        });
    }

    const allItemsFilters: AllItemsFilters = getAllItemsFilters(itemVersionMap);
</script>

<script lang="ts">
    import { FieldValueComparator } from "$lib/classes/comparators/FieldValueComparator";
    import type { IComparator } from "$lib/classes/comparators/IComparator";
    import type { IFieldValueComparator } from "$lib/classes/comparators/IFieldValueComparator";
    import type { ILocaleComparator } from "$lib/classes/comparators/ILocaleComparator";
    import type { IReactiveComparator } from "$lib/classes/comparators/IReactiveComparator";
    import { LocaleComparator } from "$lib/classes/comparators/LocaleComparator";
    import { ReactiveNamedComparatorChain } from "$lib/classes/comparators/ReactiveNamedComparatorChain";
    import type { IFilter } from "$lib/classes/filters/IFilter";
    import type { IReactiveFilterChain } from "$lib/classes/filters/IReactiveFilterChain";
    import type { ISearchFilter } from "$lib/classes/filters/ISearchFilter";
    import { ReactiveFilterChain } from "$lib/classes/filters/ReactiveFilterChain";
    import { SearchFilter } from "$lib/classes/filters/SearchFilter";
    import type { NamedGroupEntry } from "$lib/classes/NamedGroupEntry";
    import type { SortDirection } from "$lib/classes/SortDirection";
    import ItemStackCard from "$lib/components/cards/ItemStackCard.svelte";
    import DataToolbar from "$lib/components/dataToolbarV2/DataToolbar.svelte";
    import AllItemsFilterDropdown from "$lib/components/dataToolbarV2/filterDropdowns/AllItemsFilterDropdown.svelte";
    import type { GroupSelectEvent } from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectEvent";
    import GroupSelectorDropdown from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectorDropdown.svelte";
    import AllItemsSortDropdown from "$lib/components/dataToolbarV2/sortDropdowns/AllItemsSortDropdown.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { t } from "$lib/i18n";
    import type {
        AllItemsFilterGroup,
        AllItemsGroupField,
        AllItemsGroupOption,
        AllItemsSortField,
        AllItemsSortParams
    } from "$lib/stores/filters/items/AllItemsTypes";
    import {
        allItemsGroupMode,
        allItemsGroupOption,
        allItemsGroupSort,
        allItemsSearch,
        allItemsSortParams,
        allItemVersions,
        getDefaultAllItemsSortParams
    } from "$lib/stores/filterStore";
    import { openItemModal } from "$lib/stores/itemModal";
    import { currentLocale, normalizeLocale } from "$lib/stores/locale";
    import { groupPreservingOrderAndName, isListItemsEqual } from "$lib/utils/collectionUtils";
    import { getCachedLocaleNamespace, loadLocaleNamespace } from "$lib/utils/localeLoader";
    import { onMount, tick } from "svelte";
    import type { Snapshot } from "./$types";

    const defaultSortParams: AllItemsSortParams = getDefaultAllItemsSortParams();

    $: {
        const isSortParamsCorrect = $allItemsSortParams ? checkSortParams($allItemsSortParams, defaultSortParams) : true;

        if (!isSortParamsCorrect) {
            resetSort();
        }
    }

    let itemsLocaleData: Record<string, { name?: string; type?: string }> =
        getCachedLocaleNamespace("items", $currentLocale) ?? {};

    $: if ($currentLocale) {
        const cached = getCachedLocaleNamespace("items", $currentLocale);
        if (cached) {
            itemsLocaleData = cached;
        } else {
            loadLocaleNamespace("items", $currentLocale).then(async data => {
                itemsLocaleData = data;
                await tick();
                checkScroll();
            });
        }
    }

    onMount(() => {
        requestAnimationFrame(checkScroll);
    });

    const fallbackVersion = allItemVersions[allItemVersions.length - 1] ?? "1.0";

    const rarityFilter = allItemsFilters.rarity;
    const versionFilter = allItemsFilters.version;
    const groupFilter = allItemsFilters.itemGroups;

    const nameFilter: ISearchFilter<IItem> = new SearchFilter(item => $t(item.i18nKey));
    const idFilter: ISearchFilter<IItem> = new SearchFilter(item => item.gameId);
    const typeFilter: ISearchFilter<IItem> = new SearchFilter(item =>
        weaponIdSet.has(item.gameId) ? $t("pages.weapons") : (itemsLocaleData[item.gameId]?.type ?? "")
    );

    const searchChain: IReactiveFilterChain<IItem> = new ReactiveFilterChain()
        .or(nameFilter)
        .or(idFilter)
        .or(typeFilter);

    const filterChain: IReactiveFilterChain<IItem> = new ReactiveFilterChain()
        .and(searchChain)
        .and(rarityFilter)
        .and(versionFilter)
        .and(groupFilter);

    $: {
        searchChain.beginManual();

        nameFilter.searchString = $allItemsSearch;
        idFilter.searchString = $allItemsSearch;
        typeFilter.searchString = $allItemsSearch;

        searchChain.endManual();
    }

    $: {
        filterChain.beginManual();

        rarityFilter.paramList = $allItemsSortParams.sortFieldParams.rarity;
        versionFilter.paramList = $allItemsSortParams.sortFieldParams.version;
        groupFilter.paramList = $allItemsSortParams.sortFieldParams.itemGroups;

        filterChain.endManual();
    }

    const rarityComparator: IFieldValueComparator<IItem, Rarity> = new FieldValueComparator(item => item.rarity);
    const versionComparator: IFieldValueComparator<IItem, string> = new FieldValueComparator(item => itemVersionMap.get(item.gameId) ?? fallbackVersion);
    const groupComparator: IFieldValueComparator<IItem, ItemGroup> = new FieldValueComparator(item => item.groupId);
    const nameComparator: ILocaleComparator<IItem> = new LocaleComparator(item => $t(item.i18nKey), normalizeLocale($currentLocale));

    const comparatorChain = new ReactiveNamedComparatorChain<IItem, AllItemsSortField>(getComparator);

    $: {
        comparatorChain.beginManual();

        comparatorChain.setOrderAliased($allItemsSortParams.sortFieldOrder);
        rarityComparator.setValueOrder($allItemsSortParams.sortFieldParams.rarity);
        versionComparator.setValueOrder($allItemsSortParams.sortFieldParams.version);
        groupComparator.setValueOrder($allItemsSortParams.sortFieldParams.itemGroups);
        nameComparator.order = $allItemsSortParams.sortFieldParams.localeName;

        comparatorChain.endManual();
    }

    $: nameComparator.locale = normalizeLocale($currentLocale);

    function getComparator(name: AllItemsSortField): IReactiveComparator<IItem> {
        switch (name) {
            case "rarity":
                return rarityComparator;
            case "version":
                return versionComparator;
            case "itemGroups":
                return groupComparator;
            case "localeName":
                return nameComparator;
        }
    }

    let sortDirection: SortDirection = "asc";
    let reverseMultiplier: number = 1;

    $: reverseMultiplier = sortDirection === "desc" ? -1 : 1;

    let filteredItems: IItem[] = [];

    $: filteredItems = getFilteredItems(allItemsList, $comparatorChain, reverseMultiplier, $filterChain, itemsLocaleData);

    function getFilteredItems(
        items: readonly IItem[],
        comparator: IComparator<IItem>,
        multiplier: number,
        filter: IFilter<IItem>,
        _localeData: Record<string, { name?: string; type?: string }>
    ): IItem[] {
        const result = items.filter(item => filter.satisfies(item));
        result.sort((a, b) => comparator.compare(a, b) * multiplier);
        return result;
    }

    function resetSort() {
        $allItemsSortParams = getDefaultAllItemsSortParams();
    }

    function resetFilters() {
        filterChain.beginManual();

        rarityFilter.clear();
        versionFilter.clear();
        groupFilter.clear();

        filterChain.endManual();
    }

    function resetGroup() {
        $allItemsGroupSort = false;
        $allItemsGroupOption = "type";
    }

    function checkSortParams(current: AllItemsSortParams, defaults: AllItemsSortParams): boolean {
        if (!current || !current.sortFieldOrder || !current.sortFieldParams) {
            return false;
        }

        if (!isListItemsEqual(current.sortFieldOrder, defaults.sortFieldOrder)) {
            return false;
        }

        const { localeName, ...rest } = defaults.sortFieldParams;
        const keys = Object.keys(rest) as AllItemsFilterGroup[];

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
        || !$versionFilter.isEmpty
        || !$groupFilter.isEmpty;

    const groupOptions: readonly AllItemsGroupOption[] = [
        "inherit_sort",
        "type",
        "rarity",
        "version",
        "itemGroups",
        "localeName"
    ];

    function getGroupOptionTitle(option: AllItemsGroupOption): string {
        switch (option) {
            case "type":
                return $t("sort.type");
            case "version":
                return $t("systemNames.version");
            case "itemGroups":
                return $t("sort.itemGroup");
            case "localeName":
                return $t("sort.localeNameTitle");
            default:
                return $t(`sort.${option}`);
        }
    }

    let groupField: AllItemsGroupField;

    $: if ($allItemsGroupOption === "inherit_sort") {
        groupField = $allItemsSortParams.sortFieldOrder[0];
    } else {
        groupField = $allItemsGroupOption;
    }

    const groupRarityComparator: IFieldValueComparator<NamedGroupEntry<IItem, Rarity>, Rarity> = new FieldValueComparator(entry => entry.key);
    const groupVersionComparator: IFieldValueComparator<NamedGroupEntry<IItem, string>, string> = new FieldValueComparator(entry => entry.key);
    const groupGroupComparator: IFieldValueComparator<NamedGroupEntry<IItem, ItemGroup>, ItemGroup> = new FieldValueComparator(entry => entry.key);
    const groupNameComparator: ILocaleComparator<NamedGroupEntry<IItem, string>> = new LocaleComparator(entry => entry.key, normalizeLocale($currentLocale));

    $: {
        groupRarityComparator.setValueOrder($allItemsSortParams.sortFieldParams.rarity);
        groupVersionComparator.setValueOrder($allItemsSortParams.sortFieldParams.version);
        groupGroupComparator.setValueOrder($allItemsSortParams.sortFieldParams.itemGroups);
        groupNameComparator.order = $allItemsSortParams.sortFieldParams.localeName;
    }

    $: groupNameComparator.locale = normalizeLocale($currentLocale);

    function getItemCategory(item: IItem, localeData: Record<string, { name?: string; type?: string }>): string {
        if (weaponIdSet.has(item.gameId)) {
            return $t("pages.weapons");
        }
        return localeData[item.gameId]?.type
            ?? (item.groupId ? $t(`sort.itemGroups.${item.groupId}`) : $t("sort.itemGroups.other"));
    }

    function groupItems(
        items: Iterable<IItem>,
        field: AllItemsGroupField,
        localeData: Record<string, { name?: string; type?: string }>
    ): NamedGroupEntry<IItem, string | Rarity>[] {
        switch (field) {
            case "type":
                return groupPreservingOrderAndName(items, item => getItemCategory(item, localeData), key => key)
                    .sort((a, b) => a.title.localeCompare(b.title, normalizeLocale($currentLocale)));
            case "rarity":
                return groupPreservingOrderAndName(items, item => item.rarity, key => String(key));
            case "version":
                return groupPreservingOrderAndName(items, item => itemVersionMap.get(item.gameId) ?? fallbackVersion, key => `v${key}`);
            case "itemGroups":
                return groupPreservingOrderAndName(items, item => item.groupId, key => $t(`sort.itemGroups.${key}`));
            case "localeName":
                return groupPreservingOrderAndName(items, item => ($t(item.i18nKey).at(0) ?? "#").toUpperCase(), key => key);
        }
    }

    let groupItemsAndSort: (
        items: Iterable<IItem>,
        field: AllItemsGroupField,
        localeData: Record<string, { name?: string; type?: string }>
    ) => NamedGroupEntry<IItem, string | Rarity>[];

    $: groupItemsAndSort = (items, field, localeData) => {
        switch (field) {
            case "type":
                return groupPreservingOrderAndName(items, item => getItemCategory(item, localeData), key => key)
                    .sort((a, b) => $groupNameComparator.compare(a, b) * reverseMultiplier);
            case "rarity":
                return groupPreservingOrderAndName(items, item => item.rarity, key => String(key))
                    .sort((a, b) => $groupRarityComparator.compare(a, b) * reverseMultiplier);
            case "version":
                return groupPreservingOrderAndName(items, item => itemVersionMap.get(item.gameId) ?? fallbackVersion, key => `v${key}`)
                    .sort((a, b) => $groupVersionComparator.compare(a, b) * reverseMultiplier);
            case "itemGroups":
                return groupPreservingOrderAndName(items, item => item.groupId, key => $t(`sort.itemGroups.${key}`))
                    .sort((a, b) => $groupGroupComparator.compare(a, b) * reverseMultiplier);
            case "localeName":
                return groupPreservingOrderAndName(items, item => ($t(item.i18nKey).at(0) ?? "#").toUpperCase(), key => key)
                    .sort((a, b) => $groupNameComparator.compare(a, b) * reverseMultiplier);
        }
    };

    let groupedItems: NamedGroupEntry<IItem, string | Rarity>[] = [];

    $: groupedItems = $allItemsGroupSort
        ? groupItemsAndSort(filteredItems, groupField, itemsLocaleData)
        : groupItems(filteredItems, groupField, itemsLocaleData);

    function onGroupSelect(event: GroupSelectEvent<AllItemsGroupOption>) {
        if (event.previousOption === event.newOption) {
            $allItemsGroupMode = !$allItemsGroupMode;
        } else {
            $allItemsGroupMode = true;
        }
    }

    let flatDisplayLimit = 48;
    let initialRender = true;

    export const snapshot: Snapshot<{ limit: number; scrollY: number }> = {
        capture: () => ({
            limit: flatDisplayLimit,
            scrollY: typeof window !== "undefined" ? window.scrollY : 0
        }),
        restore: async (value) => {
            if (typeof value?.limit === "number" && value.limit > flatDisplayLimit) {
                flatDisplayLimit = value.limit;
            }
            if (typeof value?.scrollY === "number" && value.scrollY > 0 && typeof window !== "undefined") {
                await tick();
                requestAnimationFrame(() => {
                    window.scrollTo(0, value.scrollY);
                });
            }
        }
    };

    $: {
        void [$allItemsSearch, isFilterActive, $allItemsSortParams, sortDirection, $allItemsGroupMode, $allItemsGroupOption, $allItemsGroupSort];

        if (initialRender) {
            initialRender = false;
        } else {
            flatDisplayLimit = 48;
        }
        if (typeof window !== "undefined") {
            setTimeout(checkScroll, 50);
        }
    }

    $: displayedGroups = (() => {
        const result: typeof groupedItems = [];
        let remaining = flatDisplayLimit;
        for (const group of groupedItems) {
            if (remaining <= 0) break;
            if (group.list.length <= remaining) {
                result.push(group);
                remaining -= group.list.length;
            } else {
                result.push({ ...group, list: group.list.slice(0, remaining) });
                remaining = 0;
            }
        }
        return result;
    })();
    $: displayedFlat = filteredItems.slice(0, flatDisplayLimit);

    function loadMore() {
        if (flatDisplayLimit < filteredItems.length) {
            flatDisplayLimit += 48;
            setTimeout(checkScroll, 50);
        }
    }

    function checkScroll() {
        if (typeof window === "undefined" || typeof document === "undefined") {
            return;
        }
        const currentScroll = window.innerHeight + window.scrollY;
        const totalHeight = document.body.offsetHeight;
        if (totalHeight - currentScroll < 1000) {
            loadMore();
        }
    }
</script>

<svelte:head>
    <title>{$t("pages.items")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.items")} />
    <meta property="og:title" content={`${$t("pages.items")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.items")} />
</svelte:head>

<svelte:window on:scroll={checkScroll} on:resize={checkScroll} />

<div class="max-w-[100%] max-h-[100%] min-h-screen h-full flex flex-col">

    <div class="w-full flex flex-col">

        <div class="flex items-baseline flex-wrap gap-2 md:gap-3 mb-8 font-sdk">

            <h1 class="text-3xl md:text-5xl tracking-wide text-[#21272C] dark:text-[#FDFDFD]">
                {$t("pages.items")}
            </h1>

            <span class="text-gray-400 text-xl md:text-3xl font-normal">
                / {filteredItems.length}
            </span>

        </div>

        <div class="mb-5">

            <DataToolbar
                showSortDropdownButton={true}
                showSortDirectionButton={true}
                showFilterDropdownButton={true}
                showSearchInput={true}
                showGroupDropdownButton={true}
                isFilterActive={isFilterActive}
                onFilterReset={resetFilters}
                bind:isGrouped={$allItemsGroupMode}
                bind:sortDirection={sortDirection}
                bind:searchString={$allItemsSearch}
            >

                <AllItemsSortDropdown
                    slot="sortDropdown"
                    onSortReset={resetSort}
                    bind:sortParams={$allItemsSortParams}
                />

                <AllItemsFilterDropdown
                    slot="filterDropdown"
                    filters={allItemsFilters}
                    onFilterReset={resetFilters}
                />

                <GroupSelectorDropdown
                    slot="groupDropdown"
                    getLocaleFn={getGroupOptionTitle}
                    optionList={groupOptions}
                    onResetButtonClick={resetGroup}
                    onOptionSelect={onGroupSelect}
                    bind:selectedOption={$allItemsGroupOption}
                    bind:isGroupSortActive={$allItemsGroupSort}
                />

            </DataToolbar>

        </div>

        <div class="w-full pb-12">

            {#if filteredItems.length === 0}

                <div class="text-center py-20 text-gray-400 italic flex flex-col items-center justify-center bg-gray-50 dark:bg-[#2C2C2C] rounded-2xl border border-dashed border-gray-200 dark:border-[#444] animate-fadeIn">
                    {$t("systemNames.emptyPageMsg")}
                </div>

            {:else if $allItemsGroupMode}

                {#each displayedGroups as group (group.key)}

                    <div class="flex flex-col gap-1 animate-fadeIn pb-5">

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

                        <div class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-3 justify-start">

                            {#each group.list as item (item.gameId)}

                                <button
                                    type="button"
                                    class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300 focus:outline-none"
                                    style="content-visibility: auto; contain-intrinsic-size: 110px 110px;"
                                    on:click|preventDefault|stopPropagation={() => openItemModal(item.gameId)}
                                >

                                    <ItemStackCard
                                        {item}
                                        isForesight={foresightWeaponIdSet.has(item.gameId)}
                                        isNew={weaponIdSet.has(item.gameId) ? latestWeapons.has(item.gameId) : undefined}
                                        showHoverEffect={true}
                                        showTooltip={true}
                                        setDataId={true}
                                    />

                                </button>

                            {/each}

                        </div>

                    </div>

                {/each}

            {:else}

                <div class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-3 justify-start animate-fadeIn">

                    {#each displayedFlat as item (item.gameId)}

                        <button
                            type="button"
                            class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300 focus:outline-none"
                            style="content-visibility: auto; contain-intrinsic-size: 110px 110px;"
                            on:click|preventDefault|stopPropagation={() => openItemModal(item.gameId)}
                        >

                            <ItemStackCard
                                {item}
                                isForesight={foresightWeaponIdSet.has(item.gameId)}
                                isNew={weaponIdSet.has(item.gameId) ? latestWeapons.has(item.gameId) : undefined}
                                showHoverEffect={true}
                                showTooltip={true}
                                setDataId={true}
                            />

                        </button>

                    {/each}

                </div>

            {/if}

        </div>

    </div>

</div>
