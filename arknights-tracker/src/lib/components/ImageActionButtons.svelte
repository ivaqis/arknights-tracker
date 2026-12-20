<script lang="ts">
  import { onDestroy } from "svelte";
  import { t } from "$lib/i18n";
  import Icon from "$lib/components/Icon.svelte";
  import { copyImageToClipboard, downloadImage } from "$lib/utils/imageActions";

  export let src: string = "";
  export let filename: string = "";
  export let variant: "default" | "lightbox" = "default";
  export let direction: "row" | "col" = "row";
  export let className: string = "";

  let copied = false;
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  $: buttonClass =
    variant === "lightbox"
      ? "w-10 h-10 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black border border-white/15 backdrop-blur-sm rounded-full flex items-center justify-center transition-all duration-200 shadow-lg cursor-pointer"
      : "w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full flex items-center justify-center transition-all duration-200 shadow-md cursor-pointer";

  $: iconClass = variant === "lightbox" ? "w-5 h-5" : "w-3.5 h-3.5";
  $: downloadIconClass = variant === "lightbox" ? "w-5 h-5" : "w-4 h-4";
  $: dirClass = direction === "col" ? "flex-col" : "flex-row";

  async function handleCopy() {
    if (!src) return;
    const ok = await copyImageToClipboard(src);
    if (ok) {
      copied = true;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copied = false;
      }, 2000);
    }
  }

  async function handleDownload() {
    if (!src) return;
    await downloadImage(src, filename);
  }

  onDestroy(() => {
    if (copyTimer) clearTimeout(copyTimer);
  });
</script>

{#if src}
  <div class="flex items-center gap-2 {dirClass} {className}">
    <button
      type="button"
      on:click|stopPropagation={handleCopy}
      class={buttonClass}
      title={copied ? $t("common.copied") : $t("common.copy")}
      aria-label={copied ? $t("common.copied") : $t("common.copy")}
    >
      {#if copied}
        <Icon name="success" class="{iconClass} text-yellow-400" />
      {:else}
        <Icon name="copy" class={iconClass} />
      {/if}
    </button>

    <button
      type="button"
      on:click|stopPropagation={handleDownload}
      class={buttonClass}
      title={$t("profile.download_png")}
      aria-label={$t("profile.download_png")}
    >
      <Icon name="import" class={downloadIconClass} />
    </button>
  </div>
{/if}
