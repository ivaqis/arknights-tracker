<script>
    import { createEventDispatcher } from "svelte";
    import { scale } from "svelte/transition";
    import { t } from "$lib/i18n";
    import { user } from "$lib/stores/cloudStore.js";
    import { addNotification } from "$lib/stores/notifications.js";
    import { attachMonumentVideo, attachWarEchoesVideo } from "$lib/api.js";
    import { isValidYouTubeUrl } from "$lib/utils/youtubeUtils.js";
    import { formatDuration } from "$lib/utils/timeUtils";

    import Icon from "$lib/components/Icon.svelte";
    import Button from "$lib/components/Button.svelte";
    import Select from "$lib/components/Select.svelte";
    import Modal from "$lib/components/modals/Modal.svelte";

    export let isOpen = false;
    export let mode = "monument"; // "monument" | "echoesOfWar"
    export let runGroups = [];
    export let defaultGroupKey = "";
    export let iconVariant = "";
    export let initialRunId = null;

    const dispatch = createEventDispatcher();

    let step = 1;
    let selectedGroupKey = "";
    let selectedRun = null;
    let inputVideoUrl = "";
    let errorMessage = "";
    let isSubmitting = false;
    let copied = false;
    let copyTimeout = null;
    let wasOpen = false;

    $: flatRuns = runGroups.flatMap((g) =>
        g.sections ? g.sections.flatMap((s) => s.runs || []) : g.runs || [],
    );

    $: groupSelectOptions = runGroups.map((g) => ({
        value: g.groupKey,
        label: g.groupLabel,
        iconId: g.iconId || undefined,
        subLabel: g.subLabel || undefined,
    }));

    $: activeGroup =
        runGroups.find((g) => g.groupKey === selectedGroupKey) ||
        runGroups[0] ||
        null;

    $: if (isOpen && !wasOpen) {
        wasOpen = true;
        errorMessage = "";
        copied = false;
        if (
            defaultGroupKey &&
            runGroups.some((g) => g.groupKey === defaultGroupKey)
        ) {
            selectedGroupKey = defaultGroupKey;
        } else {
            selectedGroupKey = runGroups[0]?.groupKey || "";
        }
        if (initialRunId) {
            const found = flatRuns.find((r) => r.id === initialRunId) || null;
            selectedRun = found;
            step = found ? 2 : 1;
            inputVideoUrl = found?.videoUrl || "";
        } else {
            selectedRun = null;
            step = 1;
            inputVideoUrl = "";
        }
    } else if (!isOpen && wasOpen) {
        wasOpen = false;
    }

    $: hashtag = selectedRun?.videoCode
        ? `#goyfield-${selectedRun.videoCode}`
        : "";

    function formatClearTimeMinSec(seconds) {
        const sec = Number(seconds);
        if (!sec || isNaN(sec)) return $t("leaderboard.sec", { time: 0 });
        const m = Math.floor(sec / 60);
        const s = Math.round(sec % 60);
        if (m > 0 && s > 0) {
            return $t("leaderboard.min_sec", { m, s });
        }
        if (m > 0) {
            return $t("leaderboard.min", { m });
        }
        return $t("leaderboard.sec", { time: s });
    }

    function selectRun(run) {
        selectedRun = run;
        inputVideoUrl = run.videoUrl || "";
        errorMessage = "";
        copied = false;
        step = 2;
    }

    function goBackToStep1() {
        step = 1;
        errorMessage = "";
    }

    async function copyHashtag() {
        if (!hashtag) return;
        try {
            await navigator.clipboard.writeText(hashtag);
            copied = true;
            if (copyTimeout) clearTimeout(copyTimeout);
            copyTimeout = setTimeout(() => {
                copied = false;
            }, 2000);
        } catch {}
    }

    async function handleAttachVideo() {
        if (!selectedRun) return;
        errorMessage = "";
        const trimmedUrl = inputVideoUrl.trim();
        if (!isValidYouTubeUrl(trimmedUrl)) {
            errorMessage = $t("contractVideo.error_invalid_url");
            return;
        }

        if (!$user) return;

        isSubmitting = true;
        try {
            const token = await $user.getIdToken();
            const attachFn =
                mode === "echoesOfWar"
                    ? attachWarEchoesVideo
                    : attachMonumentVideo;
            const res = await attachFn(token, selectedRun.id, trimmedUrl);
            addNotification("success", $t("contractVideo.success_added"));
            dispatch("success", {
                recordId: selectedRun.id,
                videoUrl: res.videoUrl,
            });
            closeModal();
        } catch (e) {
            const msg = e.message || "";
            if (msg.includes("INVALID_YOUTUBE_URL")) {
                errorMessage = $t("contractVideo.error_invalid_url");
            } else if (msg.includes("VIDEO_NOT_FOUND")) {
                errorMessage = $t("contractVideo.error_video_not_found");
            } else if (msg.includes("TAG_NOT_FOUND")) {
                errorMessage = $t("contractVideo.error_tag_not_found");
            } else if (msg.includes("VIDEO_TOO_SHORT")) {
                errorMessage = $t("contractVideo.error_video_too_short");
            } else if (msg.includes("VIDEO_TOO_LONG")) {
                errorMessage = $t("contractVideo.error_video_too_long");
            } else if (msg.includes("YOUTUBE_API_KEY_MISSING")) {
                errorMessage = $t("contractVideo.error_api_key_missing");
            } else {
                errorMessage = $t("contractVideo.error_generic");
            }
        } finally {
            isSubmitting = false;
        }
    }

    function closeModal() {
        dispatch("close");
    }

    function getBadgeClasses(color) {
        if (color === "red")
            return "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30";
        if (color === "yellow")
            return "bg-amber-500/15 text-amber-700 dark:text-[#FFE145] border-amber-500/30";
        if (color === "blue")
            return "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30";
        return "bg-gray-200/80 dark:bg-white/10 text-gray-700 dark:text-gray-300 border-gray-300/60 dark:border-white/10";
    }
