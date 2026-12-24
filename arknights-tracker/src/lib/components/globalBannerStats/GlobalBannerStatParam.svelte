<script lang="ts">
    export let title: string;
</script>

<div class="flex justify-between items-center">

    <span class="text-primary text-sm">
        {title}
    </span>

    <div class="flex items-center gap-1.5 font-bold text-lg font-nums text-primary">
        <slot/>
    </div>

</div>