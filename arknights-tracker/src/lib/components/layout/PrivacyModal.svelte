<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import { t } from "$lib/i18n";
  
  import Button from "$lib/components/Button.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import Modal from "$lib/components/modals/Modal.svelte";

  export let isOpen = false;

  const dispatch = createEventDispatcher();

  function onClose() {
    dispatch("close");
  }
</script>

<Modal {isOpen} on:close={onClose}>
  <div
    class="relative bg-surface rounded-2xl p-6 md:p-8 w-[calc(100vw-2rem)] md:w-full max-w-3xl shadow-2xl border border-line-subtle flex flex-col max-h-[90vh]"
  >
    <div class="flex justify-between items-center mb-6 shrink-0 border-b border-line-subtle pb-4">
      <h3 class="text-2xl font-bold font-sdk text-primary">
        {$t("privacy.title")}
      </h3>
      <button 
        on:click={onClose}
        class="text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors p-1"
      >
        <Icon name="close" class="w-6 h-6" />
      </button>
    </div>

    <div class="overflow-y-auto custom-scrollbar pr-3 space-y-6 text-sm text-secondary leading-relaxed flex-1">
      <section>
        <h4 class="text-base font-bold text-primary mb-2">{$t("privacy.analytics_title")}</h4>
        <p>{$t("privacy.analytics_text1")}</p>
        <p class="mt-2">{$t("privacy.analytics_text2")}</p>
      </section>

      <section>
        <h4 class="text-base font-bold text-primary mb-2">{$t("privacy.tracker_title")}</h4>
        <p>{$t("privacy.tracker_text1")}</p>
        <p class="mt-2">{$t("privacy.tracker_text2")}</p>
      </section>

      <section>
        <h4 class="text-base font-bold text-primary mb-2">{$t("privacy.global_title")}</h4>
        <p>{$t("privacy.global_text")}</p>
      </section>

      <section>
        <h4 class="text-base font-bold text-primary mb-2">{$t("privacy.cloud_title")}</h4>
        <p>{$t("privacy.cloud_text1")}</p>
        <p class="mt-2">{$t("privacy.cloud_text2")}</p>
      </section>

      <section>
        <h4 class="text-base font-bold text-primary mb-2">{$t("privacy.profile_title")}</h4>
        <p>{$t("privacy.profile_text1")}</p>
        <p class="mt-2">{$t("privacy.profile_text2")}</p>
        <p class="mt-2">{$t("privacy.profile_text3")}</p>
      </section>
    </div>

    <div class="mt-6 pt-4 flex justify-end shrink-0 border-t border-line-subtle">
      <div class="w-auto min-w-[120px]">
        <Button variant="round" color="gray" onClick={onClose}>
          {$t("privacy.close")}
        </Button>
      </div>
    </div>
  </div>
</Modal>