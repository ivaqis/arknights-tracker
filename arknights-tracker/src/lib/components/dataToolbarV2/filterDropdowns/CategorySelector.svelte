<script lang="ts">
    export let categoryList: any[] = [];
    export let highlightedCategoryList: any[] = [];

    export let getLocaleFunc: (category: any) => string = (category) => String(category);

    export let selectedCategory: any;

    function selectCategory(category: any) {
        selectedCategory = category;
    }

    $: isSelected = (category: any) => selectedCategory === category;

    $: isHighlighted = (category: any) => highlightedCategoryList.includes(category);

    $: getClasses = (category: any) => {
        if (isSelected(category)) {
            return "bg-surface-alt dark:bg-surface-hover shadow-sm text-primary";
        }

        if (isHighlighted(category)) {
            return "hover:bg-gray-200 dark:hover:bg-[#333] text-[#F9B90C]";
        }

        return "hover:bg-gray-200 dark:hover:bg-[#333] text-secondary";
    };

</script>

<div class="flex items-center gap-1 p-1 w-fit bg-surface-muted rounded-lg">

    {#each categoryList as category}

        <button
            class="flex items-center px-3 py-1.5 gap-1.5 rounded-md font-bold transition-all text-xs {getClasses(category)}"
            on:click={() => selectCategory(category)}
        >

            {getLocaleFunc(category)}

            {#if isHighlighted(category)}

                <div
                    class="w-1.5 h-1.5 rounded-full bg-[#F9B90C] {
                        isHighlighted(category)
                            ? 'shadow-[0_0_6px_rgba(249,185,12,0.6)]'
                            : ''
                    }"
                ></div>

            {/if}

        </button>

    {/each}

</div>