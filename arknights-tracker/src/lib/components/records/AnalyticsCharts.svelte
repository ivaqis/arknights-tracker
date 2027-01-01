<script lang="ts">
  import { t } from "$lib/i18n";
  import { banners } from "$lib/data/banners";
  import { getWeaponCategory } from "$lib/utils/importUtils";
  import { PullDateHelper } from "$lib/classes/pulls/PullDateHelper";

  import Icon from "$lib/components/Icon.svelte";
  import Image from "$lib/components/Image.svelte";
  import Tooltip from "$lib/components/Tooltip.svelte";
  import ChartRangeNavigator from "$lib/components/charts/ChartRangeNavigator.svelte";
  import BannerModal from "$lib/components/modals/BannerModal.svelte";
  import RatingCard from "$lib/components/records/RatingCard.svelte";

  export let rawPulls: any[] = [];
  export let bannerType = "";

  let chartMode: "bar" | "line" = "bar";

  $: isWeapon =
    bannerType.toLowerCase().includes("weap") ||
    bannerType.toLowerCase().includes("wepon") ||
    bannerType === "weapon_rerun";
  $: isGroup = [
    "special",
    "standard",
    "weap-special",
    "weap-standard",
    "weapon_rerun",
    "weap-rerun",
    "joint",
    "rerun",
    "new-player",
  ].includes(bannerType);
  $: showHistoryGraph =
    (bannerType !== "standard" &&
      bannerType !== "new-player" &&
      !bannerType.includes("new") &&
      !isWeapon) ||
    bannerType === "weap-special" ||
    bannerType === "weap-standard" ||
    bannerType === "weapon_rerun" ||
    bannerType === "weap-rerun";

  $: totalCount = rawPulls.length;
  $: count6 = rawPulls.filter((p) => p.rarity === 6).length;
  $: count5 = rawPulls.filter((p) => p.rarity === 5).length;
  $: count4 = rawPulls.filter((p) => p.rarity === 4).length;
  $: pct6 = totalCount > 0 ? (count6 / totalCount) * 100 : 0;
  $: pct5 = totalCount > 0 ? (count5 / totalCount) * 100 : 0;
  $: pct4 = totalCount > 0 ? (count4 / totalCount) * 100 : 0;
  $: pieGradient = `conic-gradient(
        #9B83BE 0% ${pct4}%, 
        #E3BC55 ${pct4}% ${pct4 + pct5}%, 
        #D0926E ${pct4 + pct5}% 100%
    )`;

  $: timelineData = (() => {
    const relevantBanners = banners.filter((b) => {
      if (
        bannerType === "weap-special" ||
        bannerType === "weap-standard" ||
        bannerType === "weapon_rerun" ||
        bannerType === "weap-rerun"
      ) {
        return getWeaponCategory(b.id) === bannerType;
      }
      return b.type === bannerType;
    });
    const grouped: Record<string, any> = {};
    const sortedPulls = [...rawPulls].sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
    );

    sortedPulls.forEach((p) => {
      const pullTime = new Date(p.time).getTime();
      let matchedBanner = !PullDateHelper.isGenericBannerId(p.rawPoolId)
        ? banners.find((b) => b.id === p.rawPoolId)
        : undefined;
      if (!matchedBanner) {
        matchedBanner = relevantBanners.find((b) => {
          const dates = PullDateHelper.getBannerDates(b);
          const start = PullDateHelper.parseDateWithServer(dates.startStr)?.getTime() || 0;
          const end = dates.endStr
            ? PullDateHelper.parseDateWithServer(dates.endStr)?.getTime() || Infinity
            : Infinity;
          return (
            pullTime >= start - PullDateHelper.BUFFER_MS &&
            pullTime <= end + PullDateHelper.BUFFER_MS
          );
        });
      }

      let bannerId = matchedBanner
        ? matchedBanner.id
        : p.rawPoolId || p.bannerId || "Unknown";
      let displayName = matchedBanner ? matchedBanner.name : bannerId;
      if (PullDateHelper.isGenericBannerId(bannerId)) {
        const d = new Date(p.time);
        const month = String(d.getMonth() + 1).padStart(2, "0");
        bannerId = `generic_${p.bannerId}_${d.getFullYear()}_${month}`;
        displayName = `Unknown ${p.bannerId} (${month}.${d.getFullYear()})`;
      }

      if (!grouped[bannerId]) {
        const sortTime = matchedBanner
          ? PullDateHelper.parseDateWithServer(matchedBanner.startTime)?.getTime() || pullTime
          : pullTime;
        grouped[bannerId] = {
          id: bannerId,
          name: displayName,
          total: 0,
          c6: 0,
          c5: 0,
          c4: 0,
          sortTime,
        };
      }

      grouped[bannerId].total++;
      if (p.rarity === 6) grouped[bannerId].c6++;
      else if (p.rarity === 5) grouped[bannerId].c5++;
      else grouped[bannerId].c4++;
    });

    return Object.values(grouped).sort((a: any, b: any) => a.sortTime - b.sortTime);
  })();

  let rangeStartIndex = 0;
  let rangeEndIndex = 0;
  let lastTimelineLen = 0;

  $: if (timelineData.length !== lastTimelineLen) {
    lastTimelineLen = timelineData.length;
    rangeStartIndex = 0;
    rangeEndIndex = Math.max(0, timelineData.length - 1);
  }

  $: visibleTimelineData = timelineData.slice(rangeStartIndex, rangeEndIndex + 1);
  $: allMaxRaw = timelineData.length > 0 ? Math.max(...timelineData.map((d: any) => d.total), 1) : 1;

  function getNiceMax(rawMax: number): number {
    if (rawMax <= 20) return 20;
    const step = rawMax <= 80 ? 20 : rawMax <= 200 ? 40 : rawMax <= 600 ? 80 : 200;
    return Math.ceil(rawMax / step) * step;
  }

  $: maxBarValue = timelineData.length > 0 ? getNiceMax(allMaxRaw) : 20;

  $: yTicks = [
    0,
    Math.round(maxBarValue * 0.25),
    Math.round(maxBarValue * 0.5),
    Math.round(maxBarValue * 0.75),
    maxBarValue,
  ];

  $: showBarIcons = visibleTimelineData.length <= 16;
  $: showBarTitles = visibleTimelineData.length <= 12;

  function buildSmoothPath(data: any[], key: string, maxY: number): string {
    if (!data || data.length === 0) return "";
    if (data.length === 1) {
      const y = 100 - (data[0][key] / maxY) * 100;
      return `M 0,${y} L 100,${y}`;
    }

    const points = data.map((d, i) => [
      (i / (data.length - 1)) * 100,
      100 - (d[key] / maxY) * 100,
    ]);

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

  $: lineTotalPath = buildSmoothPath(visibleTimelineData, "total", maxBarValue);
  $: line5Path = buildSmoothPath(visibleTimelineData, "c5", maxBarValue);
  $: line6Path = buildSmoothPath(visibleTimelineData, "c6", maxBarValue);
  $: miniLinePath = buildSmoothPath(timelineData, "total", allMaxRaw);

  $: compactAxisLabels = (() => {
    const len = visibleTimelineData.length;
    if (len === 0) return [];
    if (len === 1) {
      return [{ item: visibleTimelineData[0], pos: 50, align: "center" as const }];
    }
    const maxLabels = Math.min(5, len);
    const step = (len - 1) / (maxLabels - 1);
    const seen = new Set<number>();
    const res: Array<{ item: any; pos: number; align: "left" | "center" | "right" }> = [];
    for (let i = 0; i < maxLabels; i++) {
      const idx = Math.round(i * step);
      if (seen.has(idx)) continue;
      seen.add(idx);
      res.push({
        item: visibleTimelineData[idx],
        pos: (idx / (len - 1)) * 100,
        align: i === 0 ? "left" : i === maxLabels - 1 ? "right" : "center",
      });
    }
    return res;
  })();

  let hoveredBarIdx: number | null = null;

  function handleBarHover(idx: number) {
    hoveredBarIdx = idx;
  }

  function handleBarLeave() {
    hoveredBarIdx = null;
  }

  function updateLineHover(e: PointerEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (rect.width === 0 || visibleTimelineData.length === 0) return;
    if (visibleTimelineData.length === 1) {
      hoveredBarIdx = 0;
      return;
    }
    const x = (e.clientX - rect.left) / rect.width;
    hoveredBarIdx = Math.min(
      Math.max(0, Math.round(x * (visibleTimelineData.length - 1))),
      visibleTimelineData.length - 1,
    );
  }

  function getBannerTitle(item: { id: string; name: string }): string {
    const key = `banners.${item.id}`;
    const translated = $t(key);
    return translated !== key ? translated : item.name;
  }

  function getBannerMiniIcon(id: string): string | null {
    const b = banners.find((x) => x.id === id);
    if (b?.miniIcon) return b.miniIcon;
    if (id.includes("constant")) {
      const cleanNum = parseInt(id.replace(/[^0-9]/g, ""), 10);
      if (Number.isFinite(cleanNum)) return `weaponbox_constant_${cleanNum}.webp`;
    }
    if (b) return `${b.id}.webp`;
    return null;
  }

  function getBannerImage(id: string): string | null {
    const mini = getBannerMiniIcon(id);
    return mini ? `/images/banners/miniIcon/${mini}` : null;
  }

  let selectedBanner: any = null;

  function handleBarClick(id: string) {
    const banner = banners.find((b) => b.id === id);
    if (banner) {
      selectedBanner = banner;
    }
  }

  function hasBanner(id: string) {
    return banners.some((b) => b.id === id);
  }
</script>

<div class="flex flex-col gap-6">
  {#if showHistoryGraph}
    <div
      class="bg-surface rounded-xl shadow-sm border border-line-subtle p-4 flex flex-col min-w-0 {timelineData.length > 4 ? 'h-[450px]' : 'h-[400px]'} relative z-0"
    >
      <div class="flex items-center justify-between gap-2 mb-2 px-1 flex-shrink-0">
        <h3 class="font-bold text-sm text-start text-primary">
          {$t("page.bannerTypes.bannerHistoryGraph")}
        </h3>

        {#if timelineData.length > 0}
          <div class="flex items-center gap-0.5 bg-surface-muted p-0.5 rounded-lg border border-line-subtle">
            <button
              type="button"
              class="p-1.5 rounded-md transition-colors {chartMode === 'bar' ? 'bg-[#FACC15] text-black shadow-sm' : 'text-secondary hover:text-primary'}"
              aria-label="Bar chart"
              on:click={() => {
                chartMode = "bar";
                hoveredBarIdx = null;
              }}
            >
              <Icon name="chartBar" class="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              class="p-1.5 rounded-md transition-colors {chartMode === 'line' ? 'bg-[#FACC15] text-black shadow-sm' : 'text-secondary hover:text-primary'}"
              aria-label="Line chart"
              on:click={() => {
                chartMode = "line";
                hoveredBarIdx = null;
              }}
            >
              <Icon name="chartLine" class="w-3.5 h-3.5" />
            </button>
          </div>
        {/if}
      </div>

      {#if timelineData.length > 0}
        {@const axisHeightClass = chartMode === "bar" ? (showBarIcons ? (showBarTitles ? "h-[54px]" : "h-[36px]") : "h-6") : "h-2"}
        {@const yBottomClass = chartMode === "bar" ? (showBarIcons ? (showBarTitles ? "bottom-[54px]" : "bottom-[36px]") : "bottom-6") : "bottom-2"}

        <div class="flex-1 relative w-full flex flex-col mt-1 min-h-0">
          <div
            class="absolute left-0 top-2 {yBottomClass} w-10 z-10 bg-transparent border-r border-line-subtle pointer-events-none"
          >
            <div class="relative w-full h-full">
              {#each yTicks as tick}
                <div
                  class="absolute left-0 right-0 flex items-center justify-end pr-2 h-0"
                  style="bottom: {(tick / maxBarValue) * 100}%;"
                >
                  <span class="text-[11px] text-muted font-nums leading-none">
                    {tick}
                  </span>
                </div>
              {/each}
            </div>
          </div>

          <div class="ml-10 flex-1 flex flex-col min-w-0 min-h-0 relative">
            {#if chartMode === "bar"}
              <div class="flex-1 min-h-0 w-full flex flex-col min-w-0">
                <div
                  class="relative px-2 pt-2 flex-1 min-h-0 border-b border-line flex items-end gap-1 sm:gap-2 z-10 pb-[1px] overflow-hidden"
                >
                  <div class="absolute inset-x-0 top-2 bottom-0 pointer-events-none z-0">
                    {#each yTicks as tick}
                      {#if tick !== 0}
                        <div
                          class="absolute left-0 right-0 border-b border-line-subtle border-dashed"
                          style="bottom: {(tick / maxBarValue) * 100}%;"
                        ></div>
                      {/if}
                    {/each}
                  </div>

                  {#each visibleTimelineData as item, idx}
                    {@const barTitle = getBannerTitle(item)}
                    {@const barHeightPct = (item.total / maxBarValue) * 100}
                    <div
                      class="relative h-full flex-1 min-w-0 flex flex-col justify-end items-center z-10"
                    >
                      <div
                        class="relative w-full max-w-[38px] flex-shrink-0 flex"
                        style="height: {barHeightPct}%; min-height: 6px;"
                      >
                        <Tooltip
                          disableOnTouch={true}
                          class="w-full h-full flex"
                          on:mouseenter={() => handleBarHover(idx)}
                          on:mouseleave={handleBarLeave}
                          on:focus={() => handleBarHover(idx)}
                          on:blur={handleBarLeave}
                        >
                          <button
                            type="button"
                            class="w-full h-full rounded-t-sm overflow-hidden flex flex-col focus:outline-none transition-all duration-200 {hoveredBarIdx !== null && hoveredBarIdx !== idx ? 'opacity-40' : ''} {hoveredBarIdx === idx ? 'brightness-110 shadow-md' : ''} {hasBanner(item.id) ? 'cursor-pointer' : 'cursor-default'}"
                            on:click={() => handleBarClick(item.id)}
                          >
                            {#if item.c6 > 0}
                              <div
                                class="w-full"
                                style="background-color: #D0926E; height: {(item.c6 / item.total) * 100}%;"
                              ></div>
                            {/if}
                            {#if item.c5 > 0}
                              <div
                                class="w-full"
                                style="background-color: #E3BC55; height: {(item.c5 / item.total) * 100}%;"
                              ></div>
                            {/if}
                            {#if item.c4 > 0}
                              <div
                                class="w-full"
                                style="background-color: #9B83BE; height: {(item.c4 / item.total) * 100}%;"
                              ></div>
                            {/if}
                          </button>

                          <div slot="content" class="min-w-[160px] py-1 text-xs text-start">
                            <div class="flex flex-col items-center gap-1 mb-2 border-b border-white/15 pb-2">
                              {#if getBannerImage(item.id) || item.id.includes("generic")}
                                <div class="w-20 h-11 rounded overflow-hidden border border-white/10 shadow-sm flex-shrink-0 bg-gray-900">
                                  <img
                                    src={getBannerImage(item.id) || "/images/banners/unknown.jpg"}
                                    alt={barTitle}
                                    class="w-full h-full object-cover"
                                    on:error={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                  />
                                </div>
                              {/if}
                              <div
                                class="font-bold text-white text-center text-[11px] leading-tight truncate max-w-[170px]"
                                title={barTitle}
                              >
                                {barTitle}
                              </div>
                            </div>

                            <div class="space-y-1 font-nums text-white">
                              <div class="flex justify-between items-center gap-3">
                                <div class="flex items-center gap-1 text-[#D0926E] font-bold">
                                  <div class="w-2.5 h-2.5 flex items-center justify-center">
                                    <Icon name="star" class="w-4 h-4" />
                                  </div>
                                  <span>6</span>
                                </div>
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-white">{item.c6}</span>
                                  <span class="text-[10px] text-white/60 w-8 text-right">
                                    {item.total > 0 ? ((item.c6 / item.total) * 100).toFixed(1) : 0}%
                                  </span>
                                </div>
                              </div>

                              <div class="flex justify-between items-center gap-3">
                                <div class="flex items-center gap-1 text-[#E3BC55] font-bold">
                                  <div class="w-2.5 h-2.5 flex items-center justify-center">
                                    <Icon name="star" class="w-4 h-4" />
                                  </div>
                                  <span>5</span>
                                </div>
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-white">{item.c5}</span>
                                  <span class="text-[10px] text-white/60 w-8 text-right">
                                    {item.total > 0 ? ((item.c5 / item.total) * 100).toFixed(1) : 0}%
                                  </span>
                                </div>
                              </div>

                              <div class="flex justify-between items-center gap-3">
                                <div class="flex items-center gap-1 text-[#9B83BE] font-bold">
                                  <div class="w-2.5 h-2.5 flex items-center justify-center">
                                    <Icon name="star" class="w-4 h-4" />
                                  </div>
                                  <span>4</span>
                                </div>
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-white">{item.c4}</span>
                                  <span class="text-[10px] text-white/60 w-8 text-right">
                                    {item.total > 0 ? ((item.c4 / item.total) * 100).toFixed(1) : 0}%
                                  </span>
                                </div>
                              </div>

                              <div
                                class="border-t border-white/15 font-normal mt-2 pt-1 text-white/60 flex justify-between items-center text-xs"
                              >
                                <span>{$t("systemNames.total")}</span>
                                <span class="font-bold text-white">{item.total}</span>
                              </div>
                            </div>
                          </div>
                        </Tooltip>
                      </div>
                    </div>
                  {/each}
                </div>

                {#if showBarIcons}
                  <div class="{axisHeightClass} flex items-start gap-1 sm:gap-2 flex-shrink-0 relative pt-2 px-2">
                    {#each visibleTimelineData as item, idx}
                      {@const barTitle = getBannerTitle(item)}
                      {@const miniIcon = getBannerMiniIcon(item.id)}
                      <div class="flex-1 min-w-0 flex justify-center">
                        <Tooltip
                          disableOnTouch={true}
                          class="w-full min-w-0 flex flex-col items-center"
                          on:mouseenter={() => handleBarHover(idx)}
                          on:mouseleave={handleBarLeave}
                          on:focus={() => handleBarHover(idx)}
                          on:blur={handleBarLeave}
                        >
                          <button
                            type="button"
                            class="w-full min-w-0 flex flex-col items-center gap-1 focus:outline-none transition-opacity duration-200 {hoveredBarIdx !== null && hoveredBarIdx !== idx ? 'opacity-40' : ''} {hasBanner(item.id) ? 'cursor-pointer' : 'cursor-default'}"
                            on:click={() => handleBarClick(item.id)}
                          >
                            <div
                              class="relative w-full max-w-[44px] h-6 shrink-0 rounded overflow-hidden border transition-colors bg-surface-alt flex items-center justify-center {hoveredBarIdx === idx ? 'border-accent' : 'border-line-subtle'}"
                            >
                              {#if miniIcon}
                                <Image
                                  id={miniIcon}
                                  variant="banner-mini"
                                  alt={barTitle}
                                  className="w-full h-full object-cover"
                                />
                              {:else}
                                <Icon name="noData" class="w-3 h-3 text-muted" />
                              {/if}
                            </div>
                            {#if showBarTitles}
                              <span
                                class="w-full min-w-0 block text-[9px] leading-tight truncate text-center transition-colors {hoveredBarIdx === idx ? 'text-primary font-semibold' : 'text-muted'}"
                              >
                                {barTitle}
                              </span>
                            {/if}
                          </button>

                          <div slot="content" class="min-w-[160px] py-1 text-xs text-start">
                            <div class="flex flex-col items-center gap-1 mb-2 border-b border-white/15 pb-2">
                              {#if getBannerImage(item.id) || item.id.includes("generic")}
                                <div class="w-20 h-11 rounded overflow-hidden border border-white/10 shadow-sm flex-shrink-0 bg-gray-900">
                                  <img
                                    src={getBannerImage(item.id) || "/images/banners/unknown.jpg"}
                                    alt={barTitle}
                                    class="w-full h-full object-cover"
                                    on:error={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                  />
                                </div>
                              {/if}
                              <div
                                class="font-bold text-white text-center text-[11px] leading-tight truncate max-w-[170px]"
                                title={barTitle}
                              >
                                {barTitle}
                              </div>
                            </div>

                            <div class="space-y-1 font-nums text-white">
                              <div class="flex justify-between items-center gap-3">
                                <div class="flex items-center gap-1 text-[#D0926E] font-bold">
                                  <div class="w-2.5 h-2.5 flex items-center justify-center">
                                    <Icon name="star" class="w-4 h-4" />
                                  </div>
                                  <span>6</span>
                                </div>
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-white">{item.c6}</span>
                                  <span class="text-[10px] text-white/60 w-8 text-right">
                                    {item.total > 0 ? ((item.c6 / item.total) * 100).toFixed(1) : 0}%
                                  </span>
                                </div>
                              </div>

                              <div class="flex justify-between items-center gap-3">
                                <div class="flex items-center gap-1 text-[#E3BC55] font-bold">
                                  <div class="w-2.5 h-2.5 flex items-center justify-center">
                                    <Icon name="star" class="w-4 h-4" />
                                  </div>
                                  <span>5</span>
                                </div>
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-white">{item.c5}</span>
                                  <span class="text-[10px] text-white/60 w-8 text-right">
                                    {item.total > 0 ? ((item.c5 / item.total) * 100).toFixed(1) : 0}%
                                  </span>
                                </div>
                              </div>

                              <div class="flex justify-between items-center gap-3">
                                <div class="flex items-center gap-1 text-[#9B83BE] font-bold">
                                  <div class="w-2.5 h-2.5 flex items-center justify-center">
                                    <Icon name="star" class="w-4 h-4" />
                                  </div>
                                  <span>4</span>
                                </div>
                                <div class="flex items-center gap-2">
                                  <span class="font-bold text-white">{item.c4}</span>
                                  <span class="text-[10px] text-white/60 w-8 text-right">
                                    {item.total > 0 ? ((item.c4 / item.total) * 100).toFixed(1) : 0}%
                                  </span>
                                </div>
                              </div>

                              <div
                                class="border-t border-white/15 font-normal mt-2 pt-1 text-white/60 flex justify-between items-center text-xs"
                              >
                                <span>{$t("systemNames.total")}</span>
                                <span class="font-bold text-white">{item.total}</span>
                              </div>
                            </div>
                          </div>
                        </Tooltip>
                      </div>
                    {/each}
                  </div>
                {:else}
                  <div class="h-6 relative w-full text-[9px] font-medium text-muted select-none pt-1.5 px-2 shrink-0">
                    {#each compactAxisLabels as entry}
                      {@const lbl = getBannerTitle(entry.item)}
                      <span
                        class="absolute whitespace-nowrap max-w-[90px] truncate"
                        style="left: {entry.pos}%; transform: translateX({entry.align === 'left' ? '0%' : entry.align === 'right' ? '-100%' : '-50%'});"
                      >
                        {lbl}
                      </span>
                    {/each}
                  </div>
                {/if}
              </div>
            {:else}
              <div class="relative flex-1 border-b border-line pt-2 min-h-0">
                <div class="relative w-full h-full">
                  <div class="absolute inset-0 pointer-events-none z-0">
                    {#each yTicks as tick}
                      {#if tick !== 0}
                        <div
                          class="absolute left-0 right-0 border-b border-line-subtle border-dashed"
                          style="bottom: {(tick / maxBarValue) * 100}%;"
                        ></div>
                      {/if}
                    {/each}
                  </div>

                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    class="absolute inset-0 w-full h-full block overflow-visible pointer-events-none z-10"
                  >
                    <defs>
                      <linearGradient id="bannerHistoryTotalGrad" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stop-color="#FACC15" stop-opacity="0.35" />
                        <stop offset="100%" stop-color="#FACC15" stop-opacity="0.02" />
                      </linearGradient>
                    </defs>

                    <path
                      d="{lineTotalPath} L 100,100 L 0,100 Z"
                      fill="url(#bannerHistoryTotalGrad)"
                      stroke="none"
                    />
                    <path
                      d={lineTotalPath}
                      fill="none"
                      stroke="#FACC15"
                      stroke-width="2.2"
                      vector-effect="non-scaling-stroke"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <path
                      d={line5Path}
                      fill="none"
                      stroke="#E3BC55"
                      stroke-width="1.6"
                      stroke-opacity="0.75"
                      vector-effect="non-scaling-stroke"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <path
                      d={line6Path}
                      fill="none"
                      stroke="#D0926E"
                      stroke-width="1.8"
                      vector-effect="non-scaling-stroke"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>

                  <button
                    type="button"
                    aria-label={$t("page.bannerTypes.bannerHistoryGraph")}
                    class="absolute inset-0 z-20 w-full h-full bg-transparent border-0 p-0 touch-pan-y focus:outline-none {hoveredBarIdx !== null && visibleTimelineData[hoveredBarIdx] && hasBanner(visibleTimelineData[hoveredBarIdx].id) ? 'cursor-pointer' : 'cursor-default'}"
                    on:pointerdown={updateLineHover}
                    on:pointermove={updateLineHover}
                    on:pointerleave={handleBarLeave}
                    on:click={() => {
                      if (hoveredBarIdx !== null && visibleTimelineData[hoveredBarIdx]) {
                        handleBarClick(visibleTimelineData[hoveredBarIdx].id);
                      }
                    }}
                  ></button>

                  {#if hoveredBarIdx !== null && visibleTimelineData[hoveredBarIdx]}
                    {@const hovered = visibleTimelineData[hoveredBarIdx]}
                    {@const hoveredTitle = getBannerTitle(hovered)}
                    {@const leftPos = visibleTimelineData.length > 1 ? (hoveredBarIdx / (visibleTimelineData.length - 1)) * 100 : 50}
                    {@const totalTop = 100 - (hovered.total / maxBarValue) * 100}
                    {@const c5Top = 100 - (hovered.c5 / maxBarValue) * 100}
                    {@const c6Top = 100 - (hovered.c6 / maxBarValue) * 100}

                    <div class="absolute inset-0 z-30 pointer-events-none">
                      <div
                        class="absolute top-0 bottom-0 w-px border-r border-dashed border-line-strong"
                        style="left: {leftPos}%;"
                      ></div>
                      <div
                        class="absolute w-2.5 h-2.5 rounded-full bg-[#FACC15] border-2 border-surface shadow-sm -translate-x-1/2 -translate-y-1/2"
                        style="left: {leftPos}%; top: {totalTop}%;"
                      ></div>
                      <div
                        class="absolute w-2 h-2 rounded-full bg-[#E3BC55] border border-surface -translate-x-1/2 -translate-y-1/2"
                        style="left: {leftPos}%; top: {c5Top}%;"
                      ></div>
                      <div
                        class="absolute w-2 h-2 rounded-full bg-[#D0926E] border border-surface -translate-x-1/2 -translate-y-1/2"
                        style="left: {leftPos}%; top: {c6Top}%;"
                      ></div>

                      <div
                        class="absolute top-0 z-40 transition-transform duration-75 ease-out"
                        style="left: {leftPos}%; transform: translateX({leftPos > 65 ? '-105%' : '5%'});"
                      >
                        <div class="bg-gray-900 dark:bg-[#1E1E1E] text-white text-xs rounded-lg p-2.5 shadow-xl border border-white/10 min-w-[165px]">
                          <div class="flex flex-col items-center gap-1 mb-2 border-b border-white/15 pb-2">
                            {#if getBannerImage(hovered.id) || hovered.id.includes("generic")}
                              <div class="w-20 h-11 rounded overflow-hidden border border-white/10 shadow-sm flex-shrink-0 bg-gray-900">
                                <img
                                  src={getBannerImage(hovered.id) || "/images/banners/unknown.jpg"}
                                  alt={hoveredTitle}
                                  class="w-full h-full object-cover"
                                  on:error={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                />
                              </div>
                            {/if}
                            <div class="font-bold text-white text-center text-[11px] leading-tight truncate max-w-[160px]">
                              {hoveredTitle}
                            </div>
                          </div>
                          <div class="space-y-1 font-nums text-white">
                            <div class="flex justify-between items-center gap-3">
                              <div class="flex items-center gap-1 text-[#D0926E] font-bold">
                                <div class="w-2.5 h-2.5 flex items-center justify-center">
                                  <Icon name="star" class="w-4 h-4" />
                                </div>
                                <span>6</span>
                              </div>
                              <div class="flex items-center gap-2">
                                <span class="font-bold text-white">{hovered.c6}</span>
                                <span class="text-[10px] text-white/60 w-8 text-right">
                                  {hovered.total > 0 ? ((hovered.c6 / hovered.total) * 100).toFixed(1) : 0}%
                                </span>
                              </div>
                            </div>
                            <div class="flex justify-between items-center gap-3">
                              <div class="flex items-center gap-1 text-[#E3BC55] font-bold">
                                <div class="w-2.5 h-2.5 flex items-center justify-center">
                                  <Icon name="star" class="w-4 h-4" />
                                </div>
                                <span>5</span>
                              </div>
                              <div class="flex items-center gap-2">
                                <span class="font-bold text-white">{hovered.c5}</span>
                                <span class="text-[10px] text-white/60 w-8 text-right">
                                  {hovered.total > 0 ? ((hovered.c5 / hovered.total) * 100).toFixed(1) : 0}%
                                </span>
                              </div>
                            </div>
                            <div class="flex justify-between items-center gap-3">
                              <div class="flex items-center gap-1 text-[#9B83BE] font-bold">
                                <div class="w-2.5 h-2.5 flex items-center justify-center">
                                  <Icon name="star" class="w-4 h-4" />
                                </div>
                                <span>4</span>
                              </div>
                              <div class="flex items-center gap-2">
                                <span class="font-bold text-white">{hovered.c4}</span>
                                <span class="text-[10px] text-white/60 w-8 text-right">
                                  {hovered.total > 0 ? ((hovered.c4 / hovered.total) * 100).toFixed(1) : 0}%
                                </span>
                              </div>
                            </div>
                            <div class="border-t border-white/15 pt-1 mt-1 flex justify-between items-center text-white/60">
                              <span>{$t("systemNames.total")}</span>
                              <span class="font-bold text-white">{hovered.total}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  {/if}
                </div>
              </div>
              <div class="h-2 shrink-0"></div>
            {/if}
          </div>
        </div>

        <div class="mt-2 shrink-0">
          <ChartRangeNavigator
            totalItems={timelineData.length}
            minWindow={3}
            bind:startIndex={rangeStartIndex}
            bind:endIndex={rangeEndIndex}
            ariaLabel="Banner history range navigator"
          >
            <svelte:fragment slot="preview">
              {#if chartMode === "line"}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  class="absolute inset-0 w-full h-full block opacity-40 pointer-events-none"
                >
                  <path
                    d="{miniLinePath} L 100,100 L 0,100 Z"
                    fill="#FACC15"
                    fill-opacity="0.25"
                    stroke="none"
                  />
                  <path
                    d={miniLinePath}
                    fill="none"
                    stroke="#FACC15"
                    stroke-width="1.5"
                    vector-effect="non-scaling-stroke"
                  />
                </svg>
              {:else}
                <div class="absolute inset-0 flex items-end gap-[2px] px-1 pt-1.5 pb-0.5 pointer-events-none opacity-45">
                  {#each timelineData as item}
                    <div
                      class="flex-1 rounded-t-[2px] bg-[#FACC15]"
                      style="height: {Math.max(8, (item.total / allMaxRaw) * 100)}%;"
                    ></div>
                  {/each}
                </div>
              {/if}
            </svelte:fragment>
          </ChartRangeNavigator>
        </div>
      {:else}
        <div
          class="h-full flex flex-col items-center justify-center text-muted"
        >
          <Icon name="noData" class="w-4 h-4" />
          <p class="text-sm">{$t("emptyState.noData")}</p>
        </div>
      {/if}
    </div>
  {/if}

  <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
    <div
      class="xl:col-span-1 bg-surface rounded-xl shadow-sm border border-line-subtle p-4"
    >
      <h3 class="text-sm font-bold text-primary text-start mb-2">
        {$t("page.bannerTypes.pieGraph")}
      </h3>

      <div
        class="relative flex flex-col items-center justify-center w-full py-1"
      >
        {#if totalCount > 0}
          <Tooltip
            class="w-40 max-w-full aspect-square rounded-full relative z-10"
          >
            <div
              class="w-full h-full rounded-full shadow-inner cursor-pointer transition-transform duration-200 ease-out"
              style="background: {pieGradient};"
              role="img"
            ></div>

            <div slot="content" class="min-w-[160px] py-1 text-xs text-start">
              <div class="space-y-1.5 font-nums text-white">
                <div class="flex items-center justify-between gap-3">
                  <div class="flex items-center gap-1.5 text-[#D0926E] font-bold">
                    <div class="w-2.5 h-2.5 flex items-center justify-center">
                      <Icon name="star" class="w-4 h-4" />
                    </div>
                    <span>6</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-white">{count6}</span>
                    <span class="text-[10px] text-white/60 w-8 text-right">
                      {pct6.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div class="flex items-center justify-between gap-3">
                  <div class="flex items-center gap-1.5 text-[#E3BC55] font-bold">
                    <div class="w-2.5 h-2.5 flex items-center justify-center">
                      <Icon name="star" class="w-4 h-4" />
                    </div>
                    <span>5</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-white">{count5}</span>
                    <span class="text-[10px] text-white/60 w-8 text-right">
                      {pct5.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div class="flex items-center justify-between gap-3">
                  <div class="flex items-center gap-1.5 text-[#9B83BE] font-bold">
                    <div class="w-2.5 h-2.5 flex items-center justify-center">
                      <Icon name="star" class="w-4 h-4" />
                    </div>
                    <span>4</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="font-bold text-white">{count4}</span>
                    <span class="text-[10px] text-white/60 w-8 text-right">
                      {pct4.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div
                  class="border-t border-white/15 mt-2 pt-1.5 text-white/60 flex justify-between items-center text-xs"
                >
                  <span>{$t("systemNames.total")}</span>
                  <span class="font-bold text-white">{totalCount}</span>
                </div>
              </div>
            </div>
          </Tooltip>
        {:else}
          <div
            class="w-40 h-40 rounded-full border-4 border-line-subtle bg-surface-alt flex items-center justify-center relative z-10"
          >
            <span class="text-xs text-muted flex flex-col items-center">
              <Icon name="noData" class="w-4 h-4" />
              {$t("emptyState.noData")}
            </span>
          </div>
        {/if}
      </div>
    </div>

    <div class="xl:col-span-2">
      {#if isGroup}
        <RatingCard activeTab={bannerType} showTabs={false} />
      {/if}
    </div>
  </div>
</div>

<BannerModal
  banner={selectedBanner}
  pageContext={bannerType}
  on:close={() => (selectedBanner = null)}
/>
