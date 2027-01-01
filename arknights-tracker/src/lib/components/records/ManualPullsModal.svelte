<script lang="ts">
    import { createEventDispatcher, onDestroy } from "svelte";
    import { flip } from "svelte/animate";
    import { fade, scale } from "svelte/transition";
    import Button from "$lib/components/Button.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import MaskedDateInput from "$lib/components/records/MaskedDateInput.svelte";
    import { PullDateHelper } from "$lib/classes/pulls/PullDateHelper";
    import { banners, type BannerData } from "$lib/data/banners";
    import { characters } from "$lib/data/characters";
    import { weapons } from "$lib/data/weapons";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import { currentUiLocale, normalizeLocale } from "$lib/stores/locale";
    import { addNotification } from "$lib/stores/notifications";
    import { pullData } from "$lib/stores/pulls";
    import {
        buildManualStorageFromDrafts,
        computeDraftRowMetrics,
        computeManualDraftDiff,
        getAllowedGameIdsForBanner,
        isManualDateOutOfBannerRange,
        isWeaponBannerData,
        loadDraftsFromManualStorage,
        validateManualDateIso,
        type ManualDraftPull
    } from "$lib/utils/manualPullsUtils";

    export let isOpen = false;
    export let onClose: () => void = () => {};

    const dispatch = createEventDispatcher();
    const { currentAccount } = accountStore;

    let initialByBanner: Record<string, ManualDraftPull[]> = {};
    let draftByBanner: Record<string, ManualDraftPull[]> = {};
    let selectedBannerIds: string[] = [];
    let activeBannerId: string | null = null;

    let showBannerDropdown = false;
    let bannerSearchQuery = "";
    let bannerAddBtnEl: HTMLButtonElement | undefined;
    let bannerDropdownPos = { top: 0, left: 0 };

    function toggleBannerDropdown() {
        if (showBannerDropdown) {
            showBannerDropdown = false;
            return;
        }
        if (bannerAddBtnEl && typeof window !== "undefined") {
            const rect = bannerAddBtnEl.getBoundingClientRect();
            const dropdownWidth = Math.min(340, window.innerWidth - 24);
            const left = Math.max(12, Math.min(rect.left, window.innerWidth - dropdownWidth - 12));
            const top = Math.min(rect.bottom + 8, window.innerHeight - 360);
            bannerDropdownPos = { top: Math.max(12, top), left };
        }
        showBannerDropdown = true;
        openPickerUid = null;
        bannerSearchQuery = "";
    }

    let openPickerUid: string | null = null;
    let itemSearchQuery = "";
    let itemPickerPos = { top: 0, left: 0 };

    let draggedRowUid: string | null = null;
    let dropInsertIndex: number | null = null;
    let scrollContainerEl: HTMLDivElement | undefined;
    let rowsListEl: HTMLDivElement | undefined;
    let autoScrollRafId: number | null = null;
    let lastPointerY = 0;

    let showSaveConfirm = false;
    let showDiscardConfirm = false;
    let invalidDateUids = new Set<string>();

    let initializedForOpen = false;
    let modalOpenedAt = Date.now();

    $: serverId = $currentAccount?.serverId || "3";

    $: if (isOpen && !initializedForOpen) {
        initFromStore();
        initializedForOpen = true;
    } else if (!isOpen && initializedForOpen) {
        stopAutoScroll();
        initializedForOpen = false;
        showBannerDropdown = false;
        openPickerUid = null;
        showSaveConfirm = false;
        showDiscardConfirm = false;
        invalidDateUids = new Set();
    }

    $: if (typeof document !== "undefined") {
        if (isOpen) {
            document.body.classList.add("overflow-hidden");
        } else {
            document.body.classList.remove("overflow-hidden");
        }
    }

    onDestroy(() => {
        stopAutoScroll();
        if (typeof document !== "undefined") {
            document.body.classList.remove("overflow-hidden");
            document.body.classList.remove("cursor-grabbing");
        }
    });

    function cloneDraftMap(map: Record<string, ManualDraftPull[]>): Record<string, ManualDraftPull[]> {
        const res: Record<string, ManualDraftPull[]> = {};
        Object.entries(map).forEach(([k, list]) => {
            res[k] = list.map((item) => ({ ...item }));
        });
        return res;
    }

    function initFromStore() {
        modalOpenedAt = Date.now();
        const saved = loadDraftsFromManualStorage(pullData.getManualData(), serverId);
        initialByBanner = cloneDraftMap(saved);
        draftByBanner = cloneDraftMap(saved);
        selectedBannerIds = Object.keys(saved);
        activeBannerId = selectedBannerIds[0] || null;
        bannerSearchQuery = "";
        itemSearchQuery = "";
        showBannerDropdown = false;
        openPickerUid = null;
        showSaveConfirm = false;
        showDiscardConfirm = false;
        invalidDateUids = new Set();
    }

    function getBannerById(id: string | null): BannerData | undefined {
        if (!id) return undefined;
        return banners.find((b) => b.id === id);
    }

    function getBannerTitle(banner: BannerData | undefined, fallbackId = ""): string {
        if (!banner) return fallbackId;
        const key = `banners.${banner.id}`;
        const translated = $t(key);
        return translated !== key ? translated : banner.name;
    }

    function getBannerTitleById(id: string): string {
        return getBannerTitle(getBannerById(id), id);
    }

    function formatShortDate(dateStr: string | null | undefined, locale: string): string {
        if (!dateStr) return "";
        const parsed = new Date(dateStr.replace(" ", "T"));
        if (Number.isNaN(parsed.getTime())) return "";
        const loc = normalizeLocale(locale);
        try {
            return new Intl.DateTimeFormat(loc, {
                day: "2-digit",
                month: "2-digit",
                year: "2-digit"
            }).format(parsed);
        } catch {
            const y = String(parsed.getFullYear()).slice(-2);
            const m = String(parsed.getMonth() + 1).padStart(2, "0");
            const d = String(parsed.getDate()).padStart(2, "0");
            return `${d}.${m}.${y}`;
        }
    }

    function getBannerDateRange(banner: BannerData, locale: string): string {
        const start = formatShortDate(banner.startTime, locale);
        const end = banner.endTime ? formatShortDate(banner.endTime, locale) : $t("permanent");
        if (!start) return end;
        return `${start} - ${end}`;
    }

    function isBannerReleased(banner: BannerData, srvId: string, nowMs: number): boolean {
        const { startStr } = PullDateHelper.getBannerDates(banner, srvId);
        const parsed = PullDateHelper.parseDateWithServer(startStr, srvId);
        if (!parsed) return true;
        return parsed.getTime() <= nowMs;
    }

    $: sortedBanners = banners
        .filter((b) => isBannerReleased(b, serverId, modalOpenedAt))
        .sort((a, b) => {
            const aPerm = !a.endTime ? 1 : 0;
            const bPerm = !b.endTime ? 1 : 0;
            if (aPerm !== bPerm) return aPerm - bPerm;
            const aStart = new Date(a.startTime.replace(" ", "T")).getTime() || 0;
            const bStart = new Date(b.startTime.replace(" ", "T")).getTime() || 0;
            return bStart - aStart;
        });

    $: filteredBannerOptions = sortedBanners.filter((b) => {
        const q = bannerSearchQuery.trim().toLowerCase();
        if (!q) return true;
        const title = getBannerTitle(b).toLowerCase();
        if (title.includes(q) || b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q)) {
            return true;
        }
        const isWeap = isWeaponBannerData(b);
        const featuredIds = [...(b.featured6 || []), ...(b.featured5 || [])];
        return featuredIds.some((id) => {
            const rawName = isWeap ? weapons[id]?.name : characters[id]?.name;
            const localized = getItemLabel(id, rawName || id, isWeap ? "weapon" : "character").toLowerCase();
            return (
                localized.includes(q) ||
                (rawName ? rawName.toLowerCase().includes(q) : false) ||
                id.toLowerCase().includes(q)
            );
        });
    });

    $: activeBanner = getBannerById(activeBannerId);
    $: isActiveWeaponBanner = isWeaponBannerData(activeBanner);
    $: activeDrafts = activeBannerId ? (draftByBanner[activeBannerId] || []) : [];
    $: activeMetrics = computeDraftRowMetrics(activeDrafts, activeBanner?.type);
    $: diff = computeManualDraftDiff(initialByBanner, draftByBanner, serverId);
    $: hasInvalidDates = (() => {
        if (invalidDateUids.size > 0) return true;
        for (const list of Object.values(draftByBanner)) {
            for (const row of list) {
                if (validateManualDateIso(row.manualDate) !== "ok") return true;
            }
        }
        return false;
    })();

    $: gachaCharacters = Object.values(characters).filter(
        (c) => c.id !== "endministrator1" && c.id !== "endministrator2"
    );

    $: gachaWeapons = Object.values(weapons);

    function getItemLabel(itemId: string, name: string, type: "character" | "weapon"): string {
        const key = type === "weapon" ? `weaponsList.${itemId}` : `characters.${itemId}`;
        const translated = $t(key);
        return translated !== key ? translated : name;
    }

    function getDefaultItemForBanner(banner: BannerData): {
        itemId: string;
        name: string;
        rarity: number;
        type: "character" | "weapon";
    } {
        const allowed = getAllowedGameIdsForBanner(banner);
        if (isWeaponBannerData(banner)) {
            const pool = allowed ? gachaWeapons.filter((w) => w.gameId && allowed.has(w.gameId)) : gachaWeapons;
            const list = pool.length > 0 ? pool : gachaWeapons;
            const fourStar = list.find((w) => w.rarity === 4) || list[0];
            return {
                itemId: fourStar.id,
                name: fourStar.name,
                rarity: fourStar.rarity,
                type: "weapon"
            };
        }
        const pool = allowed ? gachaCharacters.filter((c) => c.gameId && allowed.has(c.gameId)) : gachaCharacters;
        const list = pool.length > 0 ? pool : gachaCharacters;
        const fourStar = list.find((c) => c.rarity === 4) || list[0];
        return {
            itemId: fourStar.id,
            name: fourStar.name,
            rarity: fourStar.rarity,
            type: "character"
        };
    }

    function getSelectableItems(banner: BannerData | undefined) {
        const isWeapon = isWeaponBannerData(banner);
        const allowed = getAllowedGameIdsForBanner(banner);
        const featuredSet = new Set<string>([
            ...(banner?.featured6 || []),
            ...(banner?.featured5 || [])
        ]);

        const rawWeapons = allowed
            ? gachaWeapons.filter((w) => w.gameId && allowed.has(w.gameId))
            : gachaWeapons;
        const rawChars = allowed
            ? gachaCharacters.filter((c) => c.gameId && allowed.has(c.gameId))
            : gachaCharacters;

        const list = isWeapon
            ? (rawWeapons.length > 0 ? rawWeapons : gachaWeapons).map((w) => ({
                  itemId: w.id,
                  name: w.name,
                  label: getItemLabel(w.id, w.name, "weapon"),
                  rarity: w.rarity,
                  type: "weapon" as const,
                  isFeatured: featuredSet.has(w.id)
              }))
            : (rawChars.length > 0 ? rawChars : gachaCharacters).map((c) => ({
                  itemId: c.id,
                  name: c.name,
                  label: getItemLabel(c.id, c.name, "character"),
                  rarity: c.rarity,
                  type: "character" as const,
                  isFeatured: featuredSet.has(c.id)
              }));

        return list.sort((a, b) => {
            if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
            if (a.rarity !== b.rarity) return b.rarity - a.rarity;
            return a.label.localeCompare(b.label);
        });
    }

    $: selectableItems = getSelectableItems(activeBanner);
    $: filteredSelectableItems = selectableItems.filter((item) => {
        const q = itemSearchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
            item.label.toLowerCase().includes(q) ||
            item.name.toLowerCase().includes(q) ||
            item.itemId.toLowerCase().includes(q)
        );
    });

    function createDraftRow(banner: BannerData): ManualDraftPull {
        const def = getDefaultItemForBanner(banner);
        const uid = `manual_${banner.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        return {
            uid,
            id: uid,
            bannerId: banner.id,
            itemId: def.itemId,
            name: def.name,
            rarity: def.rarity,
            type: def.type,
            manualDate: ""
        };
    }

    function addBannerTab(banner: BannerData) {
        if (!selectedBannerIds.includes(banner.id)) {
            selectedBannerIds = [...selectedBannerIds, banner.id];
        }
        if (!draftByBanner[banner.id] || draftByBanner[banner.id].length === 0) {
            draftByBanner = {
                ...draftByBanner,
                [banner.id]: [createDraftRow(banner)]
            };
        }
        activeBannerId = banner.id;
        showBannerDropdown = false;
        bannerSearchQuery = "";
    }

    function removeBannerTab(bannerId: string) {
        const removedRows = draftByBanner[bannerId] || [];
        if (removedRows.length > 0 && invalidDateUids.size > 0) {
            const nextInvalid = new Set(invalidDateUids);
            removedRows.forEach((r) => nextInvalid.delete(r.uid));
            invalidDateUids = nextInvalid;
        }
        selectedBannerIds = selectedBannerIds.filter((id) => id !== bannerId);
        const next = { ...draftByBanner };
        delete next[bannerId];
        draftByBanner = next;
        if (activeBannerId === bannerId) {
            activeBannerId = selectedBannerIds[0] || null;
        }
        openPickerUid = null;
    }

    function insertRowAt(index: number) {
        if (!activeBannerId || !activeBanner) return;
        const list = [...(draftByBanner[activeBannerId] || [])];
        list.splice(index, 0, createDraftRow(activeBanner));
        draftByBanner = { ...draftByBanner, [activeBannerId]: list };
    }

    function removeRowAt(index: number) {
        if (!activeBannerId) return;
        const list = [...(draftByBanner[activeBannerId] || [])];
        const removed = list.splice(index, 1)[0];
        if (removed) {
            if (openPickerUid === removed.uid) {
                openPickerUid = null;
            }
            if (invalidDateUids.has(removed.uid)) {
                const nextInvalid = new Set(invalidDateUids);
                nextInvalid.delete(removed.uid);
                invalidDateUids = nextInvalid;
            }
        }
        draftByBanner = { ...draftByBanner, [activeBannerId]: list };
    }

    function handleRowDateValidity(uid: string, isValid: boolean) {
        const next = new Set(invalidDateUids);
        if (isValid) {
            next.delete(uid);
        } else {
            next.add(uid);
        }
        invalidDateUids = next;
    }

    function selectItemForRow(uid: string, item: { itemId: string; name: string; rarity: number; type: "character" | "weapon" }) {
        if (!activeBannerId) return;
        const list = (draftByBanner[activeBannerId] || []).map((row) =>
            row.uid === uid
                ? { ...row, itemId: item.itemId, name: item.name, rarity: item.rarity, type: item.type }
                : row
        );
        draftByBanner = { ...draftByBanner, [activeBannerId]: list };
        openPickerUid = null;
        itemSearchQuery = "";
    }

    function updateRowDate(uid: string, value: string) {
        if (!activeBannerId) return;
        const list = (draftByBanner[activeBannerId] || []).map((row) =>
            row.uid === uid ? { ...row, manualDate: value } : row
        );
        draftByBanner = { ...draftByBanner, [activeBannerId]: list };
    }

    function toggleItemPicker(uid: string, e: MouseEvent) {
        if (openPickerUid === uid) {
            openPickerUid = null;
            return;
        }
        const btn = e.currentTarget as HTMLElement | null;
        if (btn && typeof window !== "undefined") {
            const rect = btn.getBoundingClientRect();
            const dropdownWidth = Math.min(260, window.innerWidth - 24);
            const dropdownHeight = 296;
            const left = Math.max(12, Math.min(rect.left, window.innerWidth - dropdownWidth - 12));
            const spaceBelow = window.innerHeight - rect.bottom - 12;
            const top = spaceBelow >= dropdownHeight
                ? rect.bottom + 6
                : Math.max(12, rect.top - dropdownHeight - 6);
            itemPickerPos = { top, left };
        }
        openPickerUid = uid;
        itemSearchQuery = "";
        showBannerDropdown = false;
    }

    function stopAutoScroll() {
        if (autoScrollRafId !== null && typeof cancelAnimationFrame !== "undefined") {
            cancelAnimationFrame(autoScrollRafId);
        }
        autoScrollRafId = null;
    }

    function updateDropInsertIndex(clientY: number) {
        if (!draggedRowUid || !activeBannerId || !rowsListEl) return;
        const slots = rowsListEl.querySelectorAll<HTMLElement>("[data-row-slot]");
        if (slots.length === 0) {
            dropInsertIndex = null;
            return;
        }

        const pointerY = clientY - rowsListEl.getBoundingClientRect().top;
        let insertIdx = slots.length;

        for (let i = 0; i < slots.length; i++) {
            const mid = slots[i].offsetTop + slots[i].offsetHeight / 2;
            if (pointerY < mid) {
                insertIdx = i;
                break;
            }
        }

        dropInsertIndex = insertIdx;
    }

    function autoScrollStep() {
        if (!draggedRowUid || !scrollContainerEl) {
            autoScrollRafId = null;
            return;
        }
        const rect = scrollContainerEl.getBoundingClientRect();
        const edge = 56;
        const maxSpeed = 14;
        let delta = 0;

        if (lastPointerY < rect.top + edge) {
            const ratio = Math.min(1, (rect.top + edge - lastPointerY) / edge);
            delta = -Math.max(2, Math.round(maxSpeed * ratio));
        } else if (lastPointerY > rect.bottom - edge) {
            const ratio = Math.min(1, (lastPointerY - (rect.bottom - edge)) / edge);
            delta = Math.max(2, Math.round(maxSpeed * ratio));
        }

        if (delta !== 0) {
            const prev = scrollContainerEl.scrollTop;
            scrollContainerEl.scrollTop += delta;
            if (scrollContainerEl.scrollTop !== prev) {
                const clampedY = Math.min(Math.max(lastPointerY, rect.top + 8), rect.bottom - 8);
                updateDropInsertIndex(clampedY);
            }
        }

        autoScrollRafId = requestAnimationFrame(autoScrollStep);
    }

    function startRowDrag(uid: string, e: PointerEvent) {
        openPickerUid = null;
        showBannerDropdown = false;
        lastPointerY = e.clientY;
        draggedRowUid = uid;
        updateDropInsertIndex(e.clientY);
        if (typeof document !== "undefined") {
            document.body.classList.add("cursor-grabbing");
        }
        if (autoScrollRafId === null && typeof requestAnimationFrame !== "undefined") {
            autoScrollRafId = requestAnimationFrame(autoScrollStep);
        }
    }

    function handleWindowPointerMove(e: PointerEvent) {
        if (!draggedRowUid) return;
        lastPointerY = e.clientY;
        updateDropInsertIndex(e.clientY);
    }

    function handleWindowPointerUp() {
        if (!draggedRowUid) return;
        stopAutoScroll();
        if (activeBannerId && dropInsertIndex !== null) {
            const list = draftByBanner[activeBannerId] || [];
            const fromIdx = list.findIndex((r) => r.uid === draggedRowUid);
            if (fromIdx !== -1) {
                const toIdx = dropInsertIndex > fromIdx ? dropInsertIndex - 1 : dropInsertIndex;
                if (toIdx !== fromIdx) {
                    const next = [...list];
                    const [moved] = next.splice(fromIdx, 1);
                    next.splice(toIdx, 0, moved);
                    draftByBanner = { ...draftByBanner, [activeBannerId]: next };
                }
            }
        }
        draggedRowUid = null;
        dropInsertIndex = null;
        if (typeof document !== "undefined") {
            document.body.classList.remove("cursor-grabbing");
        }
    }

    function getRarityPillClasses(rarity: number): string {
        if (rarity === 6) {
            return "border-[#FF7100]/80 bg-[#FF7100]/10 text-[#E05A00] dark:text-[#FF9A4D]";
        }
        if (rarity === 5) {
            return "border-[#EAB308]/80 bg-[#EAB308]/10 text-[#B48300] dark:text-[#FDE047]";
        }
        if (rarity === 4) {
            return "border-[#A855F7]/80 bg-[#A855F7]/10 text-[#7E22CE] dark:text-[#D8B4FE]";
        }
        return "border-blue-400/70 bg-blue-500/10 text-blue-700 dark:text-blue-300";
    }

    function getRarityDotColor(rarity: number): string {
        if (rarity === 6) return "#FF7100";
        if (rarity === 5) return "#FACC15";
        if (rarity === 4) return "#A855F7";
        return "#3B82F6";
    }

    function requestClose() {
        if (showSaveConfirm) {
            showSaveConfirm = false;
            return;
        }
        if (showDiscardConfirm) {
            showDiscardConfirm = false;
            return;
        }
        if (diff.hasChanges) {
            showDiscardConfirm = true;
            return;
        }
        closeImmediately();
    }

    function closeImmediately() {
        showSaveConfirm = false;
        showDiscardConfirm = false;
        showBannerDropdown = false;
        openPickerUid = null;
        onClose();
        dispatch("close");
    }

    function confirmSave() {
        if (hasInvalidDates) return;
        const storagePayload = buildManualStorageFromDrafts(draftByBanner, serverId);
        pullData.saveManualPulls(storagePayload, serverId);
        addNotification("success", $t("page.recordsSettings.manualImport.saveSuccess"));
        closeImmediately();
    }

    function handleKeydown(e: KeyboardEvent) {
        if (!isOpen) return;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            if (showBannerDropdown) {
                showBannerDropdown = false;
                return;
            }
            if (openPickerUid) {
                openPickerUid = null;
                return;
            }
            requestClose();
        }
    }

    function handleBackdropClick() {
        if (showBannerDropdown || openPickerUid) {
            showBannerDropdown = false;
            openPickerUid = null;
            return;
        }
        requestClose();
    }
</script>

<svelte:window
    on:keydown={handleKeydown}
    on:pointermove={handleWindowPointerMove}
    on:pointerup={handleWindowPointerUp}
    on:pointercancel={handleWindowPointerUp}
/>

{#if isOpen}
    <div
        class="fixed inset-0 md:ml-[var(--sb-w)] z-[100010] flex items-center justify-center p-3 sm:p-6"
        role="dialog"
        aria-modal="true"
    >
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="absolute inset-0 bg-black/60 backdrop-blur-sm"
            transition:fade={{ duration: 180 }}
            on:click={handleBackdropClick}
        ></div>

        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="relative z-10 w-[1040px] max-w-[96vw] h-[80vh] max-h-[820px] min-h-[460px] bg-surface border border-line-subtle rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            transition:scale={{ duration: 180, start: 0.97 }}
            on:click={() => {
                showBannerDropdown = false;
                openPickerUid = null;
            }}
        >
            <div class="flex items-center justify-between px-6 pt-5 pb-3 shrink-0">
                <h2 class="text-xl sm:text-2xl font-bold text-primary font-sdk">
                    {$t("page.recordsSettings.manualImport.title")}
                </h2>
                <button
                    type="button"
                    class="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-hover transition-colors"
                    aria-label={$t("page.recordsSettings.close")}
                    on:click|stopPropagation={requestClose}
                >
                    <Icon name="close" class="w-5 h-5" />
                </button>
            </div>

            <div class="px-6 pb-3 shrink-0">
                <div class="flex items-center gap-2.5 flex-wrap">
                    {#each selectedBannerIds as bId (bId)}
                        {@const banner = getBannerById(bId)}
                        {@const isActive = activeBannerId === bId}
                        {@const count = (draftByBanner[bId] || []).length}
                        <div class="relative shrink-0 group">
                            <Tooltip>
                                <div slot="content" class="flex flex-col gap-0.5">
                                    <span class="font-bold">{getBannerTitle(banner, bId)}</span>
                                    {#if banner}
                                        <span class="text-[11px] text-white/75 font-nums">
                                            {getBannerDateRange(banner, $currentUiLocale)}
                                        </span>
                                    {/if}
                                </div>
                                <button
                                    type="button"
                                    class="relative w-[112px] h-[54px] rounded-lg overflow-hidden border-2 transition-all bg-surface-alt block {isActive
                                        ? 'border-[#FF6B2C] ring-1 ring-[#FF6B2C]/35 opacity-100'
                                        : 'border-line hover:border-line-strong opacity-75 hover:opacity-100'}"
                                    on:click|stopPropagation={() => {
                                        activeBannerId = bId;
                                        showBannerDropdown = false;
                                        openPickerUid = null;
                                    }}
                                >
                                    {#if banner && (banner.miniIcon || banner.icon)}
                                        <Image
                                            id={banner.miniIcon || banner.icon}
                                            variant="banner-mini"
                                            size="100%"
                                            className="w-full h-full object-cover"
                                            alt={getBannerTitle(banner, bId)}
                                        />
                                    {:else}
                                        <div class="w-full h-full flex items-center justify-center px-1.5 text-[11px] font-bold text-secondary text-center leading-tight">
                                            {getBannerTitle(banner, bId)}
                                        </div>
                                    {/if}
                                    <div class="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/75 to-transparent pointer-events-none"></div>
                                    <span class="absolute bottom-0.5 right-1.5 text-[10px] font-bold font-nums text-white drop-shadow">
                                        {count}
                                    </span>
                                </button>
                            </Tooltip>
                            <button
                                type="button"
                                aria-label={$t("page.recordsSettings.manualImport.removeBanner")}
                                title={$t("page.recordsSettings.manualImport.removeBanner")}
                                class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/75 hover:bg-red-600 text-white flex items-center justify-center shadow transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 {isActive ? 'opacity-90' : ''}"
                                on:click|stopPropagation={() => removeBannerTab(bId)}
                            >
                                <Icon name="close" class="w-3 h-3" />
                            </button>
                        </div>
                    {/each}

                    <div class="relative" on:click|stopPropagation>
                        <button
                            bind:this={bannerAddBtnEl}
                            type="button"
                            aria-label={$t("page.recordsSettings.manualImport.selectBanner")}
                            class="w-[112px] h-[54px] rounded-lg border border-line bg-surface-alt/50 hover:bg-surface-hover flex items-center justify-center text-secondary hover:text-primary transition-colors"
                            on:click={toggleBannerDropdown}
                        >
                            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                                <path d="M12 5v14M5 12h14" />
                            </svg>
                        </button>

                        {#if showBannerDropdown}
                            <div
                                class="fixed w-[310px] sm:w-[340px] max-w-[calc(100vw-24px)] bg-surface border border-line rounded-xl shadow-sm z-[100015] overflow-hidden"
                                style="top: {bannerDropdownPos.top}px; left: {bannerDropdownPos.left}px;"
                                transition:fade={{ duration: 120 }}
                            >
                                <div class="p-2 border-b border-line-dim">
                                    <div class="relative">
                                        <Icon name="search" class="w-4 h-4 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            bind:value={bannerSearchQuery}
                                            placeholder={$t("page.recordsSettings.manualImport.searchBanner")}
                                            class="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-surface-input border border-line text-primary placeholder:text-muted focus:outline-none focus:border-[#FFE145]"
                                        />
                                    </div>
                                </div>
                                <div class="max-h-[300px] overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
                                    {#each filteredBannerOptions as b (b.id)}
                                        {@const alreadyAdded = selectedBannerIds.includes(b.id)}
                                        <button
                                            type="button"
                                            class="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left hover:bg-surface-hover transition-colors {alreadyAdded ? 'bg-surface-alt/50' : ''}"
                                            on:click={() => addBannerTab(b)}
                                        >
                                            <div class="w-12 h-7 rounded overflow-hidden shrink-0 border border-line-dim bg-surface-alt">
                                                {#if b.miniIcon || b.icon}
                                                    <Image
                                                        id={b.miniIcon || b.icon}
                                                        variant="banner-mini"
                                                        size="100%"
                                                        className="w-full h-full object-cover"
                                                        alt={getBannerTitle(b)}
                                                    />
                                                {/if}
                                            </div>
                                            <div class="min-w-0 flex-1">
                                                <div class="text-xs font-bold text-primary truncate">
                                                    {getBannerTitle(b)}
                                                </div>
                                                <div class="text-[10px] text-muted font-nums">
                                                    {getBannerDateRange(b, $currentUiLocale)}
                                                </div>
                                            </div>
                                            {#if alreadyAdded}
                                                <Icon name="check" class="w-3.5 h-3.5 text-[#5DBE5A] shrink-0" />
                                            {/if}
                                        </button>
                                    {:else}
                                        <div class="py-6 text-center text-xs text-muted">
                                            {$t("emptyState.noData")}
                                        </div>
                                    {/each}
                                </div>
                            </div>
                        {/if}
                    </div>
                </div>
            </div>

            <div
                bind:this={scrollContainerEl}
                class="flex-1 overflow-auto px-4 sm:px-6 pb-4 custom-scrollbar"
                on:scroll={() => { if (openPickerUid) openPickerUid = null; }}
            >
                {#if !activeBannerId || !activeBanner}
                    <div class="h-full flex items-center justify-center text-muted text-sm sm:text-base select-none">
                        {$t("page.recordsSettings.manualImport.emptyPrompt")}
                    </div>
                {:else}
                    <div class="min-w-[600px] sm:min-w-[660px] max-w-[760px]">
                        <div class="grid grid-cols-[28px_48px_minmax(150px,190px)_52px_minmax(215px,1fr)_36px] items-center gap-2 px-1 py-2 border-b border-line-dim text-xs font-bold text-secondary select-none">
                            <div></div>
                            <div class="text-center">{$t("systemNames.pull")}</div>
                            <div>{isActiveWeaponBanner ? $t("sort.weapon") : $t("systemNames.operator")}</div>
                            <div class="text-center">{$t("systemNames.pity")}</div>
                            <div>{$t("systemNames.date")}</div>
                            <div></div>
                        </div>

                        <div bind:this={rowsListEl} class="relative py-1">
                            {#if draggedRowUid && dropInsertIndex === 0}
                                <div class="h-0.5 rounded-full bg-[#FFE145] shadow-[0_0_8px_rgba(255,225,69,0.65)] pointer-events-none"></div>
                            {/if}
                            <div class="flex items-center h-4 -my-1 group/ins transition-opacity {draggedRowUid ? 'opacity-0 pointer-events-none' : ''}">
                                <button
                                    type="button"
                                    title={$t("page.recordsSettings.manualImport.addPull")}
                                    class="w-5 h-5 -ml-1 rounded flex items-center justify-center text-muted hover:text-primary hover:bg-surface-hover transition-colors"
                                    on:click|stopPropagation={() => insertRowAt(0)}
                                >
                                    <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                                        <path d="M12 5v14M5 12h14" />
                                    </svg>
                                </button>
                                <div class="flex-1 h-px bg-transparent group-hover/ins:bg-line-dim transition-colors ml-1"></div>
                            </div>

                            {#if activeDrafts.length === 0}
                                <div class="py-10 text-center text-xs text-muted">
                                    <button
                                        type="button"
                                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line hover:bg-surface-hover text-secondary hover:text-primary transition-colors"
                                        on:click|stopPropagation={() => insertRowAt(0)}
                                    >
                                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                                            <path d="M12 5v14M5 12h14" />
                                        </svg>
                                        <span>{$t("page.recordsSettings.manualImport.addPull")}</span>
                                    </button>
                                </div>
                            {:else}
                                {#each activeDrafts as row, index (row.uid)}
                                    {@const metric = activeMetrics[index]}
                                    {@const dateOutOfRange = isManualDateOutOfBannerRange(row.manualDate, activeBanner, serverId)}
                                    <div data-row-slot={row.uid} animate:flip={{ duration: 140 }}>
                                        <div
                                            data-pull-uid={row.uid}
                                            class="grid grid-cols-[28px_48px_minmax(150px,190px)_52px_minmax(215px,1fr)_36px] items-center gap-2 px-1 py-1.5 rounded-lg transition-all {draggedRowUid === row.uid
                                                ? 'bg-surface-hover/60 ring-1 ring-[#f9b90c]/60 opacity-45'
                                                : draggedRowUid ? '' : 'hover:bg-surface-hover/40'}"
                                        >
                                            <div
                                                role="button"
                                                tabindex="-1"
                                                class="flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none"
                                                on:pointerdown|preventDefault|stopPropagation={(e) => startRowDrag(row.uid, e)}
                                            >
                                                <Icon
                                                    name="dragDots"
                                                    class="w-5 h-5 transition-colors {draggedRowUid === row.uid
                                                        ? 'text-[#f9b90c]'
                                                        : 'text-secondary hover:text-primary'}"
                                                />
                                            </div>

                                        <div class="text-center font-nums font-bold text-sm text-primary">
                                            {metric.pullNumber}
                                        </div>

                                        <div class="relative" on:click|stopPropagation>
                                            <button
                                                type="button"
                                                class="inline-flex items-center gap-2 pl-1 pr-3 py-0.5 rounded-full border text-xs font-medium max-w-full transition-all hover:brightness-110 {getRarityPillClasses(row.rarity)}"
                                                on:click={(e) => toggleItemPicker(row.uid, e)}
                                            >
                                                <div class="w-6 h-6 rounded-full overflow-hidden shrink-0 bg-black/20">
                                                    <Image
                                                        id={row.itemId}
                                                        variant={row.type === "weapon" ? "weapon-icon" : "operator-icon"}
                                                        size={24}
                                                        className="w-full h-full object-cover"
                                                        alt={row.name}
                                                    />
                                                </div>
                                                <span class="truncate">
                                                    {getItemLabel(row.itemId, row.name, row.type)}
                                                </span>
                                            </button>

                                            {#if openPickerUid === row.uid}
                                                <div
                                                    class="fixed w-[260px] max-w-[calc(100vw-24px)] bg-surface border border-line rounded-xl shadow-sm z-[100015] overflow-hidden"
                                                    style="top: {itemPickerPos.top}px; left: {itemPickerPos.left}px;"
                                                    transition:fade={{ duration: 100 }}
                                                >
                                                    <div class="p-2 border-b border-line-dim">
                                                        <div class="relative">
                                                            <Icon name="search" class="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                            <input
                                                                type="text"
                                                                bind:value={itemSearchQuery}
                                                                placeholder={isActiveWeaponBanner
                                                                    ? $t("page.recordsSettings.manualImport.searchWeapon")
                                                                    : $t("page.recordsSettings.manualImport.searchOperator")}
                                                                class="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg bg-surface-input border border-line text-primary placeholder:text-muted focus:outline-none focus:border-[#FFE145]"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div class="max-h-[240px] overflow-y-auto custom-scrollbar p-1 space-y-0.5">
                                                        {#each filteredSelectableItems as item (item.itemId)}
                                                            <button
                                                                type="button"
                                                                class="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-surface-hover transition-colors {row.itemId === item.itemId ? 'bg-surface-hover' : ''}"
                                                                on:click={() => selectItemForRow(row.uid, item)}
                                                            >
                                                                <div class="w-6 h-6 rounded-full overflow-hidden shrink-0 bg-black/20">
                                                                    <Image
                                                                        id={item.itemId}
                                                                        variant={item.type === "weapon" ? "weapon-icon" : "operator-icon"}
                                                                        size={24}
                                                                        className="w-full h-full object-cover"
                                                                        alt={item.label}
                                                                    />
                                                                </div>
                                                                <span class="text-xs font-medium text-primary truncate flex-1">
                                                                    {item.label}
                                                                </span>
                                                                <span
                                                                    class="inline-flex items-center gap-0.5 text-[10px] font-bold font-nums shrink-0"
                                                                    style="color: {getRarityDotColor(item.rarity)}"
                                                                >
                                                                    <span>{item.rarity}</span>
                                                                    <Icon name="star" class="w-3 h-3" />
                                                                </span>
                                                            </button>
                                                        {:else}
                                                            <div class="py-4 text-center text-xs text-muted">
                                                                {$t("emptyState.noData")}
                                                            </div>
                                                        {/each}
                                                    </div>
                                                </div>
                                            {/if}
                                        </div>

                                        <div
                                            class="text-center font-nums font-bold text-sm"
                                            style="color: {row.rarity >= 5 ? getRarityDotColor(row.rarity) : ''}"
                                        >
                                            {metric.pity}
                                        </div>

                                        <div class="flex items-center gap-1 min-w-0">
                                            <MaskedDateInput
                                                value={row.manualDate}
                                                locale={normalizeLocale($currentUiLocale)}
                                                selectDateLabel={$t("page.recordsSettings.manualImport.selectDate")}
                                                outOfRange={dateOutOfRange}
                                                on:change={(e) => updateRowDate(row.uid, e.detail)}
                                                on:validChange={(e) => handleRowDateValidity(row.uid, e.detail)}
                                            />
                                            {#if row.manualDate}
                                                <button
                                                    type="button"
                                                    title={$t("sort.reset")}
                                                    class="p-1 text-muted hover:text-primary transition-colors shrink-0"
                                                    on:click|stopPropagation={() => updateRowDate(row.uid, "")}
                                                >
                                                    <Icon name="close" class="w-3 h-3" />
                                                </button>
                                            {/if}
                                        </div>

                                        <div class="flex items-center justify-center">
                                            <button
                                                type="button"
                                                aria-label={$t("page.recordsSettings.manualImport.deletePull")}
                                                class="p-1.5 rounded-lg text-red-500/80 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                                on:click|stopPropagation={() => removeRowAt(index)}
                                            >
                                                <Icon name="trash" class="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                        <div class="flex items-center h-4 -my-1 group/ins transition-opacity {draggedRowUid ? 'opacity-0 pointer-events-none' : ''}">
                                            <button
                                                type="button"
                                                title={$t("page.recordsSettings.manualImport.addPull")}
                                                class="w-5 h-5 -ml-1 rounded flex items-center justify-center text-muted hover:text-primary hover:bg-surface-hover transition-colors"
                                                on:click|stopPropagation={() => insertRowAt(index + 1)}
                                            >
                                                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                                                    <path d="M12 5v14M5 12h14" />
                                                </svg>
                                            </button>
                                            <div class="flex-1 h-px bg-transparent group-hover/ins:bg-line-dim transition-colors ml-1"></div>
                                        </div>
                                        {#if draggedRowUid && dropInsertIndex === index + 1}
                                            <div class="h-0.5 rounded-full bg-[#FFE145] shadow-[0_0_8px_rgba(255,225,69,0.65)] pointer-events-none"></div>
                                        {/if}
                                    </div>
                                {/each}
                            {/if}
                        </div>
                    </div>
                {/if}
            </div>

            <div class="flex items-center justify-between gap-3 px-6 py-4 border-t border-line-dim shrink-0">
                <div class="min-w-0">
                    {#if hasInvalidDates}
                        <p class="text-xs text-red-600 dark:text-red-400">
                            {$t("page.recordsSettings.manualImport.invalidDateError")}
                        </p>
                    {/if}
                </div>
                <div class="flex items-center gap-3 shrink-0">
                    <div class="w-auto">
                        <Button variant="round" color="gray" onClick={requestClose}>
                            {$t("page.recordsSettings.close")}
                        </Button>
                    </div>
                    {#if diff.hasChanges}
                        <div class="w-auto">
                            <Button
                                variant="round"
                                color="green"
                                disabled={hasInvalidDates}
                                onClick={() => {
                                    if (!hasInvalidDates) showSaveConfirm = true;
                                }}
                            >
                                {$t("page.recordsSettings.manualImport.save")}
                            </Button>
                        </div>
                    {/if}
                </div>
            </div>
        </div>
    </div>

    {#if showSaveConfirm}
        <div
            class="fixed inset-0 md:ml-[var(--sb-w)] z-[100020] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
        >
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="absolute inset-0 bg-black/60 backdrop-blur-sm"
                transition:fade={{ duration: 150 }}
                on:click={() => { showSaveConfirm = false; }}
            ></div>
            <div
                class="relative z-10 bg-surface border border-line-subtle rounded-2xl p-6 w-full max-w-lg shadow-2xl"
                transition:scale={{ duration: 160, start: 0.95 }}
            >
                <h3 class="text-xl font-bold font-sdk text-primary mb-3">
                    {$t("page.recordsSettings.manualImport.confirmSaveTitle")}
                </h3>

                <div class="text-sm text-secondary mb-2">
                    {$t("page.recordsSettings.manualImport.changesLabel")}
                </div>

                <div class="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar mb-4">
                    {#each diff.bannerChanges as ch (ch.bannerId)}
                        <div class="flex items-center gap-2 text-sm text-primary">
                            <span class="truncate">
                                {$t("page.recordsSettings.manualImport.bannerItem", {
                                    name: getBannerTitleById(ch.bannerId)
                                })}
                            </span>
                            {#if ch.added > 0}
                                <span class="text-green-600 dark:text-[#22C55E] font-nums font-bold shrink-0">
                                    +{ch.added}
                                </span>
                            {/if}
                            {#if ch.removed > 0}
                                <span class="text-red-600 dark:text-[#EF4444] font-nums font-bold shrink-0">
                                    -{ch.removed}
                                </span>
                            {/if}
                            {#if ch.added === 0 && ch.removed === 0 && ch.modified}
                                <span class="text-xs text-muted shrink-0">
                                    ({$t("page.recordsSettings.manualImport.edited")})
                                </span>
                            {/if}
                        </div>
                    {/each}
                </div>

                {#if diff.hasMissingDates}
                    <p class="text-xs sm:text-sm text-amber-600 dark:text-[#DCDC2A] mb-3 leading-relaxed">
                        {$t("page.recordsSettings.manualImport.autoDateNotice")}
                    </p>
                {/if}

                {#if diff.outOfRangeDatesCount > 0}
                    <p class="text-xs sm:text-sm text-orange-600 dark:text-orange-400 mb-4 leading-relaxed">
                        {$t("page.recordsSettings.manualImport.outOfRangeDateNotice", { n: diff.outOfRangeDatesCount })}
                    </p>
                {/if}

                <div class="flex gap-3 justify-end mt-4">
                    <div class="w-auto">
                        <Button
                            variant="round"
                            color="gray"
                            onClick={() => {
                                showSaveConfirm = false;
                            }}
                        >
                            {$t("page.recordsSettings.close")}
                        </Button>
                    </div>
                    <div class="w-auto">
                        <Button variant="round" color="green" onClick={confirmSave}>
                            {$t("page.recordsSettings.manualImport.save")}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    {/if}

    {#if showDiscardConfirm}
        <div
            class="fixed inset-0 md:ml-[var(--sb-w)] z-[100020] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
        >
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="absolute inset-0 bg-black/60 backdrop-blur-sm"
                transition:fade={{ duration: 150 }}
                on:click={() => { showDiscardConfirm = false; }}
            ></div>
            <div
                class="relative z-10 bg-surface border border-line-subtle rounded-2xl p-6 w-full max-w-md shadow-2xl"
                transition:scale={{ duration: 160, start: 0.95 }}
            >
                <h3 class="text-xl font-bold font-sdk text-primary mb-6">
                    {$t("page.recordsSettings.manualImport.confirmDiscardTitle")}
                </h3>

                <div class="flex gap-3 justify-end">
                    <div class="w-auto">
                        <Button
                            variant="round"
                            color="gray"
                            onClick={() => {
                                showDiscardConfirm = false;
                            }}
                        >
                            {$t("settings.account.cancel")}
                        </Button>
                    </div>
                    <div class="w-auto">
                        <Button variant="round" color="red" onClick={closeImmediately}>
                            {$t("page.recordsSettings.close")}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    {/if}
{/if}