</script>

<Modal {isOpen} overflowVisible={true} on:close={closeModal}>
    <div
        class="relative bg-white dark:bg-[#383838] border border-gray-200 dark:border-[#444444] rounded-2xl p-6 sm:p-8 w-full max-w-lg shadow-2xl cursor-auto max-h-[90vh] flex flex-col"
        transition:scale={{ duration: 200, start: 0.95 }}
    >
        <button
            type="button"
            on:click={closeModal}
            class="absolute top-4 right-4 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors cursor-pointer"
        >
            <Icon name="close" class="w-6 h-6" />
        </button>

        <div class="flex items-center gap-2 mb-4 pr-8">
            <Icon
                name="youtube"
                class="w-6 h-6 text-red-500 fill-current shrink-0"
            />
            <h3
                class="text-xl font-bold font-sdk dark:text-[#FDFDFD] text-[#21272C] select-text"
            >
                {step === 1
                    ? $t("contractVideo.select_run_title")
                    : $t("contractVideo.rules_title")}
            </h3>
            {#if !initialRunId}
                <span
                    class="ml-auto text-xs font-bold font-nums px-2 py-0.5 rounded-full bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-300 shrink-0"
                >
                    {step} / 2
                </span>
            {/if}
        </div>

        {#if step === 1}
            {#if runGroups.length === 0}
                <div class="text-center py-10 text-gray-400 italic text-sm">
                    {$t("contractVideo.select_run_empty")}
                </div>
            {:else}
                <div class="mb-4 relative z-20">
                    <Select
                        options={groupSelectOptions}
                        bind:value={selectedGroupKey}
                        iconVariant={iconVariant || undefined}
                        className="w-full"
                        variant="gray"
                    />
                </div>

                <div
                    class="flex-1 overflow-y-auto px-1 pb-1 flex flex-col gap-4 max-h-[55vh]"
                >
                    {#if activeGroup?.sections?.length}
                        {#each activeGroup.sections as section (section.sectionKey)}
                            <div class="flex flex-col gap-1.5">
                                <span
                                    class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 font-sdk"
                                >
                                    {section.sectionLabel}
                                </span>
                                <div class="flex flex-col gap-1.5">
                                    {#each section.runs as run (run.id)}
                                        <button
                                            type="button"
                                            on:click={() => selectRun(run)}
                                            class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer bg-gray-50/80 dark:bg-[#2C2C2C] border-gray-200 dark:border-[#444444] hover:border-[#FFE145] dark:hover:border-[#FFE145] hover:bg-gray-100/80 dark:hover:bg-[#323232]"
                                        >
                                            <div
                                                class="flex items-center gap-2 min-w-0"
                                            >
                                                <span
                                                    class="font-bold text-sm text-gray-900 dark:text-white truncate"
                                                >
                                                    {run.title}
                                                </span>
                                                {#if run.badge}
                                                    <span
                                                        class="text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 {getBadgeClasses(
                                                            run.badgeColor,
                                                        )}"
                                                    >
                                                        {run.badge}
                                                    </span>
                                                {/if}
                                            </div>
                                            <div
                                                class="flex items-center gap-2.5 shrink-0"
                                            >
                                                {#if run.videoUrl}
                                                    <Icon
                                                        name="youtube"
                                                        class="w-4 h-4 text-red-500 fill-current shrink-0"
                                                    />
                                                {/if}
                                                <span
                                                    class="font-bold font-nums text-xs sm:text-sm text-[#d9a009] dark:text-[#FFE145]"
                                                >
                                                    {formatDuration(
                                                        run.clearTimeSec,
                                                        $t,
                                                    )}
                                                </span>
                                            </div>
                                        </button>
                                    {/each}
                                </div>
                            </div>
                        {/each}
                    {:else if activeGroup?.runs?.length}
                        <div class="flex flex-col gap-1.5">
                            {#each activeGroup.runs as run (run.id)}
                                <button
                                    type="button"
                                    on:click={() => selectRun(run)}
                                    class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer bg-gray-50/80 dark:bg-[#2C2C2C] border-gray-200 dark:border-[#444444] hover:border-[#FFE145] dark:hover:border-[#FFE145] hover:bg-gray-100/80 dark:hover:bg-[#323232]"
                                >
                                    <div
                                        class="flex items-center gap-2 min-w-0"
                                    >
                                        <span
                                            class="font-bold text-sm text-gray-900 dark:text-white truncate"
                                        >
                                            {run.title}
                                        </span>
                                        {#if run.badge}
                                            <span
                                                class="text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 {getBadgeClasses(
                                                    run.badgeColor,
                                                )}"
                                            >
                                                {run.badge}
                                            </span>
                                        {/if}
                                    </div>
                                    <div
                                        class="flex items-center gap-2.5 shrink-0"
                                    >
                                        {#if run.videoUrl}
                                            <Icon
                                                name="youtube"
                                                class="w-4 h-4 text-red-500 fill-current shrink-0"
                                            />
                                        {/if}
                                        <span
                                            class="font-bold font-nums text-xs sm:text-sm text-[#d9a009] dark:text-[#FFE145]"
                                        >
                                            {formatDuration(
                                                run.clearTimeSec,
                                                $t,
                                            )}
                                        </span>
                                    </div>
                                </button>
                            {/each}
                        </div>
                    {/if}
                </div>
            {/if}

            <div
                class="flex items-center justify-end gap-3 mt-5 pt-4 border-t border-gray-200 dark:border-white/10"
            >
                <Button
                    variant="round"
                    color="gray"
                    onClick={closeModal}
                    className="!h-10 !px-5 text-xs sm:text-sm font-bold"
                >
                    {$t("settings.account.cancel")}
                </Button>
            </div>
        {:else if selectedRun}
            <div
                class="flex-1 overflow-y-auto px-1 pb-1 flex flex-col gap-4 text-sm text-gray-600 dark:text-gray-300"
            >
                <div
                    class="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-[#2C2C2C] border border-gray-200 dark:border-[#444444]"
                >
                    <div class="flex items-center gap-2 min-w-0">
                        <span
                            class="font-bold text-sm text-gray-900 dark:text-white truncate"
                        >
                            {selectedRun.title}
                        </span>
                        {#if selectedRun.badge}
                            <span
                                class="text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 {getBadgeClasses(
                                    selectedRun.badgeColor,
                                )}"
                            >
                                {selectedRun.badge}
                            </span>
                        {/if}
                    </div>
                    <span
                        class="font-bold font-nums text-xs sm:text-sm text-[#d9a009] dark:text-[#FFE145] shrink-0"
                    >
                        {formatDuration(selectedRun.clearTimeSec, $t)}
                    </span>
                </div>

                <ul class="list-disc pl-5 flex flex-col gap-2 leading-relaxed">
                    <li>
                        {$t("contractVideo.rule_match_record")}
                    </li>
                    <li>
                        {$t("contractVideo.rule_min_duration")}
                        {formatClearTimeMinSec(selectedRun.clearTimeSec)}
                    </li>
                    <li>
                        {$t("contractVideo.rule_max_duration", {
                            time: formatClearTimeMinSec(
                                Number(selectedRun.clearTimeSec || 0) + 120,
                            ),
                        })}
                    </li>
                    <li>
                        {$t("contractVideo.rule_privacy")}
                    </li>
                    <li>
                        {$t("contractVideo.rule_hashtag")}
                    </li>
                </ul>

                {#if hashtag}
                    <div
                        class="flex items-center justify-between gap-3 bg-gray-100 dark:bg-[#2C2C2C] border border-gray-200 dark:border-[#444444] rounded-xl px-4 py-2.5"
                    >
                        <span
                            class="font-mono font-bold text-sm text-[#d9a009] dark:text-[#FFE145] select-all"
                        >
                            {hashtag}
                        </span>
                        <button
                            type="button"
                            on:click={copyHashtag}
                            class="p-0.5 rounded-md bg-white dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-gray-600 dark:text-white transition-colors flex items-center gap-2 px-3 text-sm font-bold border border-gray-200 dark:border-transparent shadow-sm dark:shadow-none cursor-pointer"
                        >
                            {#if copied}
                                <Icon
                                    name="success"
                                    class="w-3.5 h-3.5 text-yellow-400"
                                />
                            {:else}
                                <Icon name="copy" class="w-4 h-4" />
                            {/if}
                            <span>{$t("common.copy")}</span>
                        </button>
                    </div>
                {/if}

                <div
                    class="flex items-start gap-2.5 p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-800 dark:text-yellow-300 text-xs leading-relaxed"
                >
                    <Icon
                        name="warning"
                        class="w-4 h-4 shrink-0 text-yellow-600 dark:text-yellow-400 mt-0.5"
                    />
                    <span>{$t("contractVideo.warning_resync")}</span>
                </div>

                <div class="flex flex-col gap-1.5 mt-1">
                    <label
                        for="dungeon-yt-url-input"
                        class="text-xs font-bold text-gray-700 dark:text-gray-300 font-sdk select-text"
                    >
                        {$t("contractVideo.url_label")}
                    </label>
                    <input
                        id="dungeon-yt-url-input"
                        type="text"
                        bind:value={inputVideoUrl}
                        placeholder={$t("contractVideo.url_placeholder")}
                        class="w-full px-4 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-[#2C2C2C] border border-gray-300 dark:border-[#555] text-gray-900 dark:text-[#FDFDFD] focus:outline-none focus:ring-2 focus:ring-[#FFE145] transition-all font-sans"
                        on:keydown={(e) =>
                            e.key === "Enter" &&
                            !isSubmitting &&
                            inputVideoUrl.trim() &&
                            handleAttachVideo()}
                    />
                    {#if errorMessage}
                        <span class="text-xs text-red-500 font-medium">
                            {errorMessage}
                        </span>
                    {/if}
                </div>
            </div>

            <div
                class="flex items-center justify-between gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-white/10"
            >
                <div>
                    {#if !initialRunId}
                        <Button
                            variant="round"
                            color="gray"
                            onClick={goBackToStep1}
                            disabled={isSubmitting}
                            className="!h-10 !px-4 text-xs sm:text-sm font-bold"
                        >
                            ← {$t("home.go_back")}
                        </Button>
                    {/if}
                </div>
                <div class="flex items-center gap-3">
                    <Button
                        variant="round"
                        color="gray"
                        onClick={closeModal}
                        className="!h-10 !px-5 text-xs sm:text-sm font-bold"
                    >
                        {$t("settings.account.cancel")}
                    </Button>
                    <Button
                        variant="round"
                        color="yellow"
                        onClick={handleAttachVideo}
                        disabled={isSubmitting || !inputVideoUrl.trim()}
                        className="!h-10 !px-5 text-xs sm:text-sm font-bold"
                    >
                        {isSubmitting
                            ? $t("contractVideo.saving")
                            : $t("settings.account.save")}
                    </Button>
                </div>
            </div>
        {/if}
    </div>
</Modal>
