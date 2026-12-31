<script lang="ts">
    import { browser } from '$app/environment';
    import { onMount, tick } from 'svelte';
    import { page } from '$app/stores';
    import { t } from '$lib/i18n';
    import { currentLocale } from '$lib/stores/locale';
    import {
        achievements,
        achievementCategories,
        type AchievementData,
        type AchievementCategoryData
    } from '$lib/data/achievements';
    import {
        achievementStore,
        getCategoryProgress,
        getTotalProgress,
        isAchievementFullyCompleted
    } from '$lib/stores/achievementStore';
    import { changelogData } from '$lib/data/versions';
    import Button from '$lib/components/Button.svelte';
    import Icon from '$lib/components/Icon.svelte';
    import Select from '$lib/components/Select.svelte';
    import SwitchButton from '$lib/components/SwitchButton.svelte';
    import AchievementCard from '$lib/components/achievements/AchievementCard.svelte';
    import AchievementSyncModal from '$lib/components/achievements/AchievementSyncModal.svelte';

    let syncModalOpen = false;

    const categoryIcons: Record<string, string> = {
        achv_type_quest: 'achQuest',
        achv_type_battle: 'achBattle',
        achv_type_adventure: 'achAdventure',
        achv_type_growth: 'achGrowth',
        achv_type_factory: 'achFactory',
        achv_type_social: 'achSocial',
        achv_type_event: 'achEvent',
        achv_type_hide: 'achHide'
    };

    const achievementLocaleModules: Record<string, () => Promise<any>> = import.meta.glob(
        '/src/lib/locales/*/achievements.json'
    );

    let achievementsLocaleData: Record<string, any> = {};

    const sortedCategories: AchievementCategoryData[] = Object.values(achievementCategories).sort(
        (a, b) => a.priority - b.priority
    );

    let selectedCategoryId: string = sortedCategories[0]?.id || 'achv_type_quest';
    let selectedGroupId: string = sortedCategories[0]?.groupIds[0] || '';
    let searchQuery: string = '';
    let onlyIncomplete: boolean = false;
    let selectedVersion: string = 'all';

    const latestVersion = [...changelogData].sort((a, b) =>
        b.version.localeCompare(a.version, undefined, { numeric: true })
    )[0]?.version || '1.0';

    $: versionOptions = [
        { value: 'all', label: $t('achievements.allVersions') },
        ...changelogData
            .map((v) => ({
                value: v.version,
                label: `${$t('systemNames.version')} ${v.version}`
            }))
            .sort((a, b) => (a.value === 'all' ? -1 : b.value.localeCompare(a.value, undefined, { numeric: true })))
    ];

    function getAchievementAddedVersion(id: string): string {
        const found = changelogData.find((v: any) => v.achievements?.includes(id));
        return found?.version || '1.0';
    }

    async function loadAchievementsLocale(localeCode: string) {
        let safeLang = (localeCode || 'ru').toLowerCase().replace('-', '');
        if (safeLang.startsWith('en')) safeLang = 'en';
        else if (safeLang.startsWith('ru')) safeLang = 'ru';

        const path = `/src/lib/locales/${safeLang}/achievements.json`;
        const fallbackPath = '/src/lib/locales/en/achievements.json';

        const loader = achievementLocaleModules[path] || achievementLocaleModules[fallbackPath];
        if (loader) {
            try {
                const mod = await loader();
                achievementsLocaleData = mod.default || mod;
            } catch (e) {
                console.error('Failed to load achievements locale', e);
            }
        }
    }

    $: if ($currentLocale) {
        loadAchievementsLocale($currentLocale);
    }

    let isManualScrolling = false;
    let manualScrollTimeout: ReturnType<typeof setTimeout> | null = null;
    let scrollRaf: number | null = null;
    let animateRaf: number | null = null;

    function handleScroll() {
        if (isManualScrolling) return;
        if (scrollRaf) return;

        scrollRaf = requestAnimationFrame(() => {
            scrollRaf = null;
            if (isManualScrolling) return;

            const allGroupIds: string[] = [];
            for (const cat of filteredCategoriesWithGroups) {
                for (const grp of cat.groups) {
                    allGroupIds.push(grp.groupId);
                }
            }

            if (allGroupIds.length === 0) return;

            let currentGroupId = allGroupIds[0];

            for (const gid of allGroupIds) {
                const el = document.getElementById(gid);
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                if (rect.top <= 140) {
                    currentGroupId = gid;
                } else {
                    break;
                }
            }

            if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 50) {
                currentGroupId = allGroupIds[allGroupIds.length - 1];
            }

            if (currentGroupId && currentGroupId !== selectedGroupId) {
                selectedGroupId = currentGroupId;
                const foundCat = sortedCategories.find(c => c.groupIds.includes(currentGroupId));
                if (foundCat && foundCat.id !== selectedCategoryId) {
                    selectedCategoryId = foundCat.id;
                }
            }
        });
    }

    function getClampedTargetY(el: HTMLElement): number {
        const rawY = el.getBoundingClientRect().top + window.scrollY - 16;
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        return Math.min(maxY, Math.max(0, rawY));
    }

    function animateScrollToElement(targetId: string) {
        const initialEl = document.getElementById(targetId);
        if (!initialEl) return;

        isManualScrolling = true;
        if (manualScrollTimeout) clearTimeout(manualScrollTimeout);
        if (animateRaf) cancelAnimationFrame(animateRaf);

        const startY = window.scrollY;
        const duration = 260;
        let start: number | null = null;

        function settle(remainingPasses: number) {
            const el = document.getElementById(targetId);
            if (el) {
                const finalY = getClampedTargetY(el);
                if (Math.abs(finalY - window.scrollY) > 4) {
                    window.scrollTo(0, finalY);
                    if (remainingPasses > 0) {
                        animateRaf = requestAnimationFrame(() => settle(remainingPasses - 1));
                        return;
                    }
                }
            }
            animateRaf = null;
            manualScrollTimeout = setTimeout(() => {
                isManualScrolling = false;
            }, 100);
        }

        function step(timestamp: number) {
            const el = document.getElementById(targetId);
            if (!el) {
                animateRaf = null;
                isManualScrolling = false;
                return;
            }
            if (!start) start = timestamp;
            const elapsed = timestamp - start;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3);
            const liveTargetY = getClampedTargetY(el);
            window.scrollTo(0, startY + (liveTargetY - startY) * ease);
            if (progress < 1) {
                animateRaf = requestAnimationFrame(step);
            } else {
                animateRaf = requestAnimationFrame(() => settle(3));
            }
        }
        animateRaf = requestAnimationFrame(step);
    }

    function scrollToCategory(catId: string) {
        selectedCategoryId = catId;
        const foundSection = filteredCategoriesWithGroups.find(c => c.category.id === catId);
        if (foundSection && foundSection.groups.length > 0) {
            selectedGroupId = foundSection.groups[0].groupId;
        } else {
            const foundCat = sortedCategories.find(c => c.id === catId);
            selectedGroupId = foundCat && foundCat.groupIds.length > 0 ? foundCat.groupIds[0] : '';
        }
        animateScrollToElement(catId);
    }

    function scrollToGroup(groupId: string, catId: string) {
        selectedCategoryId = catId;
        selectedGroupId = groupId;
        if (!document.getElementById(groupId)) {
            scrollToCategory(catId);
            return;
        }
        animateScrollToElement(groupId);
    }

    let highlightedAchId: string | null = null;
    let highlightTimeout: ReturnType<typeof setTimeout> | null = null;
    let lastHandledId: string | null = null;

    async function focusAchievement(achId: string) {
        if (!achId) return;
        const targetAch = (achievements as Record<string, AchievementData>)[achId];
        if (!targetAch) return;

        if (onlyIncomplete && isAchievementFullyCompleted(targetAch, $achievementStore[targetAch.id])) {
            onlyIncomplete = false;
        }
        if (selectedVersion !== 'all' && getAchievementAddedVersion(targetAch.id) !== selectedVersion) {
            selectedVersion = 'all';
        }
        if (searchQuery) {
            searchQuery = '';
        }

        const foundCat = sortedCategories.find((c) => c.groupIds.includes(targetAch.groupId));
        if (foundCat) {
            selectedCategoryId = foundCat.id;
        }
        selectedGroupId = targetAch.groupId;
        highlightedAchId = achId;

        if (!browser) return;

        if (typeof document !== 'undefined') {
            document.body.style.overflow = '';
        }

        await tick();

        isManualScrolling = true;
        let attempts = 0;
        function tryScroll() {
            const el = document.getElementById(achId);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => {
                    const el2 = document.getElementById(achId);
                    if (el2) {
                        const rect = el2.getBoundingClientRect();
                        const mid = window.innerHeight / 2;
                        if (Math.abs(rect.top + rect.height / 2 - mid) > 60) {
                            el2.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                    }
                    isManualScrolling = false;
                }, 400);
                return;
            }
            if (attempts < 30) {
                attempts++;
                setTimeout(tryScroll, 50);
            } else {
                isManualScrolling = false;
            }
        }
        setTimeout(tryScroll, 80);

        if (highlightTimeout) clearTimeout(highlightTimeout);
        highlightTimeout = setTimeout(() => {
            if (highlightedAchId === achId) {
                highlightedAchId = null;
            }
        }, 3000);
    }

    $: targetId = $page.url.searchParams.get('id') || ($page.url.hash ? $page.url.hash.slice(1) : '');
    $: if (browser && targetId && targetId !== lastHandledId) {
        lastHandledId = targetId;
        focusAchievement(targetId);
    }

    onMount(() => {
        loadAchievementsLocale($currentLocale || 'ru');

        const handleFocusEvent = (e: Event) => {
            const custom = e as CustomEvent<{ id: string }>;
            if (custom.detail?.id) {
                lastHandledId = custom.detail.id;
                focusAchievement(custom.detail.id);
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('resize', handleScroll, { passive: true });
        window.addEventListener('focus-achievement', handleFocusEvent);

        return () => {
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', handleScroll);
            window.removeEventListener('focus-achievement', handleFocusEvent);
            if (scrollRaf) cancelAnimationFrame(scrollRaf);
            if (animateRaf) cancelAnimationFrame(animateRaf);
            if (manualScrollTimeout) clearTimeout(manualScrollTimeout);
            if (highlightTimeout) clearTimeout(highlightTimeout);
        };
    });

    $: totalStats = getTotalProgress(achievements, $achievementStore);
    $: categoriesWithProgress = sortedCategories.map((cat) => {
        const groups = cat.groupIds.map((gid) => ({
            id: gid,
            stats: getCategoryProgress([gid], achievements, $achievementStore)
        }));
        return {
            ...cat,
            stats: getCategoryProgress(cat.groupIds, achievements, $achievementStore),
            groups
        };
    });

    $: filteredCategoriesWithGroups = (() => {
        const q = searchQuery.trim().toLowerCase();
        const results: {
            category: AchievementCategoryData;
            groups: { groupId: string; groupName: string; list: AchievementData[] }[];
        }[] = [];

        for (const cat of sortedCategories) {
            const catGroups: { groupId: string; groupName: string; list: AchievementData[] }[] = [];

            for (const gid of cat.groupIds) {
                const list: AchievementData[] = [];
                for (const ach of Object.values(achievements)) {
                    if (ach.groupId !== gid) continue;

                    if (onlyIncomplete && isAchievementFullyCompleted(ach, $achievementStore[ach.id])) {
                        continue;
                    }

                    const addedVer = getAchievementAddedVersion(ach.id);
                    if (selectedVersion !== 'all' && addedVer !== selectedVersion) {
                        continue;
                    }

                    if (q) {
                        const loc = achievementsLocaleData[ach.id];
                        const nameMatch = (loc?.name || ach.id).toLowerCase().includes(q);
                        const descMatch = Object.values(loc?.levels || {}).some((l: any) =>
                            (l?.desc || '').toLowerCase().includes(q) || (l?.completeDesc || '').toLowerCase().includes(q)
                        );
                        const plateMatch = (loc?.plating?.desc || '').toLowerCase().includes(q);

                        if (!nameMatch && !descMatch && !plateMatch) {
                            continue;
                        }
                    }

                    list.push(ach);
                }

                list.sort((a, b) => a.order - b.order);

                if (list.length > 0) {
                    const groupName = $t(`achGroups.${gid}`);
                    catGroups.push({ groupId: gid, groupName, list });
                }
            }

            if (catGroups.length > 0) {
                results.push({ category: cat, groups: catGroups });
            }
        }

        return results;
    })();

    $: {
        const allFilteredGroupIds = filteredCategoriesWithGroups.flatMap(c => c.groups.map(g => g.groupId));
        if (allFilteredGroupIds.length > 0 && !allFilteredGroupIds.includes(selectedGroupId)) {
            selectedGroupId = allFilteredGroupIds[0];
            const foundCat = sortedCategories.find(c => c.groupIds.includes(selectedGroupId));
            if (foundCat) {
                selectedCategoryId = foundCat.id;
            }
        }
    }
</script>

<svelte:head>
    <title>{$t('pages.achievements')} - Goyfield</title>
    <meta name="description" content={$t('seo.descriptions.achievements')} />
    <meta property="og:title" content={`${$t('pages.achievements')} - Goyfield`} />
    <meta property="og:description" content={$t('seo.descriptions.achievements')} />
</svelte:head>

<div class="w-full min-h-screen text-gray-100 flex flex-col">
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 md:mb-8">
        <div class="flex items-center gap-3">
            <h1 class="text-3xl md:text-5xl font-bold tracking-wide text-primary">
                {$t('pages.achievements')}
            </h1>

            <span
                class="bg-surface-control px-3.5 py-1 mt-1.5 text-xs md:text-sm font-bold text-primary rounded-full border border-line shrink-0 font-nums"
            >
                {totalStats.completed} {$t('achievements.of')} {totalStats.total}
            </span>
        </div>

        <div class="flex flex-wrap items-center gap-3.5 justify-start md:justify-end">
            <Button
                variant="roundSmall"
                color="gray"
                onClick={() => (syncModalOpen = true)}
                className="h-[38px] px-4"
            >
                <div class="flex items-center gap-2 text-xs md:text-sm font-bold">
                    <Icon name="refresh" class="w-4 h-4" />
                    <span>{$t('achievements.sync')}</span>
                </div>
            </Button>

            <div class="flex items-center gap-2.5 shrink-0 select-none">
                <span class="text-xs md:text-sm text-secondary font-medium">
                    {$t('achievements.onlyIncomplete')}
                </span>
                <SwitchButton bind:isActive={onlyIncomplete} />
            </div>

            <div class="min-w-[130px] shrink-0">
                <Select
                    options={versionOptions}
                    bind:value={selectedVersion}
                    variant="black"
                    className="w-full"
                />
            </div>

            <div class="relative flex-grow sm:flex-grow-0 sm:w-[280px]">
                <div class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                    <Icon name="search" class="w-4 h-4" />
                </div>

                <input
                    type="text"
                    bind:value={searchQuery}
                    placeholder={$t('achievements.searchPlaceholder')}
                    class="w-full h-[38px] pl-9 pr-8 bg-white dark:bg-[#343434] border border-line hover:bg-surface-hover focus:border-yellow-400 dark:focus:border-[#FFE145] rounded-full text-xs md:text-sm text-primary placeholder-gray-400 outline-none transition-all"
                />

                {#if searchQuery}
                    <button
                        on:click={() => (searchQuery = '')}
                        aria-label="Clear search"
                        class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-white"
                    >
                        <Icon name="close" class="w-3.5 h-3.5" />
                    </button>
                {/if}
            </div>
        </div>
    </div>

    <div class="flex flex-col lg:flex-row items-start gap-6 w-full flex-1">
        <div class="w-full lg:w-[260px] xl:w-[280px] shrink-0 flex flex-col gap-2 lg:sticky lg:top-4 z-20">
            {#each categoriesWithProgress as cat (cat.id)}
                {@const isSelected = selectedCategoryId === cat.id}
                {@const iconName = categoryIcons[cat.id] || 'achievement'}

                <div class="flex flex-col gap-1">
                    <button
                        on:click={() => scrollToCategory(cat.id)}
                        class="relative w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 select-none overflow-hidden {isSelected
                            ? 'bg-yellow-50/80 dark:bg-[#2D2D2D] border-yellow-400/80 dark:border-[#FFE145]/40 text-primary shadow-sm'
                            : 'bg-white/80 dark:bg-[#222222]/60 hover:bg-gray-100/80 dark:hover:bg-[#2D2D2D] border-gray-200 dark:border-transparent text-secondary'}"
                    >
                        <div
                            class="absolute -right-4 top-1/2 -translate-y-1/2 pointer-events-none select-none z-0 transition-all duration-200 {isSelected
                                ? 'text-[#d4b931] dark:text-[#FFE145] opacity-20'
                                : 'text-gray-400 opacity-[0.06]'}"
                        >
                            <Icon name="achPattern" class="w-36 h-auto" />
                        </div>

                        <div class="flex items-center gap-3 min-w-0 relative z-10">
                            <div
                                class="w-7 h-7 flex items-center justify-center shrink-0 transition-colors {isSelected
                                    ? 'text-[#d4b931] dark:text-[#FFE145]'
                                    : 'text-muted'}"
                            >
                                <Icon name={iconName} class="w-6 h-6" />
                            </div>

                            <div class="flex flex-col min-w-0">
                                <span class="text-sm font-bold truncate {isSelected ? 'text-primary' : 'text-primary'}">
                                    {$t(`achCategories.${cat.id}`)}
                                </span>
                                <span class="text-xs text-secondary font-nums">
                                    {cat.stats.completed}/{cat.stats.total} ({cat.stats.percent}%)
                                </span>
                            </div>
                        </div>

                        <div class="relative z-10 shrink-0 flex items-center">
                            {#if cat.stats.percent === 100 && cat.stats.total > 0}
                                <div class="w-5 h-5 rounded-full bg-yellow-400/20 dark:bg-[#FFE145]/20 flex items-center justify-center text-[#d4b931] dark:text-[#FFE145]">
                                    <Icon name="success" class="w-3.5 h-3.5" />
                                </div>
                            {/if}
                        </div>
                    </button>

                    {#if cat.groups.length > 1}
                        <div class="ml-4 pl-3 border-l border-line-dim flex flex-col gap-1 py-1">
                            {#each cat.groups as grp (grp.id)}
                                {@const isGrpSelected = selectedGroupId === grp.id}
                                <button
                                    on:click={() => scrollToGroup(grp.id, cat.id)}
                                    class="w-full text-left py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all flex items-center justify-between gap-2 select-none {isGrpSelected
                                        ? 'bg-yellow-100/80 text-[#92780c] dark:bg-[#2E2E2E] dark:text-[#FFE145] font-bold shadow-sm'
                                        : 'text-secondary hover:text-gray-900 hover:bg-gray-100 dark:hover:text-gray-200 dark:hover:bg-[#262626]'}"
                                >
                                    <span class="truncate">{$t(`achGroups.${grp.id}`)}</span>
                                    <span class="text-[11px] font-nums opacity-70 shrink-0">
                                        {grp.stats.completed}/{grp.stats.total}
                                    </span>
                                </button>
                            {/each}
                        </div>
                    {/if}
                </div>
            {/each}
        </div>

        <div class="hidden lg:block w-[1px] bg-gray-300 dark:bg-line-dim self-stretch shrink-0"></div>

        <div class="flex-1 w-full min-w-0 flex flex-col gap-10">
            {#if filteredCategoriesWithGroups.length === 0}
                <div class="flex flex-col items-center justify-center py-20 mt-10 text-gray-500 gap-3">
                    <Icon name="noData" class="w-12 h-12 opacity-40" />
                    <p class="font-medium">
                        {$t('achievements.empty')}
                    </p>
                </div>
            {:else}
                {#each filteredCategoriesWithGroups as catSection (catSection.category.id)}
                    <section id={catSection.category.id} class="scroll-mt-6 flex flex-col gap-6">
                        <div class="flex items-center gap-3 border-b border-line pb-3">
                            <div class="w-8 h-8 flex items-center justify-center text-primary shrink-0">
                                <Icon name={categoryIcons[catSection.category.id] || 'achievement'} class="w-7 h-7" />
                            </div>
                            <h3 class="text-xl md:text-2xl font-black text-primary tracking-wide">
                                {$t(`achCategories.${catSection.category.id}`)}
                            </h3>
                        </div>

                        <div class="flex flex-col gap-8">
                            {#each catSection.groups as group (group.groupId)}
                                <div
                                    id={group.groupId}
                                    class="scroll-mt-6 flex flex-col gap-3.5"
                                    style="content-visibility: auto; contain-intrinsic-size: auto {Math.max(1, Math.ceil(group.list.length / 2)) * 185 + 48}px;"
                                >
                                    {#if catSection.groups.length > 1}
                                        <h4 class="text-base md:text-lg font-bold text-secondary tracking-wide">
                                            {group.groupName}
                                        </h4>
                                    {/if}

                                    <div
                                        class="grid gap-4"
                                        style="grid-template-columns: repeat(auto-fill, minmax(min(100%, 445px), 1fr));"
                                    >
                                        {#each group.list as ach (ach.id)}
                                            <AchievementCard
                                                achievement={ach}
                                                localeData={achievementsLocaleData[ach.id]}
                                                latestVersion={latestVersion}
                                                addedVersion={getAchievementAddedVersion(ach.id)}
                                                isHighlighted={highlightedAchId === ach.id}
                                            />
                                        {/each}
                                    </div>
                                </div>
                            {/each}
                        </div>
                    </section>
                {/each}
            {/if}
        </div>
    </div>
</div>

<AchievementSyncModal
    isOpen={syncModalOpen}
    on:close={() => (syncModalOpen = false)}
/>

