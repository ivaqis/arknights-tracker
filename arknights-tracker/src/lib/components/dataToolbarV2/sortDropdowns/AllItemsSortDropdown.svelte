<script lang="ts">
    import DropdownTemplate from "$lib/components/dataToolbarV2/DropdownTemplate.svelte";
    import RarityParamBox from "$lib/components/dataToolbarV2/paramBoxes/RarityParamBox.svelte";
    import TextParamBox from "$lib/components/dataToolbarV2/paramBoxes/TextParamBox.svelte";
    import AlphabeticSortSelector from "$lib/components/dataToolbarV2/sortDropdowns/AlphabeticSortSelector.svelte";
    import DraggableParamList from "$lib/components/dataToolbarV2/sortDropdowns/DraggableParamList.svelte";
    import DraggableSortGroups from "$lib/components/dataToolbarV2/sortDropdowns/DraggableSortGroups.svelte";
    import { t } from "$lib/i18n";
    import type { AllItemsSortField, AllItemsSortParams } from "$lib/stores/filters/items/AllItemsTypes";

    export let sortParams: AllItemsSortParams;

    export let onSortReset: () => void;

    function getSortFieldLocale(field: AllItemsSortField): string {
        switch (field) {
            case "rarity":
                return $t("sort.rarity");
            case "version":
                return $t("systemNames.version");
            case "itemGroups":
                return $t("sort.itemGroup");
            case "localeName":
                return $t("sort.localeNameTitle");
        }
    }

    let openedSortField: AllItemsSortField | null = null;
</script>

<DropdownTemplate
    showResetButton={true}
    onResetButton={onSortReset}
>

    <DraggableSortGroups
        openableGroups={true}
        getLocaleFunc={getSortFieldLocale}
        bind:groupList={sortParams.sortFieldOrder}
        bind:openedGroup={openedSortField}
    >

        {#if openedSortField === "rarity"}

            <DraggableParamList
                paramBox={RarityParamBox}
                getLocaleFunc={(rarity) => String(rarity)}
                bind:paramList={sortParams.sortFieldParams.rarity}
            />

        {:else if openedSortField === "version"}

            <DraggableParamList
                paramBox={TextParamBox}
                getLocaleFunc={(version) => `v${version}`}
                bind:paramList={sortParams.sortFieldParams.version}
            />

        {:else if openedSortField === "itemGroups"}

            <DraggableParamList
                paramBox={TextParamBox}
                getLocaleFunc={(group) => $t(`sort.itemGroups.${group}`)}
                bind:paramList={sortParams.sortFieldParams.itemGroups}
            />

        {:else if openedSortField === "localeName"}

            <AlphabeticSortSelector
                bind:selectedSort={sortParams.sortFieldParams.localeName}
            />

        {/if}

    </DraggableSortGroups>

</DropdownTemplate>
