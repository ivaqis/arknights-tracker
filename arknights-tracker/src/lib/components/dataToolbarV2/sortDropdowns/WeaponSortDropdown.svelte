<script lang="ts">
    import DropdownTemplate from "$lib/components/dataToolbarV2/DropdownTemplate.svelte";
    import EssenceParamBox from "$lib/components/dataToolbarV2/paramBoxes/EssenceParamBox.svelte";
    import RarityParamBox from "$lib/components/dataToolbarV2/paramBoxes/RarityParamBox.svelte";
    import WeaponTypeParamBox from "$lib/components/dataToolbarV2/paramBoxes/WeaponTypeParamBox.svelte";
    import AlphabeticSortSelector from "$lib/components/dataToolbarV2/sortDropdowns/AlphabeticSortSelector.svelte";
    import DraggableParamList from "$lib/components/dataToolbarV2/sortDropdowns/DraggableParamList.svelte";
    import DraggableSortGroups from "$lib/components/dataToolbarV2/sortDropdowns/DraggableSortGroups.svelte";
    import { t } from "$lib/i18n";
    import type { WeaponSortField, WeaponSortParams } from "$lib/stores/filters/weapon/WeaponTypes";

    export let sortParams: WeaponSortParams;

    export let onSortReset: () => void;

    function getSortFieldLocale(field: WeaponSortField): string {
        switch (field) {
            case "rarity":
                return $t("sort.rarity");
            case "type":
                return $t("sort.type");
            case "essence":
                return $t("stats.essence");
            case "localeName":
                return $t("sort.localeNameTitle");
        }
    }

    let openedSortField: WeaponSortField | null = null;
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

        {:else if openedSortField === "type"}

            <DraggableParamList
                paramBox={WeaponTypeParamBox}
                getLocaleFunc={(wpn) => $t(`weapons.${wpn}`)}
                bind:paramList={sortParams.sortFieldParams.type}
            />

        {:else if openedSortField === "essence"}

            <DraggableParamList
                paramBox={EssenceParamBox}
                getLocaleFunc={(ess) => String(ess)}
                bind:paramList={sortParams.sortFieldParams.essence}
            />

        {:else if openedSortField === "localeName"}

            <AlphabeticSortSelector
                bind:selectedSort={sortParams.sortFieldParams.localeName}
            />

        {/if}

    </DraggableSortGroups>

</DropdownTemplate>
