<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import { t } from "$lib/i18n";
    import Button from "$lib/components/Button.svelte";
    import Icon from "$lib/components/Icon.svelte";

    export let previewReport: any = null;
    export let isLoading = false;
    export let getBannerName: (bannerId: string) => string = (bannerId) => bannerId;

    const dispatch = createEventDispatcher();
</script>

{#if previewReport}
    <div
        class="mt-5 p-5 rounded-lg bg-surface-muted border border-line animate-in fade-in slide-in-from-bottom-2"
    >
        {#if previewReport.status === "up_to_date"}
            <div
                class="flex items-center gap-3 dark:text-green-500 text-green-600 font-bold text-lg"
            >
                <Icon
                    name="check"
                    class="w-6 h-6"
                />
                {$t("import.statusUpToDate")}
            </div>
        {:else}
            <h3
                class="font-bold text-lg text-primary mb-4 flex items-center gap-2"
            >
                {#if isLoading}
                    <span class="relative flex h-3 w-3 mr-1">
                        <span
                            class="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D0926E] opacity-75"
                        ></span>
                        <span
                            class="relative inline-flex rounded-full h-3 w-3 bg-[#D0926E]"
                        ></span>
                    </span>
                    {$t("import.processing")}
                {:else}
                    <Icon
                        name="import"
                        class="w-5 h-5"
                    />
                    {$t("import.newFound")}
                {/if}

                <span class="text-[#D0926E] ml-1">+{previewReport.totalAdded}</span>
            </h3>

            <div class="space-y-2 mb-3 ml-1">
                {#each Object.entries(previewReport.addedCount || {}).filter(([_, count]) => Number(count) > 0) as [bannerId, count]}
                    <div
                        class="flex justify-between items-center bg-surface p-3 rounded border border-line-subtle shadow-sm max-w-md transition-all duration-300"
                    >
                        <span
                            class="text-primary font-medium flex items-center gap-2"
                        >
                            {getBannerName(bannerId)}
                        </span>
                        <span
                            class="bg-[#FFE145] text-[#21272C] text-xs font-bold px-2 py-1 rounded-md transition-all"
                        >
                            +{count}
                        </span>
                    </div>
                {/each}

                {#if isLoading && Object.keys(previewReport.addedCount || {}).length === 0}
                    <div class="text-sm text-gray-500 italic ml-2">
                        {$t("import.waiting_response")}
                    </div>
                {/if}
            </div>

            {#if !isLoading}
                <div class="w-48 animate-in fade-in zoom-in duration-300">
                    <Button
                        variant="black2"
                        onClick={() => dispatch("save")}
                    >
                        <div slot="icon">
                            <Icon
                                name="save"
                                class="w-4 h-4 text-white"
                            />
                        </div>
                        {$t("buttons.saveBtn")}
                    </Button>
                </div>
            {/if}
        {/if}
    </div>
{/if}
