<script lang="ts">
    import DropdownTemplate from "$lib/components/dataToolbarV2/DropdownTemplate.svelte";
    import CategorySelector from "$lib/components/dataToolbarV2/filterDropdowns/CategorySelector.svelte";
    import GroupTitle from "$lib/components/dataToolbarV2/GroupTitle.svelte";
    import BaseSkillParamBox from "$lib/components/dataToolbarV2/paramBoxes/BaseSkillParamBox.svelte";
    import ElementParamBox from "$lib/components/dataToolbarV2/paramBoxes/ElementParamBox.svelte";
    import EquipSkillParamBox from "$lib/components/dataToolbarV2/paramBoxes/EquipSkillParamBox.svelte";
    import ItemLegacyParamBox from "$lib/components/dataToolbarV2/paramBoxes/ItemLegacyParamBox.svelte";
    import OperatorClassParamBox from "$lib/components/dataToolbarV2/paramBoxes/OperatorClassParamBox.svelte";
    import RarityParamBox from "$lib/components/dataToolbarV2/paramBoxes/RarityParamBox.svelte";
    import WeaponTypeParamBox from "$lib/components/dataToolbarV2/paramBoxes/WeaponTypeParamBox.svelte";
    import ParamSelector from "$lib/components/selectors/ParamSelector.svelte";
    import SwitchButton from "$lib/components/SwitchButton.svelte";
    import { t } from "$lib/i18n";
    import type {
        OperatorFilters,
        OperatorSkillMaterialType
    } from "$lib/stores/filters/operators/OperatorTypes";
    import { operatorSkillMaterialTypes } from "$lib/stores/filterStore";

    export let filters: OperatorFilters;
    export let showOwnedOnly: boolean;
    export let selectedSkillMaterialType: OperatorSkillMaterialType;
    export let onFilterReset: () => void;

    function getSkillMaterialTypeLocale(skillMaterialType: OperatorSkillMaterialType): string {
        switch (skillMaterialType) {
            case "any":
                return $t("sort.any");
            case "basic_combo":
                return `${$t("menu.basicAttack")} + ${$t("menu.comboSkill")}`;
            case "battle_ultimate":
                return `${$t("menu.battleSkill")} + ${$t("menu.ultimate")}`;
            case "ascension":
                return $t("stats.ascension");
        }
    }

    function getBaseSkillLocale(paramId: string): string {
        if (paramId.startsWith("moodDropHour_")) {
            const roomKey = paramId.substring("moodDropHour_".length);
            return `${$t("baseSkillsFilters.moodDropHour")} (${$t(`baseSkillsPositions.${roomKey}`)})`;
        }
        return $t(`baseSkillsFilters.${paramId}`);
    }
</script>

<DropdownTemplate
    showResetButton={true}
    onResetButton={onFilterReset}
>

    <div
        slot="top"
        class="flex items-center gap-3"
    >

        <span class="text-sm font-bold dark:text-[#E0E0E0] text-gray-800">
            {$t("sort.ownedOnly")}
        </span>

        <SwitchButton
            bind:isActive={showOwnedOnly}
        />

    </div>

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
            onClick={() => filters.class.toggleAll()}
        >
            {$t("sort.class")}
        </GroupTitle>

        <ParamSelector
            selector={filters.class}
            paramBox={OperatorClassParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.element.toggleAll()}
        >
            {$t("sort.element")}
        </GroupTitle>

        <ParamSelector
            selector={filters.element}
            paramBox={ElementParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.weapon.toggleAll()}
        >
            {$t("sort.weapon")}
        </GroupTitle>

        <ParamSelector
            selector={filters.weapon}
            paramBox={WeaponTypeParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.baseSkill.toggleAll()}
        >
            {$t("menu.baseSkills")}
        </GroupTitle>

        <ParamSelector
            selector={filters.baseSkill}
            paramBox={BaseSkillParamBox}
            getLocaleFn={getBaseSkillLocale}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.mainAttribute.toggleAll()}
        >
            {$t("stats.mainAttr")}
        </GroupTitle>

        <ParamSelector
            selector={filters.mainAttribute}
            paramBox={EquipSkillParamBox}
            getLocaleFn={(attr) => $t(`stats.${attr}`)}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.secondaryAttribute.toggleAll()}
        >
            {$t("stats.secAttr")}
        </GroupTitle>

        <ParamSelector
            selector={filters.secondaryAttribute}
            paramBox={EquipSkillParamBox}
            getLocaleFn={(attr) => $t(`stats.${attr}`)}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.skillMaterial.clear()}
        >
            {$t("stats.materials")}
        </GroupTitle>

        <CategorySelector
            categoryList={operatorSkillMaterialTypes}
            getLocaleFunc={getSkillMaterialTypeLocale}
            bind:selectedCategory={selectedSkillMaterialType}
        />

        <ParamSelector
            selector={filters.skillMaterial}
            paramBox={ItemLegacyParamBox}
        />

    </div>

</DropdownTemplate>
