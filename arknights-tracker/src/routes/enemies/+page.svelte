<script lang="ts" module>
    import { getEnemyFilters2 } from "$lib/stores/filterStore";

    let savedDisplayLimit = 4;
    let savedFlatDisplayLimit = 60;
    let savedSortField = "rarity";
    let savedSortDirection = "desc";

    const enemyFilters = getEnemyFilters2();
</script>

<script lang="ts">
    import { page } from "$app/stores";
    import { goto } from "$app/navigation";
    import { FieldValueComparator } from "$lib/classes/comparators/FieldValueComparator";
    import { LocaleComparator } from "$lib/classes/comparators/LocaleComparator";
    import { EnemyComparatorName } from "$lib/classes/comparators/names/EnemyComparatorName";
    import { ReactiveNamedComparatorChain } from "$lib/classes/comparators/ReactiveNamedComparatorChain";
    import { ReactiveFilterChain } from "$lib/classes/filters/ReactiveFilterChain";
    import { SearchFilter } from "$lib/classes/filters/SearchFilter";
    import GroupSelectorDropdown from "$lib/components/dataToolbarV2/groupDropdowns/GroupSelectorDropdown.svelte";
    import EnemySortDropdown from "$lib/components/dataToolbarV2/sortDropdowns/EnemySortDropdown.svelte";
    import { currentLocale, normalizeLocale } from "$lib/stores/locale";
    import { groupPreservingOrderAndName, isListItemsEqual } from "$lib/utils/collectionUtils";
    import { autoScroll } from "$lib/utils/autoScroll";
    import { onMount, onDestroy } from "svelte";
    import { splitEquipmentView } from "$lib/stores/settings";
    import BottomSheet from "$lib/components/BottomSheet.svelte";
    import EnemyDetailsView from "$lib/components/enemies/EnemyDetailsView.svelte";
    import DataToolbar from "$lib/components/dataToolbarV2/DataToolbar.svelte";
    import EnemyFilterDropdown from "$lib/components/dataToolbarV2/filterDropdowns/EnemyFilterDropdown.svelte";
    import { t } from "$lib/i18n";
    import { enemies, enemyVariantMap } from "$lib/data/enemies";
    import {
        enemySearch,
        enemyGroupMode,
        enemySortParams, getDefaultEnemySortParams, enemyGroupOption, enemyGroupSort
    } from "$lib/stores/filterStore";

    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import Icon from "$lib/components/Icon.svelte";

    const defaultSortParams = getDefaultEnemySortParams();

    $: {
        let isSortParamsCorrect = $enemySortParams ? checkSortParams($enemySortParams, defaultSortParams) : true;

        if (!isSortParamsCorrect) {
            console.log("Incorrect enemy sort params");

            resetSort();
        }
    }

    function checkSortParams(current: any, defaultParams: any) {
        if (!current || !current.sortFieldParams || !current.sortFieldOrder) {
            return false;
        }

        const fieldOrder = isListItemsEqual(current.sortFieldOrder, defaultParams.sortFieldOrder);

        if (!fieldOrder) {
            return false;
        }

        const { locale, ...rest } = defaultParams.sortFieldParams;
        const keys = Object.keys(rest);

        for (const key of keys) {
            if (!(key in current.sortFieldParams)) {
                return false;
            }

            const check = isListItemsEqual(current.sortFieldParams[key], defaultParams.sortFieldParams[key]);

            if (!check) {
                return false;
            }
        }

        return true;
    }

    $: searchQuery = $enemySearch || "";
    $: isGrouped = $enemyGroupMode || false;

    const allEnemies = Object.values(enemies || {}).filter(
        (e) => e && e.id
    );

    let sortField = savedSortField;
    let sortDirection: any = savedSortDirection;

    $: rawQueryId = $page.url.searchParams.get("id");
    $: mapping = rawQueryId ? enemyVariantMap[rawQueryId] : undefined;
    $: queryId = mapping ? mapping.baseId : rawQueryId;
    $: queryVariant = $page.url.searchParams.get("variant") || mapping?.postfix;
    $: queryLevelParam = $page.url.searchParams.get("level") || $page.url.searchParams.get("lvl");
    $: queryLevel = queryLevelParam ? parseInt(queryLevelParam, 10) : undefined;
    let selectedEnemyId = "";
    let isBottomSheetOpen = false;

    $: {
        if (queryId && allEnemies.some(e => e.id === queryId)) {
            selectedEnemyId = queryId;
            isBottomSheetOpen = true;
            if (typeof localStorage !== "undefined" && $splitEquipmentView) {
                localStorage.setItem("last_selected_enemy_id", queryId);
            }
        } else if (!queryId) {
            selectedEnemyId = "";
            isBottomSheetOpen = false;
        }
    }

    onMount(async () => {
        let scrollId = null;

        if (queryId && allEnemies.some(e => e.id === queryId)) {
            if (!$splitEquipmentView) {
                const lvlQuery = queryLevelParam ? `&level=${queryLevelParam}` : "";
                const varQuery = queryVariant ? `&variant=${queryVariant}` : "";
                const queryStr = (varQuery || lvlQuery) ? `?${(varQuery + lvlQuery).replace(/^&/, "")}` : "";
                goto(`/enemies/${queryId}${queryStr}`, { replaceState: true });
                return;
            }
            localStorage.setItem("last_selected_enemy_id", queryId);
            scrollId = queryId;
        } else if (!queryId && $splitEquipmentView) {
            const savedId = localStorage.getItem("last_selected_enemy_id");
            if (savedId && allEnemies.some(e => e.id === savedId)) {
                selectEnemy(savedId, true);
                scrollId = savedId;
            }
        }

        if (scrollId) {
            await autoScroll(
                () => document.querySelector(`[data-id="${scrollId}"]`),
                {
                    loadFn: () => loadMore(),
                    delay: 5
                }
            );
        }
    });

    function selectEnemy(enemyId: string, forceSelect = false) {
        if (!enemyId || (!forceSelect && selectedEnemyId === enemyId)) {
            selectedEnemyId = "";
            isBottomSheetOpen = false;
            if ($splitEquipmentView) {
                localStorage.removeItem("last_selected_enemy_id");
                const url = new URL(window.location.href);
                url.searchParams.delete("id");
                goto(url.pathname, { replaceState: true, noScroll: true, keepFocus: true });
            }
            return;
        }

        selectedEnemyId = enemyId;
        isBottomSheetOpen = true;
        if ($splitEquipmentView) {
            localStorage.setItem("last_selected_enemy_id", enemyId);
            const url = new URL(window.location.href);
            url.searchParams.set("id", enemyId);
            goto(url.search, { replaceState: true, noScroll: true, keepFocus: true });
        }
    }

    const nameFilter = new SearchFilter((enemy: any) => $t(`enemies.${enemy.id}`));
    const idFilter = new SearchFilter((enemy: any) => enemy.id);

    const rarityFilter = enemyFilters.rarity;
    const groupIdFilter = enemyFilters.groupId;

    const searchChain = new ReactiveFilterChain()
        .or(nameFilter)
        .or(idFilter);

    const filterChain = new ReactiveFilterChain()
        .and(rarityFilter)
        .and(groupIdFilter)
        .and(searchChain);

    $: {
        searchChain.beginManual();

        nameFilter.searchString = $enemySearch;
        idFilter.searchString = $enemySearch;

        searchChain.endManual();
    }

    $: {
        filterChain.beginManual();

        groupIdFilter.paramList = $enemySortParams.sortFieldParams.groupId;
        rarityFilter.paramList = $enemySortParams.sortFieldParams.rarity;

        filterChain.endManual();
    }

    const rarityComparator = new FieldValueComparator((enemy: any) => enemy.rarity);
    const groupIdComparator = new FieldValueComparator((enemy: any) => enemy.groupId || "none");
    const nameComparator = new LocaleComparator((enemy: any) => $t(`enemies.${enemy.id}`));

    const comparatorChain = new ReactiveNamedComparatorChain(getComparator as any);

    $: {
        comparatorChain.beginManual();

        comparatorChain.setOrderAliased($enemySortParams.sortFieldOrder);
        rarityComparator.setValueOrder($enemySortParams.sortFieldParams.rarity);
        groupIdComparator.setValueOrder($enemySortParams.sortFieldParams.groupId);
        nameComparator.order = $enemySortParams.sortFieldParams.locale;

        comparatorChain.endManual();
    }

    $: nameComparator.locale = normalizeLocale($currentLocale);

    function getComparator(name: string) {
        switch (name) {
            case EnemyComparatorName.RARITY:
                return rarityComparator;
            case EnemyComparatorName.GROUP_ID:
                return groupIdComparator;
            case EnemyComparatorName.LOCALE:
                return nameComparator;
        }
    }

    let reverseMultiplier: number;

    $: reverseMultiplier = sortDirection === "asc" ? -1 : 1;

    $: filteredEnemies = filterEnemies(allEnemies, $filterChain, $comparatorChain, reverseMultiplier);

    function filterEnemies(allEnemies: any[], filter: any, comparator: any, reverseMultiplier: number) {
        const filtered = allEnemies.filter(enemy => `enemies.${enemy.id}` !== $t(`enemies.${enemy.id}`) && filter.satisfies(enemy));

        filtered.sort((a, b) => comparator.compare(a, b) * reverseMultiplier);

        return filtered;
    }

    function resetSort() {
        $enemySortParams = getDefaultEnemySortParams();
    }

    function resetFilters() {
        filterChain.beginManual();

        groupIdFilter.clear();
        rarityFilter.clear();

        filterChain.endManual();
    }

    function resetGroup() {
        $enemyGroupOption = "groupId";
        $enemyGroupSort = false;
    }

    let isFilterActive = false;
    $: isFilterActive = !$rarityFilter.isEmpty || !$groupIdFilter.isEmpty;

    const groupOptions = [
        "inherit_sort",
        "rarity",
        "groupId",
        "locale",
    ];

    function getGroupOptionTitle(option: string) {
        switch (option) {
            case "groupId":
                return $t("sort.enemyGroupTitle");
            case "locale":
                return $t("sort.localeNameTitle");
        }

        return $t(`sort.${option}`);
    }

    let groupField: string;

    $: if ($enemyGroupOption === "inherit_sort") {
        groupField = $enemySortParams.sortFieldOrder[0];
    } else {
        groupField = $enemyGroupOption;
    }

    const groupRarityComparator = new FieldValueComparator((entry: any) => entry.key);
    const groupGroupIdComparator = new FieldValueComparator((entry: any) => entry.key);
    const groupNameComparator = new LocaleComparator((entry: any) => entry.key, normalizeLocale($currentLocale));

    $: {
        groupRarityComparator.setValueOrder($enemySortParams.sortFieldParams.rarity);
        groupGroupIdComparator.setValueOrder($enemySortParams.sortFieldParams.groupId);
        groupNameComparator.order = $enemySortParams.sortFieldParams.locale;
    }

    $: groupNameComparator.locale = normalizeLocale($currentLocale);

    function groupEnemies(filteredEnemies: any[], groupField: string) {
        switch (groupField) {
            case "rarity":
                return groupPreservingOrderAndName(filteredEnemies, (enemy: any) => enemy.rarity, String);
            case "groupId":
                return groupPreservingOrderAndName(filteredEnemies, (enemy: any) => enemy.groupId || "none", (key: string) => $t(`enemiesGroups.${key}`));
            case "locale":
                return groupPreservingOrderAndName(filteredEnemies, (enemy: any) => ($t(`enemies.${enemy.id}`).at(0) || "").toUpperCase(), (key: string) => key);
        }

        throw new Error(`Unknown group field: ${groupField}`);
    }

    let groupEnemiesAndSort: (filteredEnemies: any[], groupField: string) => any[];

    $: groupEnemiesAndSort = (filteredEnemies: any[], groupField: string) => {
        switch (groupField) {
            case "rarity":
                return groupPreservingOrderAndName(filteredEnemies, (enemy: any) => enemy.rarity, String)
                    .sort((a: any, b: any) => $groupRarityComparator.compare(a, b) * reverseMultiplier);
            case "groupId":
                return groupPreservingOrderAndName(filteredEnemies, (enemy: any) => enemy.groupId || "none", (key: string) => $t(`enemiesGroups.${key}`))
                    .sort((a: any, b: any) => $groupGroupIdComparator.compare(a, b) * reverseMultiplier);
            case "locale":
                return groupPreservingOrderAndName(filteredEnemies, (enemy: any) => ($t(`enemies.${enemy.id}`).at(0) || "").toUpperCase(), (key: string) => key)
                    .sort((a: any, b: any) => $groupNameComparator.compare(a, b) * reverseMultiplier);
        }

        throw new Error(`Unknown group field: ${groupField}`);
    };

    $: groupedArray = $enemyGroupSort ? groupEnemiesAndSort(filteredEnemies, groupField) : groupEnemies(filteredEnemies, groupField);

    function onGroupSelect(event: any) {
        if (event.previousOption === event.newOption) {
            $enemyGroupMode = !$enemyGroupMode;
        } else {
            $enemyGroupMode = true;
        }
    }

    let displayLimit = savedDisplayLimit;
    let flatDisplayLimit = savedFlatDisplayLimit;

    let initialRender = true;

    $: {
        void [searchQuery, $enemySortParams, sortDirection, isGrouped, $filterChain];

        if (initialRender) {
            initialRender = false;
        } else {
            displayLimit = 4;
            flatDisplayLimit = 60;
        }
        setTimeout(checkScroll, 50);
    }

    $: displayedGroups = groupedArray.slice(0, displayLimit);
    $: displayedFlat = filteredEnemies.slice(0, flatDisplayLimit);

    function loadMore() {
        let changed = false;
        if (isGrouped && displayLimit < groupedArray.length) {
            displayLimit += 4;
            changed = true;
        } else if (!isGrouped && flatDisplayLimit < filteredEnemies.length) {
            flatDisplayLimit += 40;
            changed = true;
        }
        if (changed) {
            setTimeout(checkScroll, 50);
        }
    }

    function checkScroll() {
        if (typeof window === "undefined" || typeof document === "undefined") return;
        const currentScroll = window.innerHeight + window.scrollY;
        const totalHeight = document.body.offsetHeight;
        if (totalHeight - currentScroll < 1000) {
            loadMore();
        }
    }
    onDestroy(() => {
        savedSortField = sortField;
        savedSortDirection = sortDirection;
        savedDisplayLimit = displayLimit;
        savedFlatDisplayLimit = flatDisplayLimit;
    });
