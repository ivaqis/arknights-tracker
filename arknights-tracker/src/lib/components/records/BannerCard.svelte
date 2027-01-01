<script lang="ts">
  import { browser } from "$app/environment";
  import { goto } from "$app/navigation";
  import { tick } from "svelte";
  import { banners } from "$lib/data/banners";
  import { characters } from "$lib/data/characters";
  import { weapons } from "$lib/data/weapons";
  import { t } from "$lib/i18n";
  import { recordsExcludedBanners } from "$lib/stores/filterStore";
  import { currentUiLocale, normalizeLocale } from "$lib/stores/locale";
  import { pullData } from "$lib/stores/pulls";
  import { splitEquipmentView } from "$lib/stores/settings";
  import { formatDate } from "$lib/utils/dateUtils";
  import { clickOutside } from "$lib/actions/clickOutside";
  import { openItemModal } from "$lib/stores/itemModal";
  import { collectMilestoneTokens, getWeaponCategory } from "$lib/utils/importUtils";
  import { slide } from "svelte/transition";
  import { scrollHorizontalPeek } from "$lib/utils/autoScroll";

  import Button from "$lib/components/Button.svelte";
  import Image from "$lib/components/Image.svelte";
  import Icon from "$lib/components/Icon.svelte";
  import Tooltip from "$lib/components/Tooltip.svelte";

  export let bannerId: string;
  export let titleKey: string;

  let selectedSubBannerId = "";

  $: isWeaponCard = bannerId.includes("weap") || bannerId === "weapon_rerun";
  $: availableSubBanners = (() => {
    const list = Object.keys($pullData)
      .filter((key) => {
        if (!isWeaponCard) return key === bannerId;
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
        return (
          getWeaponCategory(key) === bannerId &&
          !$recordsExcludedBanners.includes(key) &&
          ($pullData[key]?.pulls?.length || 0) > 0
        );
      })
      .sort((a, b) => {
        const banA = banners.find((x) => x.id === a);
        const banB = banners.find((x) => x.id === b);
        if (!banA) return 1;
        if (!banB) return -1;
        return (
          new Date(banB.startTime).getTime() - new Date(banA.startTime).getTime()
        );
      });
    if (isWeaponCard && list.length > 1) {
      return ["all", ...list];
    }
    return list;
  })();

  $: if (availableSubBanners.length > 0) {
    const storageKey = `ark_selected_sub_${bannerId}`;
    const savedId = browser ? localStorage.getItem(storageKey) : null;

    if (
      savedId &&
      availableSubBanners.includes(savedId) &&
      !selectedSubBannerId
    ) {
      selectedSubBannerId = savedId;
    } else if (
      !selectedSubBannerId ||
      !availableSubBanners.includes(selectedSubBannerId)
    ) {
      selectedSubBannerId = availableSubBanners[0];
    }
  } else {
    selectedSubBannerId = bannerId;
  }

  $: if (
    browser &&
    selectedSubBannerId &&
    availableSubBanners.includes(selectedSubBannerId)
  ) {
    localStorage.setItem(`ark_selected_sub_${bannerId}`, selectedSubBannerId);
  }

  $: displayId = isWeaponCard ? selectedSubBannerId : bannerId;
  $: isAllBannersSelected = selectedSubBannerId === "all";

  $: displayTitle =
    isWeaponCard && selectedSubBannerId
      ? selectedSubBannerId === "all"
        ? $t("systemNames.allBanners")
        : $t(`banners.${selectedSubBannerId}`) !==
          `banners.${selectedSubBannerId}`
          ? $t(`banners.${selectedSubBannerId}`)
          : $t(titleKey)
      : $t(titleKey);

  $: titleParts = (() => {
    if (!displayTitle) return { start: "", last: "" };
    const words = displayTitle.trim().split(" ");
    if (words.length <= 1) return { start: "", last: displayTitle };
    const last = words.pop();
    const start = words.join(" ") + " ";
    return { start, last };
  })();

  $: isNewPlayer = bannerId.includes("new-player");
  $: maxPity6 = isWeaponCard || isNewPlayer ? 40 : 80;

  $: subBannerIds = Object.keys($pullData).filter((key) => {
    if (!isWeaponCard) return key === bannerId;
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
    return (
      getWeaponCategory(key) === bannerId &&
      !$recordsExcludedBanners.includes(key) &&
      ($pullData[key]?.pulls?.length || 0) > 0
    );
  });

  $: aggregatedData = (() => {
    if (selectedSubBannerId === "all") {
      let combinedPulls: any[] = [];
      subBannerIds.forEach(id => {
        const store = $pullData[id];
        if (store && Array.isArray(store.pulls)) {
          combinedPulls = [...combinedPulls, ...store.pulls.map((pull: any) => ({ ...pull, cardBannerId: id }))];
        }
      });
      combinedPulls.sort((a, b) => {
        const tDiff = new Date(a.time).getTime() - new Date(b.time).getTime();
        if (tDiff !== 0) return tDiff;
        return (Number(a.seqId) || 0) - (Number(b.seqId) || 0);
      });

      const total = combinedPulls.length;
      const pulls6 = combinedPulls.filter(p => p.rarity === 6);
      const pulls5 = combinedPulls.filter(p => p.rarity === 5);
      
      const count6 = pulls6.length;
      const count5 = pulls5.length;
      const percent6 = total > 0 ? ((count6 / total) * 100).toFixed(2) : "0.00";
      const percent5 = total > 0 ? ((count5 / total) * 100).toFixed(2) : "0.00";
      
      let sumPity6 = 0;
      let sumPity5 = 0;
      const p6Counters: Record<string, number> = {};
      const p5Counters: Record<string, number> = {};

      combinedPulls.forEach(p => {
        const bid = p.cardBannerId || "other";

        if (!p6Counters[bid]) p6Counters[bid] = 0;
        if (!p5Counters[bid]) p5Counters[bid] = 0;

        if (p.isFree) return;
        
        if (p.rarity === 6) {
          sumPity6 += p6Counters[bid] + 1;
          p6Counters[bid] = 0;
          p5Counters[bid] = 0;
        } else if (p.rarity === 5) {
          sumPity5 += p5Counters[bid] + 1;
          p5Counters[bid] = 0;
          p6Counters[bid]++;
        } else {
          p6Counters[bid]++;
          p5Counters[bid]++;
        }
      });

      const avg6 = count6 > 0 ? (sumPity6 / count6).toFixed(1) : "0.0";
      const avg5 = count5 > 0 ? (sumPity5 / count5).toFixed(1) : "0.0";

      let won = 0;
      let total5050 = 0;
      pulls6.forEach(p => {
        const status = p.status || p.gachaStatus;
        if (status === "won") {
          won++;
          total5050++;
        } else if (status === "lost") {
          total5050++;
        }
      });
      const winRatePercent = total5050 > 0 ? Math.round((won / total5050) * 100) : 0;
      const winRate = { won, total: total5050, percent: winRatePercent };

      return {
        pulls: combinedPulls,
        stats: {
          total,
          count6,
          count5,
          percent6,
          percent5,
          avg6,
          avg5,
          winRate,
        }
      };
    } else {
      return $pullData[displayId] || { pulls: [], stats: {} };
    }
  })();

  $: stats = aggregatedData.stats || {};
  $: pulls = aggregatedData.pulls || [];
  $: total = stats.total || 0;
  $: pity6 = stats.pity6 || 0;
  $: pity5 = stats.pity5 || 0;
  $: guaranteeProgress = stats.guarantee120 || 0;
  $: hasReceivedRateUp = stats.hasReceivedRateUp || false;
  $: billableCount = (() => {
    if (isWeaponCard || isNewPlayer) return 0;
    return pulls.filter((p: any) => !p.isFree).length;
  })();
  $: spent = (billableCount * 500).toLocaleString(normalizeLocale($currentUiLocale));
  $: freeCount6 = isWeaponCard ? 0 : pulls.filter((p: any) => p.isFree && p.rarity === 6).length;
  $: count6 = (stats.count6 || 0) + freeCount6;
  $: count5 = stats.count5 || 0;
  $: percent6 = total > 0 ? ((count6 / total) * 100).toFixed(2) : (stats.percent6 || "0.00");
  $: percent5 = stats.percent5 || "0.00";
  $: avg6 = stats.avg6 || "0.0";
  $: avg5 = stats.avg5 || "0.0";
  $: winRate = stats.winRate || { won: 0, total: 0, percent: 0 };
  $: maxGuaranteed = isWeaponCard ? 80 : 120;
  $: showRateUpGuarantee =
    isWeaponCard && !bannerId.includes("constant") && !hasReceivedRateUp;
  $: showWinRate = winRate.total > 0 && !isNewPlayer && bannerId !== "standard";
  $: freePercent6 = count6 > 0 ? ((freeCount6 / count6) * 100).toFixed(1) : "0.0";
  $: showFreeStats = !isWeaponCard && freeCount6 > 0;
  const normalize = (str: any) => str?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";

  const itemMap: Record<string, any> = { ...characters, ...weapons };
  const charIds = new Set(Object.values(characters).map((c) => c.id));
  const weaponIds = new Set(Object.values(weapons).map((w) => w.id));
  const lookupMap = Object.values(itemMap).reduce((acc: Record<string, any>, item: any) => {
    if (item.name) acc[normalize(item.name)] = item;
    if (item.id) acc[normalize(item.id)] = item;
    return acc;
  }, {});

  $: icons = (() => {
    const pullIcons = pulls
      .filter((p: any) => p.rarity === 6)
      .map((p: any) => {
        const normName = normalize(p.name);
        let itemId = normName;
        const itemData = lookupMap[normName];
        if (itemData?.id) itemId = itemData.id;

        let isWeapon = false;
        if (p.type === "weapon") {
          isWeapon = true;
        } else if (p.type === "character") {
          isWeapon = false;
        } else {
          if (charIds.has(itemId) || (itemData && !itemData.weapon)) {
            isWeapon = false;
          } else if (weaponIds.has(itemId) || (itemData && itemData.weapon)) {
            isWeapon = true;
          }
        }

        const translationKey = isWeapon
          ? `weaponsList.${itemId}`
          : `characters.${itemId}`;

        return {
          id: itemId,
          pity: p.pity || "?",
          guaranteePity: typeof p.guaranteePity === "number" ? p.guaranteePity : null,
          name: p.name,
          translationKey,
          isWeapon,
          isFree: p.isFree,
          isGuaranteed: p.isGuaranteed || p.status === "guaranteed",
          status: p.status || p.gachaStatus,
          isToken: false,
          tokenItemId: "",
          milestoneCount: 0,
          timeMs: new Date(p.time).getTime(),
          seqId: Number(p.seqId) || 0,
        };
      });

        const tokenIcons = !isWeaponCard && (bannerId === "special" || bannerId === "rerun")
      ? collectMilestoneTokens(pulls, { bannerType: bannerId }).map((award) => ({
          id: award.charId,
          pity: 0,
          guaranteePity: null as number | null,
          name: award.charName,
          translationKey: `itemNames.${award.tokenItemId}`,
          isWeapon: false,
          isFree: false,
          isGuaranteed: false,
          status: null,
          isToken: true,
          tokenItemId: award.tokenItemId,
          milestoneCount: award.milestoneCount,
          timeMs: new Date(award.time).getTime(),
          seqId: award.seqId,
        }))
      : [];

    return [...pullIcons, ...tokenIcons].sort((a, b) => {
      if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
      return a.seqId - b.seqId;
    });
  })();

  function getPityColor(pity: any, maxPity: number = maxPity6, forDarkText = false) {
    const p = (pity / maxPity) * 100;
    if (p <= 25) return "#5DBE5A";
    if (p <= 40) return "#3CAF38";
    if (p <= 60) return "#D4AD3D";
    if (p <= 85) return forDarkText ? "#E0703C" : "#C55E2F";
    return forDarkText ? "#E04F26" : "#9A3404";
  }

  function getAvgColor(val: any, max: number) {
    const num = parseFloat(val) || 0;
    const p = (num / max) * 100;

    if (p <= 35) return "#5DBE5A";
    if (p <= 50) return "#3CAF38";
    if (p <= 65) return "#D4AD3D";
    if (p <= 80) return "#C55E2F";
    return "#B03E09";
  }

  function getBannerImage(id: string) {
    const b = banners.find((x) => x.id === id);
    return b ? `/images/banners/miniIcon/${b.miniIcon}` : null;
  }

  $: mileage = stats.mileage || { show: false, current: 0, max: 0, label: "" };

  function getMileageLabel(label: string) {
    if (label === "selector_6") return $t("stats.selector");
    if (label === "guaranteed_6") return $t("stats.guaranteed");
    if (label === "bonus_copy_6") return $t("stats.bonus_copy");
    if (label === "arms_offering") return $t("stats.arms_offering");
    if (label === "featured_guarantee") return $t("stats.featured_guarantee");
    return label;
  }

  function getBannerMiniIcon(id: string) {
    const b = banners.find((x) => x.id === id);
    return b?.miniIcon || `${id}.webp`;
  }

  let isDropdownOpen = false;

  function toggleDropdown() {
    if (isWeaponCard && availableSubBanners.length > 1) {
      isDropdownOpen = !isDropdownOpen;
    }
  }

  function formatBannerDate(dateStr: any, locale: string) {
    return formatDate(dateStr, { day: "2-digit", month: "2-digit", year: "2-digit" }, { locale });
  }

  $: dropdownOptions = availableSubBanners.map((bId) => {
    if (bId === "all") {
      return {
        value: "all",
        label: $t("systemNames.allBanners"),
        subLabel: "",
        iconId: "",
      };
    }
    const b = banners.find((x) => x.id === bId);
    const label = b ? ($t(`banners.${b.id}`) !== `banners.${b.id}` ? $t(`banners.${b.id}`) : b.name) : bId;
    const startFormatted = b ? formatBannerDate(b.startTime, $currentUiLocale) : "";
    const endFormatted = b ? (b.endTime ? formatBannerDate(b.endTime, $currentUiLocale) : $t("permanent")) : "";
    const subLabel = startFormatted && endFormatted ? `${startFormatted} - ${endFormatted}` : "";
    return {
      value: bId,
      label,
      subLabel,
      iconId: b?.miniIcon ? b.miniIcon.replace(/\.[^/.]+$/, "") : bId,
    };
  });
  let scrollContainer: HTMLElement | undefined;
  let lastAutoScrolledBannerId = "";

  function scrollToActiveBanner(bId: string) {
    if (!scrollContainer) return;
    const safeId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(bId) : bId;
    scrollHorizontalPeek(scrollContainer, `[data-banner-id="${safeId}"]`);
  }

  $: if (
    browser &&
    scrollContainer &&
    selectedSubBannerId &&
    availableSubBanners.length > 1 &&
    availableSubBanners.includes(selectedSubBannerId) &&
    selectedSubBannerId !== lastAutoScrolledBannerId
  ) {
    lastAutoScrolledBannerId = selectedSubBannerId;
    const targetId = selectedSubBannerId;
    tick().then(() => scrollToActiveBanner(targetId));
  }
