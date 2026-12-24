<script lang="ts">
    import TextParamBoxTemplate from "$lib/components/dataToolbarV2/paramBoxes/TextParamBoxTemplate.svelte";
    import Image from "$lib/components/Image.svelte";
    import { t } from "$lib/i18n";

    export let styleMode: any;

    export let paramId: string;
    export let getLocaleFunc: (paramId: string) => string = (paramId) => $t(`itemNames.${paramId}`);
</script>

<TextParamBoxTemplate styleMode={styleMode}>

    <div
        slot="left"
        class="w-5 h-5 flex items-center justify-center pointer-events-none"
    >

        <Image
            id="{paramId}"
            variant="item-game"
            className="w-full h-full object-contain"
        />

    </div>

    {getLocaleFunc(paramId)}

</TextParamBoxTemplate>