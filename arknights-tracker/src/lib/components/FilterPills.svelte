<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import Icon from "$lib/components/Icon.svelte";

    type PillId = string | number;

    interface FilterPillOption {
        id: PillId;
        label: string;
        count?: number;
        icon?: string;
        color?: string;
    }

    export let options: FilterPillOption[] = [];
    export let selected: PillId[] = [];

    const dispatch = createEventDispatcher<{ change: PillId[] }>();

    function toggle(id: PillId) {
        const allIds = options.map((o) => o.id);
        if (allIds.length === 0) return;

        let next: PillId[];
        if (selected.length === allIds.length) {
            next = [id];
        } else if (selected.includes(id)) {
            if (selected.length === 1) {
                next = allIds;
            } else {
                next = selected.filter((item) => item !== id);
            }
        } else {
            next = [...selected, id];
        }

        if (next.length === 0) {
            next = allIds;
        }

        selected = next;
        dispatch("change", next);
    }
</script>

<div class="flex flex-wrap gap-2 select-none">
    {#each options as option (option.id)}
        {@const isSelected = selected.includes(option.id)}
        {#if option.color}
            <button
                type="button"
                on:click={() => toggle(option.id)}
                class="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-bold transition-all border shadow-sm select-none cursor-pointer"
                style="
                    background-color: {isSelected
                    ? option.color + '20'
                    : 'rgba(156, 163, 175, 0.1)'};
                    color: {isSelected ? option.color : '#9CA3AF'};
                    border-color: {isSelected ? option.color : 'transparent'};
                "
            >
                <span>{option.label}</span>
                {#if option.icon}
                    <Icon name={option.icon} class="w-3.5 h-3.5 shrink-0" />
                {/if}
                {#if option.count !== undefined}
                    <span class="text-xs font-medium opacity-70">
                        {option.count}
                    </span>
                {/if}
            </button>
        {:else}
            <button
                type="button"
                on:click={() => toggle(option.id)}
                class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-bold transition-all border shadow-sm cursor-pointer {isSelected
                    ? 'pill-active bg-[#21272C] text-white border-[#21272C] dark:bg-[#363636] dark:text-white dark:border-[#404040]'
                    : 'pill-inactive bg-gray-400/10 text-muted border-transparent hover:bg-gray-400/20 hover:text-gray-600 dark:bg-white/5 dark:hover:bg-white/10 dark:hover:text-[#B0B0B0]'}"
            >
                {#if option.icon}
                    <Icon name={option.icon} class="w-3.5 h-3.5 shrink-0" />
                {/if}
                <span>{option.label}</span>
                {#if option.count !== undefined}
                    <span class="text-xs font-medium opacity-65">
                        {option.count}
                    </span>
                {/if}
            </button>
        {/if}
    {/each}
</div>

<style>
    :global(.oled) .pill-active {
        background-color: #1c1c1c;
        border-color: #333333;
    }
    :global(.oled) .pill-inactive {
        background-color: #0e0e0e;
        border-color: #1f1f1f;
    }
    :global(.oled) .pill-inactive:hover {
        background-color: #1a1a1a;
    }
</style>
