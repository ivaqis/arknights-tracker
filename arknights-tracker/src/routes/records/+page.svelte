<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";
  import { flip } from "svelte/animate";
  import { pullData } from "$lib/stores/pulls";
  import { bannerTypes } from "$lib/data/bannerTypes";
  import { banners } from "$lib/data/banners";
  import { user, checkSync, syncStatus } from "$lib/stores/cloudStore";
  import { currentLocale, currentUiLocale, normalizeLocale } from "$lib/stores/locale";
  import {
    recordsCardsOrder,
    recordsEnableDragDrop,
    recordsExcludedBannerTypes,
    recordsMaxCols,
    recordsShowMonthlyChart,
    recordsShowRating,
    recordsShowTotalCost
  } from "$lib/stores/filterStore";
  import { getWeaponCategory, isWeaponBanner } from "$lib/utils/importUtils";
  import { t } from "$lib/i18n";
  import Button from "$lib/components/Button.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import Image from "$lib/components/Image.svelte";
  import RatingCard from "$lib/components/records/RatingCard.svelte";
  import BannerCard from "$lib/components/records/BannerCard.svelte";
  import SettingsModal from "$lib/components/records/SettingsModal.svelte";

  $: pullsStats = (() => {
    let allPulls: any[] = [];
    Object.entries($pullData).forEach(([boxId, data]: [string, any]) => {
      if (!data || !data.pulls) return;
      data.pulls.forEach((p: any) => {
        allPulls.push({
          ...p,
          boxId: boxId,
          timeMs: new Date(p.time).getTime(),
        });
      });
    });

    allPulls.sort((a, b) => a.timeMs - b.timeMs);

    let total = 0;
    let billable = 0;
    let billableChar = 0;
    let bannerCounts: Record<string, number> = {};

    allPulls.forEach((p) => {
      const specificBanner = banners.find((b) => {
        const start = new Date(b.startTime).getTime();
        const end = b.endTime ? new Date(b.endTime).getTime() : 4102444800000;
        if (p.timeMs < start || p.timeMs > end) return false;
        const bType = (b.type || "").toLowerCase();
        const pBox = p.boxId.toLowerCase();
        if (pBox.includes("special") && !isWeaponBanner(p.boxId) && bType === "special") return true;
        if (pBox.includes("rerun") && !isWeaponBanner(p.boxId) && bType === "rerun") return true;
        if (isWeaponBanner(p.boxId) && (bType === "weapon" || bType === "weapon_rerun" || bType === "weap-rerun")) return true;
        if (pBox.includes("joint") && bType === "joint") return true;
        if (pBox.includes("new") && bType === "new-player") return true;
        if (
          pBox.includes("standard") &&
          !isWeaponBanner(p.boxId) &&
          (bType === "standard" || bType === "constant")
        )
          return true;

        return false;
      });

      const bid = specificBanner ? specificBanner.id : p.boxId;
      const bType = specificBanner
        ? specificBanner.type
        : isWeaponBanner(p.boxId)
          ? "weapon"
          : p.boxId.includes("rerun")
            ? "rerun"
            : p.boxId.includes("joint")
              ? "joint"
              : "special";
      const isWeapon =
        bType === "weapon" ||
        bType === "weapon_rerun" ||
        bType === "weap-rerun" ||
        isWeaponBanner(p.boxId);
      const isNewPlayer = bType === "new-player" || p.boxId.includes("new");
      const isSpecial = bType === "special" && !isWeapon && !isNewPlayer;
      const isJoint = bType === "joint" && !isWeapon && !isNewPlayer;
      const isRerun = bType === "rerun" && !isWeapon && !isNewPlayer;
      if (!bannerCounts[bid]) bannerCounts[bid] = 0;
      let isFree = false;
      if (typeof p.isFree === "boolean") {
        isFree = p.isFree;
      } else if ((isSpecial || isJoint) && bannerCounts[bid] >= 30 && bannerCounts[bid] < 40) {
        isFree = true;
      } else if (
        isRerun &&
        ((bannerCounts[bid] >= 30 && bannerCounts[bid] < 40) ||
          (bannerCounts[bid] >= 60 && bannerCounts[bid] < 70) ||
          (bannerCounts[bid] >= 90 && bannerCounts[bid] < 100))
      ) {
        isFree = true;
      }

      bannerCounts[bid]++;
      total++;

      if (!isNewPlayer && !isWeapon) {
        if (!isFree) {
          billable++;
          billableChar++;
        }
      }
    });

    return { total, billable, billableChar };
  })();

  $: totalPulls = pullsStats.total;
  $: billablePulls = pullsStats.billable;
  $: charPullsOnly = pullsStats.billableChar;
  $: homeBanners = [...bannerTypes]
    .filter((b) => b.showOnHome)
    .sort((a, b) => a.order - b.order);

  let isSettingsOpen = false;

  function getBanner(id: string) {
    return homeBanners.find((b) => b.id === id);
  }

  $: bSpecialChar = getBanner("special");
  $: bRerunChar = getBanner("rerun");
  $: bStandardChar = getBanner("standard");
  $: bNewPlayer = getBanner("new-player");
  $: bSpecialWeap = getBanner("weap-special");
  $: bRerunWeap = getBanner("weapon_rerun");
  $: bStandardWeap = getBanner("weap-standard");
  $: bJoint = getBanner("joint");

  onMount(() => {
    if ($user && $syncStatus !== "checking") {
      checkSync($user);
    }
  });

  let hoverIndex = -1;

  $: monthlyData = (() => {
    let allPulls: any[] = [];
    Object.values($pullData).forEach((data: any) => {
      if (data && data.pulls) allPulls.push(...data.pulls);
    });
    if (allPulls.length === 0) return [];

    allPulls.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

    const grouped: Record<string, any> = {};
    const minDate = new Date(allPulls[0].time);
    const maxDate = new Date(allPulls[allPulls.length - 1].time);

    let curr = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    const end = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);

    while (curr <= end) {
      const yy = String(curr.getFullYear()).slice(-2);
      const mm = String(curr.getMonth() + 1).padStart(2, '0');
      grouped[`${yy}-${mm}`] = { 
        dateStr: `${yy}-${mm}`, 
        dateObj: new Date(curr),
        total: 0, five: 0, six: 0 
      };
      curr.setMonth(curr.getMonth() + 1);
    }

    allPulls.forEach(p => {
      const d = new Date(p.time);
      const yy = String(d.getFullYear()).slice(-2);
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const key = `${yy}-${mm}`;
      if (grouped[key]) {
        grouped[key].total++;
        if (p.rarity === 5) grouped[key].five++;
        if (p.rarity === 6) grouped[key].six++;
      }
    });

    return Object.values(grouped);
  })();

  function getNiceChartMax(rawMax: number): number {
    if (rawMax <= 10) return 10;
    const step = rawMax <= 50 ? 10 : rawMax <= 200 ? 20 : rawMax <= 500 ? 50 : 100;
    return Math.ceil(rawMax / step) * step;
  }

  $: maxMonthlyPulls = getNiceChartMax(Math.max(...monthlyData.map((d) => d.total), 0));

  function getSmoothLine(data: any[], key: string, maxY: number) {
    if (!data || data.length === 0) return "";
    if (data.length === 1) {
      const y = 100 - (data[0][key] / maxY) * 100;
      return `M 0,${y} L 100,${y}`;
    }

    const points = data.map((d, i) => {
      const x = (i / (data.length - 1)) * 100;
      const y = 100 - (d[key] / maxY) * 100;
      return [x, y];
    });

    const clampY = (val: number) => Math.min(100, Math.max(0, val));
    let d = `M ${points[0][0]},${points[0][1]}`;
    const tension = 7;

    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = i > 0 ? points[i - 1] : points[0];
      const [x1, y1] = points[i];
      const [x2, y2] = points[i + 1];
      const [x3, y3] = i !== points.length - 2 ? points[i + 2] : points[i + 1];

      const cp1x = x1 + (x2 - x0) / tension;
      const cp2x = x2 - (x3 - x1) / tension;
      const cp1y = y1 === y2 ? y1 : clampY(y1 + (y2 - y0) / tension);
      const cp2y = y1 === y2 ? y2 : clampY(y2 - (y3 - y1) / tension);

      d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${x2},${y2}`;
    }
    return d;
  }

  function formatAxisMonth(dateObj: Date, loc: string, includeYear: boolean) {
    try {
      const targetLoc = normalizeLocale(loc || "ru");
      const raw = new Intl.DateTimeFormat(targetLoc, { month: "short" })
        .format(dateObj)
        .replace(/\.$/, "");
      const month = raw.charAt(0).toUpperCase() + raw.slice(1);
      if (!includeYear) return month;
      const yy = String(dateObj.getFullYear()).slice(-2);
      return `${month} '${yy}`;
    } catch {
      const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
      const yy = String(dateObj.getFullYear()).slice(-2);
      return includeYear ? `${mm}.${yy}` : mm;
    }
  }

  $: chartGridPositions = monthlyData.length > 1
    ? monthlyData.map((_, i) => (i / (monthlyData.length - 1)) * 100).filter((pos) => pos > 0 && pos < 100)
    : [];

  $: xAxisTicks = (() => {
    const loc = $currentUiLocale || $currentLocale || "ru";
    const len = monthlyData.length;
    if (len === 0) return [];
    if (len === 1) {
      return [{
        label: formatAxisMonth(monthlyData[0].dateObj, loc, true),
        pos: 50
      }];
    }

    const indices: number[] = [];
    if (len <= 8) {
      for (let i = 0; i < len; i++) indices.push(i);
    } else {
      const step = Math.ceil((len - 1) / 6);
      for (let i = 0; i < len; i += step) indices.push(i);
      const lastIdx = indices[indices.length - 1];
      if (lastIdx !== len - 1 && len - 1 - lastIdx >= Math.ceil(step * 0.6)) {
        indices.push(len - 1);
      }
    }

    let prevYear: number | null = null;
    return indices.map((idx, posIdx) => {
      const dateObj = monthlyData[idx].dateObj as Date;
      const year = dateObj.getFullYear();
      const includeYear = posIdx === 0 || (prevYear !== null && year !== prevYear);
      prevYear = year;
      return {
        label: formatAxisMonth(dateObj, loc, includeYear),
        pos: (idx / (len - 1)) * 100
      };
    });
  })();

  function updateChartHover(e: PointerEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (rect.width === 0 || monthlyData.length === 0) return;
    if (monthlyData.length === 1) {
      hoverIndex = 0;
      return;
    }
    const x = (e.clientX - rect.left) / rect.width;
    hoverIndex = Math.min(Math.max(0, Math.round(x * (monthlyData.length - 1))), monthlyData.length - 1);
  }

  function formatTooltipMonth(dateObj: Date | null, loc: string) {
      if (!dateObj) return "";
      try {
          let targetLoc = loc || 'ru';
          if (targetLoc === "my") targetLoc = "ms-MY";
          const month = new Intl.DateTimeFormat(targetLoc, { month: 'long' }).format(dateObj);
          const year = dateObj.getFullYear();
          return month.charAt(0).toUpperCase() + month.slice(1) + " " + year;
      } catch (e) {
          return "";
      }
  }

  let availableWidth = 0;
  let windowWidth = typeof window !== "undefined" ? window.innerWidth : 1200;

  $: activeCols = (() => {
    if (typeof window === "undefined") return 3;
    const width = availableWidth || (windowWidth >= 768 ? windowWidth - 320 : windowWidth - 32);
    const gap = 24;
    const minCardWidth = 340;
    const cols = Math.floor((width + gap) / (minCardWidth + gap));
    return Math.max(1, Math.min($recordsMaxCols, cols));
  })();

  $: columnsData = (() => {
    const cols: any[][] = Array.from({ length: activeCols }, () => []);
    
    function hasBannerPulls(bannerId: string) {
      if (!bannerId) return false;
      if (bannerId.includes("weap") || bannerId === "weapon_rerun") {
        return Object.entries($pullData).some(([key, val]: [string, any]) => {
          if (
            key === bannerId ||
            key === "weapon_rerun" ||
            key === "weap-rerun" ||
            key === "weap-special" ||
            key === "weap-standard" ||
            key === "weapon" ||
            key === "weapon-all" ||
            key === "rerun" ||
            key === "special" ||
            key === "standard" ||
            key === "new-player" ||
            key === "joint"
          ) {
            return false;
          }
          return getWeaponCategory(key) === bannerId && val && Array.isArray(val.pulls) && val.pulls.length > 0;
        });
      }
      return Boolean($pullData[bannerId]?.pulls?.length > 0);
    }

    const cards: any[] = [];
    if (bSpecialChar && !$recordsExcludedBannerTypes.includes("special") && hasBannerPulls("special")) {
      cards.push({ id: 'specialChar', type: "banner", bannerId: bSpecialChar.id, titleKey: bSpecialChar.i18nKey });
    }
    if (bRerunChar && !$recordsExcludedBannerTypes.includes("rerun") && hasBannerPulls("rerun")) {
      cards.push({ id: 'rerunChar', type: "banner", bannerId: bRerunChar.id, titleKey: bRerunChar.i18nKey });
    }
    if (bSpecialWeap && !$recordsExcludedBannerTypes.includes("weap-special") && hasBannerPulls("weap-special")) {
      cards.push({ id: 'specialWeap', type: "banner", bannerId: bSpecialWeap.id, titleKey: bSpecialWeap.i18nKey });
    }
    if (bRerunWeap && !$recordsExcludedBannerTypes.includes("weapon_rerun") && !$recordsExcludedBannerTypes.includes("weap-rerun") && hasBannerPulls("weapon_rerun")) {
      cards.push({ id: 'rerunWeap', type: "banner", bannerId: bRerunWeap.id, titleKey: bRerunWeap.i18nKey });
    }
    if (bJoint && !$recordsExcludedBannerTypes.includes("joint") && hasBannerPulls("joint")) {
      cards.push({ id: 'joint', type: "banner", bannerId: bJoint.id, titleKey: bJoint.i18nKey });
    }
    if (bStandardChar && !$recordsExcludedBannerTypes.includes("standard") && hasBannerPulls("standard")) {
      cards.push({ id: 'standardChar', type: "banner", bannerId: bStandardChar.id, titleKey: bStandardChar.i18nKey });
    }
    if (bStandardWeap && !$recordsExcludedBannerTypes.includes("weap-standard") && hasBannerPulls("weap-standard")) {
      cards.push({ id: 'standardWeap', type: "banner", bannerId: bStandardWeap.id, titleKey: bStandardWeap.i18nKey });
    }
    if (monthlyData.length > 0 && $recordsShowMonthlyChart && totalPulls > 0) {
      cards.push({ id: 'monthlyChart', type: "chart" });
    }
    if (bNewPlayer && !$recordsExcludedBannerTypes.includes("new-player") && hasBannerPulls("new-player")) {
      cards.push({ id: 'newPlayer', type: "banner", bannerId: bNewPlayer.id, titleKey: bNewPlayer.i18nKey });
    }
    if ($recordsShowRating && totalPulls > 0) {
      cards.push({ id: 'rating', type: "rating" });
    }
    if ($recordsShowTotalCost && totalPulls > 0) {
      cards.push({ id: 'totalCost', type: "cost" });
    }

    const order = $recordsCardsOrder || [];
    cards.sort((a, b) => {
      let indexA = order.indexOf(a.id);
      let indexB = order.indexOf(b.id);
      if (indexA === -1) indexA = 999;
      if (indexB === -1) indexB = 999;
      return indexA - indexB;
    });

    cards.forEach((card, idx) => {
      cols[idx % activeCols].push(card);
    });

    return cols;
  })();

  let draggedCardId: string | null = null;
  let lastSwapX = 0;
  let lastSwapY = 0;

  function handleDragStart(event: DragEvent, cardId: string) {
    draggedCardId = cardId;
    lastSwapX = event.clientX;
    lastSwapY = event.clientY;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', cardId);
    }
  }

  function handleDragOver(event: DragEvent) {
    event.preventDefault();
  }

  function handleDragEnter(event: DragEvent, targetCardId: string) {
    event.preventDefault();
    if (!draggedCardId || draggedCardId === targetCardId) return;

    const defaultOrder = [
      'specialChar', 'rerunChar', 'specialWeap', 'rerunWeap', 'joint', 'standardChar', 
      'standardWeap', 'monthlyChart', 'newPlayer', 'rating', 'totalCost'
    ];

    let currentOrder = [...($recordsCardsOrder || [])];
    if (currentOrder.length === 0) {
      currentOrder = [...defaultOrder];
    }

    if (!currentOrder.includes(draggedCardId)) currentOrder.push(draggedCardId);
    if (!currentOrder.includes(targetCardId)) currentOrder.push(targetCardId);

    const sourceIndex = currentOrder.indexOf(draggedCardId);
    const targetIndex = currentOrder.indexOf(targetCardId);

    if (sourceIndex !== -1 && targetIndex !== -1 && sourceIndex !== targetIndex) {
      let draggedColIdx = -1;
      let targetColIdx = -1;
      columnsData.forEach((col, colIdx) => {
        if (col.some(card => card.id === draggedCardId)) draggedColIdx = colIdx;
        if (col.some(card => card.id === targetCardId)) targetColIdx = colIdx;
      });

      if (draggedColIdx !== -1 && draggedColIdx === targetColIdx) {
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const relativeY = event.clientY - rect.top;
        const margin = Math.min(50, rect.height * 0.2);

        if (sourceIndex < targetIndex) {
          if (relativeY < margin) return;
        } else {
          if (relativeY > rect.height - margin) return;
        }
      }

      lastSwapX = event.clientX;
      lastSwapY = event.clientY;
      currentOrder.splice(sourceIndex, 1);
      currentOrder.splice(targetIndex, 0, draggedCardId);
      $recordsCardsOrder = currentOrder;
    }
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    draggedCardId = null;
  }

  function handleDragEnd() {
    draggedCardId = null;
  }
