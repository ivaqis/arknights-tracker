<script>
    import { createEventDispatcher } from "svelte";
    import { scale } from "svelte/transition";
    import { t } from "$lib/i18n";
    import { user } from "$lib/stores/cloudStore.js";
    import { addNotification } from "$lib/stores/notifications.js";
    import { deleteMonumentVideo, deleteWarEchoesVideo } from "$lib/api.js";
    import { getOperatorData } from "$lib/utils/operatorUtils";
    import { formatDuration } from "$lib/utils/timeUtils";
    import { getRankTagStyle } from "$lib/utils/colorUtils";
    import { getYouTubeEmbedUrl } from "$lib/utils/youtubeUtils.js";

    import Icon from "$lib/components/Icon.svelte";
    import Button from "$lib/components/Button.svelte";
    import Modal from "$lib/components/modals/Modal.svelte";
    import ConfirmationModal from "$lib/components/modals/ConfirmationModal.svelte";
    import MiniOperatorCard from "$lib/components/cards/MiniOperatorCard.svelte";

    export let isOpen = false;
    export let mode = "monument"; // "monument" | "echoesOfWar"
    export let title = "";
    export let variants = [];
    export let isOwner = false;

    const dispatch = createEventDispatcher();

    let selectedVariantIdx = 0;
    let showDeleteModal = false;
    let wasOpen = false;

    $: if (isOpen && !wasOpen) {
        wasOpen = true;
        const withVidIdx = variants.findIndex((v) => v?.run?.videoUrl);
        selectedVariantIdx = withVidIdx >= 0 ? withVidIdx : 0;
    } else if (!isOpen && wasOpen) {
        wasOpen = false;
    }

    $: currentVariant = variants[selectedVariantIdx] || variants[0] || null;
    $: currentRun = currentVariant?.run || null;
    $: embedUrl = currentRun?.videoUrl
        ? getYouTubeEmbedUrl(currentRun.videoUrl)
        : null;

    $: teamChars = (() => {
        const list = [...(currentRun?.chars || []).slice(0, 4)];
        while (list.length < 4) list.push(null);
        return list;
    })();

    function closeModal() {
        dispatch("close");
    }

    function handleChangeVideo() {
        if (!currentRun) return;
        dispatch("changeVideo", { recordId: currentRun.id });
    }

    async function handleConfirmDelete() {
        if (!$user || !currentRun?.id) return;
        try {
            const token = await $user.getIdToken();
            const deleteFn =
                mode === "echoesOfWar"
                    ? deleteWarEchoesVideo
                    : deleteMonumentVideo;
            await deleteFn(token, currentRun.id);
            addNotification("success", $t("contractVideo.success_deleted"));
            dispatch("videoUpdated", {
                recordId: currentRun.id,
                videoUrl: null,
            });
            showDeleteModal = false;
            if (
                !variants.some(
                    (v) => v?.run?.id !== currentRun.id && v?.run?.videoUrl,
                )
            ) {
                closeModal();
            }
        } catch {
            addNotification("error", $t("contractVideo.error_generic"));
        }
    }
</script>

