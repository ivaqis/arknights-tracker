<script lang="ts" module>
    import { writable } from "svelte/store";
    const selectedVersionStore = writable("");
</script>

<script lang="ts">
    import { t } from "$lib/i18n";
    import { currentLocale, normalizeLocale } from "$lib/stores/locale";
    import { changelogData } from "$lib/data/versions";
    import { equipment } from "$lib/data/items/equipment";
    import { characters } from "$lib/data/characters";
    import { weapons } from "$lib/data/weapons";
    import { enemies } from "$lib/data/enemies";
    import { banners } from "$lib/data/banners";
    import { rawEvents } from "$lib/data/timeline";
    import { achievements, achievementCategories } from "$lib/data/achievements";
    import AchievementCard from "$lib/components/achievements/AchievementCard.svelte";

    import Select from "$lib/components/Select.svelte";
    import FilterPills from "$lib/components/FilterPills.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import OperatorCard from "$lib/components/cards/OperatorCard.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import { page } from "$app/stores";
    import BannerModal from "$lib/components/modals/BannerModal.svelte";
    import { itemStorage } from "$lib/dataStorages/items/itemStorage";
    import ItemStackCard from "$lib/components/cards/ItemStackCard.svelte";
    import { openItemModal } from "$lib/stores/itemModal";

    $: versionOptions = changelogData
        .map((v) => ({
            value: v.version,
            label: `${$t("systemNames.version")} ${v.version}`,
        }))
        .sort((a, b) =>
            b.value.localeCompare(a.value, undefined, { numeric: true }),
        );

    let bannerForModal: any = null;

    $: urlVersion = $page.url.searchParams.get("version");
    $: if (urlVersion && changelogData.some((v) => v.version === urlVersion)) {
        $selectedVersionStore = urlVersion;
    } else if (!$selectedVersionStore && versionOptions.length > 0) {
        $selectedVersionStore = versionOptions[0].value;
    }

    const latestVersion = [...changelogData].sort((a, b) =>
        b.version.localeCompare(a.version, undefined, { numeric: true }),
    )[0]?.version || '1.0';

    const achievementLocaleModules = import.meta.glob(
        '/src/lib/locales/*/achievements.json'
    );
    let achievementsLocaleData: Record<string, any> = {};

    async function loadAchievementsLocale(localeCode: string) {
        let safeLang = (localeCode || 'ru').toLowerCase().replace('-', '');
        if (safeLang.startsWith('en')) safeLang = 'en';
        else if (safeLang.startsWith('ru')) safeLang = 'ru';

        const path = `/src/lib/locales/${safeLang}/achievements.json`;
        const fallbackPath = '/src/lib/locales/en/achievements.json';

        const loader = achievementLocaleModules[path] || achievementLocaleModules[fallbackPath];
        if (loader) {
            try {
                const mod = await loader() as any;
                achievementsLocaleData = mod.default || mod;
            } catch (e) {
                console.error('Failed to load achievements locale', e);
            }
        }
    }

    const itemLocaleModules = import.meta.glob(
        '/src/lib/locales/*/items.json',
    );
    let itemsLocaleData: Record<string, any> = {};

    async function loadItemsLocale(localeCode: string) {
        let safeLang = (localeCode || 'ru').toLowerCase().replace('-', '');
        if (safeLang.startsWith('en')) safeLang = 'en';
        else if (safeLang.startsWith('ru')) safeLang = 'ru';

        const path = `/src/lib/locales/${safeLang}/items.json`;
        const fallbackPath = '/src/lib/locales/en/items.json';

        const loader = itemLocaleModules[path] || itemLocaleModules[fallbackPath];
        if (loader) {
            try {
                const mod = await loader() as any;
                itemsLocaleData = mod.default || mod;
            } catch (e) {
                console.error('Failed to load items locale', e);
            }
        }
    }

    $: if ($currentLocale) {
        loadAchievementsLocale($currentLocale);
        loadItemsLocale($currentLocale);
    }

    $: currentVersionData = changelogData.find(
        (v) => v.version === $selectedVersionStore,
    ) || {
        characters: [],
        weapons: [],
        equipment: [],
        enemies: [],
        achievements: [],
        items: [],
    };

    $: displayCharacters = (currentVersionData.characters || []).map((id: string) => ({
        ...characters[id],
        id,
    }));

    $: displayWeapons = (currentVersionData.weapons || []).map((id: string) => ({
        ...weapons[id],
        id,
    }));

    $: displayEquipment = (currentVersionData.equipment || []).map((id: string) => ({
        id,
        ...equipment[id],
    }));

    $: displayEnemies = (currentVersionData.enemies || []).map((id: string) => ({
        id,
        ...enemies[id],
    }));

    const achCategoryIcons: Record<string, string> = {
        achv_type_quest: "achQuest",
        achv_type_battle: "achBattle",
        achv_type_adventure: "achAdventure",
        achv_type_growth: "achGrowth",
        achv_type_factory: "achFactory",
        achv_type_social: "achSocial",
        achv_type_event: "achEvent",
        achv_type_hide: "achHide",
    };

    $: displayAchievements = (currentVersionData.achievements || [])
        .map((id: string) => achievements[id])
        .filter(Boolean);

    $: achievementsByType = displayAchievements.reduce((acc: Record<string, any[]>, ach: any) => {
        const typeKey = ach.type || "achv_type_other";
        if (!acc[typeKey]) acc[typeKey] = [];
        acc[typeKey].push(ach);
        return acc;
    }, {});

    $: sortedAchievementTypes = Object.keys(achievementsByType).sort(
        (a, b) =>
            (achievementCategories[a]?.priority ?? 99) -
            (achievementCategories[b]?.priority ?? 99),
    );

    $: displayItems = (currentVersionData.items || [])
        .map((id: string) => itemStorage.byId.get(id))
        .filter((it: any) => it !== null && it !== undefined)
        .sort((a: any, b: any) => (b.rarity || 1) - (a.rarity || 1));

    $: itemsByCategory = displayItems.reduce((acc: Record<string, any[]>, item: any) => {
        const category =
            itemsLocaleData[item.id]?.type ||
            (item.groupId
                ? $t(`sort.itemGroups.${item.groupId}`)
                : $t("sort.itemGroups.other"));
        if (!acc[category]) acc[category] = [];
        acc[category].push(item);
        return acc;
    }, {});

    $: sortedItemCategories = Object.keys(itemsByCategory).sort((a, b) =>
        a.localeCompare(b, $currentLocale),
    );

    $: displayBanners = banners
        .filter(
            (b) =>
                b.version === $selectedVersionStore &&
                b.showOnMain !== false &&
                b.id !== "standard_01" &&
                b.id !== "new_player_01" &&
                !b.id.includes("constant") &&
                b.endTime !== null,
        )
        .sort(
            (a, b) =>
                new Date(a.startTime).getTime() -
                new Date(b.startTime).getTime(),
        );

    $: displayEvents = rawEvents.filter((ev) => ev.version === $selectedVersionStore);

    $: eventsByType = displayEvents.reduce((acc: Record<string, any[]>, ev: any) => {
        const type = ev.type || "other";
        if (!acc[type]) acc[type] = [];
        acc[type].push(ev);
        return acc;
    }, {});

    const typeOrder = [
        "signIn",
        "inGame",
        "inGamePermanent",
        "protoPass",
        "web",
        "mailEvent",
    ];
    $: sortedEventTypes = Object.keys(eventsByType).sort((a, b) => {
        const idxA = typeOrder.indexOf(a);
        const idxB = typeOrder.indexOf(b);
        if (idxA === -1 && idxB === -1) return a.localeCompare(b);
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
    });

    $: eventTypeLabels = {
        signIn:
            $t("events.type.signIn") !== "events.type.signIn"
                ? $t("events.type.signIn")
                : "События входа",
        inGame:
            $t("events.type.inGame") !== "events.type.inGame"
                ? $t("events.type.inGame")
                : "Игровые события",
        inGamePermanent:
            $t("events.type.inGamePermanent") !== "events.type.inGamePermanent"
                ? $t("events.type.inGamePermanent")
                : "Постоянные события",
        web:
            $t("events.type.web") !== "events.type.web"
                ? $t("events.type.web")
                : "Веб-события",
        mailEvent:
            $t("events.type.mailEvent") !== "events.type.mailEvent"
                ? $t("events.type.mailEvent")
                : "Почтовые события",
        protoPass:
            $t("events.type.protoPass") !== "events.type.protoPass"
                ? $t("events.type.protoPass")
                : "Протопропуск",
    };

    const typeIcons: Record<string, string> = {
        signIn: "signIn",
        inGame: "clock",
        inGamePermanent: "permanent",
        web: "link",
        mailEvent: "mail",
        protoPass: "protoPass",
    };

    $: equipmentByPack = displayEquipment.reduce((acc: Record<string, any[]>, eq: any) => {
        const packName = eq.pack || "none";
        if (!acc[packName]) acc[packName] = [];
        acc[packName].push(eq);
        return acc;
    }, {});

    $: packKeys = Object.keys(equipmentByPack).sort();

    $: availableSections = [
        { id: "banners", label: $t("systemNames.banners"), count: displayBanners.length },
        { id: "characters", label: $t("pages.operators"), count: displayCharacters.length },
        { id: "weapons", label: $t("pages.weapons"), count: displayWeapons.length },
        { id: "equipment", label: $t("pages.equipment"), count: displayEquipment.length },
        { id: "enemies", label: $t("pages.enemies"), count: displayEnemies.length },
        { id: "items", label: $t("pages.items"), count: displayItems.length },
        { id: "events", label: $t("sidebar.events"), count: displayEvents.length },
        { id: "achievements", label: $t("pages.achievements"), count: displayAchievements.length },
    ].filter((s) => s.count > 0);

    let selectedSections: string[] = [];
    let isAllSectionsSelected = true;

    $: {
        const allIds = availableSections.map((s) => s.id);
        if (isAllSectionsSelected) {
            selectedSections = allIds;
        } else {
            const valid = selectedSections.filter((id) => allIds.includes(id));
            if (valid.length === 0) {
                selectedSections = allIds;
                isAllSectionsSelected = true;
            } else if (valid.length !== selectedSections.length) {
                selectedSections = valid;
            }
        }
    }

    function handleSectionsChange(next: (string | number)[]) {
        const strNext = next.map(String);
        const allIds = availableSections.map((s) => s.id);
        isAllSectionsSelected = strNext.length === allIds.length;
        selectedSections = strNext;
    }

    function formatBannerDate(dateStr: string, loc: string) {
        if (!dateStr) return "";
        try {
            const onlyDate = dateStr.split(" ")[0];
            const [year, month, day] = onlyDate.split("-").map(Number);
            const dateObj = new Date(Date.UTC(year, month - 1, day));
            if (isNaN(dateObj.getTime())) return onlyDate;
            let targetLoc = normalizeLocale(loc);
            return new Intl.DateTimeFormat(targetLoc, {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "UTC",
            }).format(dateObj);
        } catch (e) {
            console.error("Format date error:", e);
            return dateStr.split(" ")[0];
        }
    }
