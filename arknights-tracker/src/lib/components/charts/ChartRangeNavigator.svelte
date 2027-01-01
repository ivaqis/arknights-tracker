<script lang="ts">
    import { createEventDispatcher, onMount } from "svelte";

    export let totalItems: number = 0;
    export let startIndex: number = 0;
    export let endIndex: number = 0;
    export let minWindow: number = 1;
    export let labels: Array<{ text: string; leftPct: number }> = [];
    export let ariaLabel: string = "Timeline range navigator";

    const dispatch = createEventDispatcher<{ change: { startIndex: number; endIndex: number } }>();

    let navTrackEl: HTMLDivElement | null = null;
    let dragMode: "left" | "right" | "move" | null = null;
    let dragStartX = 0;
    let dragStartStartIndex = 0;
    let dragStartEndIndex = 0;

    $: maxIdx = Math.max(0, totalItems - 1);
    $: effectiveMinWindow = Math.min(minWindow, maxIdx);
    $: leftPct = maxIdx > 0 ? (startIndex / maxIdx) * 100 : 0;
    $: rightPct = maxIdx > 0 ? (endIndex / maxIdx) * 100 : 100;

    function emitChange() {
        dispatch("change", { startIndex, endIndex });
    }

    function startDrag(mode: "left" | "right" | "move", e: MouseEvent | TouchEvent): void {
        e.preventDefault();
        e.stopPropagation();
        dragMode = mode;
        const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
        dragStartX = clientX;
        dragStartStartIndex = startIndex;
        dragStartEndIndex = endIndex;
        emitChange();
    }

    function onWindowPointerMove(e: MouseEvent | TouchEvent): void {
        if (!dragMode || !navTrackEl || maxIdx <= 0) return;

        const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
        const rect = navTrackEl.getBoundingClientRect();
        if (rect.width === 0) return;

        const deltaPx = clientX - dragStartX;
        const deltaIndices = Math.round((deltaPx / rect.width) * maxIdx);

        if (dragMode === "left") {
            startIndex = Math.max(0, Math.min(dragStartStartIndex + deltaIndices, endIndex - effectiveMinWindow));
        } else if (dragMode === "right") {
            endIndex = Math.min(maxIdx, Math.max(dragStartEndIndex + deltaIndices, startIndex + effectiveMinWindow));
        } else if (dragMode === "move") {
            const windowLen = dragStartEndIndex - dragStartStartIndex;
            let newStart = dragStartStartIndex + deltaIndices;
            let newEnd = dragStartEndIndex + deltaIndices;

            if (newStart < 0) {
                newStart = 0;
                newEnd = windowLen;
            } else if (newEnd > maxIdx) {
                newEnd = maxIdx;
                newStart = Math.max(0, maxIdx - windowLen);
            }

            startIndex = newStart;
            endIndex = newEnd;
        }

        emitChange();
    }

    function onWindowPointerUp(): void {
        if (dragMode) {
            emitChange();
            dragMode = null;
        }
    }

    function onTrackClick(e: MouseEvent): void {
        if (dragMode || !navTrackEl || maxIdx <= 0) return;
        const rect = navTrackEl.getBoundingClientRect();
        if (rect.width === 0) return;

        const clickX = e.clientX - rect.left;
        const clickPct = (clickX / rect.width) * 100;

        if (clickPct < leftPct || clickPct > rightPct) {
            const windowLen = endIndex - startIndex;
            const targetCenterIdx = Math.round((clickX / rect.width) * maxIdx);
            let newStart = Math.round(targetCenterIdx - windowLen / 2);
            let newEnd = newStart + windowLen;

            if (newStart < 0) {
                newStart = 0;
                newEnd = Math.min(maxIdx, windowLen);
            } else if (newEnd > maxIdx) {
                newEnd = maxIdx;
                newStart = Math.max(0, maxIdx - windowLen);
            }

            startIndex = newStart;
            endIndex = newEnd;
            emitChange();
        }
    }

    function handleKeydown(e: KeyboardEvent): void {
        if (maxIdx <= 0) return;
        if (e.key === "ArrowLeft") {
            startIndex = Math.max(0, startIndex - 1);
            endIndex = Math.max(startIndex + effectiveMinWindow, endIndex - 1);
            emitChange();
        } else if (e.key === "ArrowRight") {
            endIndex = Math.min(maxIdx, endIndex + 1);
            startIndex = Math.min(endIndex - effectiveMinWindow, startIndex + 1);
            emitChange();
        }
    }

    onMount(() => {
        const handleMove = (e: MouseEvent | TouchEvent) => onWindowPointerMove(e);
        const handleUp = () => onWindowPointerUp();

        window.addEventListener("mousemove", handleMove);
        window.addEventListener("mouseup", handleUp);
        window.addEventListener("touchmove", handleMove, { passive: false });
        window.addEventListener("touchend", handleUp);

        return () => {
            window.removeEventListener("mousemove", handleMove);
            window.removeEventListener("mouseup", handleUp);
            window.removeEventListener("touchmove", handleMove);
            window.removeEventListener("touchend", handleUp);
        };
    });