<Modal {isOpen} on:close={closeModal}>
    {#if currentRun}
        <div
            class="relative bg-white dark:bg-[#383838] border border-gray-200 dark:border-[#444444] rounded-2xl p-6 w-full max-w-lg shadow-2xl cursor-auto max-h-[90vh] overflow-y-auto"
            transition:scale={{ duration: 200, start: 0.95 }}
        >
            <button
                type="button"
                on:click={closeModal}
                class="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors cursor-pointer"
            >
                <Icon name="close" class="w-6 h-6" />
            </button>

            <div
                class="flex flex-col gap-1.5 mb-4 pr-8 pb-3 border-b border-gray-200 dark:border-white/10"
            >
                <h3
                    class="text-lg sm:text-xl font-bold font-sdk text-gray-900 dark:text-white"
                >
                    {title}
                </h3>

                {#if variants.length > 1}
                    <div class="flex items-center gap-1.5 mt-1">
                        {#each variants as variant, idx (variant.id)}
                            <button
                                type="button"
                                on:click={() => (selectedVariantIdx = idx)}
                                class="px-2.5 py-1 rounded-lg text-xs font-bold font-sdk transition-all cursor-pointer flex items-center gap-1.5 border {selectedVariantIdx ===
                                idx
                                    ? 'bg-[#FFE145] border-[#FFE145] text-gray-900 shadow-sm'
                                    : 'bg-gray-100 dark:bg-[#2C2C2C] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300'}"
                            >
                                <span>{variant.label}</span>
                                {#if variant.run?.videoUrl}
                                    <Icon
                                        name="youtube"
                                        class="w-3.5 h-3.5 text-red-500 fill-current"
                                    />
                                {/if}
                            </button>
                        {/each}
                    </div>
                {/if}

                <div class="flex items-center gap-2.5 flex-wrap mt-1">
                    {#if currentVariant?.leaderboardUrl}
                        <a
                            href={currentVariant.leaderboardUrl}
                            class="px-2 py-0.5 rounded-full text-xs font-bold font-nums inline-flex items-center justify-center transition-transform active:scale-95 hover:opacity-90 {getRankTagStyle(
                                currentRun.rank,
                            )}"
                        >
                            #{currentRun.rank}/{currentRun.totalCount}
                        </a>
                    {:else if currentRun.rank}
                        <span
                            class="px-2 py-0.5 rounded-full text-xs font-bold font-nums {getRankTagStyle(
                                currentRun.rank,
                            )}"
                        >
                            #{currentRun.rank}/{currentRun.totalCount}
                        </span>
                    {/if}
                    <span
                        class="text-sm font-medium text-gray-600 dark:text-gray-400"
                    >
                        {$t("profile.clear_time_label")}
                        <span
                            class="font-bold font-nums text-base text-gray-900 dark:text-white ml-1"
                        >
                            {formatDuration(currentRun.clearTimeSec, $t)}
                        </span>
                    </span>
                </div>
            </div>

            <div class="mb-4">
                <h5
                    class="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-black mb-2.5"
                >
                    {$t("leaderboard.team")}
                </h5>
                <div
                    class="flex flex-nowrap items-center justify-center gap-1.5 sm:gap-3 max-w-max mx-auto"
                >
                    {#each teamChars as char}
                        <MiniOperatorCard {char} {getOperatorData} />
                    {/each}
                </div>
            </div>

            {#if currentRun.videoUrl}
                <div
                    class="pt-4 border-t border-gray-200 dark:border-white/10 flex flex-col gap-2.5"
                >
                    <div class="flex items-center justify-between gap-2">
                        <span
                            class="text-xs font-bold text-gray-600 dark:text-gray-300 flex items-center gap-1.5"
                        >
                            <Icon
                                name="youtube"
                                class="w-4 h-4 text-red-500 fill-current"
                            />
                            {$t("contractVideo.video_title")}
                        </span>
                        {#if isOwner}
                            <div class="flex items-center gap-2">
                                <Button
                                    variant="roundSmall"
                                    color="gray"
                                    onClick={handleChangeVideo}
                                    className="!h-7 !px-3 text-xs"
                                >
                                    {$t("contractVideo.video_change")}
                                </Button>
                                <Button
                                    variant="roundSmall"
                                    color="red"
                                    onClick={() => (showDeleteModal = true)}
                                    className="!h-7 !px-3 text-xs"
                                >
                                    {$t("settings.account.delete")}
                                </Button>
                            </div>
                        {/if}
                    </div>
                    {#if embedUrl}
                        <div
                            class="relative w-full aspect-video rounded-xl overflow-hidden bg-black shadow-md"
                        >
                            <iframe
                                src={embedUrl}
                                title="YouTube video player"
                                frameborder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                allowfullscreen
                                class="w-full h-full"
                            ></iframe>
                        </div>
                    {/if}
                </div>
            {:else if isOwner}
                <div
                    class="pt-4 border-t border-gray-200 dark:border-white/10 flex justify-end"
                >
                    <Button
                        variant="roundSmall"
                        color="gray"
                        onClick={handleChangeVideo}
                        className="!h-8 !px-3 text-xs font-bold"
                    >
                        <div class="flex items-center gap-1.5">
                            <Icon
                                name="youtube"
                                class="w-3.5 h-3.5 text-red-600 fill-current"
                            />
                            <span>{$t("contractVideo.add_video_btn")}</span>
                        </div>
                    </Button>
                </div>
            {/if}
        </div>
    {/if}
</Modal>

<ConfirmationModal
    isOpen={showDeleteModal}
    title={$t("settings.account.delete")}
    message={$t("contractVideo.delete_confirm")}
    confirmText={$t("settings.account.delete")}
    cancelText={$t("settings.account.cancel")}
    on:confirm={handleConfirmDelete}
    on:cancel={() => (showDeleteModal = false)}
/>
