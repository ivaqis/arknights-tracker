<script lang="ts">
    import TextParamBoxTemplate from "$lib/components/dataToolbarV2/paramBoxes/TextParamBoxTemplate.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { t } from "$lib/i18n";
    import { getTextColorByElement } from "$lib/utils/colorUtils";

    export let styleMode: any;

    export let paramId: string;
    export let getLocaleFunc: (paramId: string) => string = (paramId) => $t(`elements.${paramId}`);

    $: textColor = getTextColorByElement(paramId);
</script>

<TextParamBoxTemplate styleMode={styleMode}>

    <Icon
        slot="left"
        name={paramId}
        class="w-5 h-5 rounded-[4px] pointer-events-none {textColor}"
    />

    <span class="{textColor}">
        {getLocaleFunc(paramId)}
    </span>

</TextParamBoxTemplate>