</script>

{#if totalItems > minWindow + 1}
    <div class="flex flex-col gap-1 pt-1">
        <div
            bind:this={navTrackEl}
            class="w-full h-11 border border-line rounded-md relative overflow-hidden bg-transparent cursor-default select-none"
            on:click={onTrackClick}
            on:keydown={handleKeydown}
            role="slider"
            tabindex="0"
            aria-label={ariaLabel}
            aria-valuenow={startIndex}
            aria-valuemin={0}
            aria-valuemax={maxIdx}
        >
            <slot name="preview" />

            <div
                class="absolute top-0 bottom-0 bg-[#FACC15]/15 cursor-grab active:cursor-grabbing"
                style="left: calc({leftPct}% - {leftPct * 0.12}px); width: calc({rightPct - leftPct}% + {(leftPct - rightPct) * 0.12 + 12}px);"
                on:mousedown={(e) => startDrag("move", e)}
                on:touchstart={(e) => startDrag("move", e)}
                role="button"
                tabindex="0"
                aria-label="Drag selection window"
            ></div>

            <div
                class="absolute top-0 bottom-0 w-3 flex items-center justify-center bg-[#FACC15] border border-white/40 dark:border-black/30 z-20 shadow-md cursor-ew-resize"
                style="left: calc({leftPct}% - {leftPct * 0.12}px);"
                on:mousedown={(e) => startDrag("left", e)}
                on:touchstart={(e) => startDrag("left", e)}
                role="slider"
                tabindex="0"
                aria-label="Drag left range handle"
                aria-valuenow={startIndex}
            >
                <div class="flex gap-[1px]">
                    <div class="w-[1px] h-3 bg-black/70 rounded-full"></div>
                    <div class="w-[1px] h-3 bg-black/70 rounded-full"></div>
                </div>
            </div>

            <div
                class="absolute top-0 bottom-0 w-3 flex items-center justify-center bg-[#FACC15] border border-white/40 dark:border-black/30 z-20 shadow-md cursor-ew-resize"
                style="left: calc({rightPct}% - {rightPct * 0.12}px);"
                on:mousedown={(e) => startDrag("right", e)}
                on:touchstart={(e) => startDrag("right", e)}
                role="slider"
                tabindex="0"
                aria-label="Drag right range handle"
                aria-valuenow={endIndex}
            >
                <div class="flex gap-[1px]">
                    <div class="w-[1px] h-3 bg-black/70 rounded-full"></div>
                    <div class="w-[1px] h-3 bg-black/70 rounded-full"></div>
                </div>
            </div>
        </div>

        {#if labels.length > 0}
            <div class="h-4 relative w-full text-[9px] font-medium text-muted select-none mt-1">
                {#each labels as d, i}
                    <span
                        class="absolute whitespace-nowrap {i === 0 ? 'text-left' : i === labels.length - 1 ? 'text-right' : 'text-center'} {i > 0 && i < labels.length - 1 ? 'hidden sm:block' : ''}"
                        style="left: {d.leftPct}%; transform: translateX({i === 0 ? '0%' : i === labels.length - 1 ? '-100%' : '-50%'});"
                    >
                        {d.text}
                    </span>
                {/each}
            </div>
        {/if}
    </div>
{/if}
