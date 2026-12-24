<script lang="ts">
    import type { ParamBoxStyle } from "$lib/components/dataToolbarV2/paramBoxes/ParamBoxStyle";

    export let styleMode: ParamBoxStyle = "default";

    function getClasses(styleMode: ParamBoxStyle) {
        switch (styleMode) {
            case "active":
                return "bg-[#F9B90C]/20 border-[#F9B90C] text-primary dark:bg-[#FFB200]/50 dark:border-[#FFB200]";
            case "inactive":
                return "bg-surface border-line text-muted opacity-60 hover:opacity-100 hover:bg-surface-hover";
            case "dragged":
                return "bg-[#EEEEEE] border-[#f9b90c] text-black dark:text-[#E0E0E0] dark:bg-[#424242] opacity-50";
            case "default":
            default:
                return "bg-surface-control border-line text-primary hover:bg-surface-hover";
        }
    }
</script>

<div class="h-[32px] px-2 rounded flex items-center gap-1 border transition-all {getClasses(styleMode)}">

    <slot/>

</div>