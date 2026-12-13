<script lang="ts">
    import DropdownTemplate from "$lib/components/dataToolbarV2/DropdownTemplate.svelte";
    import GroupTitle from "$lib/components/dataToolbarV2/GroupTitle.svelte";
    import RarityParamBox from "$lib/components/dataToolbarV2/paramBoxes/RarityParamBox.svelte";
    import TextParamBox from "$lib/components/dataToolbarV2/paramBoxes/TextParamBox.svelte";
    import ParamSelector from "$lib/components/selectors/ParamSelector.svelte";
    import { t } from "$lib/i18n";
    import type { AllItemsFilters } from "$lib/stores/filters/items/AllItemsTypes";

    export let filters: AllItemsFilters;

    export let onFilterReset: () => void;
</script>

<DropdownTemplate
    showResetButton={true}
    onResetButton={onFilterReset}
>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.rarity.toggleAll()}
        >
            {$t("sort.rarity")}
        </GroupTitle>

        <ParamSelector
            selector={filters.rarity}
            paramBox={RarityParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.version.toggleAll()}
        >
            {$t("systemNames.version")}
        </GroupTitle>

        <ParamSelector
            selector={filters.version}
            paramBox={TextParamBox}
            getLocaleFn={(param) => `v${param}`}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.itemGroups.toggleAll()}
        >
            {$t("sort.itemGroup")}
        </GroupTitle>

        <ParamSelector
            selector={filters.itemGroups}
            paramBox={TextParamBox}
            getLocaleFn={(param) => $t(`sort.itemGroups.${param}`)}
        />

    </div>

</DropdownTemplate>
