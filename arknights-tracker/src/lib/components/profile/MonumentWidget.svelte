<script lang="ts">
    import { createEventDispatcher, onMount } from "svelte";
    import { t } from "$lib/i18n";
    import Icon from "$lib/components/Icon.svelte";
    import Button from "$lib/components/Button.svelte";
    import Select from "$lib/components/Select.svelte";
    import DungeonRunCard from "$lib/components/profile/DungeonRunCard.svelte";
    import DungeonVideoModal from "$lib/components/modals/DungeonVideoModal.svelte";
    import DungeonRunDetailsModal from "$lib/components/modals/DungeonRunDetailsModal.svelte";
    import { monumentGroups } from "$lib/data/monuments";
    import { isEventStarted } from "$lib/utils/dateUtils";

    export let activeAccount: any = null;
    export let hasBackground = false;
    export let isOwner = false;

    const dispatch = createEventDispatcher();
    const now = new Date();

    $: serverId = activeAccount?.serverId || activeAccount?.info?.base?.serverId || 'all';
    $: visibleMonumentGroups = monumentGroups.filter((g: any) => isEventStarted(g, serverId, now));

    let selectedMonumentGroup = monumentGroups[0]?.id || "";
    let isAgony = false;
    let mounted = false;

    let isVideoModalOpen = false;
    let videoModalInitialRunId: any = null;
    let detailsModalOpen = false;
    let detailsModalTitle = "";
    let detailsModalVariants: any[] = [];

    onMount(() => {
        const savedGroup = localStorage.getItem("profile_monument_group");
        if (savedGroup) selectedMonumentGroup = savedGroup;
        const savedAgony = localStorage.getItem("profile_monument_is_agony");
        if (savedAgony !== null) isAgony = savedAgony === "true";
        mounted = true;
    });

    $: if (visibleMonumentGroups.length > 0 && (!selectedMonumentGroup || !visibleMonumentGroups.some(g => g.id === selectedMonumentGroup))) {
        selectedMonumentGroup = visibleMonumentGroups[0].id;
    }

    function toggleAgony() {
        isAgony = !isAgony;
        if (typeof localStorage !== "undefined") {
            localStorage.setItem("profile_monument_is_agony", isAgony.toString());
        }
    }

    function handleGroupChange(val: string) {
        selectedMonumentGroup = val;
        if (typeof localStorage !== "undefined") {
            localStorage.setItem("profile_monument_group", val);
        }
    }

    $: if (mounted && selectedMonumentGroup && typeof localStorage !== "undefined") {
        localStorage.setItem("profile_monument_group", selectedMonumentGroup);
    }

    $: monumentGroupOptions = visibleMonumentGroups.map(group => ({
        value: group.id,
        label: $t(`monument.${group.id}`),
        iconId: group.id
    }));

    $: currentGroup = visibleMonumentGroups.find(g => g.id === selectedMonumentGroup) || visibleMonumentGroups[0] || monumentGroups[0];
    $: isStageLadder = currentGroup?.seriesType === 'stage_ladder';
    $: visibleStages = (currentGroup?.stages || []).filter((s: any) => isEventStarted(s, serverId, now));

    $: userRuns = activeAccount?.info?.monument || activeAccount?.monument || [];
    $: accountChars = activeAccount?.info?.chars || activeAccount?.chars || [];

    $: selectableRunGroups = (() => {
        const translate = $t;
        const groups: any[] = [];
        for (const group of visibleMonumentGroups) {
            const ladder = group.seriesType === 'stage_ladder';
            const runs: any[] = [];
            for (const stage of (group.stages || [])) {
                const stageTitle = translate(`monumentStages.${stage.id}`);
                if (ladder) {
                    const r = userRuns.find((x: any) => x.dungeonId === stage.id);
                    if (r) {
                        runs.push({
                            id: r.id,
                            title: stageTitle,
                            clearTimeSec: r.clearTimeSec,
                            videoUrl: r.videoUrl || null,
                            videoCode: r.videoCode || null
                        });
                    }
                } else {
                    const hardTarget = stage.hardId || `${stage.id}_s`;
                    const hardRun = userRuns.find((x: any) => x.dungeonId === hardTarget || (x.isHard === true && (x.dungeonId === stage.id || x.dungeonId === stage.hardId)));
                    if (hardRun) {
                        runs.push({
                            id: hardRun.id,
                            title: stageTitle,
                            badge: translate("leaderboard.agony"),
                            badgeColor: "red",
                            clearTimeSec: hardRun.clearTimeSec,
                            videoUrl: hardRun.videoUrl || null,
                            videoCode: hardRun.videoCode || null
                        });
                    }
                    const normalRun = userRuns.find((x: any) => x.dungeonId === stage.id || (x.isHard === false && (x.dungeonId === stage.id || x.dungeonId === stage.hardId)));
                    if (normalRun) {
                        runs.push({
                            id: normalRun.id,
                            title: stageTitle,
                            clearTimeSec: normalRun.clearTimeSec,
                            videoUrl: normalRun.videoUrl || null,
                            videoCode: normalRun.videoCode || null
                        });
                    }
                }
            }
            if (runs.length > 0) {
                groups.push({
                    groupKey: group.id,
                    groupLabel: translate(`monument.${group.id}`),
                    iconId: group.id,
                    runs
                });
            }
        }
        return groups;
    })();

    function openAddVideoModal(recordId: any = null) {
        videoModalInitialRunId = recordId;
        isVideoModalOpen = true;
    }

    function openRunDetails(stage: any, run: any, leaderboardUrl: string) {
        if (!run || !run.videoUrl) return;
        const stageTitle = $t(`monumentStages.${stage.id}`);
        detailsModalTitle = (!isStageLadder && isAgony) ? `${stageTitle} (${$t("leaderboard.agony")})` : stageTitle;
        detailsModalVariants = [{
            id: run.id,
            label: stageTitle,
            run,
            leaderboardUrl
        }];
        detailsModalOpen = true;
    }

    function applyVideoUpdate(recordId: any, videoUrl: string | null) {
        const list = activeAccount?.info?.monument || activeAccount?.monument;
        if (Array.isArray(list)) {
            const target = list.find((r: any) => r.id === recordId);
            if (target) target.videoUrl = videoUrl;
            userRuns = [...list];
        }
        detailsModalVariants = detailsModalVariants.map(v =>
            v.run?.id === recordId ? { ...v, run: { ...v.run, videoUrl } } : v
        );
        dispatch("videoUpdated", { recordId, videoUrl });
    }
