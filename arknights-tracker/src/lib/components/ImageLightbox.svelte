<script lang="ts">
  import { createEventDispatcher, onDestroy } from "svelte";
  import { fade } from "svelte/transition";
  import { t } from "$lib/i18n";
  import Icon from "$lib/components/Icon.svelte";
  import Image from "$lib/components/Image.svelte";
  import ImageActionButtons from "$lib/components/ImageActionButtons.svelte";
  import { getImagePath } from "$lib/utils/imageUtils";

  export let isOpen: boolean = false;
  export let src: string = "";
  export let imageId: string | null = null;
  export let imageVariant: string = "";
  export let alt: string = "";
  export let filename: string = "";
  export let showActions: boolean = true;
  export let roundedFull: boolean = false;

  const dispatch = createEventDispatcher();
  const MIN_SCALE = 1;
  const MAX_SCALE = 4;

  $: resolvedSrc = src || (imageId ? getImagePath(imageId, imageVariant) : "");
  $: visible = isOpen && Boolean(resolvedSrc);

  let scale = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let isPinching = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStartX = 0;
  let panStartY = 0;
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let pinchStartMidX = 0;
  let pinchStartMidY = 0;
  let suppressNextClick = false;
  let suppressTimer: ReturnType<typeof setTimeout> | null = null;
  let backdropEl: HTMLDivElement | undefined;
  let contentEl: HTMLDivElement | undefined;

  const activePointers = new Map<number, { x: number; y: number }>();

  let listenerAttached = false;
  let addedOverflowHidden = false;

  function resetTransform() {
    scale = 1;
    panX = 0;
    panY = 0;
    isDragging = false;
    isPinching = false;
    pinchStartDist = 0;
    activePointers.clear();
  }

  function close() {
    resetTransform();
    dispatch("close");
  }

  function scheduleClearSuppress() {
    if (suppressTimer) clearTimeout(suppressTimer);
    suppressTimer = setTimeout(() => {
      suppressNextClick = false;
    }, 60);
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
  }

  function clampPan(x: number, y: number, targetScale: number) {
    if (targetScale <= 1 || !contentEl) {
      return { x: 0, y: 0 };
    }
    const maxX = (contentEl.offsetWidth * (targetScale - 1)) / 2;
    const maxY = (contentEl.offsetHeight * (targetScale - 1)) / 2;
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y))
    };
  }

  function handleWheel(e: WheelEvent) {
    const prevScale = scale;
    const step = e.deltaY < 0 ? 0.25 : -0.25;
    const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(prevScale + step).toFixed(2)));
    if (nextScale === prevScale) return;

    if (nextScale <= 1) {
      scale = 1;
      panX = 0;
      panY = 0;
      return;
    }

    const ratio = nextScale / prevScale;
    let fx = 0;
    let fy = 0;
    if (backdropEl) {
      const rect = backdropEl.getBoundingClientRect();
      fx = e.clientX - (rect.left + rect.width / 2);
      fy = e.clientY - (rect.top + rect.height / 2);
    }

    const clamped = clampPan(
      fx - (fx - panX) * ratio,
      fy - (fy - panY) * ratio,
      nextScale
    );
    scale = nextScale;
    panX = clamped.x;
    panY = clamped.y;
  }

  function startPinch() {
    const pts = Array.from(activePointers.values());
    if (pts.length < 2) return;
    const [p1, p2] = pts;
    pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    pinchStartScale = scale;
    pinchStartMidX = (p1.x + p2.x) / 2;
    pinchStartMidY = (p1.y + p2.y) / 2;
    panStartX = panX;
    panStartY = panY;
    isPinching = true;
    isDragging = false;
    suppressNextClick = true;
  }

  function handlePointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2) {
      startPinch();
      return;
    }

    if (scale > 1) {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      panStartX = panX;
      panStartY = panY;
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2 && pinchStartDist > 0) {
      const [p1, p2] = Array.from(activePointers.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(pinchStartScale * (dist / pinchStartDist)).toFixed(3)));
      if (nextScale <= 1) {
        scale = 1;
        panX = 0;
        panY = 0;
      } else {
        const ratio = nextScale / pinchStartScale;
        let fx = 0;
        let fy = 0;
        if (backdropEl) {
          const rect = backdropEl.getBoundingClientRect();
          fx = pinchStartMidX - (rect.left + rect.width / 2);
          fy = pinchStartMidY - (rect.top + rect.height / 2);
        }
        const clamped = clampPan(
          fx - (fx - panStartX) * ratio + (midX - pinchStartMidX),
          fy - (fy - panStartY) * ratio + (midY - pinchStartMidY),
          nextScale
        );
        scale = nextScale;
        panX = clamped.x;
        panY = clamped.y;
      }
      suppressNextClick = true;
      return;
    }

    if (isDragging && activePointers.size === 1) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 4) {
        suppressNextClick = true;
      }
      const clamped = clampPan(panStartX + dx, panStartY + dy, scale);
      panX = clamped.x;
      panY = clamped.y;
    }
  }

  function handlePointerUp(e: PointerEvent) {
    activePointers.delete(e.pointerId);

    if (activePointers.size < 2) {
      isPinching = false;
      pinchStartDist = 0;
    }

    if (activePointers.size === 1 && scale > 1) {
      const [remaining] = Array.from(activePointers.values());
      isDragging = true;
      dragStartX = remaining.x;
      dragStartY = remaining.y;
      panStartX = panX;
      panStartY = panY;
    } else if (activePointers.size === 0) {
      isDragging = false;
      if (suppressNextClick) {
        scheduleClearSuppress();
      }
    }
  }

  function handleBackdropClick() {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    close();
  }

  function updateSideEffects(active: boolean) {
    if (typeof window === "undefined") return;
    if (active && !listenerAttached) {
      resetTransform();
      window.addEventListener("keydown", handleWindowKeydown, true);
      listenerAttached = true;
      if (!document.body.classList.contains("overflow-hidden")) {
        document.body.classList.add("overflow-hidden");
        addedOverflowHidden = true;
      }
    } else if (!active && listenerAttached) {
      window.removeEventListener("keydown", handleWindowKeydown, true);
      listenerAttached = false;
      if (addedOverflowHidden) {
        document.body.classList.remove("overflow-hidden");
        addedOverflowHidden = false;
      }
    }
  }

  $: updateSideEffects(visible);

  onDestroy(() => {
    if (suppressTimer) clearTimeout(suppressTimer);
    updateSideEffects(false);
  });