</script>

<div
  class="bg-surface rounded-xl p-5 shadow-sm border border-line-subtle min-w-0 flex flex-col"
>
  {#if availableSubBanners.length > 1}
    <div
      bind:this={scrollContainer}
      class="flex gap-1 overflow-x-auto pb-0.5 pt-0.5 banners-scroll -mx-1 px-0.5 snap-x"
    >
      {#each availableSubBanners as bId}
        <div class="shrink-0" data-banner-id={bId}>
          <Tooltip text={bId === "all" ? $t("systemNames.allBanners") : ($t(`banners.${bId}`) !== `banners.${bId}` ? $t(`banners.${bId}`) : bId)}>
            <button
              class="group relative {bId === 'all' ? 'px-2' : ''} h-12 w-18 flex-shrink-0 rounded shadow-sm border overflow-hidden transition-all focus:outline-none flex items-center justify-center
                    {selectedSubBannerId === bId
                ? 'ring-2 ring-[#e44e25] border-[#e44e25] bg-transparent text-[#e44e25] dark:text-[#e44e25]'
                : 'border-gray-200 hover:ring-2 hover:ring-[#e44e25] dark:border-[#7A7A7A] opacity-60 hover:opacity-100 bg-gray-50 dark:bg-[#2e2e2e] text-primary'}"
              on:click={() => {
                selectedSubBannerId = bId;
                scrollToActiveBanner(bId);
              }}
            >
              {#if bId === "all"}
                <div class="flex flex-col items-center justify-center gap-1 font-bold text-[10px] uppercase">
                  <Icon name="list" class="w-4 h-4" />
                  <span>ALL</span>
                </div>
              {:else}
                <Image
                  id={getBannerMiniIcon(bId)}
                  variant="banner-mini"
                  alt={bId}
                  className="h-full w-full object-cover transition-transform group-hover:scale-110"
                />
                <div
                  class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors"
                ></div>
              {/if}
            </button>
          </Tooltip>
        </div>
      {/each}
    </div>
  {/if}

  <div class="flex justify-between items-start mb-2.5 pt-1 relative" use:clickOutside={() => isDropdownOpen = false}>
    <div class="w-2/3 min-w-0">
      <button
        class="w-full text-left font-bold font-sdk text-primary text-xl leading-tight transition-opacity
               {isWeaponCard && availableSubBanners.length > 1 ? 'hover:opacity-85 cursor-pointer' : 'cursor-default'}"
        on:click={toggleDropdown}
      >
        {#if isWeaponCard && availableSubBanners.length > 1}
          {titleParts.start}<span class="whitespace-nowrap">{titleParts.last}<span class="inline-flex items-center align-middle ml-1.5 transition-transform duration-200 {isDropdownOpen ? 'rotate-180' : ''}"><Icon name="arrowDown" class="w-3.5 h-3.5 text-primary" /></span></span>
        {:else}
          {displayTitle}
        {/if}
      </button>
    </div>
    <Button
      variant="roundSmall"
      color="gray"
      href={`/records/${displayId === "all" ? bannerId : displayId}`}
    >
      {$t("page.banner.details")}
    </Button>

    {#if isDropdownOpen && dropdownOptions.length > 1}
      <div 
        transition:slide={{ duration: 200 }}
        class="
          absolute left-0 top-full mt-1.5 z-50 
          w-72 shadow-xl border overflow-hidden rounded-md
          bg-white dark:bg-[#363636] border-gray-100 dark:border-[#454545] text-primary
        "
      >
        <ul class="max-h-60 overflow-y-auto custom-scrollbar">
          {#each dropdownOptions as option}
            <li>
              <button
                on:click={() => {
                  selectedSubBannerId = option.value;
                  isDropdownOpen = false;
                  scrollToActiveBanner(option.value);
                }}
                class="
                  w-full text-left px-4 py-2.5 text-sm font-medium transition-colors flex items-center gap-3
                  {selectedSubBannerId === option.value 
                     ? 'bg-gray-100 dark:bg-[#505050] text-[#e44e25] dark:text-yellow-400' 
                     : 'hover:bg-gray-50 dark:hover:bg-[#404040]'}
                "
              >
                {#if option.value === "all"}
                   <div class="w-10 h-6 rounded-sm overflow-hidden flex-shrink-0 shadow-sm border border-line flex items-center justify-center bg-gray-50 dark:bg-[#2e2e2e] text-secondary">
                       <Icon name="list" class="w-3.5 h-3.5" />
                   </div>
                {:else}
                   {#if option.iconId}
                      <div class="w-10 h-6 rounded-sm overflow-hidden flex-shrink-0 shadow-sm border border-white/10">
                          <Image
                             id="{option.iconId}.webp"
                             variant="banner-mini" 
                             size="100%" 
                             className="w-full h-full object-cover"
                             alt={option.label}
                          />
                      </div>
                   {/if}
                {/if}
                <div class="flex flex-col min-w-0 items-start leading-none py-0.5">
                  <span class="truncate leading-tight">{option.label}</span>
                  {#if option.subLabel}
                    <span class="text-[11px] font-mono tracking-tight mt-0.5 opacity-60 text-secondary">
                      {option.subLabel}
                    </span>
                  {/if}
                </div>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>

  <div class="space-y-2.5 mb-2 px-1">
    <div class="flex justify-between items-center">
      <span class="text-primary"
        >{$t("page.banner.total")}</span
      >
      <span
        class="font-bold text-xl font-nums text-primary"
        >{total}</span
      >
    </div>

    {#if !isNewPlayer && !isWeaponCard}
      <div class="flex justify-between items-center">
        <span class="text-primary"
          >{$t("page.banner.spent")}</span
        >
        <span
          class="font-bold text-primary flex items-center gap-1 font-nums text-xl"
        >
          <Image id="item_diamond" variant="item-game" size={25} />
          {spent}
        </span>
      </div>
    {/if}

    {#if !isAllBannersSelected}
      <div class="flex justify-between items-center">
        <div class="flex items-center gap-1 text-primary">
          <span class="font-bold">6</span>
          <Icon name="star" class="w-4 h-4" />
          <span>{$t("page.banner.pity6")}</span>
        </div>
        <span
          class="font-bold text-xl font-nums text-primary"
        >
          {pity6}<span class="text-sm text-muted"
            >/{maxPity6}</span
          >
        </span>
      </div>

      {#if mileage.show && !showRateUpGuarantee}
        <div class="flex justify-between items-center">
          <div class="flex items-center gap-1 text-primary">
            <span class="font-bold">6</span>
            <Icon name="star" class="w-4 h-4" />
            <span>{getMileageLabel(mileage.label)}</span>
          </div>
          <span
            class="font-bold text-xl font-nums text-primary"
          >
            {mileage.current}<span
              class="text-sm text-muted"
              >/{mileage.max}</span
            >
          </span>
        </div>
      {/if}

      {#if showRateUpGuarantee}
        <div class="flex justify-between items-center">
          <div class="flex items-center gap-1 text-primary">
            <span class="font-bold">6</span>
            <Icon name="star" class="w-4 h-4" />
            <span>{$t("page.banner.guarantee_rateup")}</span>
          </div>
          <span
            class="font-bold text-xl font-nums text-primary"
          >
            {guaranteeProgress}<span
              class="text-sm text-muted"
              >/{maxGuaranteed}</span
            >
          </span>
        </div>
      {/if}

      <div class="flex justify-between items-center">
        <div class="flex items-center gap-1 text-primary">
          <span class="font-bold">5</span>
          <Icon name="star" class="w-4 h-4" />
          <span>{$t("page.banner.pity5")}</span>
        </div>
        <span
          class="font-bold text-xl font-nums text-primary"
        >
          {pity5}<span class="text-sm text-muted">/10</span
          >
        </span>
      </div>
    {/if}
  </div>

  <div class="mb-2 mt-1 px-1">
    <h4 class="font-bold text-sm mb-3 text-primary">
      {$t("page.banner.stats")}
    </h4>

    <div
      class="grid grid-cols-4 text-xs text-secondary mb-1 font-medium"
    >
      <div>{$t("page.banner.rarity")}</div>
      <div class="text-right">{$t("page.banner.count")}</div>
      <div class="text-right">{$t("page.banner.percent")}</div>
      <div class="text-right">{$t("page.banner.avg")}</div>
    </div>

    <div class="border-t border-line-subtle">
      <div class="grid grid-cols-4 text-sm items-center py-1.5 border-b border-line-subtle">
        <div
          class="font-bold text-primary flex items-center gap-1 font-nums"
        >
          6 <Icon name="star" class="w-4 h-4" />
        </div>
        <div
          class="text-right font-bold font-nums text-primary"
        >
          {count6}
        </div>
        <div class="text-right text-secondary font-nums">
          {percent6}%
        </div>
        <div
          class="text-right font-bold font-nums"
          style="color: {getAvgColor(avg6, maxPity6)}"
        >
          {avg6}
        </div>
      </div>

      {#if showWinRate}
        <div class="grid grid-cols-4 text-sm items-center py-1.5 pb-1.5 border-b border-line-subtle">
          <div
            class="text-primary text-xs pl-6 col-span-1"
          >
            {#if bannerId.includes("weap")}
              25:75
            {:else}
              50:50
            {/if}
          </div>
          <div
            class="text-right font-nums text-primary col-span-1"
          >
            {winRate.won}/{winRate.total}
          </div>
          <div
            class="text-right text-secondary font-nums col-span-1"
          >
            {winRate.percent}%
          </div>
          <div class="col-span-1"></div>
        </div>
      {/if}

      {#if showFreeStats}
        <div class="grid grid-cols-4 text-sm items-center py-1.5 pb-1.5 border-b border-line-subtle">
          <div class="text-primary text-xs pl-6 col-span-1">
            FREE
          </div>
          <div class="text-right font-nums text-primary col-span-1">
            {freeCount6}/{count6}
          </div>
          <div class="text-right text-secondary font-nums col-span-1">
            {freePercent6}%
          </div>
          <div class="col-span-1"></div>
        </div>
      {/if}
    </div>

    <div class="grid grid-cols-4 text-sm items-center py-1.5">
      <div
        class="font-bold text-primary flex items-center gap-1 font-nums"
      >
        5 <Icon name="star" class="w-4 h-4" />
      </div>
      <div
        class="text-right font-bold font-nums text-primary"
      >
        {count5}
      </div>
      <div class="text-right text-secondary font-nums">
        {percent5}%
      </div>
      <div
        class="text-right font-bold font-nums"
        style="color: {getAvgColor(avg5, 10)}"
      >
        {avg5}
      </div>
    </div>
  </div>

  <div class="px-1">
    <h4
      class="font-bold text-sm mb-3 text-primary flex items-center gap-1"
    >
      <span>
        {$t(isWeaponCard ? "page.banner.recentWeap" : "page.banner.recent")}
      </span>
      <span>6</span>
      <Icon name="star" class="w-4 h-4" />
      <span
        >{$t(
          isWeaponCard ? "page.banner.recent_weapons" : "page.banner.recent2",
        )}</span
      >
    </h4>

    {#if icons.length > 0}
      <div class="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] justify-items-center gap-3 overflow-visible">
        {#each icons as icon}
          <div class="relative inline-flex">
            
            <Tooltip>
              <div slot="content" class="flex flex-col gap-0.5 text-center whitespace-nowrap">
                <span class="font-semibold text-white">
                  {icon.isToken ? `${$t(icon.translationKey)} (${icon.milestoneCount})` : $t(icon.translationKey)}
                </span>
                {#if !icon.isToken && !icon.isFree && typeof icon.pity === "number"}
                  <span class="text-[11px] font-nums">
                    <span class="font-bold" style="color: {getPityColor(icon.pity, maxPity6, true)}">{icon.pity}</span><span class="text-gray-400">/{maxPity6}</span>
                  </span>
                {/if}
                {#if !icon.isToken && !icon.isFree && icon.guaranteePity !== null}
                  <span class="text-[11px] font-nums">
                    <span class="font-bold" style="color: {getPityColor(icon.guaranteePity, maxGuaranteed, true)}">{icon.guaranteePity}</span><span class="text-gray-400">/{maxGuaranteed}</span>
                  </span>
                {/if}
              </div>
              <!-- svelte-ignore a11y-no-noninteractive-element-to-interactive-role -->
              <div
                on:click={() => icon.isToken ? openItemModal(icon.tokenItemId) : (icon.isWeapon ? openItemModal(icon.id) : goto(`/operators/${icon.id}`))}
                on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && (icon.isToken ? openItemModal(icon.tokenItemId) : (icon.isWeapon ? openItemModal(icon.id) : goto(`/operators/${icon.id}`)))}
                role="button"
                tabindex="0"
                class="relative w-12 h-12 transition-transform cursor-pointer hover:scale-110 outline-none
        {icon.isWeapon
                  ? ''
                  : 'rounded-full border-2 border-[#ff6600] bg-gradient-to-t from-[#591C00] to-[#CA774C] shadow-sm'}"
              >
                <div
                  class="w-full h-full rounded-full overflow-hidden flex items-center justify-center
          {icon.isWeapon
                    ? 'border-[2px] border-[#ff6600] bg-gradient-to-t from-[#591C00] to-[#CA774C] shadow-sm'
                    : ''}"
                >
                  <div
                    class="w-full h-full {icon.isWeapon ? 'scale-[1.45]' : ''} transition-transform"
                  >
                    <Image
                      id={icon.id}
                      variant={icon.isWeapon ? "weapon-icon" : "operator-icon"}
                      size="100%"
                      alt={icon.name}
                    />
                  </div>
                </div>

                {#if icon.isToken}
                  <div
                    class="absolute -bottom-3 -right-6 w-11 h-11 z-20 pointer-events-none flex items-center justify-center filter drop-shadow-[0_2px_3px_rgba(0,0,0,0.75)]"
                  >
                    <Image
                      id={icon.tokenItemId}
                      variant="item-icon"
                      size="100%"
                      alt={icon.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                {:else if icon.isFree}
                  <div
                    class="absolute -bottom-1 -right-1 bg-green-500 text-white font-bold rounded px-1 shadow-md z-20 pointer-events-none"
                    style="font-size: 0.65rem; line-height: 1.2rem; min-width: 1.7rem; text-align: center;"
                  >
                    FREE
                  </div>
                {:else}
                  <div
                    class="absolute -bottom-1 -right-1 min-w-7 px-2 py-1 rounded font-nums leading-none font-bold shadow-lg pointer-events-none flex items-center justify-center"
                    style="font-size: 0.85rem; min-width: 1.7rem;"
                  >
                    <div
                      class="absolute inset-0 rounded opacity-[0.88]"
                      style="background-color: {getPityColor(icon.pity)};"
                    ></div>
                    <span
                      class="relative text-white z-10"
                      title="{icon.pity} / {maxPity6}"
                    >
                      {icon.pity}
                    </span>
                  </div>
                {/if}
              </div>
            </Tooltip>

            {#if icon.status === "won"}
              {#if icon.isWeapon || (!bannerId.includes("standard") && !bannerId.includes("new"))}
                <div class="absolute -top-0.5 -right-0.5 z-[40] pointer-events-auto">
                  <Tooltip textKey={icon.isWeapon ? "status.wonWeapon" : "status.won"}>
                    <Icon
                      name="star"
                      class="w-5 h-5 text-[#D28253] filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)] hover:scale-110 transition-transform"
                    />
                  </Tooltip>
                </div>
              {/if}
            {:else if icon.status === "lost" && !bannerId.includes("standard") && !bannerId.includes("new")}
              <div class="absolute -top-0.5 -right-0.5 z-[40] pointer-events-auto">
                <Tooltip textKey={icon.isWeapon ? "status.lostWeapon" : "status.lost"}>
                  <Icon
                    name="lost"
                    class="w-5 h-5 text-[#D28253] filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)] hover:scale-110 transition-transform"
                  />
                </Tooltip>
              </div>
            {:else if icon.status === "guaranteed" || icon.isGuaranteed}
              <div class="absolute -top-0.5 -right-0.5 z-[40] pointer-events-auto">
                <Tooltip text={`${$t("status.guaranteed")} ${icon.isWeapon ? "80" : "120"}`}>
                  <Icon
                    name="guaranteed"
                    class="w-5 h-5 stroke-[1.1px] text-[#D28253] filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)] hover:scale-110 transition-transform"
                  />
                </Tooltip>
              </div>
            {/if}

          </div>
        {/each}
      </div>
    {:else}
      <div class="text-sm text-muted italic">
        {$t(
          isWeaponCard
            ? "page.banner.fallBackWeapons"
            : "page.banner.fallBackCharacters",
        )}
      </div>
    {/if}
  </div>
</div>