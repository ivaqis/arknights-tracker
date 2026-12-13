<script>
    import { onMount, tick } from "svelte";
    import { browser } from "$app/environment";
    import { page } from "$app/stores";
    import { t } from "$lib/i18n";
    import { currentLocale } from "$lib/stores/locale";
    import { fetchLeaderboard, fetchLeaderboardRun, getAvatarUrl } from "$lib/api.js";
    import { getYouTubeEmbedUrl } from "$lib/utils/youtubeUtils.js";
    import { user } from "$lib/stores/cloudStore.js";
    import { addNotification } from "$lib/stores/notifications.js";
    import { fade, fly } from "svelte/transition";
    import { characters } from "$lib/data/characters.js";
    import { weapons } from "$lib/data/weapons.js";
    import { enemies, enemyVariantMap } from "$lib/data/enemies.js";
    import { getRarityColor, getRankColor } from "$lib/utils/colorUtils";
    import { getImagePath } from "$lib/utils/imageUtils.js";
    import { parseRichText } from "$lib/utils/richText.js";
    import { isEventStarted, formatDateRange } from "$lib/utils/dateUtils";
    import { getOperatorData, getSvelteCharId, mapProfessionToClass, mapPropertyToElement } from "$lib/utils/operatorUtils";
    import { formatDuration, formatRelativeTime as formatRelTime, getServerLabel } from "$lib/utils/timeUtils";
    import { monumentGroups } from "$lib/data/monuments.js";
    import { warEchoesSeasons } from "$lib/data/warEchoes.js";
    import { contingencyContracts } from "$lib/data/contracts.ts";

    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import Button from "$lib/components/Button.svelte";
    import ContractLevelTag from "$lib/components/profile/ContractLevelTag.svelte";
    import CrisisContract from "$lib/components/profile/ContractContainer.svelte";
    import Select from "$lib/components/Select.svelte";
    import Checkbox from "$lib/components/Checkbox.svelte";
    import Modal from "$lib/components/modals/Modal.svelte";
    import OperatorFilterModal from "$lib/components/modals/OperatorFilterModal.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import MiniOperatorCard from "$lib/components/cards/MiniOperatorCard.svelte";
    import PotentialIcon from "$lib/components/operators/PotentialIcon.svelte";

    const dungeonModules = import.meta.glob('/src/lib/locales/*/dungeons.json');
    let dungeonLocales = {};

    $: {
        const safeLang = ($currentLocale || 'en').toLowerCase().replace('-', '');
        const targetLang = safeLang.startsWith('en') ? 'en' : safeLang;
        const loader = dungeonModules[`/src/lib/locales/${targetLang}/dungeons.json`] || dungeonModules['/src/lib/locales/en/dungeons.json'];
        if (loader) {
            loader().then(mod => {
                dungeonLocales = mod.default || mod;
            });
        }
    }

    $: serverOptions = [
        { value: 'all', label: $t('leaderboard.filter_all') },
        { value: '3', label: 'Americas/Europe' },
        { value: '2', label: 'Asia' }
    ];

    let now = new Date();

    $: checkStarted = (item) => isEventStarted(item, serverFilter, now);
    $: visibleMonumentGroups = monumentGroups.filter(checkStarted);

    $: monumentGroupOptions = visibleMonumentGroups.map(g => ({
        value: g.id,
        label: $t(`monument.${g.id}`),
        iconId: g.id
    }));

    $: visibleWarEchoesSeasons = warEchoesSeasons.filter(checkStarted);

    $: warEchoesSeasonOptions = visibleWarEchoesSeasons.map(s => ({
        value: s.id,
        label: $t(`warEchoesSeasons.${s.id}`),
        subLabel: formatDateRange(s.startTime, s.endTime, $currentLocale)
    }));

    $: visibleContracts = contingencyContracts.filter(checkStarted);
    $: activeContracts = visibleContracts.length ? visibleContracts : contingencyContracts;

    let selectedContractId = (browser && typeof localStorage !== "undefined" && localStorage.getItem("leaderboard_contract_id"))
        || (contingencyContracts[0]?.id || "indie_contract001");

    $: if (activeContracts.length > 0 && (!selectedContractId || !activeContracts.some(c => c.id === selectedContractId))) {
        selectedContractId = activeContracts[0].id;
    }

    $: currentContract = activeContracts.find(c => c.id === selectedContractId) || activeContracts[0] || contingencyContracts[0];

    $: contractOptions = activeContracts.map(c => ({
        value: c.id,
        label: dungeonLocales[c.id]?.name || c.name,
        subLabel: formatDateRange(serverFilter === '2' ? (c.startTimeAsia || c.startTime) : c.startTime, serverFilter === '2' ? (c.endTimeAsia || c.endTime) : c.endTime, $currentLocale)
    }));

    $: currentContractCover = currentContract?.picPath
        ? `/images/crisisContract/cover/${currentContract.picPath}.webp`
        : null;

    let entries = [];
    let totalEntries = 0;
    let loading = true;
    let currentPage = 1;
    let pageSize = 20;
    let selectedEvent = $page.url.searchParams.get("event") || "monument";
    let selectedMonumentGroup = $page.url.searchParams.get("group") || (monumentGroups[0]?.id || "");
    let selectedStageId = (selectedEvent === "monument" ? $page.url.searchParams.get("stage") : null) || (monumentGroups[0]?.stages[0]?.id || "");
    let isAgony = $page.url.searchParams.has("agony") ? $page.url.searchParams.get("agony") === "true" : true;
    let selectedWarEchoesSeason = (selectedEvent === "echoesOfWar" ? $page.url.searchParams.get("season") : null) || (warEchoesSeasons[0]?.id) || "4";
    let selectedWarEchoesCycle = (selectedEvent === "echoesOfWar" ? $page.url.searchParams.get("cycle") : null) || "1";
    let selectedWarEchoesDifficulty = (selectedEvent === "echoesOfWar" ? $page.url.searchParams.get("diff") : null) || "brutal";
    let selectedWarEchoesStageId = (selectedEvent === "echoesOfWar" ? $page.url.searchParams.get("stage") : null) || (warEchoesSeasons[0]?.weeks?.[0]?.stages?.[0]?.id) || "indie_battletower012";
    let serverFilter = "all";
    let teamSizeFilter = null;
    let withVideoFilter = $page.url.searchParams.has("video") ? $page.url.searchParams.get("video") === "true" : false;
    let mounted = false;

    let lastHandledSearch = browser ? window.location.search : "";
    $: if (browser && $page?.url?.search && $page.url.search !== lastHandledSearch) {
        lastHandledSearch = $page.url.search;
        const p = $page.url.searchParams;
        const ev = p.get("event");
        if (ev === "monument" || ev === "echoesOfWar" || ev === "contract") {
            selectedEvent = ev;
        }
        if (selectedEvent === "echoesOfWar" || ev === "echoesOfWar") {
            const season = p.get("season");
            if (season) selectedWarEchoesSeason = season;
            const cycle = p.get("cycle");
            if (cycle) selectedWarEchoesCycle = cycle;
            const diff = p.get("diff");
            if (diff && ["normal", "hard", "brutal"].includes(diff)) selectedWarEchoesDifficulty = diff;
            const stage = p.get("stage");
            if (stage) selectedWarEchoesStageId = stage;
        } else if (selectedEvent === "monument" || ev === "monument") {
            const group = p.get("group");
            if (group) selectedMonumentGroup = group;
            const stage = p.get("stage");
            if (stage) selectedStageId = stage;
            if (p.has("agony")) {
                isAgony = p.get("agony") === "true";
            }
        } else if (selectedEvent === "contract" || ev === "contract") {
            const contract = p.get("contract") || p.get("contractId");
            if (contract) selectedContractId = contract;
        }
        if (p.has("video")) {
            withVideoFilter = p.get("video") === "true";
        }
    }

    $: totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));

    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_event", selectedEvent);
    }

    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_monument_group", selectedMonumentGroup);
    }
    $: if (mounted && typeof localStorage !== "undefined" && selectedStageId) {
        localStorage.setItem("leaderboard_stage_id", selectedStageId);
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_we_season", selectedWarEchoesSeason);
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_we_cycle", selectedWarEchoesCycle);
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_we_diff", selectedWarEchoesDifficulty);
    }
    $: if (mounted && typeof localStorage !== "undefined" && selectedWarEchoesStageId) {
        localStorage.setItem("leaderboard_we_stage", selectedWarEchoesStageId);
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_server", serverFilter);
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        if (teamSizeFilter !== null) {
            localStorage.setItem("leaderboard_team_size", String(teamSizeFilter));
        } else {
            localStorage.removeItem("leaderboard_team_size");
        }
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        if (withVideoFilter) {
            localStorage.setItem("leaderboard_with_video", "true");
        } else {
            localStorage.removeItem("leaderboard_with_video");
        }
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_page_size", String(pageSize));
    }
    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem("leaderboard_is_agony", String(isAgony));
    }

    $: if (visibleMonumentGroups.length > 0 && (!selectedMonumentGroup || !visibleMonumentGroups.some(g => g.id === selectedMonumentGroup))) {
        selectedMonumentGroup = visibleMonumentGroups[0].id;
    }

    $: currentGroup = visibleMonumentGroups.find(g => g.id === selectedMonumentGroup) || visibleMonumentGroups[0] || monumentGroups[0];
    $: isMonumentStageLadder = currentGroup?.seriesType === 'stage_ladder';
    $: effectiveIsAgony = !isMonumentStageLadder && isAgony;
    $: visibleMonumentStages = (currentGroup?.stages || []).filter(checkStarted);

    const ROMAN_DIFFICULTIES = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

    function getDifficultyRoman(level) {
        return ROMAN_DIFFICULTIES[level] || String(level || "");
    }

    function getBossTitle(translate, stageId, fallbackName = "") {
        const localized = translate(`monumentStages.${stageId}`);
        const raw = (localized && localized !== `monumentStages.${stageId}`) ? localized : fallbackName;
        return raw.replace(/[\s\u00a0]*(?:[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+|[IVX]+)$/, "").trim();
    }

    $: groupedLadderBosses = (() => {
        if (!isMonumentStageLadder) return [];
        const translate = $t;
        const groups = [];
        const map = new Map();
        for (const stage of visibleMonumentStages) {
            const key = stage.bossGroupId || stage.id.replace(/_n\d+$/, "");
            let entry = map.get(key);
            if (!entry) {
                entry = {
                    key,
                    title: getBossTitle(translate, stage.id, stage.name),
                    stages: []
                };
                map.set(key, entry);
                groups.push(entry);
            }
            entry.stages.push(stage);
        }
        return groups;
    })();

    $: currentCoverPath = currentStage?.picPath || "dung_high_difficulty_s6_01";

    $: if (visibleMonumentStages.length > 0 && !visibleMonumentStages.some(s => s.id === selectedStageId)) {
        selectedStageId = visibleMonumentStages[0]?.id || "";
    }

    $: currentStage = visibleMonumentStages.find(s => s.id === selectedStageId) || visibleMonumentStages[0] || currentGroup?.stages?.[0];

    $: if (visibleWarEchoesSeasons.length > 0 && !visibleWarEchoesSeasons.some(s => s.id === selectedWarEchoesSeason)) {
        selectedWarEchoesSeason = visibleWarEchoesSeasons[0].id;
    }

    $: currentSeason = visibleWarEchoesSeasons.find(s => s.id === selectedWarEchoesSeason) || visibleWarEchoesSeasons[0] || warEchoesSeasons[0];

    $: visibleWeeks = (currentSeason?.weeks || []).filter(checkStarted);

    $: if (visibleWeeks.length > 0 && !visibleWeeks.some(w => w.id === selectedWarEchoesCycle)) {
        selectedWarEchoesCycle = visibleWeeks[0]?.id || "1";
    }

    $: currentCycle = visibleWeeks.find(w => w.id === selectedWarEchoesCycle) || visibleWeeks[0] || currentSeason?.weeks?.[0];

    $: if (currentCycle && !currentCycle.stages.some(s => s.id === selectedWarEchoesStageId)) {
        selectedWarEchoesStageId = currentCycle.stages[0]?.id || "indie_battletower001";
    }

    $: currentWarEchoesStage = currentCycle?.stages?.find(s => s.id === selectedWarEchoesStageId) || currentCycle?.stages?.[0];

    $: currentWarEchoesCover = currentWarEchoesStage?.id
        ? `/images/warEchoes/icon_seasontower_levels_${parseInt(currentWarEchoesStage.id.match(/\d+$/)?.[0] || '1', 10)}.webp`
        : null;

    $: currentDungeonId = selectedEvent === 'monument'
        ? (effectiveIsAgony ? (currentStage?.hardId || `${selectedStageId}_s`) : selectedStageId)
        : (selectedEvent === 'contract'
            ? (currentContract?.id || selectedContractId || 'indie_contract001')
            : (selectedWarEchoesDifficulty === 'normal'
                ? (currentWarEchoesStage?.id || selectedWarEchoesStageId)
                : (selectedWarEchoesDifficulty === 'hard'
                    ? (currentWarEchoesStage?.hardId || `${selectedWarEchoesStageId}_s`)
                    : (currentWarEchoesStage?.brutalId || `${selectedWarEchoesStageId}_ex`))));

    $: currentDungeonLocale = dungeonLocales[currentDungeonId]
        || dungeonLocales[selectedEvent === 'monument' ? selectedStageId : (selectedEvent === 'contract' ? selectedContractId : selectedWarEchoesStageId)]
        || {};

    $: currentEnemies = (selectedEvent === 'monument'
        ? ((effectiveIsAgony && currentStage?.hardEnemyIds ? currentStage.hardEnemyIds : currentStage?.enemyIds) || []).map((rawId, idx) => {
            const mapping = enemyVariantMap[rawId];
            const baseId = mapping ? mapping.baseId : rawId;
            const variant = mapping ? mapping.postfix : undefined;
            const baseEnemy = enemies[baseId] || enemies[rawId] || {};
            const level = effectiveIsAgony
                ? (currentStage?.hardEnemyLevels?.[idx] || 90)
                : (currentStage?.enemyLevels?.[idx] || 60);
            return {
                id: rawId,
                baseId,
                variant,
                rarity: baseEnemy.rarity || 4,
                level,
                name: baseId
            };
        })
        : (selectedEvent === 'contract'
            ? (currentContract?.enemyIds || []).map((rawId, idx) => {
                const mapping = enemyVariantMap[rawId];
                const baseId = mapping ? mapping.baseId : rawId;
                const variant = mapping ? mapping.postfix : undefined;
                const baseEnemy = enemies[baseId] || enemies[rawId] || {};
                const level = currentContract?.enemyLevels?.[idx] || 60;
                return {
                    id: rawId,
                    baseId,
                    variant,
                    rarity: baseEnemy.rarity || 4,
                    level,
                    name: baseId
                };
            })
            : (currentWarEchoesStage?.enemyIds || []).map((rawId, idx) => {
                const mapping = enemyVariantMap[rawId];
                const baseId = mapping ? mapping.baseId : rawId;
                const variant = mapping ? mapping.postfix : undefined;
                const baseEnemy = enemies[baseId] || enemies[rawId] || {};
                let level = 60;
                if (selectedWarEchoesDifficulty === 'normal') {
                    level = currentWarEchoesStage?.enemyLevels?.[idx] || 60;
                } else if (selectedWarEchoesDifficulty === 'hard') {
                    level = currentWarEchoesStage?.hardEnemyLevels?.[idx] || 75;
                } else {
                    level = currentWarEchoesStage?.brutalEnemyLevels?.[idx] || 90;
                }
                return {
                    id: rawId,
                    baseId,
                    variant,
                    rarity: baseEnemy.rarity || 4,
                    level,
                    name: baseId
                };
            })));

    const weaponsById = Object.values(weapons || {}).reduce((acc, w) => {
        if (w && w.id) acc[w.id] = w;
        if (w && w.gameId) acc[w.gameId] = w;
        return acc;
    }, {});

    function getWeaponData(weapon) {
        if (!weapon) return null;
        const wpnId = weapon.id;
        return weaponsById[wpnId] || { name: weapon.id || "Weapon" };
    }

    function getDungeonName(id) {
        if (!id) return "";
        if (selectedEvent === 'echoesOfWar') {
            const key = `warEchoesStages.${id}`;
            const trans = $t(key);
            if (trans !== key) return trans;
            if (dungeonLocales[id]?.name) return dungeonLocales[id].name;
            return id;
        }
        const baseId = id.replace(/_s$/, "");
        for (const group of monumentGroups) {
            const stage = group.stages.find(s => s.id === baseId);
            if (stage) {
                const groupName = $t(`monument.${group.id}`);
                const stageName = $t(`monumentStages.${stage.id}`);
                return `${groupName} - ${stageName}${id.endsWith('_s') ? ` (${$t("leaderboard.agony")})` : ""}`;
            }
        }
        return id;
    }

    function toggleAgony() {
        isAgony = !isAgony;
        if (browser && typeof localStorage !== "undefined") {
            localStorage.setItem("leaderboard_is_agony", isAgony.toString());
        }
    }

    let selectedEntry = null;
    let selectedRunDetails = null;
    let runDetailsLoading = false;
    let sortField = "default";
    let sortAsc = true;

    let prevEvent = selectedEvent;
    let prevDungeon = currentDungeonId;
    let prevServer = serverFilter;
    let prevTeamSize = teamSizeFilter;

    async function selectEntry(entry) {
        if (!entry) {
            selectedEntry = null;
            selectedRunDetails = null;
            return;
        }
        selectedEntry = entry;
        selectedRunDetails = null;
        runDetailsLoading = true;
        try {
            const data = await fetchLeaderboardRun(entry.id, selectedEvent);
            if (data) {
                selectedRunDetails = data;
            }
        } catch (e) {
            console.error("Failed to load run details:", e);
        } finally {
            runDetailsLoading = false;
        }
    }

    function handleSort(field) {
        if (sortField === field) {
            if (field === "level" || field === "contractLevel") {
                if (!sortAsc) {
                    sortAsc = true;
                } else {
                    sortField = "default";
                }
            } else if (field === "time") {
                if (sortAsc) {
                    sortAsc = false;
                } else {
                    sortField = "default";
                }
            }
        } else {
            sortField = field;
            if (field === "level" || field === "contractLevel") {
                sortAsc = false;
            } else if (field === "time") {
                sortAsc = true;
            }
        }
        currentPage = 1;
        loadLeaderboard();
    }

    function setPage(newPage) {
        if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
        currentPage = newPage;
        loadLeaderboard();
    }

    function setPageSize(newSize) {
        if (pageSize === newSize) return;
        pageSize = newSize;
        currentPage = 1;
        if (browser && typeof localStorage !== "undefined") {
            localStorage.setItem("leaderboard_page_size", String(newSize));
        }
        loadLeaderboard();
    }

    function getPageNumbers(current, total) {
        if (total <= 7) {
            return Array.from({ length: total }, (_, i) => i + 1);
        }
        if (current <= 4) {
            return [1, 2, 3, 4, 5, '...', total];
        }
        if (current >= total - 3) {
            return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
        }
        return [1, '...', current - 1, current, current + 1, '...', total];
    }

    let includedChars = [];
    let excludedChars = [];
    let operatorModalOpen = false;

    function openOperatorModal() {
        operatorModalOpen = true;
    }

    function handleOperatorModalSave(e) {
        includedChars = e.detail.included || [];
        excludedChars = e.detail.excluded || [];
    }

    function removeIncludedChar(id) {
        includedChars = includedChars.filter(x => x !== id);
    }

    function removeExcludedChar(id) {
        excludedChars = excludedChars.filter(x => x !== id);
    }

    const mapCharIdsToBackend = (ids) => ids.map(id => characters[id]?.gameId || id);

    let rawCharFilters = [];
    let stageTotalRuns = 0;
    let showAllTopOperators = false;
    let prevRoomKey = '';
    $: currentRoomKey = selectedEvent === 'contract'
        ? `contract:${currentContract?.id || selectedContractId}`
        : selectedEvent === 'echoesOfWar'
            ? `echoesOfWar:${currentWarEchoesGroup}:${currentDungeonId}`
            : `${selectedEvent}:${currentDungeonId}`;
    $: if (currentRoomKey !== prevRoomKey) {
        prevRoomKey = currentRoomKey;
        showAllTopOperators = false;
    }

    $: operatorUsageList = (() => {
        if (!rawCharFilters || rawCharFilters.length === 0) return [];
        const baseTotal = stageTotalRuns > 0 ? stageTotalRuns : (rawCharFilters[0]?.count || 1);
        const list = rawCharFilters.map(item => {
            const svelteId = getSvelteCharId(item.id);
            const opData = characters[svelteId] || getOperatorData({ id: svelteId });
            const rawRate = (item.count / baseTotal) * 100;
            const percent = rawRate >= 100 ? 100 : Math.max(0.01, Number(rawRate.toFixed(2)));
            const percentLabel = percent % 1 === 0 ? `${percent}%` : `${percent.toFixed(2)}%`;
            return {
                id: svelteId,
                count: item.count,
                percent,
                percentLabel,
                opData
            };
        }).sort((a, b) => b.percent - a.percent);

        const seen = new Set(list.map(item => item.id));
        const unused = Object.values(characters)
            .filter(c => c && c.id && c.id !== "endministrator2" && !c.isForesight && !seen.has(c.id))
            .sort((a, b) => (b.rarity || 4) - (a.rarity || 4))
            .map(c => ({
                id: c.id,
                count: 0,
                percent: 0,
                percentLabel: "0%",
                opData: c
            }));

        return [...list, ...unused];
    })();

    $: topOperators = showAllTopOperators ? operatorUsageList : operatorUsageList.slice(0, 10);

    $: operatorUsageRates = operatorUsageList.reduce((acc, item) => {
        if (item.id && item.count > 0 && !acc[item.id]) {
            acc[item.id] = { percent: item.percent, percentLabel: item.percentLabel };
        }
        return acc;
    }, {});

    let leaderboardRequestId = 0;

    async function loadLeaderboard() {
        if (!browser) return;
        const requestId = ++leaderboardRequestId;
        loading = true;
        try {
            const data = await fetchLeaderboard({
                event: selectedEvent,
                contractId: selectedEvent === 'contract' ? (currentContract?.id || selectedContractId) : undefined,
                dungeonId: (selectedEvent === 'monument' || selectedEvent === 'echoesOfWar') ? currentDungeonId : undefined,
                groupId: selectedEvent === 'echoesOfWar' ? `s${selectedWarEchoesSeason}_w${selectedWarEchoesCycle}` : undefined,
                serverId: serverFilter,
                charCountFilter: teamSizeFilter ? String(teamSizeFilter) : '',
                withVideo: withVideoFilter ? true : undefined,
                includeChars: includedChars.length > 0 ? mapCharIdsToBackend(includedChars) : undefined,
                excludeChars: excludedChars.length > 0 ? mapCharIdsToBackend(excludedChars) : undefined,
                sortField: sortField === "default" ? undefined : sortField,
                sortOrder: sortAsc ? "asc" : "desc",
                page: currentPage,
                recordsOnPage: pageSize
            });
            if (requestId !== leaderboardRequestId) return;
            entries = data.list || [];
            totalEntries = data.totalCount || 0;
            rawCharFilters = data.filters?.chars || [];
            const charCounts = data.filters?.charCount || [];
            if (charCounts.length > 0) {
                stageTotalRuns = charCounts.reduce((sum, item) => sum + (item.count || 0), 0);
            } else if (serverFilter === 'all' && teamSizeFilter === null && !withVideoFilter && includedChars.length === 0 && excludedChars.length === 0) {
                stageTotalRuns = data.totalCount || 0;
            }
        } catch (e) {
            if (requestId !== leaderboardRequestId) return;
            addNotification("error", $t("leaderboard.load_failed"));
        } finally {
            if (requestId === leaderboardRequestId) {
                loading = false;
            }
        }
    }

    $: if (mounted && selectedEvent !== prevEvent) {
        prevEvent = selectedEvent;
        sortField = "default";
        currentPage = 1;
        loadLeaderboard();
    }

    $: if (mounted && currentDungeonId !== prevDungeon) {
        prevDungeon = currentDungeonId;
        currentPage = 1;
        loadLeaderboard();
    }

    let prevWarEchoesGroup = `s${selectedWarEchoesSeason}_w${selectedWarEchoesCycle}`;
    $: currentWarEchoesGroup = `s${selectedWarEchoesSeason}_w${selectedWarEchoesCycle}`;

    $: if (mounted && selectedEvent === 'echoesOfWar' && currentWarEchoesGroup !== prevWarEchoesGroup) {
        prevWarEchoesGroup = currentWarEchoesGroup;
        currentPage = 1;
        loadLeaderboard();
    }

    $: if (mounted && serverFilter !== prevServer) {
        prevServer = serverFilter;
        currentPage = 1;
        loadLeaderboard();
    }

    $: if (mounted && teamSizeFilter !== prevTeamSize) {
        prevTeamSize = teamSizeFilter;
        currentPage = 1;
        loadLeaderboard();
    }

    let prevContractId = selectedContractId;
    $: if (mounted && selectedEvent === 'contract' && selectedContractId !== prevContractId) {
        prevContractId = selectedContractId;
        currentPage = 1;
        if (browser && typeof localStorage !== "undefined") {
            localStorage.setItem("leaderboard_contract_id", selectedContractId);
        }
        loadLeaderboard();
    }

    let prevWithVideo = withVideoFilter;
    $: if (mounted && withVideoFilter !== prevWithVideo) {
        prevWithVideo = withVideoFilter;
        currentPage = 1;
        loadLeaderboard();
    }

    let prevIncludedChars = [];
    let prevExcludedChars = [];
    $: if (mounted && (JSON.stringify(includedChars) !== JSON.stringify(prevIncludedChars) || JSON.stringify(excludedChars) !== JSON.stringify(prevExcludedChars))) {
        prevIncludedChars = [...includedChars];
        prevExcludedChars = [...excludedChars];
        currentPage = 1;
        loadLeaderboard();
    }

    $: hasActiveFilters = (() => {
        if (selectedEvent === 'monument') {
            const defaultStage = visibleMonumentStages[0]?.id || currentGroup?.stages?.[0]?.id;
            const defaultGroup = monumentGroups[0]?.id;
            return selectedMonumentGroup !== defaultGroup ||
                selectedStageId !== defaultStage ||
                effectiveIsAgony ||
                serverFilter !== 'all' ||
                teamSizeFilter !== null ||
                includedChars.length > 0 ||
                excludedChars.length > 0 ||
                sortField !== 'default';
        }
        if (selectedEvent === 'echoesOfWar') {
            const defaultSeason = warEchoesSeasonOptions[0]?.value;
            const defaultCycle = currentSeason?.weeks?.[0]?.id;
            const defaultStage = currentCycle?.stages?.[0]?.id;
            return selectedWarEchoesSeason !== defaultSeason ||
                selectedWarEchoesCycle !== defaultCycle ||
                selectedWarEchoesStageId !== defaultStage ||
                selectedWarEchoesDifficulty !== 'normal' ||
                serverFilter !== 'all' ||
                teamSizeFilter !== null ||
                includedChars.length > 0 ||
                excludedChars.length > 0 ||
                sortField !== 'default';
        }
        if (selectedEvent === 'contract') {
            const defaultContract = activeContracts[0]?.id;
            return selectedContractId !== defaultContract ||
                serverFilter !== 'all' ||
                teamSizeFilter !== null ||
                withVideoFilter ||
                includedChars.length > 0 ||
                excludedChars.length > 0 ||
                sortField !== 'default';
        }
        return false;
    })();

    function resetFilters() {
        if (selectedEvent === 'monument') {
            if (monumentGroups[0]?.id) selectedMonumentGroup = monumentGroups[0].id;
            if (currentGroup?.stages?.[0]?.id) selectedStageId = currentGroup.stages[0].id;
            isAgony = false;
            serverFilter = 'all';
            teamSizeFilter = null;
            includedChars = [];
            excludedChars = [];
            sortField = 'default';
            sortAsc = true;
        } else if (selectedEvent === 'echoesOfWar') {
            if (warEchoesSeasonOptions[0]?.value) selectedWarEchoesSeason = warEchoesSeasonOptions[0].value;
            if (currentSeason?.weeks?.[0]?.id) selectedWarEchoesCycle = currentSeason.weeks[0].id;
            if (currentCycle?.stages?.[0]?.id) selectedWarEchoesStageId = currentCycle.stages[0].id;
            selectedWarEchoesDifficulty = 'normal';
            serverFilter = 'all';
            teamSizeFilter = null;
            includedChars = [];
            excludedChars = [];
            sortField = 'default';
            sortAsc = true;
        } else if (selectedEvent === 'contract') {
            if (activeContracts[0]?.id) selectedContractId = activeContracts[0].id;
            serverFilter = 'all';
            teamSizeFilter = null;
            withVideoFilter = false;
            includedChars = [];
            excludedChars = [];
            sortField = 'default';
            sortAsc = true;
        }
        currentPage = 1;
        loadLeaderboard();
    }

    onMount(async () => {
        const p = $page.url.searchParams;
        if (!p.has("pageSize")) {
            const savedSize = Number(localStorage.getItem("leaderboard_page_size"));
            if ([10, 20, 50].includes(savedSize)) pageSize = savedSize;
        }
        if (!p.has("event")) {
            const savedEvent = localStorage.getItem("leaderboard_event");
            if (savedEvent) selectedEvent = savedEvent;
        }
        if (!p.has("group")) {
            const savedGroup = localStorage.getItem("leaderboard_monument_group");
            if (savedGroup) selectedMonumentGroup = savedGroup;
        }
        if (!p.has("stage")) {
            const savedStage = localStorage.getItem("leaderboard_stage_id");
            if (savedStage) selectedStageId = savedStage;
        }
        if (!p.has("agony")) {
            const savedAgony = localStorage.getItem("leaderboard_is_agony");
            if (savedAgony !== null) isAgony = savedAgony === "true";
        }
        if (!p.has("season")) {
            const savedSeason = localStorage.getItem("leaderboard_we_season");
            if (savedSeason) selectedWarEchoesSeason = savedSeason;
        }
        if (!p.has("cycle")) {
            const savedCycle = localStorage.getItem("leaderboard_we_cycle");
            if (savedCycle) selectedWarEchoesCycle = savedCycle;
        }
        if (!p.has("diff")) {
            const savedDiff = localStorage.getItem("leaderboard_we_diff");
            if (savedDiff) selectedWarEchoesDifficulty = savedDiff;
        }
        if (!p.has("stage")) {
            const savedWeStage = localStorage.getItem("leaderboard_we_stage");
            if (savedWeStage) selectedWarEchoesStageId = savedWeStage;
        }
        const savedServer = localStorage.getItem("leaderboard_server");
        if (savedServer) serverFilter = savedServer;
        const savedTeam = localStorage.getItem("leaderboard_team_size");
        if (savedTeam !== null) teamSizeFilter = Number(savedTeam);
        if (!p.has("video")) {
            const savedVideo = localStorage.getItem("leaderboard_with_video");
            if (savedVideo !== null) withVideoFilter = savedVideo === "true";
        }

        await tick();

        prevEvent = selectedEvent;
        prevDungeon = currentDungeonId;
        prevWarEchoesGroup = currentWarEchoesGroup;
        prevServer = serverFilter;
        prevTeamSize = teamSizeFilter;
        prevContractId = selectedContractId;
        prevWithVideo = withVideoFilter;
        prevIncludedChars = [...includedChars];
        prevExcludedChars = [...excludedChars];

        mounted = true;
        loadLeaderboard();
    });

    $: filteredEntries = entries;

    $: formatTime = (seconds) => formatDuration(seconds, $t);
    $: formatRelativeTime = (updatedAt) => formatRelTime(updatedAt, $t);
    const getServerName = getServerLabel;

    function getOperatorName(opData) {
        if (!opData) return "";
        const key = `characters.${opData.id}`;
        const trans = $t(key);
        return trans !== key ? trans : opData.name;
    }

    function getWeaponName(wpnData, charWeapon) {
        if (!wpnData) return charWeapon?.id || "Weapon";
        const key = `weaponsList.${wpnData.id}`;
        const trans = $t(key);
        return trans !== key ? trans : wpnData.name;
    }
</script>

<svelte:head>
    <title>{$t("pages.leaderboard")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.leaderboard")} />
    <meta property="og:title" content={`${$t("pages.leaderboard")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.leaderboard")} />
</svelte:head>

<div class="max-w-[1600px] mx-auto w-full pb-10">
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6 font-sdk">
        <div class="flex flex-wrap items-center gap-4">
            <h1 class="text-3xl md:text-5xl font-bold tracking-wide text-[#21272C] dark:text-[#FDFDFD]">
                {$t("leaderboard.title")}
            </h1>

            <div class="flex bg-gray-200 dark:bg-black/30 p-1 rounded-xl max-w-full overflow-x-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shrink-0">
                <button
                    type="button"
                    on:click={() => selectedEvent = "monument"}
                    class="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-bold font-sdk transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 {selectedEvent === 'monument' ? 'bg-[#FFE145] text-gray-900' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:dark:text-gray-300'}"
                >
                    <Icon name="monument" class="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    {$t("leaderboard.monument")}
                </button>
                <button
                    type="button"
                    on:click={() => selectedEvent = "echoesOfWar"}
                    class="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-bold font-sdk transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 {selectedEvent === 'echoesOfWar' ? 'bg-[#FFE145] text-gray-900' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:dark:text-gray-300'}"
                >
                    <Icon name="echoesOfWar" class="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    {$t("leaderboard.echoesOfWar")}
                </button>
                <button
                    type="button"
                    on:click={() => selectedEvent = "contract"}
                    class="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-bold font-sdk transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 {selectedEvent === 'contract' ? 'bg-[#FFE145] text-gray-900' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:dark:text-gray-300'}"
                >
                    <Icon name="contract" class="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    {$t("leaderboard.contract")}
                </button>
            </div>
        </div>

        {#if !$user}
            <div class="bg-white/5 border border-white/10 px-4 py-2 rounded-xl max-w-sm flex items-center gap-3">
                <Icon name="info" class="w-5 h-5 text-[#FFE145] shrink-0" />
                <div class="text-xs text-gray-300 leading-normal">
                    {$t("leaderboard.not_synced_desc")}
                    <a href="/profile" class="text-[#FFE145] hover:underline block font-bold mt-0.5">
                        {$t("leaderboard.not_synced_btn")} &rarr;
                    </a>
                </div>
            </div>
        {/if}
    </div>

    <div class="flex flex-col lg:flex-row gap-6 items-start">
        <div class="w-full lg:w-[320px] xl:w-[340px] shrink-0 flex flex-col gap-4">
            <div class="bg-white dark:bg-[#383838] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm flex flex-col gap-5">
            {#if selectedEvent === 'monument'}
                <div class="flex flex-col gap-1.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                            {$t("leaderboard.monument_filter")}
                        </span>
                        {#if hasActiveFilters}
                            <button
                                type="button"
                                on:click={resetFilters}
                                class="text-xs font-bold text-[#e8cc3c] dark:text-[#FFE145] hover:underline cursor-pointer transition-colors"
                            >
                                {$t("sort.reset")}
                            </button>
                        {/if}
                    </div>
                    <Select
                        options={monumentGroupOptions}
                        bind:value={selectedMonumentGroup}
                        iconVariant="monument-icon"
                        className="w-full"
                        variant="gray"
                    />
                </div>
            {:else if selectedEvent === 'echoesOfWar'}
                <div class="flex flex-col gap-1.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                            {$t("events.echoesOfWar")}
                        </span>
                        {#if hasActiveFilters}
                            <button
                                type="button"
                                on:click={resetFilters}
                                class="text-xs font-bold text-[#e8cc3c] dark:text-[#FFE145] hover:underline cursor-pointer transition-colors"
                            >
                                {$t("sort.reset")}
                            </button>
                        {/if}
                    </div>
                    <Select
                        options={warEchoesSeasonOptions}
                        bind:value={selectedWarEchoesSeason}
                        className="w-full"
                        variant="gray"
                    />
                </div>
            {:else if selectedEvent === 'contract'}
                <div class="flex flex-col gap-1.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                            {$t("leaderboard.contract")}
                        </span>
                        {#if hasActiveFilters}
                            <button
                                type="button"
                                on:click={resetFilters}
                                class="text-xs font-bold text-[#e8cc3c] dark:text-[#FFE145] hover:underline cursor-pointer transition-colors"
                            >
                                {$t("sort.reset")}
                            </button>
                        {/if}
                    </div>
                    <Select
                        options={contractOptions}
                        bind:value={selectedContractId}
                        className="w-full"
                        variant="gray"
                    />
                </div>
            {/if}

            <div class="flex flex-col gap-1.5">
                <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                    {$t("leaderboard.server")}
                </span>
                <Select
                    options={serverOptions}
                    bind:value={serverFilter}
                    className="w-full"
                    variant="gray"
                />
            </div>

            {#if selectedEvent === 'monument' && !isMonumentStageLadder}
                <div class="flex flex-col gap-1.5">
                    <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                        {$t("leaderboard.difficulty")}
                    </span>
                    <div class="flex items-center">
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
                    </div>
                </div>
            {:else if selectedEvent === 'echoesOfWar'}
                <div class="flex flex-col gap-1.5">
                    <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                        {$t("leaderboard.difficulty")}
                    </span>
                    <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-black/30 p-1 rounded-xl">
                        <button
                            type="button"
                            on:click={() => selectedWarEchoesDifficulty = "normal"}
                            class="flex-1 py-1.5 px-2 rounded-lg text-xs font-bold font-sdk transition-all text-center cursor-pointer {selectedWarEchoesDifficulty === 'normal' ? 'bg-[#FFE145] text-gray-900 shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}"
                        >
                            {$t("warEchoesDiff.normal")}
                        </button>
                        <button
                            type="button"
                            on:click={() => selectedWarEchoesDifficulty = "hard"}
                            class="flex-1 py-1.5 px-2 rounded-lg text-xs font-bold font-sdk transition-all text-center cursor-pointer {selectedWarEchoesDifficulty === 'hard' ? 'bg-[#FFE145] text-gray-900 shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}"
                        >
                            {$t("warEchoesDiff.hard")}
                        </button>
                        <button
                            type="button"
                            on:click={() => selectedWarEchoesDifficulty = "brutal"}
                            class="flex-1 py-1.5 px-2 rounded-lg text-xs font-bold font-sdk transition-all text-center cursor-pointer {selectedWarEchoesDifficulty === 'brutal' ? 'bg-[#FFE145] text-gray-900 shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}"
                        >
                            {$t("warEchoesDiff.brutal")}
                        </button>
                    </div>
                </div>
            {/if}

            {#if selectedEvent === 'monument' && visibleMonumentStages.length}
                {#if isMonumentStageLadder}
                    <div class="flex flex-col gap-3">
                        {#each groupedLadderBosses as boss (boss.key)}
                            <div class="flex flex-col gap-1.5">
                                <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                                    {boss.title}
                                </span>
                                <div class="flex flex-wrap gap-1.5">
                                    {#each boss.stages as stage (stage.id)}
                                        <button
                                            type="button"
                                            on:click={() => selectedStageId = stage.id}
                                            class="min-w-[2.25rem] px-2.5 py-1.5 rounded-xl text-xs font-bold font-sdk transition-all cursor-pointer border text-center {selectedStageId === stage.id
                                                ? 'bg-[#FFE145] border-[#FFE145] text-gray-900 shadow-sm'
                                                : 'bg-white dark:bg-[#383838] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-white/20'}"
                                        >
                                            {getDifficultyRoman(stage.difficultyLevel)}
                                        </button>
                                    {/each}
                                </div>
                            </div>
                        {/each}
                    </div>
                {:else}
                    <div class="flex flex-col gap-1.5">
                        <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                            {$t("leaderboard.room")}
                        </span>
                        <div class="flex flex-wrap gap-2">
                            {#each visibleMonumentStages as stage}
                                <button
                                    type="button"
                                    on:click={() => selectedStageId = stage.id}
                                    class="px-3 py-1.5 rounded-xl text-xs font-bold font-sdk transition-all cursor-pointer border {selectedStageId === stage.id
                                        ? 'bg-[#FFE145] border-[#FFE145] text-gray-900 shadow-sm'
                                        : 'bg-white dark:bg-[#383838] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-white/20'}"
                                >
                                    {$t(`monumentStages.${stage.id}`)}
                                </button>
                            {/each}
                        </div>
                    </div>
                {/if}
            {:else if selectedEvent === 'echoesOfWar' && currentSeason?.weeks?.length}
                <div class="flex flex-col gap-1.5">
                    <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                        {$t(`warEchoesSeasons.${selectedWarEchoesSeason}`)}
                    </span>
                    <div class="flex flex-wrap gap-2">
                        {#each (visibleWeeks.length ? visibleWeeks : currentSeason.weeks) as week}
                            <button
                                type="button"
                                on:click={() => selectedWarEchoesCycle = week.id}
                                class="px-3 py-1.5 rounded-xl text-xs font-bold font-sdk transition-all cursor-pointer border {selectedWarEchoesCycle === week.id
                                    ? 'bg-[#FFE145] border-[#FFE145] text-gray-900 shadow-sm'
                                    : 'bg-white dark:bg-[#383838] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-white/20'}"
                            >
                                {$t(`warEchoesCycles.${selectedWarEchoesSeason}_${week.id}`)}
                            </button>
                        {/each}
                    </div>
                </div>

                {#if currentCycle?.stages?.length}
                    <div class="flex flex-col gap-1.5">
                        <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                            {$t("leaderboard.room")}
                        </span>
                        <div class="flex flex-wrap gap-2">
                            {#each currentCycle.stages as stage}
                                <button
                                    type="button"
                                    on:click={() => selectedWarEchoesStageId = stage.id}
                                    class="px-3 py-1.5 rounded-xl text-xs font-bold font-sdk transition-all cursor-pointer border {selectedWarEchoesStageId === stage.id
                                        ? 'bg-[#FFE145] border-[#FFE145] text-gray-900 shadow-sm'
                                        : 'bg-white dark:bg-[#383838] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-white/20'}"
                                >
                                    {dungeonLocales[stage.id]?.name ? dungeonLocales[stage.id].name.replace(/[:—\-\u00a0·・]+\s*(Normal|Hard|Brutal|обычная|сложная|жестокая|обычный|сложный|жестокий|普通|困难|残酷|困難|殘酷|通常|苦難|苛烈|일반|고난|잔혹).*$/i, '').replace(/[\u200b\s\-]+[NHBSD]$/, '').trim() : stage.name}
                                </button>
                            {/each}
                        </div>
                    </div>
                {/if}
            {/if}

            <div class="flex flex-col gap-1.5">
                <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                    {$t("leaderboard.operators_in_team")}
                </span>
                <div class="flex items-center gap-2">
                    {#each [1, 2, 3, 4] as size}
                        <button
                            type="button"
                            on:click={() => teamSizeFilter = teamSizeFilter === size ? null : size}
                            class="w-8 h-8 rounded-xl font-bold text-xs sm:text-sm font-nums transition-colors flex items-center justify-center border {teamSizeFilter === size
                                ? 'bg-[#FFE145] border-[#FFE145] text-gray-900 shadow-sm'
                                : 'bg-white dark:bg-[#383838] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-white/20'}"
                        >
                            {size}
                        </button>
                    {/each}
                </div>
            </div>

            <div class="flex items-center pt-1">
                <Checkbox
                    bind:checked={withVideoFilter}
                    variant="yellow"
                    label={$t("leaderboard.filter_with_video")}
                    className="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300 select-none"
                />
            </div>

            <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between">
                    <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                        {$t("leaderboard.filter_by_operators")}
                    </span>
                    <button
                        type="button"
                        on:click={openOperatorModal}
                        class="text-xs font-bold text-[#e8cc3c] dark:text-[#FFE145] hover:underline cursor-pointer"
                    >
                        {$t("leaderboard.filter_add_operator")}
                    </button>
                </div>

                {#if includedChars.length > 0 || excludedChars.length > 0}
                    <div class="flex flex-wrap gap-1.5">
                        {#each includedChars as charId}
                            {@const opData = characters[charId]}
                            <div class="flex items-center bg-emerald-500/10 dark:bg-emerald-500/15 text-gray-900 dark:text-white rounded-full h-7 pl-0.5 pr-2 gap-1.5 border border-emerald-500/60 shadow-xs">
                                <div class="w-6 h-6 rounded-full overflow-hidden bg-gradient-to-t from-[#591C00] to-[#CA774C] shrink-0">
                                    <Image id={charId} variant="operator-preview" className="scale-[1.35] w-full h-full object-cover" />
                                </div>
                                <span class="text-xs font-bold leading-none">{getOperatorName(opData)}</span>
                                <button
                                    type="button"
                                    on:click={() => removeIncludedChar(charId)}
                                    class="text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer ml-0.5"
                                >
                                    <Icon name="close" class="w-3.5 h-3.5" />
                                </button>
                            </div>
                        {/each}
                        {#each excludedChars as charId}
                            {@const opData = characters[charId]}
                            <div class="flex items-center bg-red-500/10 dark:bg-red-500/15 text-gray-900 dark:text-white rounded-full h-7 pl-0.5 pr-2 gap-1.5 border border-red-500/60 shadow-xs">
                                <div class="w-6 h-6 rounded-full overflow-hidden bg-gradient-to-t from-[#591C00] to-[#CA774C] shrink-0">
                                    <Image id={charId} variant="operator-preview" className="scale-[1.35] w-full h-full object-cover" />
                                </div>
                                <span class="text-xs font-bold leading-none">{getOperatorName(opData)}</span>
                                <button
                                    type="button"
                                    on:click={() => removeExcludedChar(charId)}
                                    class="text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer ml-0.5"
                                >
                                    <Icon name="close" class="w-3.5 h-3.5" />
                                </button>
                            </div>
                        {/each}
                    </div>
                {/if}
            </div>
            </div>

            {#if topOperators.length > 0}
                <div class="bg-white dark:bg-[#383838] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                    <div class="px-4 py-3 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
                        <span class="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300">
                            {$t("leaderboard.top_operators")}
                        </span>
                    </div>

                    <div class="divide-y divide-gray-100 dark:divide-white/5">
                        {#each topOperators as item}
                            {@const rarityColor = getRarityColor(item.opData?.rarity || 4)}
                            <div class="relative px-3.5 py-1.5 flex items-center justify-between transition-colors gap-2 overflow-hidden">
                                <div
                                    class="absolute bottom-0 left-0 h-[1px] transition-all"
                                    style="width: {item.percent}%; background-color: {rarityColor};"
                                ></div>
                                <div class="flex items-center gap-2.5 min-w-0">
                                    <div
                                        class="w-7 h-7 rounded-full bg-gray-200 dark:bg-[#1E1E1E] overflow-hidden border shrink-0"
                                        style="border-color: {rarityColor};"
                                    >
                                        <Image
                                            id={item.id}
                                            variant="operator-preview"
                                            className="w-full h-full object-cover scale-110"
                                            alt={item.opData?.name || item.id}
                                        />
                                    </div>
                                    <span class="text-xs font-medium text-gray-900 dark:text-[#FDFDFD] truncate" title={getOperatorName(item.opData)}>
                                        {getOperatorName(item.opData)}
                                    </span>
                                </div>
                                <span class="text-xs font-bold font-nums text-gray-900 dark:text-[#FDFDFD] shrink-0">
                                    {item.percentLabel}
                                </span>
                            </div>
                        {/each}
                    </div>
                    {#if !showAllTopOperators && operatorUsageList.length > 10}
                        <button
                            type="button"
                            on:click={() => showAllTopOperators = true}
                            class="w-full py-2.5 text-xs font-bold text-[#e8cc3c] dark:text-[#FFE145] hover:bg-gray-50 dark:hover:bg-white/5 border-t border-gray-100 dark:border-white/10 transition-colors cursor-pointer text-center"
                        >
                            {$t("loadMore")}
                        </button>
                    {/if}
                </div>
            {/if}
        </div>

        <div class="flex-1 min-w-0 w-full flex flex-col gap-4">
            {#if selectedEvent === 'monument' && currentStage}
                <div class="relative bg-white dark:bg-[#262626] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm min-h-[220px]">
                    {#if currentCoverPath}
                        <div class="absolute right-0 top-0 bottom-0 w-full sm:w-3/4 md:w-3/5 lg:w-1/2 pointer-events-none overflow-hidden">
                            <img
                                src={`/images/umbralMonument/cover/${currentCoverPath}.webp`}
                                alt={currentStage.name}
                                class="w-full h-full object-cover scale-120 translate-x-8"
                                on:error={(e) => {
                                    if (!e.currentTarget.src.includes('dung_high_difficulty_s6_01')) {
                                        e.currentTarget.src = '/images/umbralMonument/cover/dung_high_difficulty_s6_01.png';
                                    }
                                }}
                            />
                            <div class="absolute inset-0 bg-gradient-to-r from-white via-white/20 to-transparent dark:from-[#262626] dark:via-[#262626]/20"></div>
                            <div class="absolute inset-0 bg-gradient-to-t from-white/30 via-transparent to-transparent dark:from-[#262626]/30"></div>
                        </div>
                    {/if}

                    <div class="relative z-10 p-5 sm:p-6 flex flex-col md:flex-row justify-between gap-6">
                        <div class="max-w-xl flex flex-col gap-2">
                            <h3 class="text-lg sm:text-xl font-bold text-gray-900 dark:text-white font-sdk tracking-wide">
                                {currentDungeonLocale.name || $t(`monumentStages.${selectedStageId}`)}
                            </h3>

                            {#if currentDungeonLocale.featureDesc}
                                <div class="text-xs sm:text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line leading-relaxed font-sans">
                                    {@html parseRichText(currentDungeonLocale.featureDesc)}
                                </div>
                            {/if}
                        </div>

                        <div class="flex flex-col justify-between items-start md:items-end gap-4 min-w-0 md:max-w-md">
                            {#if currentDungeonLocale.description}
                                <p class="text-xs sm:text-sm text-gray-500 dark:text-gray-300 italic text-left md:text-right font-sans leading-snug">
                                    {currentDungeonLocale.description}
                                </p>
                            {/if}

                            {#if currentEnemies.length > 0}
                                <div class="flex flex-wrap items-center justify-end gap-2.5 mt-auto pt-2">
                                    {#each currentEnemies as enemy}
                                        <WeaponCard
                                            weapon={enemy}
                                            isEnemy={true}
                                            variant="small"
                                            isStatic={true}
                                            hidePot={true}
                                            hideDarkness={true}
                                            className="w-[78px] h-[78px] sm:w-[92px] sm:h-[92px]"
                                        />
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>
            {:else if selectedEvent === 'echoesOfWar' && currentWarEchoesStage}
                <div class="relative bg-white dark:bg-[#262626] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm min-h-[220px]">
                    {#if currentWarEchoesCover}
                        <div class="absolute right-0 top-0 bottom-0 w-full sm:w-3/4 md:w-3/5 lg:w-1/2 pointer-events-none">
                            <img
                                src={currentWarEchoesCover}
                                alt={currentWarEchoesStage.name}
                                class="w-full h-full object-contain object-right scale-110 opacity-75"
                            />
                            <div class="absolute inset-0 bg-gradient-to-r from-white via-white/20 to-transparent dark:from-[#262626] dark:via-[#262626]/20"></div>
                            <div class="absolute inset-0 bg-gradient-to-t from-white/30 via-transparent to-transparent dark:from-[#262626]/30"></div>
                        </div>
                    {/if}

                    <div class="relative z-10 p-5 sm:p-6 flex flex-col md:flex-row justify-between gap-6">
                        <div class="max-w-xl flex flex-col gap-2">
                            <h3 class="text-lg sm:text-xl font-bold text-gray-900 dark:text-white font-sdk tracking-wide">
                                {currentDungeonLocale.name || currentWarEchoesStage.name}
                            </h3>

                            {#if currentDungeonLocale.featureDesc}
                                <div class="text-xs sm:text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line leading-relaxed font-sans">
                                    {@html parseRichText(currentDungeonLocale.featureDesc)}
                                </div>
                            {/if}
                        </div>

                        <div class="flex flex-col justify-between items-start md:items-end gap-4 min-w-0 md:max-w-md">
                            {#if currentDungeonLocale.description}
                                <p class="text-xs sm:text-sm text-gray-500 dark:text-gray-300 italic text-left md:text-right font-sans leading-snug">
                                    {currentDungeonLocale.description}
                                </p>
                            {/if}

                            {#if currentEnemies.length > 0}
                                <div class="flex flex-wrap items-center justify-end gap-2.5 mt-auto pt-2">
                                    {#each currentEnemies as enemy}
                                        <WeaponCard
                                            weapon={enemy}
                                            isEnemy={true}
                                            variant="small"
                                            isStatic={true}
                                            hidePot={true}
                                            hideDarkness={true}
                                            className="w-[78px] h-[78px] sm:w-[92px] sm:h-[92px]"
                                        />
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>
            {:else if selectedEvent === 'contract' && currentContract}
                <div class="relative bg-white dark:bg-[#262626] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm min-h-[220px]">
                    {#if currentContractCover}
                        <div class="absolute right-0 top-0 bottom-0 w-full sm:w-3/4 md:w-3/5 lg:w-1/2 pointer-events-none overflow-hidden">
                            <img
                                src={currentContractCover}
                                alt={currentContract.name}
                                class="w-full h-full object-cover scale-120 translate-x-8"
                            />
                            <div class="absolute inset-0 bg-gradient-to-r from-white via-white/20 to-transparent dark:from-[#262626] dark:via-[#262626]/20"></div>
                            <div class="absolute inset-0 bg-gradient-to-t from-white/30 via-transparent to-transparent dark:from-[#262626]/30"></div>
                        </div>
                    {/if}

                    <div class="relative z-10 p-5 sm:p-6 flex flex-col md:flex-row justify-between gap-6">
                        <div class="max-w-xl flex flex-col gap-2">
                            <h3 class="text-lg sm:text-xl font-bold text-gray-900 dark:text-white font-sdk tracking-wide">
                                {currentDungeonLocale.name || currentContract.name}
                            </h3>

                            {#if currentDungeonLocale.description}
                                <div class="text-xs sm:text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line leading-relaxed font-sans">
                                    {@html parseRichText(currentDungeonLocale.description)}
                                </div>
                            {/if}
                        </div>

                        <div class="flex flex-col justify-between items-start md:items-end gap-4 min-w-0 md:max-w-md">
                            {#if currentDungeonLocale.featureDesc}
                                <p class="text-xs sm:text-sm text-gray-500 dark:text-gray-300 italic text-left md:text-right font-sans leading-snug whitespace-pre-line">
                                    {@html parseRichText(currentDungeonLocale.featureDesc)}
                                </p>
                            {/if}

                            {#if currentEnemies.length > 0}
                                <div class="flex flex-wrap items-center justify-end gap-2.5 mt-auto pt-2">
                                    {#each currentEnemies as enemy}
                                        <WeaponCard
                                            weapon={enemy}
                                            isEnemy={true}
                                            variant="small"
                                            isStatic={true}
                                            hidePot={true}
                                            hideDarkness={true}
                                            className="w-[78px] h-[78px] sm:w-[92px] sm:h-[92px]"
                                        />
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>
            {/if}

            {#if loading}
                <div class="flex items-center justify-center min-h-[40vh]">
                    <Icon name="loading" class="w-10 h-10 text-[#FFE145] animate-spin" />
                </div>
            {:else if filteredEntries.length === 0}
                <div class="text-center py-20 text-gray-400 italic flex flex-col items-center justify-center bg-gray-50 dark:bg-[#2C2C2C] rounded-2xl border border-dashed border-gray-200 dark:border-[#444]">
                    <Icon name="noData" class="w-10 h-10 mb-3 opacity-30" />
                    <p class="text-sm font-medium">
                        {$t("leaderboard.no_entries")}
                    </p>
                </div>
            {:else}
                <div class="bg-white dark:bg-[#383838] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm" in:fade>
                    <div class="hidden md:block overflow-x-auto">
                        <table class="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr class="border-b border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-[#FDFDFD] text-xs">
                                    <th class="py-3 px-5 w-20">{$t("leaderboard.rank")}</th>
                                    <th class="py-3 px-3 min-w-[200px]">{$t("leaderboard.operator")}</th>
                                    <th 
                                        class="py-3 px-3 w-24 cursor-pointer select-none hover:bg-white/5 transition-colors group"
                                        on:click={() => handleSort('level')}
                                    >
                                        <div class="flex items-center gap-1.5">
                                            <span>{$t("leaderboard.level")}</span>
                                            {#if sortField === 'level'}
                                                <Icon name="arrowDown" class="w-3 h-3 text-[#FFE145] transition-transform duration-200 shrink-0 {!sortAsc ? '' : 'rotate-180'}" />
                                            {/if}
                                        </div>
                                    </th>
                                    {#if selectedEvent === 'contract'}
                                        <th 
                                            class="py-3 px-3 w-32 cursor-pointer select-none hover:bg-white/5 transition-colors group"
                                            on:click={() => handleSort('contractLevel')}
                                        >
                                            <div class="flex items-center gap-1.5">
                                                <span>{$t("leaderboard.contract_level")}</span>
                                                {#if sortField === 'contractLevel'}
                                                    <Icon name="arrowDown" class="w-3 h-3 text-[#FFE145] transition-transform duration-200 shrink-0 {!sortAsc ? '' : 'rotate-180'}" />
                                                {/if}
                                            </div>
                                        </th>
                                    {/if}
                                    <th 
                                        class="py-3 px-3 w-32 cursor-pointer select-none hover:bg-white/5 transition-colors group"
                                        on:click={() => handleSort('time')}
                                    >
                                        <div class="flex items-center gap-1.5">
                                            <span>{$t("leaderboard.time")}</span>
                                            {#if sortField === 'time'}
                                                <Icon name="arrowDown" class="w-3 h-3 text-[#FFE145] transition-transform duration-200 shrink-0 {sortAsc ? 'rotate-180' : ''}" />
                                            {:else if sortField === 'default'}
                                                <Icon name="arrowDown" class="w-3 h-3 text-[#FFE145] transition-transform duration-200 shrink-0 rotate-180" />
                                            {/if}
                                        </div>
                                    </th>
                                    <th class="py-3 px-3 w-44">{$t("leaderboard.last_update")}</th>
                                    <th class="py-3 px-3">{$t("leaderboard.team")}</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-white/5">
                                {#each filteredEntries as entry, index}
                                    {@const rank = (currentPage - 1) * pageSize + index + 1}
                                    <tr
                                        on:click={() => selectEntry(entry)}
                                        class="hover:bg-white/5 transition-colors cursor-pointer"
                                    >
                                        <td class="py-1 px-5">
                                            {#if rank <= 3}
                                                <div class="relative w-8 h-8 flex items-center justify-center shrink-0" style="color: {getRankColor(rank)}" title="{rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd'} Place">
                                                    <Icon name="laurelWreath" class="w-full h-full absolute inset-0" />
                                                    <span class="relative font-black font-nums text-xs pb-0.5">{rank}</span>
                                                </div>
                                            {:else}
                                                <span class="w-8 text-center text-gray-600 dark:text-gray-400 font-bold font-nums text-sm block">{rank}</span>
                                            {/if}
                                        </td>

                                        <td class="py-1 px-3">
                                            <div class="flex items-center gap-2.5 whitespace-nowrap shrink-0 w-fit">
                                                <div class="flex items-center gap-2.5 group/user shrink-0">
                                                    {#if entry.user.picture && entry.user.avatar_strike === 0}
                                                        <a href="/u/{entry.user.name}{entry.serverId ? `?server=${entry.serverId}` : ''}" class="shrink-0" on:click|stopPropagation>
                                                            <img
                                                                src={getAvatarUrl(entry.user.picture)}
                                                                alt={entry.user.name}
                                                                class="w-9 h-9 rounded-md object-cover border border-white/10 shrink-0 group-hover/user:opacity-85 transition-opacity"
                                                            />
                                                        </a>
                                                    {:else}
                                                        <a href="/u/{entry.user.name}{entry.serverId ? `?server=${entry.serverId}` : ''}" class="shrink-0" on:click|stopPropagation>
                                                            <div class="w-9 h-9 rounded-md bg-gray-200 border-gray-300 dark:bg-white/10 border dark:border-white/20 flex items-center justify-center text-gray-500 dark:text-white/70 font-bold text-xs shrink-0 select-none group-hover/user:bg-white/20 transition-colors">
                                                                {entry.user.name ? entry.user.name[0].toUpperCase() : "?"}
                                                            </div>
                                                        </a>
                                                    {/if}
                                                    <div class="flex items-center gap-1.5 shrink-0">
                                                        <a href="/u/{entry.user.name}{entry.serverId ? `?server=${entry.serverId}` : ''}" class="group font-bold text-gray-600 dark:text-white group-hover/user:text-[#FFE145] group-hover/user:dark:text-[#FFE145] transition-colors inline-flex items-center gap-1 shrink-0" on:click|stopPropagation>
                                                            <span>{entry.user.name}</span>
                                                            <Icon name="sendToLink" class="w-3 h-3 text-gray-600 dark:text-white group-hover/user:text-[#FFE145] group-hover/user:dark:text-[#FFE145] group-hover:text-[#FFE145] group-hover:dark:text-[#FFE145] transition-transform duration-200 shrink-0" />
                                                        </a>
                                                        {#if entry.videoUrl}
                                                            <a href={entry.videoUrl} target="_blank" rel="noopener noreferrer" class="text-red-500 hover:text-red-400 transition-colors inline-flex items-center shrink-0" title="YouTube" on:click|stopPropagation>
                                                                <Icon name="youtube" class="w-4 h-4 text-red-500 fill-current" />
                                                            </a>
                                                        {/if}
                                                    </div>
                                                </div>
                                                {#if serverFilter === 'all'}
                                                    <span class="bg-gray-200 text-gray-600 dark:bg-[#303030] dark:text-[#B0B0B0] px-1.5 py-0.5 rounded text-[9px] font-medium font-sans select-none shrink-0">
                                                        {getServerName(entry.serverId)}
                                                    </span>
                                                {/if}
                                            </div>
                                        </td>

                                        <td class="py-1 px-3 text-gray-600 dark:text-gray-300">
                                            {entry.level}
                                        </td>

                                        {#if selectedEvent === 'contract'}
                                            <td class="py-1 px-3">
                                                <ContractLevelTag className="max-w-[80px]" level={entry.contractLevel || 0} />
                                            </td>
                                        {/if}

                                        <td class="py-1 px-3 font-bold text-[#e8cc3c] dark:text-[#FFE145]">
                                            {formatTime(entry.clear_time)}
                                        </td>

                                        <td class="py-1 px-3 text-gray-600 dark:text-gray-300">
                                            {formatRelativeTime(entry.updatedAt)}
                                        </td>

                                        <td class="py-1 px-3">
                                            <div class="flex items-center gap-1">
                                                {#each (entry.chars || []).slice(0, 4) as char}
                                                    {@const opData = getOperatorData(char)}
                                                    {@const wpnData = getWeaponData(char.weapon)}
                                                    {@const wpnRarity = wpnData?.rarity || char.weapon?.rarity || 4}
                                                    {@const charPot = char.potential ?? char.potentialLevel ?? 0}
                                                    <Tooltip text={`${getOperatorName(opData)} (LV. ${char.level || 1} • P${charPot})${char.weapon ? ` • ${getWeaponName(wpnData, char.weapon)}` : ''}`}>
                                                        <div class="relative shrink-0">
                                                            <div class="w-10 h-12 -skew-x-12 overflow-hidden rounded-[3px] border border-gray-200 dark:border-white/15 bg-gray-100 dark:bg-white/5 relative shrink-0">
                                                                <div class="w-full h-full skew-x-12 scale-125">
                                                                    <Image
                                                                        id={opData.id}
                                                                        variant="operator-preview"
                                                                        className="w-full h-full object-cover object-top"
                                                                        alt={opData.name}
                                                                    />
                                                                </div>
                                                                <div class="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none"></div>
                                                                <div class="absolute bottom-0 left-1 skew-x-12 pointer-events-none select-none">
                                                                    <span class="text-[11px] font-black font-nums text-white leading-none tracking-tight" style="text-shadow: 0 1px 2px rgba(0,0,0,0.9);">{char.level || 1}</span>
                                                                </div>
                                                            </div>
                                                            <div class="absolute top-0 right-[-3px] pointer-events-none select-none z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                                                                <PotentialIcon pot={charPot} size={18} />
                                                            </div>
                                                            {#if char.weapon && selectedEvent !== 'contract'}
                                                                <div class="absolute -bottom-1 -right-1 z-10">
                                                                    <img
                                                                        src={getImagePath(wpnData?.id || char.weapon.id, 'weapon-icon')}
                                                                        alt={wpnData?.name || ''}
                                                                        class="w-4 h-4 rounded-full border bg-black object-contain pointer-events-none"
                                                                        style="border-color: {getRarityColor(wpnRarity)}80;"
                                                                        on:error={(e) => e.target.style.display = 'none'}
                                                                    />
                                                                </div>
                                                            {/if}
                                                        </div>
                                                    </Tooltip>
                                                {/each}
                                            </div>
                                        </td>
                                    </tr>
                                {/each}
                            </tbody>
                        </table>
                    </div>

                    <div class="block md:hidden divide-y divide-gray-200 dark:divide-white/10">
                        {#each filteredEntries as entry, index}
                            {@const rank = (currentPage - 1) * pageSize + index + 1}
                            <div 
                                on:click={() => selectEntry(entry)}
                                on:keydown={(e) => e.key === 'Enter' && selectEntry(entry)}
                                role="button"
                                tabindex="0"
                                class="p-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer flex flex-col gap-1.5"
                            >
                                <div class="flex items-center justify-between">
                                    <div class="flex items-center gap-3">
                                        {#if rank <= 3}
                                            <div class="relative w-7 h-7 flex items-center justify-center shrink-0" style="color: {getRankColor(rank)}" title="{rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd'} Place">
                                                <Icon name="laurelWreath" class="w-full h-full absolute inset-0" />
                                                <span class="relative font-black font-nums text-[11px] pb-0.5">{rank}</span>
                                            </div>
                                        {:else}
                                            <span class="w-7 text-center text-gray-500 dark:text-gray-400 font-bold font-nums text-xs shrink-0">{rank}</span>
                                        {/if}

                                        <div class="flex items-center gap-2">
                                            {#if entry.user.picture && entry.user.avatar_strike === 0}
                                                <img
                                                    src={getAvatarUrl(entry.user.picture)}
                                                    alt={entry.user.name}
                                                    class="w-8 h-8 rounded object-cover border border-gray-200 dark:border-white/10"
                                                />
                                            {:else}
                                                <div class="w-8 h-8 rounded bg-gray-100 dark:bg-white/10 border border-gray-300 dark:border-white/20 flex items-center justify-center text-gray-700 dark:text-white/70 font-bold text-xs select-none">
                                                    {entry.user.name ? entry.user.name[0].toUpperCase() : "?"}
                                                </div>
                                            {/if}
                                            <div class="flex flex-col">
                                                <div class="flex items-center gap-1.5">
                                                    <span class="font-bold text-gray-900 dark:text-white text-sm">{entry.user.name}</span>
                                                    {#if entry.videoUrl}
                                                        <a href={entry.videoUrl} target="_blank" rel="noopener noreferrer" class="text-red-500 hover:text-red-400 transition-colors inline-flex items-center shrink-0" title="YouTube" on:click|stopPropagation>
                                                            <Icon name="youtube" class="w-3.5 h-3.5 text-red-500 fill-current" />
                                                        </a>
                                                    {/if}
                                                </div>
                                                <span class="text-[10px] text-gray-500 dark:text-gray-400">
                                                    Lvl {entry.level}{#if serverFilter === 'all'} &bull; {getServerName(entry.serverId)}{/if}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="flex flex-col items-end gap-1">
                                        <span class="text-amber-600 dark:text-[#FFE145] font-black text-sm">
                                            {formatTime(entry.clear_time)}
                                        </span>
                                        {#if selectedEvent === 'contract'}
                                            <ContractLevelTag className="scale-90 origin-right" level={entry.contractLevel || 0} />
                                        {/if}
                                    </div>
                                </div>

                                <div class="flex items-center justify-between mt-1">
                                    <div class="flex items-center gap-2">
                                        {#each (entry.chars || []).slice(0, 4) as char}
                                            {@const opData = getOperatorData(char)}
                                            {@const wpnData = getWeaponData(char.weapon)}
                                            {@const wpnRarity = wpnData?.rarity || char.weapon?.rarity || 4}
                                            {@const charPot = char.potential ?? char.potentialLevel ?? 0}
                                            <div class="relative shrink-0">
                                                <div class="w-9 h-11 -skew-x-12 overflow-hidden rounded-[3px] border border-gray-200 dark:border-white/15 bg-gray-100 dark:bg-white/5 relative shrink-0 shadow-sm">
                                                    <div class="w-full h-full skew-x-12 scale-125">
                                                        <Image
                                                            id={opData.id}
                                                            variant="operator-preview"
                                                            className="w-full h-full object-cover object-top"
                                                            alt={opData.name}
                                                        />
                                                    </div>
                                                    <div class="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent pointer-events-none"></div>
                                                    <div class="absolute bottom-0.5 left-1 skew-x-12 pointer-events-none select-none">
                                                        <span class="text-[10px] font-black font-nums text-white leading-none tracking-tight" style="text-shadow: 0 1px 2px rgba(0,0,0,0.9);">{char.level || 1}</span>
                                                    </div>
                                                </div>
                                                <div class="absolute top-0 right-0 pointer-events-none select-none z-10">
                                                    <PotentialIcon pot={charPot} size={18} />
                                                </div>
                                                {#if char.weapon && selectedEvent !== 'contract'}
                                                    <div class="absolute -bottom-1 -right-1 z-10">
                                                        <img
                                                            src={getImagePath(wpnData?.id || char.weapon.id, 'weapon-icon')}
                                                            alt={wpnData?.name || ''}
                                                            class="w-3.5 h-3.5 rounded-full border bg-black object-contain pointer-events-none shadow-sm"
                                                            style="border-color: {getRarityColor(wpnRarity)}80;"
                                                            on:error={(e) => e.target.style.display = 'none'}
                                                        />
                                                    </div>
                                                {/if}
                                            </div>
                                        {/each}
                                    </div>

                                    <span class="text-[10px] text-gray-500 dark:text-gray-400">
                                        {formatRelativeTime(entry.updatedAt)}
                                    </span>
                                </div>
                            </div>
                        {/each}
                    </div>

                    {#if totalEntries >= 10}
                        <div class="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02]">
                            <div class="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 font-medium select-none">
                                <span>{$t("leaderboard.per_page")}:</span>
                                <div class="flex items-center bg-gray-200/70 dark:bg-black/30 p-0.5 rounded-lg">
                                    {#each [10, 20, 50] as size}
                                        <button
                                            type="button"
                                            on:click={() => setPageSize(size)}
                                            class="px-2.5 py-1 rounded-md text-xs font-bold font-nums transition-colors {pageSize === size ? 'bg-[#FFE145] text-gray-900 shadow-xs' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}"
                                        >
                                            {size}
                                        </button>
                                    {/each}
                                </div>
                            </div>

                            <div class="flex items-center gap-1.5 select-none">
                                <button
                                    type="button"
                                    on:click={() => setPage(currentPage - 1)}
                                    disabled={currentPage <= 1}
                                    class="w-8 h-8 rounded-lg text-xs font-bold font-sdk transition-colors flex items-center justify-center bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                                    aria-label={$t("leaderboard.prev_page")}
                                >
                                    <Icon name="chevronLeft" class="w-3.5 h-3.5" />
                                </button>

                                {#each getPageNumbers(currentPage, totalPages) as p}
                                    {#if p === '...'}
                                        <span class="w-8 h-8 flex items-center justify-center text-xs text-gray-400 dark:text-gray-500 font-bold">...</span>
                                    {:else}
                                        <button
                                            type="button"
                                            on:click={() => setPage(p)}
                                            class="w-8 h-8 rounded-lg text-xs font-bold font-nums transition-colors flex items-center justify-center cursor-pointer {currentPage === p ? 'bg-[#FFE145] text-gray-900 shadow-xs font-black' : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10'}"
                                        >
                                            {p}
                                        </button>
                                    {/if}
                                {/each}

                                <button
                                    type="button"
                                    on:click={() => setPage(currentPage + 1)}
                                    disabled={currentPage >= totalPages}
                                    class="w-8 h-8 rounded-lg text-xs font-bold font-sdk transition-colors flex items-center justify-center bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                                    aria-label={$t("leaderboard.next_page")}
                                >
                                    <Icon name="chevronRight" class="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    {/if}
                </div>
            {/if}
        </div>
    </div>

    <Modal isOpen={!!selectedEntry} on:close={() => selectEntry(null)}>
        {#if selectedEntry}
            <div class="bg-white dark:bg-[#383838] border border-gray-200 dark:border-[#444444] rounded-2xl p-6 md:p-8 w-full max-w-lg shadow-2xl relative cursor-auto" transition:fly={{ y: 50 }}>
                <button
                    on:click={() => selectEntry(null)}
                    class="absolute top-4 right-4 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                    <Icon name="close" class="w-6 h-6" />
                </button>

                <div class="border-b border-gray-200 dark:border-white/10 pb-3 mb-3">
                    <a href="/u/{selectedEntry.user.name}{selectedEntry.serverId ? `?server=${selectedEntry.serverId}` : ''}" class="inline-flex items-center gap-4 group">
                        {#if selectedEntry.user.picture && selectedEntry.user.avatar_strike === 0}
                            <img
                                src={getAvatarUrl(selectedEntry.user.picture)}
                                alt={selectedEntry.user.name}
                                class="w-14 h-14 rounded-xl object-cover border border-gray-200 dark:border-white/10 group-hover:opacity-85 transition-opacity"
                            />
                        {:else}
                            <div class="w-14 h-14 rounded-xl bg-gray-100 dark:bg-white/10 border border-gray-300 dark:border-white/20 flex items-center justify-center text-gray-700 dark:text-white/70 font-bold text-lg select-none group-hover:bg-gray-200 group-hover:dark:bg-white/20 transition-colors">
                                {selectedEntry.user.name ? selectedEntry.user.name[0].toUpperCase() : "?"}
                            </div>
                        {/if}
                        <div>
                            <h4 class="text-xl font-bold text-gray-900 dark:text-white font-sdk group-hover:text-[#d9a009] group-hover:dark:text-[#FFE145] transition-colors inline-flex items-center gap-1">
                                <span>{selectedEntry.user.name}</span>
                                <Icon name="sendToLink" class="w-4 h-4 text-gray-400 group-hover:text-[#d9a009] group-hover:dark:text-[#FFE145] transition-colors shrink-0" />
                            </h4>
                            <div class="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Level {selectedEntry.level} &bull; {getServerName(selectedEntry.serverId)}
                            </div>
                        </div>
                    </a>
                </div>

                {#if runDetailsLoading}
                    <div class="flex flex-col items-center justify-center py-12 gap-3">
                        <Icon name="loading" class="w-8 h-8 text-[#d9a009] dark:text-[#FFE145] animate-spin" />
                        <span class="text-xs text-gray-500 dark:text-gray-400">{$t("leaderboard.loading_details")}</span>
                    </div>
                {:else if selectedRunDetails}
                    {#if selectedEvent === 'contract'}
                        <CrisisContract
                            contract={selectedRunDetails}
                            chars={selectedRunDetails.chars || selectedEntry.chars}
                            hideHeader={true}
                            hasBackground={false}
                            transparent={true}
                            hideRank={true}
                            charHrefGenerator={(char) => {
                                const op = getOperatorData(char);
                                return (selectedEntry && op) ? `/u/${selectedEntry.user.name}?char=${op.id}${selectedEntry.serverId ? `&server=${selectedEntry.serverId}` : ''}` : null;
                            }}
                        />
                    {:else}
                        <div class="flex flex-col gap-1.5 mb-3 pb-3 border-b border-gray-200 dark:border-white/10">
                            <div class="text-sm font-medium dark:text-gray-400 text-gray-600">
                                {$t("leaderboard.stage")}:
                                <span class="text-gray-900 dark:text-white font-bold font-sdk ml-1">
                                    {selectedEvent === 'monument' || selectedEvent === 'echoesOfWar' ? getDungeonName(selectedRunDetails?.dungeonId || currentDungeonId) : $t(`leaderboard.${selectedEvent}`)}
                                </span>
                            </div>
                            <div class="text-sm font-medium dark:text-gray-400 text-gray-600">
                                {$t("profile.clear_time_label")} 
                                <span class="dark:text-white text-gray-900 font-bold text-lg ml-1 font-nums">
                                    {$t("leaderboard.sec", { time: selectedRunDetails?.passTs !== undefined ? selectedRunDetails.passTs : selectedEntry.clear_time })}
                                </span>
                            </div>
                        </div>

                        <h5 class="text-sm text-gray-500 dark:text-gray-400 font-black mb-3">
                            {$t("leaderboard.team")}
                        </h5>
                        
                        {@const teamChars = (() => {
                            const list = [...(selectedRunDetails.chars || selectedEntry.chars || []).slice(0, 4)];
                            while (list.length < 4) {
                                list.push(null);
                            }
                            return list;
                        })()}
                        <div class="flex flex-nowrap items-center justify-center gap-1.5 sm:gap-3 max-w-max mx-auto">
                            {#each teamChars as char}
                                {@const op = char ? getOperatorData(char) : null}
                                {@const charHref = (selectedEntry && op) ? `/u/${selectedEntry.user.name}?char=${op.id}${selectedEntry.serverId ? `&server=${selectedEntry.serverId}` : ''}` : null}
                                <MiniOperatorCard {char} {getOperatorData} href={charHref} />
                            {/each}
                        </div>

                        {#if selectedRunDetails.videoUrl || selectedEntry?.videoUrl}
                            {@const runVideoUrl = selectedRunDetails.videoUrl || selectedEntry?.videoUrl}
                            {@const embedUrl = getYouTubeEmbedUrl(runVideoUrl)}
                            <div class="mt-4 pt-4 border-t border-gray-200 dark:border-white/10 flex flex-col gap-2">
                                <span class="text-xs font-bold text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                                    <Icon name="youtube" class="w-4 h-4 text-red-500 fill-current" />
                                    {$t("contractVideo.video_title")}
                                </span>
                                {#if embedUrl}
                                    <div class="relative w-full aspect-video rounded-xl overflow-hidden bg-black shadow-md">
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
                        {/if}
                    {/if}
                {:else}
                    <div class="text-center py-10 text-gray-500 dark:text-gray-400 flex flex-col items-center justify-center gap-2">
                        <Icon name="noData" class="w-8 h-8 opacity-40" />
                        <span class="text-sm font-medium">{$t("emptyState.noData")}</span>
                    </div>
                {/if}
            </div>
        {/if}
    </Modal>

    <OperatorFilterModal
        isOpen={operatorModalOpen}
        title={$t("leaderboard.filter_select_operators")}
        included={includedChars}
        excluded={excludedChars}
        usageRates={operatorUsageRates}
        on:save={handleOperatorModalSave}
        on:close={() => operatorModalOpen = false}
    />
</div>
