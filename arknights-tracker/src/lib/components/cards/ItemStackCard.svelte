<script module lang="ts">
    import { changelogData } from "$lib/data/versions.js";

    const latestVersion = [...changelogData].sort((a, b) =>
        b.version.localeCompare(a.version, undefined, { numeric: true })
    )[0];
    const latestItems = new Set(latestVersion?.items || []);
</script>

<script lang="ts">
    import type { IGameEvent } from "$lib/classes/events/IGameEvent";
    import type { IItem } from "$lib/classes/gameData/items/IItem";
    import { CardSize } from "$lib/components/cards/CardSize";
    import CardTemplate from "$lib/components/cards/CardTemplate.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import { t } from "$lib/i18n";

    export let item: IItem;
    export let event: IGameEvent | null = null;
    export let amount: number | null = null;
    export let url: string | null = null;
    export let highlight: boolean = false;
    export let tooltipText: string | null = null;
    export let isNew: boolean | undefined = undefined;
    export let isForesight: boolean = false;
    export let setElementId: boolean = false;
    export let setDataId: boolean = false;

    export let showTooltip: boolean = false;
    export let showHoverEffect: boolean | undefined = undefined;
    export let size: CardSize = CardSize.DEFAULT;
    export let interactiveImages: boolean = true;

    let textSize: string;
    let eventStarSize: string;

    $: textSize = getTextSize(size);
    $: eventStarSize = getEventStarSize(size);
    $: computedIsNew = isNew !== undefined ? isNew : (item ? latestItems.has(item.id) || latestItems.has((item as any).gameId) : false);

    function getTextSize(size: CardSize) {
        switch (size) {
            case CardSize.DEFAULT:
            case CardSize.SMALL:
                return "text-sm";
            case CardSize.MICRO:
                return "text-xs";
        }
    }

    function getEventStarSize(size: CardSize) {
        switch (size) {
            case CardSize.DEFAULT: return "h-7 w-7";
            case CardSize.SMALL: return "h-6 w-6";
            case CardSize.MICRO: return "h-5 w-5";
        }
    }

</script>

<CardTemplate
    rarity={item.rarity}
    tooltipText={showTooltip ? tooltipText ?? $t(item.i18nKey) : undefined}
    url={url}
    highlight={highlight}
    size={size}
    showHoverEffect={showHoverEffect}
    elementId={setElementId ? item.gameId : null}
    dataId={setDataId ? item.gameId : null}
>

    {#key item}

        {@const icon = item.icon}
        {@const subIcon = item.subIcon}

        <div class="absolute inset-0 flex items-center justify-center z-0 bottom-[6px]">
            <Image
                id={icon.iconId}
                variant={icon.imageVariant}
                alt={item.id}
                interactive={interactiveImages}
                className="w-full h-full object-contain blur-[0.3px] rotate-[0.01deg] backface-hidden transform-gpu transition-all duration-300"
            />
        </div>

        {#if subIcon}

            <div class="absolute inset-0 flex items-center justify-center z-0 bottom-[6px]">
                <div class="w-2/3 h-2/3">
                    <Image
                        id={subIcon.iconId}
                        variant={subIcon.imageVariant}
                        interactive={interactiveImages}
                        className="w-full h-full object-contain blur-[0.3px] rotate-[0.01deg] backface-hidden transform-gpu transition-all duration-300"
                    />
                </div>
            </div>

        {/if}

    {/key}

    {#if amount !== null}

        <div class="absolute bottom-[8px] left-0 right-0 z-30 flex justify-center px-0.5">
            <span
                class="text-white {textSize} mb-0.5 font-bold text-center leading-tight line-clamp-2 w-full block cursor-pointer"
                style="text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 1px 1px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.8);"
            >
                {amount.toLocaleString()}
            </span>
        </div>

    {/if}

    {#if isForesight}
        <div
            class="absolute right-0 flex items-stretch z-30 pointer-events-none {size === CardSize.MICRO ? 'top-[21px] h-[12px] mr-[-2px]' : size === CardSize.SMALL ? 'top-[29px] h-[14px] mr-[-2px]' : 'top-[42px] h-[16px] mr-[-3px]'}"
        >
            <div
                class="{size === CardSize.DEFAULT ? 'w-[3px] mr-[1.5px]' : 'w-[2px] mr-[1px]'} bg-[#00E5FF]/85 -skew-x-[24deg]"
            ></div>
            <div
                class="{size === CardSize.DEFAULT ? 'w-[3px] mr-[1.5px]' : 'w-[2px] mr-[1px]'} bg-[#00E5FF]/85 -skew-x-[24deg]"
            ></div>
            <div
                class="relative bg-[#00E5FF]/85 {size === CardSize.DEFAULT ? 'pl-0.5 pr-1' : 'pl-0.5 pr-0.5'} -skew-x-[24deg] flex items-center justify-center"
            >
                <div
                    class="absolute left-[-4px] w-[8px] top-0 bottom-0"
                ></div>
                <span
                    class="relative z-10 text-[#111111] font-black {size === CardSize.MICRO ? 'text-[7px]' : size === CardSize.SMALL ? 'text-[8px]' : 'text-[9px]'} -skew-x-[-24deg] tracking-widest leading-none uppercase"
                >
                    {$t("systemNames.foresight")}
                </span>
            </div>
        </div>
    {:else if computedIsNew}
        <div
            class="absolute right-0 flex items-stretch z-30 pointer-events-none {size === CardSize.MICRO ? 'top-[21px] h-[12px] mr-[-2px]' : size === CardSize.SMALL ? 'top-[29px] h-[14px] mr-[-2px]' : 'top-[42px] h-[16px] mr-[-3px]'}"
        >
            <div
                class="{size === CardSize.DEFAULT ? 'w-[3px] mr-[1.5px]' : 'w-[2px] mr-[1px]'} bg-[#FFC107]/85 -skew-x-[24deg]"
            ></div>
            <div
                class="{size === CardSize.DEFAULT ? 'w-[3px] mr-[1.5px]' : 'w-[2px] mr-[1px]'} bg-[#FFC107]/85 -skew-x-[24deg]"
            ></div>
            <div
                class="relative bg-[#FFC107]/85 {size === CardSize.DEFAULT ? 'pl-0.5 pr-1' : 'pl-0.5 pr-0.5'} -skew-x-[24deg] flex items-center justify-center"
            >
                <div
                    class="absolute left-[-4px] w-[8px] top-0 bottom-0"
                ></div>
                <span
                    class="relative z-10 text-[#111111] font-black {size === CardSize.MICRO ? 'text-[7px]' : size === CardSize.SMALL ? 'text-[8px]' : 'text-[9px]'} -skew-x-[-24deg] tracking-widest leading-none uppercase"
                >
                    {$t("systemNames.new")}
                </span>
            </div>
        </div>
    {/if}

    <div
        slot="overflow"
        class="absolute -top-2 -right-2 {eventStarSize} z-[50]"
        class:hidden={!event}
    >
        <Icon
            name="eventStar"
            class="{eventStarSize}"
        />
    </div>

</CardTemplate>