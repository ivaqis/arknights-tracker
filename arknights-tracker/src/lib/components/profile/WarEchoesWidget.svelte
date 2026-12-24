<script lang="ts">
    import { createEventDispatcher, onMount } from "svelte";
    import { t } from "$lib/i18n";
    import { currentUiLocale } from "$lib/stores/locale";
    import { isEventStarted, formatDateRange } from "$lib/utils/dateUtils";
    import Icon from "$lib/components/Icon.svelte";
    import Button from "$lib/components/Button.svelte";
    import Select from "$lib/components/Select.svelte";
    import DungeonRunCard from "$lib/components/profile/DungeonRunCard.svelte";
    import DungeonVideoModal from "$lib/components/modals/DungeonVideoModal.svelte";
    import DungeonRunDetailsModal from "$lib/components/modals/DungeonRunDetailsModal.svelte";
    import { warEchoesSeasons } from "$lib/data/warEchoes";

    export let activeAccount: any = null;
    export let hasBackground = false;
    export let isOwner = false;

    const dispatch = createEventDispatcher();
    const now = new Date();

    $: serverId = activeAccount?.serverId || activeAccount?.info?.base?.serverId || 'all';
    $: visibleWarEchoesSeasons = warEchoesSeasons.filter((s: any) => isEventStarted(s, serverId, now));

    let selectedWarEchoesSeason = warEchoesSeasons[0]?.id || "";
    let mounted = false;

    let isVideoModalOpen = false;
    let videoModalInitialRunId: any = null;
    let detailsModalOpen = false;
    let detailsModalTitle = "";
    let detailsModalVariants: any[] = [];

    onMount(() => {
        const savedSeason = localStorage.getItem("profile_warechoes_season");
        if (savedSeason) {
            selectedWarEchoesSeason = savedSeason;
        }
        mounted = true;
    });

    $: if (visibleWarEchoesSeasons.length > 0 && (!selectedWarEchoesSeason || !visibleWarEchoesSeasons.some((s: any) => s.id === selectedWarEchoesSeason))) {
        selectedWarEchoesSeason = visibleWarEchoesSeasons[0].id;
    }

    function handleSeasonChange(val: string) {
        selectedWarEchoesSeason = val;
        if (typeof localStorage !== "undefined") {
            localStorage.setItem("profile_warechoes_season", val);
        }
    }

    $: if (mounted && selectedWarEchoesSeason && typeof localStorage !== "undefined") {
        localStorage.setItem("profile_warechoes_season", selectedWarEchoesSeason);
    }

    $: warEchoesSeasonOptions = visibleWarEchoesSeasons.map((season: any) => ({
        value: season.id,
        label: $t(`warEchoesSeasons.${season.id}`),
        subLabel: formatDateRange(season?.startTime, season?.endTime, $currentUiLocale)
    }));

    $: currentSeason = visibleWarEchoesSeasons.find((s: any) => s.id === selectedWarEchoesSeason) || visibleWarEchoesSeasons[0];

    $: userRuns = activeAccount?.info?.warEchoes || activeAccount?.warEchoes || [];
    $: accountChars = activeAccount?.info?.chars || activeAccount?.chars || [];

    function findWarEchoesRunInSeason(runs: any[], seasonId: any, dungeonId: any, difficulty: any, weekId: any) {
        const fullGroupId = `s${seasonId}_w${weekId}`;
        return runs.find((r: any) =>
            (r.dungeonId === dungeonId || (r.difficulty === difficulty && r.dungeonId && r.dungeonId.startsWith(dungeonId.replace(/(_s|_ex)$/, '')))) &&
            (!r.groupId || r.groupId === fullGroupId || r.groupId === weekId)
        );
    }

    function findWarEchoesRun(dungeonId: any, difficulty: any, weekId: any) {
        return findWarEchoesRunInSeason(userRuns, selectedWarEchoesSeason, dungeonId, difficulty, weekId);
    }

    function getWarEchoesStars(normalRun: any, hardRun: any, brutalRun: any) {
        if (brutalRun) {
            return ['yellow', 'yellow', 'yellow'];
        }
        if (hardRun) {
            return ['white', 'white', 'empty'];
        }
        if (normalRun) {
            return ['white', 'empty', 'empty'];
        }
        return ['empty', 'empty', 'empty'];
    }

    function cleanStageName(name: string) {
        if (!name) return "";
        return name.replace(/[:—\-\u00a0·]+\s*(Normal|Hard|Brutal|обычная|сложная|жестокая|обычный|сложный|жестокий|普通|困难|残酷|困難|殘酷).*$/i, '').trim();
    }

    $: selectableRunGroups = (() => {
        const translate = $t;
        const uiLoc = $currentUiLocale;
        const groups: any[] = [];
        for (const season of visibleWarEchoesSeasons) {
            const seasonLabel = translate(`warEchoesSeasons.${season.id}`);
            const sections: any[] = [];
            for (const week of (season.weeks || [])) {
                const cycleLabel = translate(`warEchoesCycles.${season.id}_${week.id}`);
                const runs: any[] = [];
                for (const stage of (week.stages || [])) {
                    const stageTitle = cleanStageName(translate(`warEchoesStages.${stage.id}`));
                    const brutalRun = findWarEchoesRunInSeason(userRuns, season.id, stage.brutalId, 'brutal', week.id);
                    const hardRun = findWarEchoesRunInSeason(userRuns, season.id, stage.hardId, 'hard', week.id);
                    const normalRun = findWarEchoesRunInSeason(userRuns, season.id, stage.id, 'normal', week.id);

                    if (brutalRun) {
                        runs.push({
                            id: brutalRun.id,
                            title: stageTitle,
                            badge: translate("warEchoesDiff.brutal"),
                            badgeColor: "yellow",
                            clearTimeSec: brutalRun.clearTimeSec,
                            videoUrl: brutalRun.videoUrl || null,
                            videoCode: brutalRun.videoCode || null
                        });
                    }
                    if (hardRun) {
                        runs.push({
                            id: hardRun.id,
                            title: stageTitle,
                            badge: translate("warEchoesDiff.hard"),
                            badgeColor: "blue",
                            clearTimeSec: hardRun.clearTimeSec,
                            videoUrl: hardRun.videoUrl || null,
                            videoCode: hardRun.videoCode || null
                        });
                    }
                    if (normalRun) {
                        runs.push({
                            id: normalRun.id,
                            title: stageTitle,
                            badge: translate("warEchoesDiff.normal"),
                            badgeColor: "gray",
                            clearTimeSec: normalRun.clearTimeSec,
                            videoUrl: normalRun.videoUrl || null,
                            videoCode: normalRun.videoCode || null
                        });
                    }
                }
                if (runs.length > 0) {
                    sections.push({
                        sectionKey: `${season.id}_${week.id}`,
                        sectionLabel: cycleLabel,
                        runs
                    });
                }
            }
            if (sections.length > 0) {
                groups.push({
                    groupKey: season.id,
                    groupLabel: seasonLabel,
                    subLabel: formatDateRange(season?.startTime, season?.endTime, uiLoc),
                    sections
                });
            }
        }
        return groups;
    })();

    function openAddVideoModal(recordId = null) {
        videoModalInitialRunId = recordId;
        isVideoModalOpen = true;
    }

    function openStageDetails(week: any, stage: any, normalRun: any, hardRun: any, brutalRun: any) {
        const variants = [];
        if (brutalRun) {
            variants.push({
                id: brutalRun.id,
                label: $t("warEchoesDiff.brutal"),
                run: brutalRun,
                leaderboardUrl: `/leaderboard?event=echoesOfWar&season=${selectedWarEchoesSeason}&cycle=${week.id}&stage=${stage.id}&diff=brutal`
            });
        }
        if (hardRun) {
            variants.push({
                id: hardRun.id,
                label: $t("warEchoesDiff.hard"),
                run: hardRun,
                leaderboardUrl: `/leaderboard?event=echoesOfWar&season=${selectedWarEchoesSeason}&cycle=${week.id}&stage=${stage.id}&diff=hard`
            });
        }
        if (normalRun) {
            variants.push({
                id: normalRun.id,
                label: $t("warEchoesDiff.normal"),
                run: normalRun,
                leaderboardUrl: `/leaderboard?event=echoesOfWar&season=${selectedWarEchoesSeason}&cycle=${week.id}&stage=${stage.id}&diff=normal`
            });
        }
        if (!variants.some(v => v.run?.videoUrl)) return;
        detailsModalTitle = cleanStageName($t(`warEchoesStages.${stage.id}`));
        detailsModalVariants = variants;
        detailsModalOpen = true;
    }

    function applyVideoUpdate(recordId: any, videoUrl: string | null) {
        const list = activeAccount?.info?.warEchoes || activeAccount?.warEchoes;
        if (Array.isArray(list)) {
            const target = list.find(r => r.id === recordId);
            if (target) target.videoUrl = videoUrl;
            userRuns = [...list];
        }
        detailsModalVariants = detailsModalVariants.map(v =>
            v.run?.id === recordId ? { ...v, run: { ...v.run, videoUrl } } : v
        );
        dispatch("videoUpdated", { recordId, videoUrl });
    }
