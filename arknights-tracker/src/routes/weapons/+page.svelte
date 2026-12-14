<script lang="ts">
    import { page } from "$app/stores";
    import { goto } from "$app/navigation";
    import { onMount } from "svelte";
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
    import type { Rarity } from "$lib/classes/Rarity";
    import type { SortDirection } from "$lib/classes/SortDirection";
    import { splitEquipmentView } from "$lib/stores/settings.js";
    import BottomSheet from "$lib/components/BottomSheet.svelte";
    import WeaponDetailsView from "$lib/components/weapons/WeaponDetailsView.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import DataToolbar from "$lib/components/dataToolbarV2/DataToolbar.svelte";
    import WeaponFilterDropdown from "$lib/components/dataToolbarV2/filterDropdowns/WeaponFilterDropdown.svelte";
    import type { GroupSelectEvent } from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectEvent";
    import GroupSelectorDropdown from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectorDropdown.svelte";
    import WeaponSortDropdown from "$lib/components/dataToolbarV2/sortDropdowns/WeaponSortDropdown.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Modal from "$lib/components/modals/Modal.svelte";
    import Image from "$lib/components/Image.svelte";
    import { weapons } from "$lib/data/weapons.js";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import type {
        WeaponFilterGroup,
        WeaponGroupField,
        WeaponGroupOption,
        WeaponItem,
        WeaponSortField,
        WeaponSortParams
    } from "$lib/stores/filters/weapon/WeaponTypes";
    import {
        getDefaultWeaponSortParams,
        getWeaponFilters,
        weaponGroupMode,
        weaponGroupOption,
        weaponGroupSort,
        weaponOwnedOnly,
        weaponSearch,
        weaponSortParams
    } from "$lib/stores/filterStore";
    import { currentLocale, normalizeLocale } from "$lib/stores/locale";
    import { manualPotentials } from "$lib/stores/potentials";
    import { pullData } from "$lib/stores/pulls";
    import { weaponEssences } from "$lib/stores/weaponEssences.js";
    import { groupPreservingOrderAndName, isListItemsEqual } from "$lib/utils/collectionUtils";

    let zoomMapUrl: string | null = null;
    let selectedWeaponZoom: { id: string; variant: string } | null = null;

    const allWeapons: WeaponItem[] = (Object.values(weapons || {}) as unknown as WeaponItem[]).filter(
        (wp) => Boolean(wp && wp.id)
    );

    const defaultSortParams: WeaponSortParams = getDefaultWeaponSortParams();

    $: {
        const isSortParamsCorrect = $weaponSortParams
            ? checkSortParams($weaponSortParams, defaultSortParams)
            : true;

        if (!isSortParamsCorrect) {
            resetSort();
        }
    }

    const { selectedId } = accountStore;
    $: accountEssences = ($weaponEssences as Record<string, Record<string, number>>)[$selectedId] || {};

    $: queryId = $page.url.searchParams.get("id");
    let selectedWeaponId = "";
    let isBottomSheetOpen = false;

    $: {
        if (queryId && allWeapons.some(w => w.id === queryId)) {
            selectedWeaponId = queryId;
            isBottomSheetOpen = true;
            if (typeof localStorage !== "undefined" && $splitEquipmentView) {
                localStorage.setItem("last_selected_weapon_id", queryId);
            }
        } else if (!queryId) {
            selectedWeaponId = "";
            isBottomSheetOpen = false;
        }
    }

    onMount(() => {
        if (queryId && allWeapons.some(w => w.id === queryId)) {
            if (!$splitEquipmentView) {
                goto(`/weapons/${queryId}`, { replaceState: true });
            } else {
                localStorage.setItem("last_selected_weapon_id", queryId);
            }
        } else if (!queryId && $splitEquipmentView) {
            const savedId = localStorage.getItem("last_selected_weapon_id");
            if (savedId && allWeapons.some(w => w.id === savedId)) {
                selectWeapon(savedId, true);
            }
        }
    });

    function selectWeapon(wpId: string, forceSelect = false) {
        if (!wpId || (!forceSelect && selectedWeaponId === wpId)) {
            selectedWeaponId = "";
            isBottomSheetOpen = false;
            if ($splitEquipmentView) {
                localStorage.removeItem("last_selected_weapon_id");
                const url = new URL(window.location.href);
                url.searchParams.delete("id");
                goto(url.pathname, { replaceState: true, noScroll: true, keepFocus: true });
            }
            return;
        }

        selectedWeaponId = wpId;
        isBottomSheetOpen = true;
        if ($splitEquipmentView) {
            localStorage.setItem("last_selected_weapon_id", wpId);
            const url = new URL(window.location.href);
            url.searchParams.set("id", wpId);
            goto(url.search, { replaceState: true, noScroll: true, keepFocus: true });
        }
    }

    function isWeaponOwned(wp: WeaponItem): boolean {
        const activeId = $selectedId;
        const manualPots = ($manualPotentials as Record<string, Record<string, number>>)[activeId] || {};

        let pullsCount = 0;
        if ($pullData) {
            Object.values($pullData).forEach((banner: any) => {
                const pulls = banner?.pulls || [];
                pullsCount += pulls.filter((p: any) =>
                    p.id === wp.id ||
                    p.name === wp.id ||
                    p.itemId === wp.id ||
                    (p.name && wp.name && p.name.toLowerCase() === wp.name.toLowerCase())
                ).length;
            });
        }

        const basePot = pullsCount > 0 ? pullsCount - 1 : -1;
        const finalPot = manualPots[wp.id] !== undefined ? manualPots[wp.id] : basePot;
        return finalPot >= 0;
    }

    const weaponFiltersObj = getWeaponFilters(
        (weaponId) => accountEssences[weaponId] || 0,
        weaponSortParams
    );

    const rarityFilter = weaponFiltersObj.rarity;
    const typeFilter = weaponFiltersObj.type;
    const attr1Filter = weaponFiltersObj.attr1;
    const attr2Filter = weaponFiltersObj.attr2;
    const attr3Filter = weaponFiltersObj.attr3;
    const essenceFilter = weaponFiltersObj.essence;

    const locNameFilter: ISearchFilter<WeaponItem> = new SearchFilter(wp => $t(`weaponsList.${wp.id}`));
    const engNameFilter: ISearchFilter<WeaponItem> = new SearchFilter(wp => wp.name || "");
    const idFilter: ISearchFilter<WeaponItem> = new SearchFilter(wp => wp.id);

    const searchChain: IReactiveFilterChain<WeaponItem> = new ReactiveFilterChain()
        .or(locNameFilter)
        .or(engNameFilter)
        .or(idFilter);

    const filterChain: IReactiveFilterChain<WeaponItem> = new ReactiveFilterChain()
        .and(searchChain)
        .and(rarityFilter)
        .and(typeFilter)
        .and(attr1Filter)
        .and(attr2Filter)
        .and(attr3Filter)
        .and(essenceFilter);

    $: {
        searchChain.beginManual();

        locNameFilter.searchString = $weaponSearch;
        engNameFilter.searchString = $weaponSearch;
        idFilter.searchString = $weaponSearch;

        searchChain.endManual();
    }

    $: {
        filterChain.beginManual();

        rarityFilter.paramList = $weaponSortParams.sortFieldParams.rarity;
        typeFilter.paramList = $weaponSortParams.sortFieldParams.type;
        essenceFilter.paramList = $weaponSortParams.sortFieldParams.essence;

        filterChain.endManual();
    }

    const rarityComparator: IFieldValueComparator<WeaponItem, Rarity> = new FieldValueComparator(wp => wp.rarity);
    const typeComparator: IFieldValueComparator<WeaponItem, string> = new FieldValueComparator(wp => wp.type || wp.weapon || "");
    const essenceComparator: IFieldValueComparator<WeaponItem, number> = new FieldValueComparator(wp => accountEssences[wp.id] || 0);
    const nameComparator: ILocaleComparator<WeaponItem> = new LocaleComparator(
        wp => $t(`weaponsList.${wp.id}`),
        normalizeLocale($currentLocale)
    );

    const comparatorChain = new ReactiveNamedComparatorChain<WeaponItem, WeaponSortField>(getComparator);

    $: {
        comparatorChain.beginManual();

        comparatorChain.setOrderAliased($weaponSortParams.sortFieldOrder);
        rarityComparator.setValueOrder($weaponSortParams.sortFieldParams.rarity);
        typeComparator.setValueOrder($weaponSortParams.sortFieldParams.type);
        essenceComparator.setValueOrder($weaponSortParams.sortFieldParams.essence);
        nameComparator.order = $weaponSortParams.sortFieldParams.localeName;

        comparatorChain.endManual();
    }

    $: nameComparator.locale = normalizeLocale($currentLocale);

    function getComparator(name: WeaponSortField): IReactiveComparator<WeaponItem> {
        switch (name) {
            case "rarity":
                return rarityComparator;
            case "type":
                return typeComparator;
            case "essence":
                return essenceComparator;
            case "localeName":
                return nameComparator;
        }
    }

    let sortDirection: SortDirection = "asc";
    let reverseMultiplier = 1;

    $: reverseMultiplier = sortDirection === "desc" ? -1 : 1;

    let filteredWeapons: WeaponItem[] = [];

    $: {
        void [accountEssences, $selectedId, $manualPotentials, $pullData];
        filteredWeapons = getFilteredWeapons(allWeapons, $comparatorChain, reverseMultiplier, $filterChain, $weaponOwnedOnly);
    }

    function getFilteredWeapons(
        weaponsList: readonly WeaponItem[],
        comparator: IComparator<WeaponItem>,
        multiplier: number,
        filter: IFilter<WeaponItem>,
        ownedOnly: boolean
    ): WeaponItem[] {
        const result = weaponsList.filter(wp => {
            if (ownedOnly && !isWeaponOwned(wp)) return false;
            return filter.satisfies(wp);
        });

        result.sort((a, b) => comparator.compare(a, b) * multiplier);

        return result;
    }

    function resetSort() {
        $weaponSortParams = getDefaultWeaponSortParams();
    }

    function resetFilters() {
        filterChain.beginManual();

        rarityFilter.clear();
        typeFilter.clear();
        attr1Filter.clear();
        attr2Filter.clear();
        attr3Filter.clear();
        essenceFilter.clear();

        filterChain.endManual();

        $weaponOwnedOnly = false;
    }

    function resetGroup() {
        $weaponGroupSort = false;
        $weaponGroupOption = "inherit_sort";
    }

    function checkSortParams(current: WeaponSortParams, defaults: WeaponSortParams): boolean {
        if (!current || !current.sortFieldOrder || !current.sortFieldParams) {
            return false;
        }

        if (!isListItemsEqual(current.sortFieldOrder, defaults.sortFieldOrder)) {
            return false;
        }

        const { localeName, ...rest } = defaults.sortFieldParams;
        const keys = Object.keys(rest) as WeaponFilterGroup[];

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
        || !$typeFilter.isEmpty
        || !$attr1Filter.isEmpty
        || !$attr2Filter.isEmpty
        || !$attr3Filter.isEmpty
        || !$essenceFilter.isEmpty
        || $weaponOwnedOnly;

    const groupOptions: readonly WeaponGroupOption[] = [
        "inherit_sort",
        "rarity",
        "type",
        "essence",
        "localeName"
    ];

    function getGroupOptionTitle(option: WeaponGroupOption): string {
        switch (option) {
            case "essence":
                return $t("stats.essence");
            case "localeName":
                return $t("sort.localeNameTitle");
            default:
                return $t(`sort.${option}`);
        }
    }

    function getEssenceGroupTitle(level: number): string {
        if (level === 0) return $t("stats.none");
        return `${$t("stats.essence")} (${level}/3)`;
    }

    let groupField: WeaponGroupField;

    $: if ($weaponGroupOption === "inherit_sort") {
        groupField = $weaponSortParams.sortFieldOrder[0];
    } else {
        groupField = $weaponGroupOption;
    }

    const groupRarityComparator: IFieldValueComparator<NamedGroupEntry<WeaponItem, Rarity>, Rarity> = new FieldValueComparator(entry => entry.key);
    const groupTypeComparator: IFieldValueComparator<NamedGroupEntry<WeaponItem, string>, string> = new FieldValueComparator(entry => entry.key);
    const groupEssenceComparator: IFieldValueComparator<NamedGroupEntry<WeaponItem, number>, number> = new FieldValueComparator(entry => entry.key);
    const groupNameComparator: ILocaleComparator<NamedGroupEntry<WeaponItem, string>> = new LocaleComparator(entry => entry.key, normalizeLocale($currentLocale));

    $: {
        groupRarityComparator.setValueOrder($weaponSortParams.sortFieldParams.rarity);
        groupTypeComparator.setValueOrder($weaponSortParams.sortFieldParams.type);
        groupEssenceComparator.setValueOrder($weaponSortParams.sortFieldParams.essence);
        groupNameComparator.order = $weaponSortParams.sortFieldParams.localeName;
    }

    $: groupNameComparator.locale = normalizeLocale($currentLocale);

    function groupWeapons(
        weaponsList: Iterable<WeaponItem>,
        field: WeaponGroupField,
        essencesMap: Record<string, number>
    ): NamedGroupEntry<WeaponItem, string | number | Rarity>[] {
        switch (field) {
            case "rarity":
                return groupPreservingOrderAndName(weaponsList, wp => wp.rarity, key => String(key));
            case "type":
                return groupPreservingOrderAndName(weaponsList, wp => wp.type || wp.weapon || "", key => $t(`weapons.${key}`));
            case "essence":
                return groupPreservingOrderAndName(weaponsList, wp => essencesMap[wp.id] || 0, key => getEssenceGroupTitle(key));
            case "localeName":
                return groupPreservingOrderAndName(weaponsList, wp => ($t(`weaponsList.${wp.id}`).at(0) ?? "#").toUpperCase(), key => key);
        }
    }

    let groupWeaponsAndSort: (
        weaponsList: Iterable<WeaponItem>,
        field: WeaponGroupField,
        essencesMap: Record<string, number>
    ) => NamedGroupEntry<WeaponItem, string | number | Rarity>[];

    $: groupWeaponsAndSort = (weaponsList, field, essencesMap) => {
        switch (field) {
            case "rarity":
                return groupPreservingOrderAndName(weaponsList, wp => wp.rarity, key => String(key))
                    .sort((a, b) => $groupRarityComparator.compare(a, b) * reverseMultiplier);
            case "type":
                return groupPreservingOrderAndName(weaponsList, wp => wp.type || wp.weapon || "", key => $t(`weapons.${key}`))
                    .sort((a, b) => $groupTypeComparator.compare(a, b) * reverseMultiplier);
            case "essence":
                return groupPreservingOrderAndName(weaponsList, wp => essencesMap[wp.id] || 0, key => getEssenceGroupTitle(key))
                    .sort((a, b) => $groupEssenceComparator.compare(a, b) * reverseMultiplier);
            case "localeName":
                return groupPreservingOrderAndName(weaponsList, wp => ($t(`weaponsList.${wp.id}`).at(0) ?? "#").toUpperCase(), key => key)
                    .sort((a, b) => $groupNameComparator.compare(a, b) * reverseMultiplier);
        }
    };

    let groupedWeapons: NamedGroupEntry<WeaponItem, string | number | Rarity>[] = [];

    $: groupedWeapons = $weaponGroupSort
        ? groupWeaponsAndSort(filteredWeapons, groupField, accountEssences)
        : groupWeapons(filteredWeapons, groupField, accountEssences);

    function onGroupSelect(event: GroupSelectEvent<WeaponGroupOption>) {
        if (event.previousOption === event.newOption) {
            $weaponGroupMode = !$weaponGroupMode;
        } else {
            $weaponGroupMode = true;
        }
    }
</script>

<svelte:head>
    <title>{$t("pages.weapons")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.weapons")} />
    <meta property="og:title" content={`${$t("pages.weapons")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.weapons")} />
</svelte:head>

<div class="max-w-[100%] max-h-[100%] min-h-screen h-full {$splitEquipmentView ? 'flex flex-col xl:flex-row justify-between items-start' : ''}">
    <div class="w-full {$splitEquipmentView ? 'xl:w-[calc(100%-min(770px,45%))] xl:mr-6' : ''}">
        <div class="flex items-baseline flex-wrap gap-2 md:gap-3 mb-8 font-sdk">
            <h1 class="text-3xl md:text-5xl tracking-wide text-[#21272C] dark:text-[#FDFDFD]">
                {$t("pages.weapons")}
            </h1>
            <span class="text-gray-400 text-xl md:text-3xl font-normal">
                / {filteredWeapons.length}
            </span>
        </div>

        <div class="w-full {$splitEquipmentView ? '' : 'xl:w-[70%]'} mb-4">
            <DataToolbar
                showSortDropdownButton={true}
                showSortDirectionButton={true}
                showFilterDropdownButton={true}
                showGroupDropdownButton={true}
                showSearchInput={true}
                isFilterActive={isFilterActive}
                onFilterReset={resetFilters}
                bind:isGrouped={$weaponGroupMode}
                bind:searchString={$weaponSearch}
                bind:sortDirection={sortDirection}
            >
                <WeaponSortDropdown
                    slot="sortDropdown"
                    onSortReset={resetSort}
                    bind:sortParams={$weaponSortParams}
                />

                <WeaponFilterDropdown
                    slot="filterDropdown"
                    filters={weaponFiltersObj}
                    onFilterReset={resetFilters}
                    bind:showOwnedOnly={$weaponOwnedOnly}
                />

                <GroupSelectorDropdown
                    slot="groupDropdown"
                    getLocaleFn={getGroupOptionTitle}
                    optionList={groupOptions}
                    onResetButtonClick={resetGroup}
                    onOptionSelect={onGroupSelect}
                    bind:selectedOption={$weaponGroupOption}
                    bind:isGroupSortActive={$weaponGroupSort}
                />
            </DataToolbar>
        </div>

        <div class="w-full {$splitEquipmentView ? '' : 'xl:w-[85%]'} pb-8">
            {#if filteredWeapons.length === 0}
                <div class="text-center py-20 text-gray-400 italic flex flex-col items-center justify-center bg-gray-50 dark:bg-[#2C2C2C] rounded-2xl border border-dashed border-gray-200 dark:border-[#444]">
                    <Icon name="noData" class="w-10 h-10 mb-3 opacity-30" />
                    <p class="text-sm font-medium">
                        {$t("emptyState.noData")}
                    </p>
                </div>
            {:else if $weaponGroupMode}
                {#each groupedWeapons as group (group.key)}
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

                        <div class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-3 justify-start">
                            {#each group.list as wp (wp.id)}
                                {#if $splitEquipmentView}
                                    <button
                                        tabindex="0"
                                        type="button"
                                        class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300"
                                        on:click|preventDefault|stopPropagation={() => selectWeapon(wp.id)}
                                    >
                                        <WeaponCard weapon={wp} isNew={wp.isNew} asLink={false} className="w-full h-full" />
                                        {#if selectedWeaponId === wp.id}
                                            <div
                                                class="absolute inset-[-3px] border-[3px] border-[#F9B90C] rounded-[9px] z-30 pointer-events-none"
                                            ></div>
                                        {/if}
                                    </button>
                                {:else}
                                    <div class="flex justify-center">
                                        <WeaponCard weapon={wp} isNew={wp.isNew} />
                                    </div>
                                {/if}
                            {/each}
                        </div>
                    </div>
                {/each}
            {:else}
                <div class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-3 justify-start">
                    {#each filteredWeapons as wp (wp.id)}
                        {#if $splitEquipmentView}
                            <button
                                tabindex="0"
                                type="button"
                                class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300"
                                on:click|preventDefault|stopPropagation={() => selectWeapon(wp.id)}
                            >
                                <WeaponCard weapon={wp} isNew={wp.isNew} asLink={false} className="w-full h-full" />
                                {#if selectedWeaponId === wp.id}
                                    <div
                                        class="absolute inset-[-3px] border-[3px] border-[#F9B90C] rounded-[9px] z-30 pointer-events-none"
                                    ></div>
                                {/if}
                            </button>
                        {:else}
                            <div class="flex justify-center">
                                <WeaponCard weapon={wp} isNew={wp.isNew} />
                            </div>
                        {/if}
                    {/each}
                </div>
            {/if}
        </div>
    </div>

    {#if $splitEquipmentView}
        <BottomSheet
            bind:isOpen={isBottomSheetOpen}
            className="xl:sticky xl:top-6 xl:w-[770px] xl:max-w-[770px] shrink-0"
        >
            <div class="w-full min-h-[50vh] h-full xl:h-auto xl:max-h-[calc(100vh-48px)] overflow-y-auto custom-scrollbar pb-8">
                {#if selectedWeaponId}
                    <WeaponDetailsView
                        id={selectedWeaponId}
                        showBackButton={false}
                        onZoomImage={(code: string) => zoomMapUrl = code}
                        onZoomWeaponImage={(variant: string) => selectedWeaponZoom = { id: selectedWeaponId, variant }}
                    />
                {:else}
                    <div class="text-center py-20 px-6 text-gray-400 italic bg-white dark:bg-[#2b2b2b] rounded-3xl border border-gray-200 dark:border-[#444] shadow-sm flex flex-col items-center justify-center h-full xl:h-[calc(100vh-64px)] w-full">
                        <Icon name="noData" class="w-12 h-12 mb-3 opacity-30 mx-auto" />
                        <h3 class="text-lg font-bold text-[#21272C] dark:text-[#E4E4E4] not-italic mb-1 font-sdk">
                            {$t("emptyState.nothingSelected")}
                        </h3>
                        <p class="text-sm font-medium text-gray-500 dark:text-gray-400 not-italic max-w-[320px]">
                            {$t("emptyState.clickWeaponHint")}
                        </p>
                    </div>
                {/if}
            </div>
        </BottomSheet>
    {/if}
</div>

{#if $splitEquipmentView && !isBottomSheetOpen && selectedWeaponId}
    <button
        type="button"
        class="xl:hidden fixed bottom-6 right-6 z-40 w-14 h-14 bg-[#F9B90C] hover:bg-[#FFC01E] text-black rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95 border border-white dark:border-[#1A1A1A] cursor-pointer"
        on:click={() => (isBottomSheetOpen = true)}
        title="Details"
    >
        <Icon name="inbox" class="w-6 h-6 text-black" />
    </button>
{/if}

<Modal isOpen={!!zoomMapUrl} on:close={() => (zoomMapUrl = null)}>
    {#if zoomMapUrl}
        <div
            class="relative max-w-[90vw] max-h-[90vh] flex items-center justify-center group pointer-events-auto"
        >
            <img
                src="https://cdn.opendfieldmap.org/_dev/endfield/atlos/seo/og/r2/{zoomMapUrl}.jpg"
                alt="Map full screen"
                class="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/10 select-none"
                referrerpolicy="no-referrer"
            />

            <button
                type="button"
                class="absolute -top-12 right-0 md:-right-12 flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
                on:click={() => (zoomMapUrl = null)}
            >
                <Icon name="close" class="w-6 h-6 text-white" />
            </button>
        </div>
    {/if}
</Modal>

{#if selectedWeaponZoom}
    <div
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        class="md:ml-[var(--sb-w)] fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 md:p-10 animate-fadeIn outline-none cursor-zoom-out overflow-hidden"
        on:click={() => (selectedWeaponZoom = null)}
        on:keydown={(e) =>
            (e.key === "Enter" || e.key === "Escape" || e.key === " ") &&
            (selectedWeaponZoom = null)}
    >
        <div
            role="presentation"
            class="relative max-w-full max-h-[90vh] flex items-center justify-center cursor-auto"
            on:click|stopPropagation
            on:keydown|stopPropagation
        >
            <Image
                id={selectedWeaponZoom.id}
                variant={selectedWeaponZoom.variant}
                interactive={true}
                className="max-w-full max-h-[90vh] object-contain rounded-lg drop-shadow-2xl select-none"
                alt="{selectedWeaponZoom.id} Full"
            />

            <button
                class="absolute -top-4 -right-4 md:top-4 md:right-4 p-3 bg-black/40 hover:bg-[#FFD800] text-white hover:text-black rounded-full transition-colors backdrop-blur-sm z-10 shadow-lg"
                on:click={() => (selectedWeaponZoom = null)}
            >
                <Icon name="close" class="w-6 h-6" />
            </button>
        </div>
    </div>
{/if}