</script>

{#if visible}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={backdropEl}
    class="fixed inset-0 md:ml-[var(--sb-w)] z-[100020] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 cursor-zoom-out outline-none overflow-hidden overscroll-none touch-none"
    transition:fade={{ duration: 150 }}
    on:click={handleBackdropClick}
    on:wheel|preventDefault={handleWheel}
    on:pointerdown={handlePointerDown}
    on:pointermove={handlePointerMove}
    on:pointerup={handlePointerUp}
    on:pointercancel={handlePointerUp}
    role="dialog"
    aria-modal="true"
    tabindex="-1"
  >
    <div
      class="absolute top-[70px] md:top-4 right-4 z-20 flex items-center gap-2 cursor-default"
      on:click|stopPropagation
      on:pointerdown|stopPropagation
    >
      {#if showActions}
        <ImageActionButtons src={resolvedSrc} {filename} variant="lightbox" />
      {/if}

      <button
        type="button"
        on:click|stopPropagation={close}
        class="w-10 h-10 rounded-full bg-black/60 hover:bg-[#FFD800] text-white hover:text-black border border-white/15 flex items-center justify-center transition-all duration-200 shadow-lg backdrop-blur-sm cursor-pointer"
        title={$t("privacy.close")}
        aria-label={$t("privacy.close")}
      >
        <Icon name="close" class="w-5 h-5" />
      </button>
    </div>

    <div
      bind:this={contentEl}
      class="relative max-w-[92vw] max-h-[85vh] flex items-center justify-center will-change-transform {scale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'} {isDragging || isPinching ? '' : 'transition-transform duration-150 ease-out'}"
      style="transform: translate3d({panX}px, {panY}px, 0) scale({scale});"
      on:click|stopPropagation
      on:dragstart|preventDefault
    >
      {#if imageId && !src}
        <Image
          id={imageId}
          variant={imageVariant}
          {alt}
          interactive={false}
          width="auto"
          height="auto"
          className="max-w-[92vw] max-h-[85vh] object-contain select-none {roundedFull ? 'rounded-full' : 'rounded-lg'}"
          style="transform: none; backface-visibility: visible; image-rendering: auto;"
          loading="eager"
          priority={true}
        />
      {:else}
        <img
          src={resolvedSrc}
          {alt}
          referrerpolicy="no-referrer"
          draggable="false"
          class="max-w-full max-h-[85vh] w-auto h-auto object-contain shadow-2xl select-none {roundedFull ? 'rounded-full' : 'rounded-lg'}"
        />
      {/if}
    </div>
  </div>
{/if}
