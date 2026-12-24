<script lang="ts">
    import { t } from "$lib/i18n";
    import { items } from "$lib/data/items/items";
    import { itemStorage } from "$lib/dataStorages/items/itemStorage";
    import { openItemModal } from "$lib/stores/itemModal";

    import Tooltip from "$lib/components/Tooltip.svelte";
    import Image from "$lib/components/Image.svelte";

    export let rewards: any[] = [];
    export let className = "";
    export let size = "sm";

    $: isLarge = size === "md";

    function getItemRarity(id: string): number {
        if (items && (items as Record<string, any>)[id]?.rarity) return (items as Record<string, any>)[id].rarity;
        return 3;
    }

    function getRarityStyle(id: string): string {
        const rarity = getItemRarity(id);
        switch (rarity) {
            case 6:
                return "bg-orange-50 border-orange-300 text-orange-800 hover:border-orange-500 dark:bg-orange-950/40 dark:border-orange-700 dark:text-orange-200 dark:hover:border-orange-400";
            case 5:
                return "bg-amber-50 border-amber-300 text-amber-800 hover:border-amber-500 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-200 dark:hover:border-amber-400";
            case 4:
                return "bg-purple-50 border-purple-300 text-purple-800 hover:border-purple-500 dark:bg-purple-900/40 dark:border-purple-700 dark:text-purple-200 dark:hover:border-purple-400";
            case 3:
                return "bg-blue-50 border-blue-300 text-blue-800 hover:border-blue-500 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-200 dark:hover:border-blue-400";
            default:
                return "bg-gray-100 border-gray-300 text-secondary hover:border-gray-400 dark:bg-gray-700 dark:border-gray-600 dark:hover:border-gray-400";
        }
    }

    $: sortedRewards = Array.isArray(rewards)
        ? [...rewards].sort((a, b) => {
              const rarityA = getItemRarity(a.id);
              const rarityB = getItemRarity(b.id);
              if (rarityB !== rarityA) return rarityB - rarityA;
              return (Number(b.count) || 0) - (Number(a.count) || 0);
          })
        : [];
</script>

{#if sortedRewards.length > 0}
    <div class="flex flex-wrap gap-1.5 items-center {className}">
        {#each sortedRewards as reward}
            {@const storageItem = itemStorage.byGameId.get(reward.id)}
            {@const iconId = storageItem?.icon?.iconId || items?.[reward.id]?.iconId || reward.id}
            {@const iconVariant = storageItem?.icon?.imageVariant || "item"}
            <Tooltip text={$t(`itemNames.${reward.id}`)} disableOnTouch={true}>
                <!-- svelte-ignore a11y-click-events-have-key-events -->
                <!-- svelte-ignore a11y-no-static-element-interactions -->
                <div
                    class="flex items-center rounded-full border transition-colors cursor-pointer select-none {isLarge ? 'px-[9px] py-[2px] text-[12px]' : 'px-2 py-0.5 text-[11px]'} {getRarityStyle(
                        reward.id,
                    )}"
                    on:click={() => openItemModal(reward.id)}
                >
                    {#if reward.count && Number(reward.count) > 0}
                        <span class="font-bold {isLarge ? 'mr-1.5' : 'mr-1'}">{reward.count}</span>
                    {/if}
                    <Image
                        id={iconId}
                        variant={iconVariant}
                        size={isLarge ? 20 : 16}
                        className="object-contain"
                    />
                </div>
            </Tooltip>
        {/each}
    </div>
{/if}
