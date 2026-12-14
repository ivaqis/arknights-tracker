<script lang="ts">
    import DropdownTemplate from "$lib/components/dataToolbarV2/DropdownTemplate.svelte";
    import ElementParamBox from "$lib/components/dataToolbarV2/paramBoxes/ElementParamBox.svelte";
    import EquipSkillParamBox from "$lib/components/dataToolbarV2/paramBoxes/EquipSkillParamBox.svelte";
    import OperatorClassParamBox from "$lib/components/dataToolbarV2/paramBoxes/OperatorClassParamBox.svelte";
    import RarityParamBox from "$lib/components/dataToolbarV2/paramBoxes/RarityParamBox.svelte";
    import WeaponTypeParamBox from "$lib/components/dataToolbarV2/paramBoxes/WeaponTypeParamBox.svelte";
    import AlphabeticSortSelector from "$lib/components/dataToolbarV2/sortDropdowns/AlphabeticSortSelector.svelte";
    import DraggableParamList from "$lib/components/dataToolbarV2/sortDropdowns/DraggableParamList.svelte";
    import DraggableSortGroups from "$lib/components/dataToolbarV2/sortDropdowns/DraggableSortGroups.svelte";
    import NumericSortSelector from "$lib/components/dataToolbarV2/sortDropdowns/NumericSortSelector.svelte";
    import { t } from "$lib/i18n";
    import type { OperatorSortField, OperatorSortParams } from "$lib/stores/filters/operators/OperatorTypes";

    export let sortParams: OperatorSortParams;

    export let onSortReset: () => void;

    function getSortFieldLocale(field: OperatorSortField): string {
        switch (field) {
            case "rarity":
                return $t("sort.rarity");
            case "release":
                return $t("systemNames.sortByRelease");
            case "class":
                return $t("sort.class");
            case "element":
                return $t("sort.element");
            case "weapon":
                return $t("sort.weapon");
            case "mainAttribute":
                return $t("stats.mainAttr");
            case "secondaryAttribute":
                return $t("stats.secAttr");
            case "localeName":
                return $t("sort.localeNameTitle");
        }
    }

    let openedSortField: OperatorSortField | null = null;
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

        {:else if openedSortField === "release"}

            <NumericSortSelector
                bind:selectedDirection={sortParams.sortFieldParams.release}
            />

        {:else if openedSortField === "class"}

            <DraggableParamList
                paramBox={OperatorClassParamBox}
                getLocaleFunc={(cls) => $t(`classes.${cls}`)}
                bind:paramList={sortParams.sortFieldParams.class}
            />

        {:else if openedSortField === "element"}

            <DraggableParamList
                paramBox={ElementParamBox}
                getLocaleFunc={(el) => $t(`elements.${el}`)}
                bind:paramList={sortParams.sortFieldParams.element}
            />

        {:else if openedSortField === "weapon"}

            <DraggableParamList
                paramBox={WeaponTypeParamBox}
                getLocaleFunc={(wpn) => $t(`weapons.${wpn}`)}
                bind:paramList={sortParams.sortFieldParams.weapon}
            />

        {:else if openedSortField === "mainAttribute"}

            <DraggableParamList
                paramBox={EquipSkillParamBox}
                getLocaleFunc={(attr) => $t(`stats.${attr}`)}
                bind:paramList={sortParams.sortFieldParams.mainAttribute}
            />

        {:else if openedSortField === "secondaryAttribute"}

            <DraggableParamList
                paramBox={EquipSkillParamBox}
                getLocaleFunc={(attr) => $t(`stats.${attr}`)}
                bind:paramList={sortParams.sortFieldParams.secondaryAttribute}
            />

        {:else if openedSortField === "localeName"}

            <AlphabeticSortSelector
                bind:selectedSort={sortParams.sortFieldParams.localeName}
            />

        {/if}

    </DraggableSortGroups>

</DropdownTemplate>