</script>

<div class="{!hasBackground ? 'bg-surface border border-line' : 'bg-white/15 border dark:bg-[#383838]/5 dark:border-[#444444]/20 border-white/20'} rounded-2xl p-5 flex flex-col w-full backdrop-blur-[7px] shadow-sm min-w-0">
    <div class="flex items-center justify-between gap-3">
        <h2 class="text-2xl font-bold text-primary font-sdk">
            {$t("leaderboard.monument")}
        </h2>
        {#if isOwner && selectableRunGroups.length > 0}
            <Button
                variant="roundSmall"
                color="gray"
                onClick={() => openAddVideoModal(null)}
                className="!h-8 !px-3 text-xs font-bold shrink-0"
            >
                <div class="flex items-center gap-1.5">
                    <Icon name="youtube" class="w-3.5 h-3.5 text-red-600 fill-current" />
                    <span>{$t("contractVideo.add_video_btn")}</span>
                </div>
            </Button>
        {/if}
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 mt-4 mb-4">
        <Select
            options={monumentGroupOptions}
            bind:value={selectedMonumentGroup}
            on:change={(e) => handleGroupChange(e.detail)}
            iconVariant="monument-icon"
            className="w-full sm:w-64"
            variant="gray"
        />
        {#if !isStageLadder}
            <Button
                variant="round"
                color={isAgony ? "red" : "gray"}
                onClick={toggleAgony}
                className="!h-9 !px-4 text-xs sm:text-sm font-bold shrink-0 select-none"
            >
                <div class="flex items-center gap-2">
                    <Icon name="agony" class="w-4 h-4" />
                    <span>{$t("leaderboard.agony")}</span>
                </div>
            </Button>
        {/if}
    </div>

    <div class="flex flex-col gap-2.5">
        {#if visibleStages.length}
            {#each visibleStages as stage, i}
                {@const targetId = isStageLadder ? stage.id : (isAgony ? (stage.hardId || `${stage.id}_s`) : stage.id)}
                {@const stageRun = isStageLadder
                    ? userRuns.find((r: any) => r.dungeonId === targetId)
                    : userRuns.find((r: any) => r.dungeonId === targetId || (r.isHard === isAgony && (r.dungeonId === stage.id || r.dungeonId === stage.hardId)))}
                {@const lbUrl = `/leaderboard?event=monument&group=${currentGroup.id}&stage=${stage.id}${isStageLadder ? '' : `&agony=${isAgony}`}`}
                <DungeonRunCard
                    index={i + 1}
                    title={$t(`monumentStages.${stage.id}`)}
                    run={stageRun}
                    {hasBackground}
                    leaderboardUrl={lbUrl}
                    onClick={() => openRunDetails(stage, stageRun, lbUrl)}
                />
            {/each}
        {:else}
            <div class="text-center py-8 text-gray-400 italic text-sm">
                {$t("leaderboard.no_entries")}
            </div>
        {/if}
    </div>
</div>

<DungeonVideoModal
    isOpen={isVideoModalOpen}
    mode="monument"
    runGroups={selectableRunGroups}
    defaultGroupKey={selectedMonumentGroup}
    iconVariant="monument-icon"
    initialRunId={videoModalInitialRunId}
    on:close={() => (isVideoModalOpen = false)}
    on:success={(e) => applyVideoUpdate(e.detail.recordId, e.detail.videoUrl)}
/>

<DungeonRunDetailsModal
    isOpen={detailsModalOpen}
    mode="monument"
    title={detailsModalTitle}
    variants={detailsModalVariants}
    {isOwner}
    on:close={() => (detailsModalOpen = false)}
    on:changeVideo={(e) => {
        detailsModalOpen = false;
        openAddVideoModal(e.detail.recordId);
    }}
    on:videoUpdated={(e) => applyVideoUpdate(e.detail.recordId, e.detail.videoUrl)}
/>
