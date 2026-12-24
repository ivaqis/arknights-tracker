<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import { scale } from "svelte/transition";
  import { t } from "$lib/i18n";
  
  import Button from "$lib/components/Button.svelte";
  import Modal from "$lib/components/modals/Modal.svelte";

  export let isOpen = false;
  export let title = "";
  export let description = "";
  export let confirmText = "";
  export let isDestructive = false;
  export let confirmColor = "";
  export let enableInput = false; 
  export let value = ""; 
  export let placeholder = ""; 

  const dispatch = createEventDispatcher();

  function onConfirm() {
    dispatch("confirm", { value });
  }

  function onClose() {
    dispatch("close");
  }
</script>

<Modal {isOpen} closeOnOutsideClick={false} on:close={onClose}>
  <div
    class="relative bg-surface rounded-2xl p-6 w-full max-w-md shadow-2xl border border-line-subtle cursor-auto"
    transition:scale={{ duration: 200, start: 0.95 }}
  >
    <h3 class="text-xl font-bold font-sdk text-primary mb-2">
      {title}
    </h3>

    {#if description}
      <p class="text-secondary text-sm mb-4 leading-relaxed">
        {description}
      </p>
    {/if}

    {#if enableInput}
      <div class="mb-6">
          <input 
              type="text" 
              bind:value={value} 
              placeholder={placeholder}
              class="w-full px-4 py-2 rounded-lg border border-line bg-surface-muted text-primary focus:outline-none focus:ring-2 focus:ring-[#FACC15] transition-all"
              on:keydown={(e) => e.key === 'Enter' && onConfirm()} 
          />
      </div>
    {/if}

    <div class="flex gap-3 justify-end">
      <div class="w-auto">
        <Button variant="round" color="white" onClick={onClose}>
          {$t("settings.account.cancel")}
        </Button>
      </div>
      <div class="w-auto">
        <Button
          variant="round"
          color={confirmColor ? confirmColor : (isDestructive ? "red" : "yellow")}
          onClick={onConfirm}
        >
          {confirmText}
        </Button>
      </div>
    </div>
  </div>
</Modal>