</script>

<div class="{!hasBackground ? 'bg-surface border border-line' : 'bg-white/15 border dark:bg-[#383838]/5 dark:border-[#444444]/20 border-white/20'} rounded-2xl p-5 flex flex-col w-full backdrop-blur-[6px] shadow-sm min-w-0">
    <div class="flex items-center justify-between gap-3">
        <h2 class="text-2xl font-bold text-primary font-sdk">
            {$t("leaderboard.echoesOfWar")}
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

    <div class="mt-4 mb-4 w-full sm:w-64">
        <Select
            options={warEchoesSeasonOptions}
            bind:value={selectedWarEchoesSeason}
            on:change={(e) => handleSeasonChange(e.detail)}
            className="w-full"
            variant="gray"
        />
    </div>

    <div class="flex flex-col gap-6">
        {#if currentSeason?.weeks?.length}
            {#each currentSeason.weeks as week}
                <div class="flex flex-col gap-2.5">
                    <span class="text-xs sm:text-sm font-bold text-secondary font-sdk">
                        {$t(`warEchoesCycles.${selectedWarEchoesSeason}_${week.id}`)}
                    </span>

                    <div class="flex flex-col gap-2.5">
                        {#each (week.stages || []) as stage, i}
                            {@const normalRun = findWarEchoesRun(stage.id, 'normal', week.id)}
                            {@const hardRun = findWarEchoesRun(stage.hardId, 'hard', week.id)}
                            {@const brutalRun = findWarEchoesRun(stage.brutalId, 'brutal', week.id)}
                            {@const stars = getWarEchoesStars(normalRun, hardRun, brutalRun)}
                            {@const bestRun = brutalRun || hardRun || normalRun}
                            {@const runDiff = brutalRun ? 'brutal' : (hardRun ? 'hard' : (normalRun ? 'normal' : 'brutal'))}
                            {@const stageHasVideo = !!(brutalRun?.videoUrl || hardRun?.videoUrl || normalRun?.videoUrl)}
                            <DungeonRunCard
                                index={i + 1}
                                title={cleanStageName($t(`warEchoesStages.${stage.id}`))}
                                run={bestRun}
                                {stars}
                                {hasBackground}
                                hasVideo={stageHasVideo}
                                leaderboardUrl={`/leaderboard?event=echoesOfWar&season=${selectedWarEchoesSeason}&cycle=${week.id}&stage=${stage.id}&diff=${runDiff}`}
                                onClick={() => openStageDetails(week, stage, normalRun, hardRun, brutalRun)}
                            />
                        {/each}
                    </div>
                </div>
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
    mode="echoesOfWar"
    runGroups={selectableRunGroups}
    defaultGroupKey={selectedWarEchoesSeason}
    initialRunId={videoModalInitialRunId}
    on:close={() => (isVideoModalOpen = false)}
    on:success={(e) => applyVideoUpdate(e.detail.recordId, e.detail.videoUrl)}
/>

<DungeonRunDetailsModal
    isOpen={detailsModalOpen}
    mode="echoesOfWar"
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