</script>

<svelte:window bind:innerWidth={windowWidth} />

<svelte:head>
  <title>{$t("pages.records")} - Goyfield</title>
  <meta name="description" content={$t("seo.descriptions.records")} />
  <meta property="og:title" content={`${$t("pages.records")} - Goyfield`} />
  <meta property="og:description" content={$t("seo.descriptions.records")} />
</svelte:head>

<SettingsModal
  isOpen={isSettingsOpen}
  onClose={() => (isSettingsOpen = false)}
/>

<div class="w-full min-w-0" bind:clientWidth={availableWidth}>
  <div class="w-full" style="max-width: max(1400px, calc(400px * {activeCols} + 6rem));">
  <div class="flex flex-wrap justify-left items-center mb-6 gap-6">
    <h1
      class="font-sdk text-5xl tracking-wide text-primary"
    >
      {$t("page.title")}
    </h1>

    <div class="flex flex-col md:flex-row gap-2 md:gap-4 w-full xl:w-auto">
      <div class="w-full md:w-auto">
        <Button
          variant="yellow"
          href="/records/import"
          className="w-full justify-center"
        >
          <div slot="icon">
            <Icon name="import" style="width: 30px; height: 30px;" />
          </div>
          <span class="whitespace-nowrap px-2">
            {$t("page.importBtn")}
          </span>
        </Button>
      </div>

      <div class="w-full md:w-auto">
        <Button
          variant="black2"
          href="/records/global"
          className="w-full justify-center"
        >
          <div slot="icon">
            <Icon name="globe" style="width: 30px; height: 30px;" />
          </div>
          <span class="whitespace-nowrap px-2">
            {$t("page.globalBtn")}
          </span>
        </Button>
      </div>

      <div class="w-full md:w-auto">
        <Button
          variant="black2"
          onClick={() => (isSettingsOpen = true)}
          className="w-full justify-center"
        >
          <div slot="icon">
            <Icon name="settings" style="width: 25px; height: 25px;" />
          </div>
          <span class="whitespace-nowrap px-2">
            {$t("page.settingsBtn")}
          </span>
        </Button>
      </div>
    </div>
  </div>
  {#if columnsData.every(col => col.length === 0)}
    <div class="flex flex-col items-center justify-center py-20 px-4 text-center w-full min-h-[350px]">
      <img src="/images/empty.png" alt="Empty" class="w-56 h-auto object-contain mb-5 select-none pointer-events-none" />
      <div class="flex items-center gap-3 text-lg font-bold text-[#9ca3af] select-none">
        <Icon name="noData" class="w-6 h-6" />
        <span class="text-[#9ca3af]">{$t("systemNames.emptyPageMsg")}</span>
        <Icon name="noData" class="w-6 h-6" />
      </div>
    </div>
  {:else}
    <div
      class="grid gap-3 md:gap-6 items-start w-full"
      style="grid-template-columns: repeat({activeCols}, minmax(0, 1fr)); max-width: calc(400px * {activeCols} + 1.5rem * ({activeCols} - 1));"
    >
      {#each columnsData as column}
        <div class="flex flex-col gap-3 md:gap-6 w-full" role="list">
          {#each column as card (card.id)}
            <div
              animate:flip={{ duration: draggedCardId ? 250 : 0 }}
              role="listitem"
              draggable={$recordsEnableDragDrop}
              on:dragstart={(e) => handleDragStart(e, card.id)}
              on:dragover={handleDragOver}
              on:dragenter={(e) => handleDragEnter(e, card.id)}
              on:drop={handleDrop}
              on:dragend={handleDragEnd}
              class="relative w-full transition-all duration-200 { $recordsEnableDragDrop ? 'cursor-grab active:cursor-grabbing border-2 border-dashed border-transparent' : '' } { draggedCardId === card.id ? 'opacity-40 scale-95' : '' }"
            >
              {#if $recordsEnableDragDrop}
                <div class="absolute top-3 left-3 z-30 cursor-grab active:cursor-grabbing p-1 bg-white/90 dark:bg-[#2c2c2c]/90 backdrop-blur-sm rounded-lg border border-black/5 dark:border-white/10 text-secondary shadow-md">
                  <Icon name="dragDots" class="w-4 h-4" />
                </div>
              {/if}

              {#if card.type === "banner"}
                <BannerCard
                  bannerId={card.bannerId}
                  titleKey={card.titleKey}
                />
              {:else if card.type === "chart"}
                <div class="bg-surface rounded-xl p-5 shadow-sm border border-line-subtle flex flex-col min-h-[280px] w-full">
                  
                  <div class="flex justify-between items-start mb-4">
                    <h3 class="text-xl font-bold font-sdk text-primary">
                      {$t("page.activityChart")}
                    </h3>
                  </div>

                  <div class="relative w-full h-[180px] flex">
                    <div class="w-8 h-[calc(100%-20px)] flex flex-col justify-between items-end pr-2 text-[10px] text-muted font-nums font-bold select-none border-r border-line shrink-0">
                      <span class="transform -translate-y-1.5">{maxMonthlyPulls}</span>
                      <span class="transform translate-y-0.5">{Math.round(maxMonthlyPulls / 2)}</span>
                      <span class="transform translate-y-1.5">0</span>
                    </div>

                    <div class="flex-1 relative h-full">
                      
                      <div class="absolute inset-0 w-full h-[calc(100%-20px)] pointer-events-none z-0">
                        <div class="absolute w-full border-t border-dashed border-line opacity-50" style="top: 0%;"></div>
                        <div class="absolute w-full border-t border-dashed border-line opacity-50" style="top: 50%;"></div>
                        <div class="absolute w-full border-t border-dashed border-line opacity-50" style="top: 100%;"></div>
                        
                        {#each chartGridPositions as pos}
                          <div class="absolute h-full border-l border-dashed border-line opacity-40" style="left: {pos}%;"></div>
                        {/each}
                      </div>

                      <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute top-0 left-0 w-full h-[calc(100%-20px)] overflow-visible pointer-events-none z-10">
                        <defs>
                          <linearGradient id="gradTotal" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stop-color="#4ADE80" stop-opacity="0.3" />
                            <stop offset="100%" stop-color="#4ADE80" stop-opacity="0" />
                          </linearGradient>
                          <linearGradient id="gradFive" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stop-color="#E3BC55" stop-opacity="0.35" />
                            <stop offset="100%" stop-color="#E3BC55" stop-opacity="0" />
                          </linearGradient>
                          <linearGradient id="gradSix" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stop-color="#D0926E" stop-opacity="0.4" />
                            <stop offset="100%" stop-color="#D0926E" stop-opacity="0" />
                          </linearGradient>
                        </defs>

                        <path d="{getSmoothLine(monthlyData, 'total', maxMonthlyPulls)} L 100,100 L 0,100 Z" fill="url(#gradTotal)" stroke="none" />
                        <path d="{getSmoothLine(monthlyData, 'five', maxMonthlyPulls)} L 100,100 L 0,100 Z" fill="url(#gradFive)" stroke="none" />
                        <path d="{getSmoothLine(monthlyData, 'six', maxMonthlyPulls)} L 100,100 L 0,100 Z" fill="url(#gradSix)" stroke="none" />

                        <path d={getSmoothLine(monthlyData, 'total', maxMonthlyPulls)} fill="none" stroke="#4ADE80" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" />
                        <path d={getSmoothLine(monthlyData, 'five', maxMonthlyPulls)} fill="none" stroke="#E3BC55" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" />
                        <path d={getSmoothLine(monthlyData, 'six', maxMonthlyPulls)} fill="none" stroke="#D0926E" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>

                      <div class="absolute top-0 left-0 w-full h-[calc(100%-20px)] z-20 cursor-default touch-pan-y"
                           role="application"
                           on:pointerdown={updateChartHover}
                           on:pointermove={updateChartHover}
                           on:pointerleave={() => hoverIndex = -1}>
                      </div>

                      {#if hoverIndex !== -1 && monthlyData[hoverIndex]}
                        {@const point = monthlyData[hoverIndex]}
                        {@const leftPos = monthlyData.length > 1 ? (hoverIndex / (monthlyData.length - 1)) * 100 : 50}
                        
                        <div class="absolute top-0 left-0 z-30 pointer-events-none w-full h-[calc(100%-20px)]">
                          <div class="absolute top-0 bottom-0 w-px bg-gray-300 dark:bg-[#666] border-r border-dashed border-gray-400 dark:border-[#888]" style="left: {leftPos}%;"></div>

                          <div class="absolute w-2.5 h-2.5 rounded-full bg-[#4ADE80] border-2 border-white dark:border-[#383838] shadow-sm transform -translate-x-1/2 -translate-y-1/2" style="left: {leftPos}%; top: {100 - (point.total / maxMonthlyPulls) * 100}%;"></div>
                          <div class="absolute w-2.5 h-2.5 rounded-full bg-[#E3BC55] border-2 border-white dark:border-[#383838] shadow-sm transform -translate-x-1/2 -translate-y-1/2" style="left: {leftPos}%; top: {100 - (point.five / maxMonthlyPulls) * 100}%;"></div>
                          <div class="absolute w-2.5 h-2.5 rounded-full bg-[#D0926E] border-2 border-white dark:border-[#383838] shadow-sm transform -translate-x-1/2 -translate-y-1/2" style="left: {leftPos}%; top: {100 - (point.six / maxMonthlyPulls) * 100}%;"></div>

                          <div class="absolute top-0 transition-transform duration-75 ease-out" style="left: {leftPos}%; transform: translateX({leftPos > 60 ? '-105%' : '5%'});">
                            <div class="bg-white/95 dark:bg-[#2C2C2C]/95 backdrop-blur-sm text-xs rounded-lg p-2.5 shadow-lg border border-black/5 dark:border-white/10 mt-1 min-w-[90px]">
                              <div class="text-muted font-bold text-[10px] mb-1.5 border-b border-line-subtle pb-1">
                                {formatTooltipMonth(point.dateObj, $currentLocale)}
                              </div>
                              <div class="flex flex-col gap-1 font-nums text-[11px]">
                                <div class="flex justify-between gap-3 text-[#4ADE80]"><span class="font-medium text-primary">{$t("systemNames.total")}</span> <span class="font-bold">{point.total}</span></div>
                                <div class="flex justify-between gap-3 text-[#E3BC55]"><span class="font-medium text-primary flex items-center gap-0.5">5<Icon name="star" class="w-2.5 h-2.5"/></span> <span class="font-bold">{point.five}</span></div>
                                <div class="flex justify-between gap-3 text-[#D0926E]"><span class="font-medium text-primary flex items-center gap-0.5">6<Icon name="star" class="w-2.5 h-2.5"/></span> <span class="font-bold">{point.six}</span></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      {/if}

                      <div class="absolute bottom-0 left-0 w-full h-5 text-[9px] font-bold text-muted select-none">
                        {#each xAxisTicks as tick}
                          <div class="absolute bottom-0 whitespace-nowrap" style="left: {tick.pos}%; transform: translateX({tick.pos === 0 ? '0' : tick.pos === 100 ? '-100%' : '-50%'});">
                            <span class="block transform translate-y-1">{tick.label}</span>
                          </div>
                        {/each}
                      </div>
                    </div>
                  </div>
                </div>
              {:else if card.type === "rating"}
                <RatingCard />
              {:else if card.type === "cost"}
                <div
                  class="bg-surface rounded-xl p-6 shadow-sm border border-line-subtle min-w-0 w-full"
                >
                  <h3
                    class="text-xl font-bold mb-4 font-sdk text-primary"
                  >
                    {$t("page.totalCost")}
                  </h3>
                  <div
                    class="text-3xl font-black text-primary flex items-center gap-2 font-nums"
                  >
                    <Image id="item_diamond" variant="item-game" size={32} />
                    {(billablePulls * 500).toLocaleString(normalizeLocale($currentUiLocale))}
                  </div>
                  <div
                    class="text-xs text-muted mt-2 font-medium flex items-center"
                  >
                    ≈ <Image id="item_originium_recharge" variant="item-game" size={20} />
                    {((charPullsOnly * 500) / 75).toFixed(0)}
                    {$t("page.banner.origeometry")}
                  </div>
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
  </div>
</div>