</script>

<svelte:head>
    <title>{$t("pages.changelog")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.changelog")} />
    <meta property="og:title" content={`${$t("pages.changelog")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.changelog")} />
</svelte:head>

{#if bannerForModal}
    <BannerModal
        banner={bannerForModal}
        on:close={() => (bannerForModal = null)}
    />
{/if}

<div class="max-w-[100%] max-h-[100%] justify-start min-h-screen">
    <div class="flex flex-col gap-3 mb-6 font-sdk">
        <div class="flex items-baseline flex-wrap gap-2 md:gap-3">
            <h1
                class="text-3xl md:text-5xl tracking-wide text-primary"
            >
                {$t("pages.changelog")}
            </h1>
        </div>
    </div>

    <div class="flex max-w-[800px] z-50 mb-4">
        <Select
            options={versionOptions}
            bind:value={$selectedVersionStore}
            placeholder="Select version"
            variant="black"
        />
    </div>

    {#if availableSections.length > 1}
        <div class="mb-6">
            <FilterPills
                options={availableSections}
                selected={selectedSections}
                on:change={(e) => handleSectionsChange(e.detail)}
            />
        </div>
    {/if}

    <div class="w-full xl:w-[80%] pb-12 flex flex-col gap-3 relative">
        {#if displayBanners.length > 0 && selectedSections.includes("banners")}
            <div class="flex flex-col gap-3 animate-fadeIn">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2"
                >
                    {$t("systemNames.banners")}
                </h3>

                <div
                    class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-3.5 justify-start"
                >
                    {#each displayBanners as banner (banner.id)}
                        <div class="flex flex-col gap-1.5">
                            <div
                                role="button"
                                tabindex="0"
                                class="relative w-full aspect-[16/9] hover:outline-white hover:dark:outline-white transition-all duration-200 hover:outline-2 bg-surface-muted rounded-lg overflow-hidden shadow-sm group cursor-pointer outline-none focus:ring-2 focus:ring-[#FACC15] select-none hover:shadow-md"
                                on:click={() => (bannerForModal = banner)}
                                on:keydown={(e) =>
                                    (e.key === "Enter" || e.key === " ") &&
                                    (bannerForModal = banner)}
                            >
                                <Image
                                    id={banner.id}
                                    interactive={true}
                                    variant={banner.type === "web" ||
                                    banner.type === "ingame"
                                        ? "event-icon"
                                        : "banner-icon"}
                                    className="w-full h-full object-cover"
                                    alt={banner.name}
                                />
                                <div
                                    class="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-80 pointer-events-none"
                                ></div>

                                <div
                                    class="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-black/60 backdrop-blur-md rounded text-[8px] xl:text-[8px] 2xl:text-[9px] font-bold text-white border border-white/10 pointer-events-none"
                                >
                                    {$t(
                                        `bannerTypes.${banner.type === "weapon" ? "weapon-all" : banner.type}`,
                                    )}
                                </div>
                            </div>

                            <div class="px-0.5 flex flex-col">
                                <h4
                                    class="font-bold font-sdk text-primary text-xs leading-tight line-clamp-2"
                                >
                                    {$t(`banners.${banner.id}`) !==
                                    `banners.${banner.id}`
                                        ? $t(`banners.${banner.id}`)
                                        : banner.name}
                                </h4>
                                {#if banner.startTime}
                                    <div
                                        class="text-[9px] font-nums font-medium text-secondary truncate mt-0.5"
                                    >
                                        {formatBannerDate(
                                            banner.startTime,
                                            $currentLocale,
                                        )} — {banner.endTime
                                            ? formatBannerDate(
                                                  banner.endTime,
                                                  $currentLocale,
                                              )
                                            : "∞"}
                                    </div>
                                {/if}
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayCharacters.length > 0 && selectedSections.includes("characters")}
            <div class="flex flex-col gap-4 animate-fadeIn">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2"
                >
                    {$t("pages.operators")}
                </h3>

                <div
                    class="ml-1 grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-6 justify-start"
                >
                    {#each displayCharacters as char (char.id)}
                        <div class="flex justify-center transition-transform">
                            <OperatorCard operator={char} isNew={false} />
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayWeapons.length > 0 && selectedSections.includes("weapons")}
            <div class="flex flex-col gap-4 animate-fadeIn">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2 mt-4"
                >
                    {$t("pages.weapons")}
                </h3>

                <div
                    class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-4 justify-start"
                >
                    {#each displayWeapons as wpn (wpn.id)}
                        <div class="flex justify-center transition-transform">
                            <WeaponCard weapon={wpn} isNew={false} isEquipment={false} asLink={false} onClick={() => openItemModal(wpn.id)} />
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayEquipment.length > 0 && selectedSections.includes("equipment")}
            <div class="flex flex-col gap-4 animate-fadeIn">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2 mt-4"
                >
                    {$t("pages.equipment")}
                </h3>

                <div class="flex flex-col gap-3">
                    {#each packKeys as packName (packName)}
                        <div class="flex flex-col gap-2" style="content-visibility: auto; contain-intrinsic-size: auto 220px;">
                            <h4
                                class="text-lg font-bold text-secondary font-sdk"
                            >
                                {$t(`packs.${packName}`) || packName}
                            </h4>

                            <div
                                class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-5 justify-start"
                            >
                                {#each equipmentByPack[packName] as eq (eq.id)}
                                    <div
                                        class="flex justify-center transition-transform"
                                    >
                                        <WeaponCard
                                            weapon={eq}
                                            isEquipment={true}
                                            isNew={false}
                                        />
                                    </div>
                                {/each}
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayEnemies.length > 0 && selectedSections.includes("enemies")}
            <div class="flex flex-col gap-4 animate-fadeIn" style="content-visibility: auto; contain-intrinsic-size: auto 320px;">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2 mt-4"
                >
                    {$t("pages.enemies")}
                </h3>

                <div
                    class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-4 justify-start"
                >
                    {#each displayEnemies as eny (eny.id)}
                        <div class="flex justify-center transition-transform">
                            <WeaponCard weapon={eny} isNew={false} hideDarkness={true} hidePot={false} isEnemy={true} />
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayItems.length > 0 && selectedSections.includes("items")}
            <div class="flex flex-col gap-4 animate-fadeIn">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2 mt-4"
                >
                    {$t("pages.items")}
                </h3>

                <div class="flex flex-col gap-4">
                    {#each sortedItemCategories as category (category)}
                        <div class="flex flex-col gap-2" style="content-visibility: auto; contain-intrinsic-size: auto 260px;">
                            <h4
                                class="text-lg font-bold text-secondary font-sdk"
                            >
                                {category}
                            </h4>

                            <div
                                class="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] md:grid-cols-[repeat(auto-fill,110px)] gap-4 justify-start"
                            >
                                {#each itemsByCategory[category] as item (item.id)}
                                    <button
                                        type="button"
                                        class="relative w-[110px] h-[110px] rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300 focus:outline-none"
                                        on:click|preventDefault|stopPropagation={() => openItemModal(item.id)}
                                    >
                                        <ItemStackCard
                                            {item}
                                            isNew={false}
                                            showHoverEffect={true}
                                            showTooltip={true}
                                        />
                                    </button>
                                {/each}
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayEvents.length > 0 && selectedSections.includes("events")}
            <div class="flex flex-col gap-6 animate-fadeIn mt-4">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2"
                >
                    {$t("sidebar.events")}
                </h3>

                <div class="flex flex-col gap-6">
                    {#each sortedEventTypes as type (type)}
                        <div class="flex flex-col gap-2" style="content-visibility: auto; contain-intrinsic-size: auto 240px;">
                            <h4
                                class="text-lg font-bold text-secondary font-sdk pb-1 border-b border-gray-300 dark:border-[#3b3b3b] flex items-center gap-2"
                            >
                                {#if typeIcons[type]}
                                    <Icon name={typeIcons[type]} class="w-5 h-5 opacity-80 text-current" />
                                {/if}
                                <span>{(eventTypeLabels as Record<string, string>)[type] || type}</span>
                            </h4>

                            <div
                                class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-3.5 justify-start"
                            >
                                {#each eventsByType[type] as ev (ev.id)}
                                    <div class="flex flex-col gap-1.5">
                                        <div
                                            role="button"
                                            tabindex="0"
                                            class="relative w-full aspect-[16/9] hover:outline-white hover:dark:outline-white transition-all duration-200 hover:outline-2 bg-surface-muted rounded-lg overflow-hidden shadow-sm group cursor-pointer outline-none focus:ring-2 focus:ring-[#FACC15] select-none hover:shadow-md"
                                            on:click={() =>
                                                (bannerForModal = ev)}
                                            on:keydown={(e) =>
                                                (e.key === "Enter" ||
                                                    e.key === " ") &&
                                                (bannerForModal = ev)}
                                        >
                                            <Image
                                                id={ev.icon}
                                                interactive={true}
                                                variant="event-icon"
                                                className="w-full h-full object-cover"
                                                alt={$t(ev.title) !== ev.title
                                                    ? $t(ev.title)
                                                    : ev.name || ev.title}
                                            />
                                            <div
                                                class="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-80 pointer-events-none"
                                            ></div>
                                        </div>

                                        <div class="px-0.5 flex flex-col">
                                            <h5
                                                class="font-bold font-sdk text-primary text-xs leading-tight line-clamp-2"
                                            >
                                                {$t(ev.title) !== ev.title
                                                    ? $t(ev.title)
                                                    : ev.name || ev.title}
                                            </h5>
                                            {#if ev.startTime}
                                                <div
                                                    class="text-[9px] font-nums font-medium text-secondary truncate mt-0.5"
                                                >
                                                    {formatBannerDate(
                                                        ev.startTime,
                                                        $currentLocale,
                                                    )} — {ev.endTime
                                                        ? formatBannerDate(
                                                              ev.endTime,
                                                              $currentLocale,
                                                          )
                                                        : "∞"}
                                                </div>
                                            {/if}
                                        </div>
                                    </div>
                                {/each}
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayAchievements.length > 0 && selectedSections.includes("achievements")}
            <div class="flex flex-col gap-4 animate-fadeIn mt-4">
                <h3
                    class="text-2xl font-bold text-primary font-sdk flex items-center gap-2"
                >
                    {$t("pages.achievements")}
                </h3>

                <div class="flex flex-col gap-5">
                    {#each sortedAchievementTypes as typeKey (typeKey)}
                        <div class="flex flex-col gap-2.5" style="content-visibility: auto; contain-intrinsic-size: auto 320px;">
                            <h4
                                class="text-lg font-bold text-secondary font-sdk flex items-center gap-2"
                            >
                                {#if achCategoryIcons[typeKey]}
                                    <Icon
                                        name={achCategoryIcons[typeKey]}
                                        class="w-5 h-5 opacity-80"
                                    />
                                {/if}
                                <span>{$t(`achCategories.${typeKey}`)}</span>
                            </h4>

                            <div
                                class="grid gap-4"
                                style="grid-template-columns: repeat(auto-fill, minmax(min(100%, 445px), 1fr));"
                            >
                                {#each achievementsByType[typeKey] as ach (ach.id)}
                                    <AchievementCard
                                        achievement={ach}
                                        localeData={achievementsLocaleData[ach.id]}
                                        isNew={false}
                                        {latestVersion}
                                        addedVersion={$selectedVersionStore}
                                        hideAddedVersion={true}
                                    />
                                {/each}
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        {#if displayBanners.length === 0 && displayCharacters.length === 0 && displayWeapons.length === 0 && displayEquipment.length === 0 && displayEnemies.length === 0 && displayItems.length === 0 && displayEvents.length === 0 && displayAchievements.length === 0}
            <div
                class="text-center py-20 text-gray-400 italic flex flex-col items-center justify-center bg-surface-muted rounded-2xl border border-dashed border-line animate-fadeIn"
            >
                <Icon name="noData" class="w-10 h-10 mb-3 opacity-30" />
                <p class="text-sm font-medium">
                    {$t("emptyState.noChanges")}
                </p>
            </div>
        {/if}
    </div>
</div>

