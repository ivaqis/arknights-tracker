<script lang="ts">
    export let asButton: boolean = false;

    export let onClick: () => void = () => {};
</script>

<svelte:element
    this={asButton ? 'button' : 'div'}
    role={asButton ? "button" : "presentation"}
    class="text-sm font-bold text-primary {asButton ? 'hover:opacity-70 cursor-pointer' : ''}"
    on:click={asButton ? onClick : undefined}
>

    <slot />

</svelte:element>