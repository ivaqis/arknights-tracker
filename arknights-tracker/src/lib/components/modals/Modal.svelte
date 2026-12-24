<script lang="ts">
  import { createEventDispatcher, onDestroy } from "svelte";
  import { fade } from "svelte/transition";

  export let isOpen = false;
  export let closeOnOutsideClick = true;
  export let closeOnEscape = true;
  export let overflowVisible = false;

  const dispatch = createEventDispatcher();

  let isMouseDownOnBackdrop = false;
  let isMouseDownOnWrapper = false;

  function close() {
    dispatch("close");
  }

  function handleBackdropMouseDown(e: MouseEvent) {
    isMouseDownOnBackdrop = e.target === e.currentTarget;
  }

  function handleBackdropClick(e: MouseEvent) {
    if (!closeOnOutsideClick) return;
    if (isMouseDownOnBackdrop && e.target === e.currentTarget) {
      close();
    }
    isMouseDownOnBackdrop = false;
  }

  function handleWrapperMouseDown(e: MouseEvent) {
    isMouseDownOnWrapper = e.target === e.currentTarget;
  }

  function handleWrapperClick(e: MouseEvent) {
    if (!closeOnOutsideClick) return;
    const target = e.currentTarget as HTMLElement | null;
    if (isMouseDownOnWrapper && e.target === e.currentTarget && target) {
      const isScrollbarX = e.offsetX > target.clientWidth;
      const isScrollbarY = e.offsetY > target.clientHeight;
      if (!isScrollbarX && !isScrollbarY) {
        close();
      }
    }
    isMouseDownOnWrapper = false;
  }

  $: if (typeof document !== "undefined") {
    document.body.classList.toggle("overflow-hidden", isOpen);
    if (isOpen) {
      window.getSelection()?.removeAllRanges();
    }
  }

  onDestroy(() => {
    if (typeof document !== "undefined") {
      document.body.classList.remove("overflow-hidden");
    }
  });
</script>

<svelte:window
  on:keydown={(e) => {
    if (isOpen && closeOnEscape && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }}
/>

{#if isOpen}
  <div
    class="fixed inset-0 md:ml-[var(--sb-w)] z-[100005] flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
  >
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-default outline-none"
      transition:fade={{ duration: 200 }}
      on:mousedown={handleBackdropMouseDown}
      on:click={handleBackdropClick}
    ></div>

    <div class="relative z-10 w-full max-h-full flex items-center justify-center pointer-events-none">
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        on:mousedown={handleWrapperMouseDown}
        on:click={handleWrapperClick}
        class="pointer-events-auto w-full max-w-full max-h-[85vh] md:max-h-none {overflowVisible ? 'overflow-visible' : 'overflow-y-auto'} rounded-2xl flex flex-col items-center justify-start md:justify-center"
      >
        <slot />
      </div>
    </div>
  </div>
{/if}
