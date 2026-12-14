<script lang="ts">
    import DropdownTemplate from "$lib/components/dataToolbarV2/DropdownTemplate.svelte";
    import GroupTitle from "$lib/components/dataToolbarV2/GroupTitle.svelte";
    import EssenceParamBox from "$lib/components/dataToolbarV2/paramBoxes/EssenceParamBox.svelte";
    import RarityParamBox from "$lib/components/dataToolbarV2/paramBoxes/RarityParamBox.svelte";
    import SkillParamBox from "$lib/components/dataToolbarV2/paramBoxes/SkillParamBox.svelte";
    import WeaponTypeParamBox from "$lib/components/dataToolbarV2/paramBoxes/WeaponTypeParamBox.svelte";
    import ParamSelector from "$lib/components/selectors/ParamSelector.svelte";
    import SwitchButton from "$lib/components/SwitchButton.svelte";
    import { t } from "$lib/i18n";
    import type { WeaponFilters } from "$lib/stores/filters/weapon/WeaponTypes";

    export let filters: WeaponFilters;
    export let showOwnedOnly: boolean;
    export let onFilterReset: () => void;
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
            onClick={() => filters.type.toggleAll()}
        >
            {$t("sort.type")}
        </GroupTitle>

        <ParamSelector
            selector={filters.type}
            paramBox={WeaponTypeParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.attr1.toggleAll()}
        >
            {$t("sort.attribute1")}
        </GroupTitle>

        <ParamSelector
            selector={filters.attr1}
            paramBox={SkillParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.attr2.toggleAll()}
        >
            {$t("sort.attribute2")}
        </GroupTitle>

        <ParamSelector
            selector={filters.attr2}
            paramBox={SkillParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.attr3.toggleAll()}
        >
            {$t("sort.attribute3")}
        </GroupTitle>

        <ParamSelector
            selector={filters.attr3}
            paramBox={SkillParamBox}
        />

    </div>

    <div class="flex flex-col items-start gap-2">

        <GroupTitle
            asButton={true}
            onClick={() => filters.essence.toggleAll()}
        >
            {$t("stats.essence")}
        </GroupTitle>

        <ParamSelector
            selector={filters.essence}
            paramBox={EssenceParamBox}
        />

    </div>

</DropdownTemplate>