</script>

<svelte:head>
    <title>{$t("pages.enemies")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.enemies")} />
    <meta property="og:title" content={`${$t("pages.enemies")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.enemies")} />
</svelte:head>

<svelte:window on:scroll={checkScroll} on:resize={checkScroll} />

<div class="max-w-[100%] max-h-[100%] justify-start min-h-screen {$splitEquipmentView ? 'flex flex-col xl:flex-row justify-between items-start' : ''}">
    
    <div class="w-full {$splitEquipmentView ? 'xl:w-[calc(100%-min(770px,45%))] xl:mr-6' : ''}">
        <div class="flex items-baseline flex-wrap gap-2 md:gap-3 mb-8 font-sdk">
            <h1 class="text-3xl md:text-5xl tracking-wide text-primary">
                {$t("pages.enemies")}
            </h1>
            <span class="text-gray-400 text-xl md:text-3xl font-normal">
                / {filteredEnemies.length}
            </span>
        </div>

        <div class="w-full {$splitEquipmentView ? '' : 'xl:w-[70%]'} mb-4">
            <DataToolbar
                showSortDropdownButton={true}
                showSortDirectionButton={true}
                showFilterDropdownButton={true}
                showSearchInput={true}
                onFilterReset={resetFilters}
                isFilterActive={isFilterActive}
                showGroupDropdownButton={true}
                bind:isGrouped={$enemyGroupMode}
                bind:searchString={$enemySearch}
                bind:sortDirection={sortDirection}
            >

                <EnemySortDropdown
                    slot="sortDropdown"
                    bind:sortParams={$enemySortParams}
                    onSortReset={resetSort}
                />

                <EnemyFilterDropdown
                    slot="filterDropdown"
                    filters={enemyFilters}
                    onFilterReset={resetFilters}
                />

                <GroupSelectorDropdown
                    slot="groupDropdown"
                    getLocaleFn={getGroupOptionTitle}
                    onOptionSelect={onGroupSelect}
                    onResetButtonClick={resetGroup}
                    optionList={groupOptions}
                    bind:isGroupSortActive={$enemyGroupSort}
                    bind:selectedOption={$enemyGroupOption}
                />

            </DataToolbar>
        </div>

        <div class="w-full {$splitEquipmentView ? '' : 'xl:w-[85%]'} pb-12 flex flex-col gap-5 relative">
            {#if isGrouped}
                {#each displayedGroups as group (group.key)}

                    <div
                        class="flex flex-col gap-1 animate-fadeIn p-1 -m-1"
                        style="content-visibility: auto; contain-intrinsic-size: auto 260px;"
                    >

                        <div class="flex items-center mb-2 gap-2">

                            {#if groupField === "groupId" && group.key !== "none"}
                                <Icon
                                    name={group.key.replace("wiki_group_monster_", "")}
                                    class="text-primary {group.groupId === "none" ? 'w-0 h-0' : 'w-6 h-6'}"
                                />
                            {/if}

                            <h3 class="text-xl font-bold text-primary font-sdk">
                                {group.title}
                            </h3>

                            {#if groupField === "rarity"}
                                <Icon
                                    name="star"
                                    class="h-5 w-5 text-primary"
                                />
                            {/if}

                        </div>

                        <div class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-3 justify-start">
                            {#each group.list as enemy (enemy.id)}
                                {#if $splitEquipmentView}
                                    <button
                                        tabindex="0"
                                        type="button"
                                        class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300"
                                        on:click|preventDefault|stopPropagation={() => selectEnemy(enemy.id)}
                                    >
                                        <WeaponCard
                                            weapon={enemy}
                                            isEnemy={true}
                                            hideDarkness={true}
                                            hidePot={false}
                                            asLink={false}
                                            className="w-full h-full"
                                            setDataId={true}
                                        />
                                        {#if selectedEnemyId === enemy.id}
                                            <div
                                                class="absolute inset-[-3px] border-[3px] border-[#F9B90C] rounded-[9px] z-30 pointer-events-none"
                                            ></div>
                                        {/if}
                                    </button>
                                {:else}
                                    <div class="flex justify-center transition-transform">
                                        <WeaponCard
                                            weapon={enemy}
                                            isEnemy={true}
                                            hideDarkness={true}
                                            hidePot={false}
                                            setDataId={true}
                                        />
                                    </div>
                                {/if}
                            {/each}
                        </div>
                    </div>
                {/each}
            {:else}
                <div class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-3 justify-start animate-fadeIn">
                    {#each displayedFlat as enemy (enemy.id)}
                        {#if $splitEquipmentView}
                            <button
                                tabindex="0"
                                type="button"
                                class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300"
                                on:click|preventDefault|stopPropagation={() => selectEnemy(enemy.id)}
                            >
                                <WeaponCard weapon={enemy} isEnemy={true} hideDarkness={true} hidePot={false} isNew={enemy.isNew} asLink={false} className="w-full h-full" setDataId={true} />
                                {#if selectedEnemyId === enemy.id}
                                    <div
                                        class="absolute inset-[-3px] border-[3px] border-[#F9B90C] rounded-[9px] z-30 pointer-events-none"
                                    ></div>
                                {/if}
                            </button>
                        {:else}
                            <div class="flex justify-center transition-transform">
                                <WeaponCard weapon={enemy} isEnemy={true} hideDarkness={true} hidePot={false} isNew={enemy.isNew} setDataId={true} />
                            </div>
                        {/if}
                    {/each}
                </div>
            {/if}

            {#if (isGrouped && displayLimit < groupedArray.length) || (!isGrouped && flatDisplayLimit < filteredEnemies.length)}
                <div class="w-full h-24 mt-4 flex items-center justify-center opacity-50">
                    <div class="w-8 h-8 animate-spin dark:text-white">
                        <Icon name="loading" class="w-8 h-8 opacity-100" />
                    </div>
                </div>
            {/if}

            {#if filteredEnemies.length === 0}
                <div class="text-center py-20 text-gray-400 italic flex flex-col items-center justify-center bg-surface-muted rounded-2xl border border-dashed border-line">
                    <Icon name="noData" class="w-10 h-10 mb-3 opacity-30" />
                    <p class="text-sm font-medium">
                        {$t("emptyState.noData")}
                    </p>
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
                {#if selectedEnemyId}
                    <EnemyDetailsView
                        id={selectedEnemyId}
                        initialLevel={queryLevel}
                        initialVariant={queryVariant}
                        showBackButton={false}
                    />
                {:else}
                    <div class="text-center py-20 px-6 text-gray-400 italic bg-surface rounded-3xl border border-line shadow-sm flex flex-col items-center justify-center h-full xl:h-[calc(100vh-64px)] w-full">
                        <Icon name="noData" class="w-12 h-12 mb-3 opacity-30 mx-auto" />
                        <h3 class="text-lg font-bold text-primary not-italic mb-1 font-sdk">
                            {$t("emptyState.nothingSelected")}
                        </h3>
                        <p class="text-sm font-medium text-secondary not-italic max-w-[320px]">
                            {$t("emptyState.clickEnemyHint")}
                        </p>
                    </div>
                {/if}
            </div>
        </BottomSheet>
    {/if}
</div>

{#if $splitEquipmentView && !isBottomSheetOpen && selectedEnemyId}
    <button
        type="button"
        class="xl:hidden fixed bottom-6 right-6 z-40 w-14 h-14 bg-[#F9B90C] hover:bg-[#FFC01E] text-black rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95 border border-white dark:border-[#1A1A1A] cursor-pointer"
        on:click={() => (isBottomSheetOpen = true)}
        title="Details"
    >
        <Icon name="inbox" class="w-6 h-6 text-black" />
    </button>
{/if}