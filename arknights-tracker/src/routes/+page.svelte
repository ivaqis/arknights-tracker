<script module>
  const creditAvatarsCache = {
    loaded: false,
    ivawa: "",
    goht: ""
  };
</script>

<script>
  import { goto } from "$app/navigation";
  import { getAvatarUrl, getUserProfileByName } from "$lib/api.js";
  import Button from "$lib/components/Button.svelte";
  import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
  import { openItemModal } from "$lib/stores/itemModal";
  import Icon from "$lib/components/Icon.svelte";
  import Image from "$lib/components/Image.svelte";
  import ItemTags from "$lib/components/ItemTags.svelte";
  import BannerModal from "$lib/components/modals/BannerModal.svelte";
  import SupportModal from "$lib/components/modals/SupportModal.svelte";
  import TableModal from "$lib/components/modals/TableModal.svelte";
  import Tooltip from "$lib/components/Tooltip.svelte";
  import { banners } from "$lib/data/banners.js";
  import { promocodes } from "$lib/data/promocodes.js";
  import { rawEvents } from "$lib/data/timeline";
  import { changelogData } from "$lib/data/versions.js";
  import { weaponRotations } from "$lib/data/weaponRotations.js";
  import { weapons } from "$lib/data/weapons.js";
  import { t } from "$lib/i18n";
  import { currentUiLocale } from "$lib/stores/locale";
  import { parseWithServerOffset, formatDate, formatDateTime, formatDateRange } from "$lib/utils/dateUtils";
  import { onDestroy, onMount, tick } from "svelte";
  import { fade } from "svelte/transition";

  let now = new Date();
  let timer;
  let currentServerId = "3";
  let showServerTime = false;
  let isSupportOpen = false;
  let creditAvatars = {
    ivawa: creditAvatarsCache.ivawa,
    goht: creditAvatarsCache.goht
  };

  const parseDate = (dateStr, fallback = new Date(9999, 11, 31)) =>
    parseWithServerOffset(dateStr, currentServerId, fallback);

  function formatTimeLeft(endTimeStr) {
    const end = parseDate(endTimeStr);
    const diff = end - now;
    if (diff <= 0) return null;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (days > 0) return $t("timer.left_d_h", { d: days, h: hours });
    if (hours > 0) return $t("timer.left_h_m", { h: hours, m: minutes });
    return $t("timer.left_m", { m: minutes });
  }

  function getTimeStatus(endTimeStr) {
    if (!endTimeStr) return { timeLeft: null, status: "normal" };
    const end = parseDate(endTimeStr);
    const diff = end - now;
    if (diff <= 0) return { timeLeft: null, status: "ended" };

    const timeLeft = formatTimeLeft(endTimeStr);
    const hoursLeft = diff / (1000 * 60 * 60);

    if (hoursLeft <= 24) {
      return { timeLeft, status: "critical" };
    }
    if (hoursLeft <= 72) {
      return { timeLeft, status: "warning" };
    }
    return { timeLeft, status: "normal" };
  }

  $: activeBanners = banners
    .filter((b) => {
      if (b.type === "inGamePermanent") return false;
      const isAsia = currentServerId === "2";
      const startStr =
        isAsia && b.startTimeAsia ? b.startTimeAsia : b.startTime;
      const endStr = isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime;
      const start = parseDate(startStr, new Date(0));
      const end = endStr ? parseDate(endStr) : new Date(9999, 11, 31);
      return now >= start && now <= end && b.showOnMain === true;
    })
    .sort((a, b) => {
      const priority = { special: 1, weapon: 2 };
      return (priority[a.type] || 99) - (priority[b.type] || 99);
    });

  $: activeEvents = rawEvents
    .map((e) => {
      const isAsia = currentServerId === "2";
      const displayStartTime = isAsia && e.startTimeAsia ? e.startTimeAsia : e.startTime;
      const displayEndTime = isAsia && e.endTimeAsia ? e.endTimeAsia : e.endTime;
      return {
        ...e,
        displayStartTime,
        displayEndTime,
        startTimeMs: parseDate(displayStartTime, new Date(0)).getTime(),
        endTimeMs: displayEndTime ? parseDate(displayEndTime).getTime() : Infinity,
      };
    })
    .filter((e) => now.getTime() >= e.startTimeMs && now.getTime() <= e.endTimeMs)
    .sort((a, b) => a.endTimeMs - b.endTimeMs);

  let currentBannerIndex = 0;
  let bannerInterval;

  function startBannerRotation() {
    if (activeBanners.length <= 1) return;
    stopBannerRotation();
    bannerInterval = setInterval(() => {
      currentBannerIndex = (currentBannerIndex + 1) % activeBanners.length;
    }, 5000);
  }

  function stopBannerRotation() {
    if (bannerInterval) clearInterval(bannerInterval);
  }

  function setBanner(index) {
    currentBannerIndex = index;
    stopBannerRotation();
    startBannerRotation();
  }

  let selectedBanner = null;

  $: currentBannerEndStr = (() => {
    const b = activeBanners[currentBannerIndex];
    if (!b || b.type === "inGamePermanent") return "";
    const isAsia = currentServerId === "2";
    return isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime || "";
  })();

  $: activePromocodes = promocodes
    .map((p) => {
      const isAsia = currentServerId === "2";
      return {
        ...p,
        displayEndTime: isAsia && p.endTimeAsia ? p.endTimeAsia : p.endTime,
      };
    })
    .filter((p) => {
      if (p.displayEndTime === null || p.displayEndTime === "N/A") return true;
      const end = parseDate(p.displayEndTime);
      return now <= end;
    });

  function getFormattedDate(dateStr) {
    return formatDate(dateStr, { month: "short", day: "numeric" }, { locale: $currentUiLocale, serverId: currentServerId, showServerTime });
  }

  function formatUpdateDate(dateStr) {
    return formatDateTime(dateStr, { locale: $currentUiLocale, serverId: currentServerId, showServerTime });
  }

  $: updateStatus = (() => {
    const isAsia = currentServerId === "2";
    let target = null;
    let targetIndex = -1;

    for (let i = 0; i < changelogData.length; i++) {
      const v = changelogData[i];
      const endStr = isAsia && v.endTimeAsia ? v.endTimeAsia : v.endTime;
      const startStr = isAsia && v.startTimeAsia ? v.startTimeAsia : v.startTime;
      if (!endStr) continue;
      const end = parseDate(endStr);
      const maintenanceEndMs = end.getTime() + 6 * 60 * 60 * 1000;
      if (now.getTime() < maintenanceEndMs) {
        target = {
          version: v.version,
          startStr,
          endStr,
          endDate: end
        };
        targetIndex = i;
        break;
      }
    }

    if (!target) {
      for (let i = changelogData.length - 1; i >= 0; i--) {
        const v = changelogData[i];
        const endStr = isAsia && v.endTimeAsia ? v.endTimeAsia : v.endTime;
        const startStr = isAsia && v.startTimeAsia ? v.startTimeAsia : v.startTime;
        if (endStr) {
          target = {
            version: v.version,
            startStr,
            endStr,
            endDate: parseDate(endStr)
          };
          targetIndex = i;
          break;
        }
      }
    }

    if (!target || !target.endStr || !target.endDate) return null;

    const diff = target.endDate.getTime() - now.getTime();
    const maintenanceEndMs = target.endDate.getTime() + 6 * 60 * 60 * 1000;

    if (diff <= 0 && now.getTime() < maintenanceEndMs) {
      const nextV = targetIndex >= 0 && targetIndex + 1 < changelogData.length ? changelogData[targetIndex + 1] : null;
      const nextStartStr = nextV ? (isAsia && nextV.startTimeAsia ? nextV.startTimeAsia : nextV.startTime) : null;
      const nextEndStr = nextV ? (isAsia && nextV.endTimeAsia ? nextV.endTimeAsia : nextV.endTime) : null;

      return {
        state: "maintenance",
        version: nextV?.version ?? "—",
        formattedStartDate: nextStartStr ? formatUpdateDate(nextStartStr) : formatUpdateDate(target.startStr),
        formattedEndDate: nextEndStr ? formatUpdateDate(nextEndStr) : formatUpdateDate(target.endStr),
        timeLeft: null,
        urgency: "warning"
      };
    }

    if (diff > 0) {
      const timeLeft = formatTimeLeft(target.endStr);
      const hoursLeft = diff / (1000 * 60 * 60);
      let urgency = "normal";
      if (hoursLeft <= 24) urgency = "critical";
      else if (hoursLeft <= 72) urgency = "warning";

      return {
        state: "upcoming",
        version: target.version,
        formattedStartDate: formatUpdateDate(target.startStr),
        formattedEndDate: formatUpdateDate(target.endStr),
        timeLeft,
        urgency
      };
    }

    return null;
  })();

  function getPromoTimeLabel(dateStr) {
    const text = formatTimeLeft(dateStr);
    if (!text) return "";
    return `(${text})`;
  }

  let copiedCode = null;
  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      copiedCode = code;
      setTimeout(() => (copiedCode = null), 2000);
    } catch (err) {
      console.error(err);
    }
  }

  onMount(() => {
    if (typeof localStorage !== "undefined") {
      const savedServer = localStorage.getItem("ark_server_id");
      if (savedServer) currentServerId = savedServer;
      const savedTimePref = localStorage.getItem("show_server_time");
      if (savedTimePref !== null) showServerTime = savedTimePref === "true";
    }

    timer = setInterval(() => {
      now = new Date();
    }, 1000);
    startBannerRotation();

    if (!creditAvatarsCache.loaded) {
      creditAvatarsCache.loaded = true;
      Promise.all([
        getUserProfileByName("ivawa"),
        getUserProfileByName("goht")
      ]).then(([ivawaProfile, gohtProfile]) => {
        creditAvatarsCache.ivawa = ivawaProfile?.picture ? getAvatarUrl(ivawaProfile.picture) : "";
        creditAvatarsCache.goht = gohtProfile?.picture ? getAvatarUrl(gohtProfile.picture) : "";
        creditAvatars = {
          ivawa: creditAvatarsCache.ivawa,
          goht: creditAvatarsCache.goht
        };
      });
    }
  });

  onDestroy(() => {
    clearInterval(timer);
    clearInterval(bannerInterval);
  });

  function getEventBadge(event) {
    if (!event) return null;
    const origType = (event.originalType || "").toLowerCase();
    const type = (event.type || "").toLowerCase();
    const glassStyle =
      "bg-black/40 backdrop-blur-md border border-white/10 shadow-sm";

    if (type === "mailevent")
      return { icon: "mail", label: "Mail Event", bg: glassStyle };
    if (type === "protopass")
      return { icon: "protoPass", label: "Proto Pass", bg: glassStyle };
    if (type === "web")
      return { icon: "link", label: "Web", bg: glassStyle };
    if (type === "signin")
      return { icon: "signIn", label: "Sign-In", bg: glassStyle };
    if (type === "ingamepermanent")
      return { icon: "permanent", label: "Permanent Event", bg: glassStyle };

    if (
      type === "weapon" ||
      type === "weap-special" ||
      type === "weap-standard" ||
      type === "weap-rerun" ||
      origType === "weapon" ||
      origType === "weap-special" ||
      origType === "weap-standard" ||
      origType === "weap-rerun" ||
      (event.id && (event.id.includes("weap") || event.id.includes("wpn"))) ||
      event.isWeapon === true
    ) {
      return { icon: "atkEvent", label: "Arsenal Issue", bg: glassStyle };
    }

    if (
      type === "banner" ||
      type === "standard" ||
      type === "special" ||
      type === "new-player" ||
      type === "headhunting" ||
      type === "rerun" ||
      type === "joint" ||
      origType === "standard" ||
      origType === "special" ||
      origType === "new-player" ||
      origType === "banner" ||
      origType === "headhunting" ||
      origType === "rerun" ||
      origType === "joint" ||
      event.featured6
    ) {
      return { icon: "headhunting", label: "Headhunting", bg: glassStyle };
    }

    return { icon: "clock", label: "Limited Event", bg: glassStyle };
  }
  $: eventsWithBadges = activeEvents
    .map((e) => ({
      ...e,
      badge: getEventBadge(e),
      name: $t(e.title) !== e.title ? $t(e.title) : e.name || e.title,
    }))
    .sort((a, b) => {
      const isAPerm = a.type === "inGamePermanent";
      const isBPerm = b.type === "inGamePermanent";

      if (isAPerm && !isBPerm) return 1;
      if (!isAPerm && isBPerm) return -1;

      if (!isAPerm && !isBPerm) {
        return a.endTimeMs - b.endTimeMs;
      }

      return 0;
    });

  let showCalendarModal = false;

  function getServerDate(date) {
    const utc = date.getTime() + date.getTimezoneOffset() * 60000;
    const offset = currentServerId === "2" ? 8 : -5;
    return new Date(utc + offset * 3600000);
  }

  function getWeekForDate(date) {
    if (!date) return null;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    const dateStr = `${y}/${m}/${d}`;

    return weaponRotations.weeklyRotations.find((w) => {
      return dateStr >= w.startDate && dateStr < w.endDate;
    });
  }

  const DAILY_TEMPLATE_CYCLE = ["A", "B", "C"];
  const DAILY_BASE_UTC = Date.UTC(2026, 0, 22);

  function getDailyTemplateForDate(date) {
    if (!date) return "A";
    const currentUTC = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const weeksPassed = Math.floor((currentUTC - DAILY_BASE_UTC) / (7 * 86400000));
    if (weeksPassed < 0) return "A";
    return DAILY_TEMPLATE_CYCLE[weeksPassed % DAILY_TEMPLATE_CYCLE.length];
  }

  function getDailyWeaponsForDate(date) {
    if (!date) return [];
    const templateKey = getDailyTemplateForDate(date);
    const template = weaponRotations.dailyTemplates[templateKey];
    if (!template) return [];
    
    const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const key = dayKeys[date.getDay()];
    const weaponIds = template[key] || [];
    return weaponIds.map(id => weapons[id] ? { id, ...weapons[id] } : { id, name: id, rarity: 5 });
  }

  function getNextDailyResetTimeUTC(nowDate) {
    const serverResetHourUTC = currentServerId === "2" ? 20 : 9;
    const resetDate = new Date(nowDate);
    resetDate.setUTCHours(serverResetHourUTC, 0, 0, 0);
    
    if (nowDate >= resetDate) {
      resetDate.setUTCDate(resetDate.getUTCDate() + 1);
    }
    return resetDate;
  }

  function getDailyResetCountdown(currentNow) {
    const resetTime = getNextDailyResetTimeUTC(currentNow);
    const diff = resetTime - currentNow;
    if (diff <= 0) return "00:00:00";
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    const pad = (num) => String(num).padStart(2, "0");
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  function getNextWeeklyResetTimeUTC(nowDate) {
    const isAsia = currentServerId === "2";
    const gameNow = new Date(getServerDate(nowDate).getTime() - 4 * 3600000);
    const weekConfig = getWeekForDate(gameNow);
    if (weekConfig?.endDate) {
      const [y, m, d] = weekConfig.endDate.split("/").map(Number);
      if (y && m && d) {
        return new Date(Date.UTC(y, m - 1, d, isAsia ? -4 : 9, 0, 0));
      }
    }

    const targetDay = isAsia ? 3 : 4;
    const targetHour = isAsia ? 20 : 9;
    
    const resetDate = new Date(nowDate);
    resetDate.setUTCHours(targetHour, 0, 0, 0);
    
    let daysUntilTarget = (targetDay - resetDate.getUTCDay() + 7) % 7;
    if (daysUntilTarget === 0) {
      if (nowDate >= resetDate) {
        daysUntilTarget = 7;
      }
    }
    
    resetDate.setUTCDate(resetDate.getUTCDate() + daysUntilTarget);
    return resetDate;
  }

  function getWeeklyResetCountdown(currentNow) {
    const resetTime = getNextWeeklyResetTimeUTC(currentNow);
    const diff = resetTime - currentNow;
    if (diff <= 0) return "00:00:00";
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    const pad = (num) => String(num).padStart(2, "0");
    if (days > 0) {
      return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  function formatWeekLabel(weekConfig, locale) {
    return formatDateRange(weekConfig?.startDate, weekConfig?.endDate, locale, { month: "2-digit", day: "2-digit" });
  }

  $: serverNow = getServerDate(now);
  $: gameServerNow = new Date(serverNow.getTime() - 4 * 3600000);
  $: todayWeapons = getDailyWeaponsForDate(gameServerNow);
  $: tomorrowDate = new Date(gameServerNow.getTime() + 24 * 60 * 60 * 1000);
  $: tomorrowWeapons = getDailyWeaponsForDate(tomorrowDate);

  $: currentDayKey = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][gameServerNow.getDay()];
  $: currentDailyTemplate = getDailyTemplateForDate(gameServerNow);
  $: currentDailyWeekNumber = !currentWeekConfig
    ? null
    : currentWeekConfig.dailyTemplate === currentDailyTemplate
      ? currentWeekConfig.week
      : currentWeekConfig.week - 1;

  $: currentWeekConfig = getWeekForDate(gameServerNow);
  $: currentWeekIndex = currentWeekConfig
    ? weaponRotations.weeklyRotations.findIndex(w => w.week === currentWeekConfig.week)
    : -1;
  $: nextWeekConfig = currentWeekIndex !== -1 && currentWeekIndex + 1 < weaponRotations.weeklyRotations.length
    ? weaponRotations.weeklyRotations[currentWeekIndex + 1]
    : null;

  $: currentWeekly6 = currentWeekConfig && weapons[currentWeekConfig.weekly6] ? { id: currentWeekConfig.weekly6, ...weapons[currentWeekConfig.weekly6] } : null;
  $: currentWeekly5 = currentWeekConfig && weapons[currentWeekConfig.weekly5] ? { id: currentWeekConfig.weekly5, ...weapons[currentWeekConfig.weekly5] } : null;

  $: nextWeekly6 = nextWeekConfig && weapons[nextWeekConfig.weekly6] ? { id: nextWeekConfig.weekly6, ...weapons[nextWeekConfig.weekly6] } : null;
  $: nextWeekly5 = nextWeekConfig && weapons[nextWeekConfig.weekly5] ? { id: nextWeekConfig.weekly5, ...weapons[nextWeekConfig.weekly5] } : null;

  $: visibleWeeklyRotations = (() => {
    const cutoff = new Date(gameServerNow);
    cutoff.setMonth(cutoff.getMonth() - 2);
    return weaponRotations.weeklyRotations.filter((w) => new Date(w.endDate) >= cutoff);
  })();

  $: if (showCalendarModal) {
    tick().then(() => {
      const activeRow = document.querySelector(".active-week-row");
      if (activeRow) {
        activeRow.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  }
</script>

<svelte:head>
  <title>{$t("seo.title")}</title>
  <meta name="description" content={$t("seo.description")} />
  <meta property="og:title" content={$t("seo.title")} />
  <meta property="og:description" content={$t("seo.description")} />
</svelte:head>

<div
  class="min-h-screen w-full relative flex flex-col items-start justify-start py-6 font-sans text-[#21272C] dark:text-[#FDFDFD]"
>
  <h1 class="sr-only">{$t("seo.title")}</h1>
  <div class="mb-9 flex justify-center w-full">
    <div class="transition-opacity hover:opacity-80 inline-flex">
      <Icon name="siteLogo2" class="h-10 w-auto" />
    </div>
  </div>

  <div
    class="w-full max-w-[1700px] grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 mb-4 items-start"
  >
    <div class="flex flex-col gap-4 lg:col-span-2 xl:col-span-1 2xl:col-span-2 w-full">
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between px-1">
          <h2
            class="text-sm font-bold text-[#21272C] dark:text-[#FDFDFD] flex items-center gap-2"
          >
            <Icon name="headhuntingMenuIcon" class="w-5 h-5 shrink-0" />
            {$t("home.current_banners")}
          </h2>
          <div class="flex gap-1.5">
            {#each activeBanners as _, i}
              <button
                aria-label="Switch to banner {i + 1}"
                on:click={() => setBanner(i)}
                class="w-6 h-1 rounded-full transition-all duration-300 {currentBannerIndex ===
                i
                  ? 'bg-[#21272C] dark:bg-[#FDFDFD]'
                  : 'bg-gray-300 dark:bg-[#444]'}"
              ></button>
            {/each}
          </div>
        </div>

        <div
          role="button"
          tabindex="0"
          class="relative w-full aspect-[21/9] bg-gray-200 dark:bg-[#1E1E1E] rounded-xl overflow-hidden shadow-sm group cursor-pointer border border-white/50 dark:border-[#444444] outline-none focus:ring-4 focus:ring-[#FACC15] select-none"
          on:click={() => (selectedBanner = activeBanners[currentBannerIndex])}
          on:keydown={(e) =>
            (e.key === "Enter" || e.key === " ") &&
            (selectedBanner = activeBanners[currentBannerIndex])}
          on:mouseenter={stopBannerRotation}
          on:mouseleave={startBannerRotation}
        >
          {#if activeBanners.length > 0}
            {#key currentBannerIndex}
              <div
                class="absolute inset-0"
                in:fade={{ duration: 200 }}
                out:fade={{ duration: 200 }}
              >
                <Image
                  id={activeBanners[currentBannerIndex].icon}
                  interactive={true}
                  variant="banner-icon"
                  priority={true}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div
                  class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 pointer-events-none"
                ></div>
                {#if currentBannerEndStr}
                  {@const status = getTimeStatus(currentBannerEndStr)}
                  {#if status.timeLeft}
                    <div
                      class="absolute bottom-3 left-3 z-20 pointer-events-none"
                    >
                      <div
                        class="inline-flex items-center gap-2 px-2.5 py-1 bg-black/40 backdrop-blur-md border {status.status === 'critical'
                          ? 'border-red-500/50'
                          : status.status === 'warning'
                            ? 'border-orange-500/50'
                            : 'border-white/20'} rounded-full shadow-md"
                      >
                        <span
                          class="w-1.5 h-1.5 rounded-full {status.status === 'critical'
                            ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                            : status.status === 'warning'
                              ? 'bg-orange-500 shadow-[0_0_4px_#fb923c]'
                              : 'bg-green-400 shadow-[0_0_4px_#4ade80]'} animate-pulse"
                        ></span>
                        <span
                          class="text-[11px] font-bold {status.status === 'critical'
                            ? 'text-red-300'
                            : status.status === 'warning'
                              ? 'text-orange-300'
                              : 'text-white'} font-nums leading-none"
                          >{status.timeLeft}</span
                        >
                      </div>
                    </div>
                  {/if}
                {/if}
              </div>
            {/key}
            <button
              type="button"
              aria-label={$t("common.previous")}
              class="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-[#FACC15] text-white hover:text-[#21272C] backdrop-blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 z-10 hover:scale-110"
              on:click|stopPropagation={() => {
                currentBannerIndex =
                  (currentBannerIndex - 1 + activeBanners.length) %
                  activeBanners.length;
              }}
            >
              <Icon name="chevronLeft" class="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label={$t("common.next")}
              class="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-[#FACC15] text-white hover:text-[#21272C] backdrop-blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 z-10 hover:scale-110"
              on:click|stopPropagation={() => {
                currentBannerIndex =
                  (currentBannerIndex + 1) % activeBanners.length;
              }}
            >
              <Icon name="chevronRight" class="w-5 h-5" />
            </button>
          {:else}
            <div
              class="absolute inset-0 flex items-center justify-center text-gray-400 font-bold text-xs"
            >
              {$t("home.noActiveBanners")}
            </div>
          {/if}
        </div>
      </div>

      <div
        class="bg-white dark:bg-[#383838] rounded-xl gap-1 p-4 shadow-sm border border-gray-100 dark:border-[#444444] flex flex-col"
      >
        <div class="flex items-center justify-between mb-2">
          <h3
            class="text-sm font-bold text-[#21272C] dark:text-[#FDFDFD] flex items-center gap-1.5"
          >
            <Icon name="event" class="w-6 h-6 shrink-0" />
            {$t("home.activeEvents")}
          </h3>
          <button
            on:click={() => goto("/events")}
            class="text-[11px] select-none text-end font-bold text-gray-500 hover:text-[#FACC15] dark:text-gray-400 dark:hover:text-[#FACC15] transition-colors flex items-center gap-1 group"
          >
            {$t("home.goToTimeline")}
            →
          </button>
        </div>

        <div
          class="flex flex-col gap-1.5 overflow-y-auto pr-1 py-1 custom-scrollbar"
        >
          {#if activeEvents.length === 0}
            <div
              class="flex flex-col items-center justify-center py-12 text-gray-400 text-sm italic"
            >
              {$t("home.noActiveEvents")}
            </div>
          {:else}
            {#each eventsWithBadges as event, i (event.id + "_" + i)}
              <div
                role="button"
                tabindex="0"
                class="hover:dark:border-white/20 hover:border-1 relative flex items-center p-0 mx-0.5 rounded-lg border-2 border-gray-100 dark:border-[#444] cursor-pointer group outline-none focus:ring-2 focus:ring-[#FACC15] transition-all select-none overflow-hidden shadow-sm hover:shadow-md h-15 shrink-0"
                style="background-color: {event.color || '#383838'};"
                on:click={() => (selectedBanner = event)}
                on:keydown={(e) =>
                  (e.key === "Enter" || e.key === " ") &&
                  (selectedBanner = event)}
              >
                <div class="absolute top-0 right-0 bottom-0 w-[200px] z-0">
                  <Image
                    id={event.icon || event.id}
                    variant="event-icon"
                    className="w-full h-full  object-cover"
                    style="
                      object-position: right {event.iconPosition || 50}%;
                      -webkit-mask-image: linear-gradient(to right, transparent 0%, black 50%);
                      mask-image: linear-gradient(to right, transparent 0%, black 50%);
                    "
                  />
                </div>

                <div
                  class="absolute inset-0 z-10 rounded-lg"
                  style="background: linear-gradient(90deg, {event.color ||
                    '#383838'} 35%, {event.color ||
                    '#383838'}D9 55%, transparent 100%);"
                ></div>

                <div
                  class="absolute inset-0 z-10 bg-gradient-to-r from-black/60 via-black/20 to-transparent pointer-events-none"
                ></div>

                <div
                  class="relative z-20 flex-1 min-w-0 px-4 py-2 pointer-events-none flex flex-col justify-center gap-1"
                >
                  <div class="flex">
                    {#if event.badge}
                      <div
                        class="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-white w-fit"
                      >
                        <Icon
                          name={event.badge.icon}
                          class="w-3.5 h-3.5 opacity-90"
                        />
                      </div>
                    {/if}

                    <div
                      class="font-bold text-[13px] text-white truncate w-full drop-shadow-md"
                    >
                      {event.name}
                    </div>
                  </div>
                  {#if event.displayEndTime && event.type !== "inGamePermanent"}
                    {@const status = getTimeStatus(event.displayEndTime)}
                    {#if status.timeLeft}
                      <div
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-black/40 backdrop-blur-md border {status.status === 'critical'
                          ? 'border-red-500/50'
                          : status.status === 'warning'
                            ? 'border-orange-500/50'
                            : 'border-white/20'} rounded-full shadow-md w-fit"
                      >
                        <span
                          class="w-1.5 h-1.5 rounded-full {status.status === 'critical'
                            ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                            : status.status === 'warning'
                              ? 'bg-orange-500 shadow-[0_0_4px_#fb923c]'
                              : 'bg-green-400 shadow-[0_0_4px_#4ade80]'} animate-pulse"
                        ></span>
                        <span
                          class="text-[10px] font-bold {status.status === 'critical'
                            ? 'text-red-300'
                            : status.status === 'warning'
                              ? 'text-orange-300'
                              : 'text-white'} font-nums leading-none"
                        >
                          {status.timeLeft}
                        </span>
                      </div>
                    {/if}
                  {/if}
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-4 lg:col-span-1 xl:col-span-1 2xl:col-span-1 w-full">
      <div
        class="bg-white/80 dark:bg-[#383838]/80 backdrop-blur-md rounded-xl shadow-sm border border-gray-100 dark:border-[#444444] overflow-hidden flex flex-col h-full w-full"
      >
        <div
          class="flex items-center gap-2 bg-white border-b border-gray-200 dark:border-[#444444] dark:bg-[#424242] py-3 px-4 text-xs font-bold text-gray-700 dark:text-[#FDFDFD]"
        >
          <div class="w-1/3">{$t("home.promocodes")}</div>
          <div class="flex-1 opacity-0 md:opacity-100">
            {$t("home.rewards")}
          </div>
          <div
            class="w-auto text-right whitespace-nowrap opacity-0 md:opacity-100"
          >
            {$t("home.duration")}
          </div>
        </div>

        <div class="overflow-y-auto custom-scrollbar flex-1 p-2">
          {#if activePromocodes.length === 0}
            <div
              class="flex flex-col items-center justify-center py-20 text-gray-400 dark:text-[#7A7A7A]"
            >
              <div class="mb-3 opacity-60">
                <Icon name="noData" class="w-10 h-10" />
              </div>
              <div class="text-sm font-medium">{$t("home.noActiveCodes")}</div>
            </div>
          {:else}
            {#each activePromocodes as promo}
              <div
                class="flex flex-col md:flex-row md:items-center gap-1 md:gap-4 py-2 md:py-3 px-2 md:px-3 border-b border-gray-50 dark:border-[#444444]/30 last:border-0 hover:bg-gray-50 hover:dark:bg-[#343434] transition-colors rounded-lg group"
              >
                <div class="w-full md:w-auto md:max-w-[50%] shrink-0">
                  <div class="flex items-center gap-1.5">
                    <div class="min-w-0 shrink-1">
                      {#if promo.url}
                        <a
                          href={promo.url}
                          target="_blank"
                          class="block font-mono font-bold text-sm text-[#21272C] dark:text-white hover:text-[#FACC15] transition-colors whitespace-nowrap underline decoration-gray-300 underline-offset-2 hover:decoration-[#FACC15]"
                          >{promo.code}</a
                        >
                      {:else}
                        <span
                          class="block font-mono font-bold text-sm text-[#21272C] dark:text-[#FDFDFD] whitespace-nowrap select-all"
                          >{promo.code}</span
                        >
                      {/if}
                    </div>
                    <button
                      on:click={() => copyCode(promo.code)}
                      class="flex items-center justify-center p-1.5 rounded-md hover:bg-gray-200 hover:dark:bg-[#373737] text-gray-400 hover:text-[#21272C] hover:dark:text-[#B7B6B3] transition-colors shrink-0"
                    >
                      {#if copiedCode === promo.code}
                        <Icon name="success" class="w-3.5 h-3.5 text-yellow-400" />
                      {:else}
                        <Icon name="copy" class="w-3.5 h-3.5" />
                      {/if}
                    </button>
                    {#if promo.condition}
                      <Tooltip text={$t(promo.condition)}>
                        <div
                          class="text-[#FACC15] hover:text-yellow-600 transition-colors flex items-center justify-center p-1 shrink-0"
                        >
                          <Icon name="info" class="w-3.5 h-3.5" />
                        </div>
                      </Tooltip>
                    {/if}
                  </div>
                </div>

                <ItemTags
                  rewards={promo.rewards}
                  className="flex-1 min-w-0 py-1 md:py-0"
                />

                <div
                  class="w-full md:w-auto text-left md:text-right shrink-0 md:pl-2 flex flex-row md:flex-col items-center md:items-end justify-start md:justify-center gap-2 md:gap-0 mt-1 md:mt-0"
                >
                  {#if promo.displayEndTime === null}
                    <Tooltip text={$t("timer.permanent")}>
                      <div
                        class="flex items-center justify-center p-1 text-gray-400 hover:text-[#FACC15] transition-colors"
                      >
                        <Icon name="permanent" class="w-3.5 h-3.5" />
                      </div>
                    </Tooltip>
                  {:else if promo.displayEndTime === "N/A"}
                    <Tooltip text={$t("global.noData")}>
                      <div
                        class="text-[10px] font-bold text-gray-400 hover:text-[#FACC15] transition-colors cursor-default p-1"
                      >
                        N/A
                      </div>
                    </Tooltip>
                  {:else}
                    <span
                      class="text-[11px] font-bold text-gray-600 dark:text-[#E0E0E0] whitespace-nowrap leading-tight"
                      >{getFormattedDate(promo.displayEndTime)}
                    </span>
                    <span
                      class="text-[9px] font-medium text-gray-400 dark:text-[#9CA3AF] whitespace-nowrap leading-tight"
                      >{getPromoTimeLabel(promo.displayEndTime)}
                    </span>
                  {/if}
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </div>

      <div
        class="bg-white dark:bg-[#383838] rounded-xl gap-4 p-4 shadow-sm border border-gray-100 dark:border-[#444444] flex flex-col w-full"
      >
        <div class="flex items-center justify-between mb-1">
          <h3
            class="text-sm font-bold text-[#21272C] dark:text-[#FDFDFD] flex items-center gap-1.5 flex-wrap"
          >
            <span>{$t("home.arsenalExchange")}</span>
            <Tooltip text={$t("home.arsenalExchangeWarning")}>
              <div class="flex items-center text-[#FACC15] hover:text-yellow-600 transition-colors">
                <Icon name="info" class="w-3.5 h-3.5" />
              </div>
            </Tooltip>
          </h3>
          <button
            on:click={() => (showCalendarModal = true)}
            class="text-[11px] text-end font-bold text-gray-500 hover:text-[#FACC15] dark:text-gray-400 dark:hover:text-[#FACC15] transition-colors flex items-center gap-1 group cursor-pointer select-none"
          >
            {$t("home.fullCalendar")}
            →
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2 2xl:gap-4">
          <div class="flex flex-col gap-1 items-center md:items-left justify-between">
            <div class="flex flex-col gap-1 items-center">
              <div class="flex items-center justify-center gap-1.5 flex-wrap">
                <span class="text-xs font-bold text-gray-800 dark:text-gray-100 leading-none">
                  {$t("home.currentWeek")}
                </span>
                <span class="px-1.5 py-0.5 rounded text-[9px] font-bold font-nums bg-[#05D774]/15 text-[#05D774] border border-[#05D774]/10 inline-block leading-none">
                  {getWeeklyResetCountdown(now)}
                </span>
              </div>
              {#if currentWeekConfig}
                <span class="text-[9px] text-gray-400 dark:text-[#9CA3AF] font-medium font-nums leading-none mt-1">
                  ({formatWeekLabel(currentWeekConfig, $currentUiLocale)})
                </span>
              {/if}
            </div>
            {#if currentWeekly6 || currentWeekly5}
              <div class="flex gap-2.5 justify-center md:justify-left flex-wrap mt-2">
                {#if currentWeekly6}
                  <div class="flex flex-col items-center gap-1.5 shrink-0">
                    <WeaponCard weapon={currentWeekly6} variant="small" isEquipment={false} asLink={false} onClick={() => openItemModal(currentWeekly6.id)} className="w-[60px] h-[60px] 2xl:w-[75px] 2xl:h-[75px]" />
                    <div class="flex items-center gap-0.5 text-[10px] font-black text-gray-800 dark:text-white leading-none font-nums">
                      <Icon name="arsenalTicket" class="w-3.5 h-3.5 text-white" style="filter: drop-shadow(0 0 2px #3b82f6) drop-shadow(0 0 4px #3b82f6);" />
                      <span>2480</span>
                    </div>
                  </div>
                {/if}
                {#if currentWeekly5}
                  <div class="flex flex-col items-center gap-1.5 shrink-0">
                    <WeaponCard weapon={currentWeekly5} variant="small" isEquipment={false} asLink={false} onClick={() => openItemModal(currentWeekly5.id)} className="w-[60px] h-[60px] 2xl:w-[75px] 2xl:h-[75px]" />
                    <div class="flex items-center gap-0.5 text-[10px] font-black text-gray-800 dark:text-white leading-none font-nums">
                      <Icon name="arsenalTicket" class="w-3.5 h-3.5 text-white" style="filter: drop-shadow(0 0 2px #3b82f6) drop-shadow(0 0 4px #3b82f6);" />
                      <span>400</span>
                    </div>
                  </div>
                {/if}
              </div>
            {:else}
              <div class="flex-1 flex flex-col items-center justify-center min-h-[96px] py-3 text-gray-400 dark:text-[#7A7A7A] w-full">
                <Icon name="noData" class="w-8 h-8 mb-1.5 opacity-40" />
                <span class="text-xs font-medium">{$t("global.noData")}</span>
              </div>
            {/if}
          </div>

          <div class="flex flex-col gap-1 items-center md:items-left justify-between">
            <div class="flex flex-col gap-1 items-center">
              <span class="text-xs font-bold text-gray-800 dark:text-gray-100 leading-none">
                {$t("home.nextWeek")}
              </span>
              {#if nextWeekConfig}
                <span class="text-[9px] text-gray-400 dark:text-[#9CA3AF] font-medium font-nums leading-none mt-1">
                  ({formatWeekLabel(nextWeekConfig, $currentUiLocale)})
                </span>
              {/if}
            </div>
            {#if nextWeekly6 || nextWeekly5}
              <div class="flex gap-2.5 flex-wrap justify-center md:justify-left mt-2">
                {#if nextWeekly6}
                  <div class="flex flex-col items-center gap-1.5 shrink-0">
                    <WeaponCard weapon={nextWeekly6} variant="small" isEquipment={false} asLink={false} onClick={() => openItemModal(nextWeekly6.id)} className="w-[60px] h-[60px] 2xl:w-[75px] 2xl:h-[75px]" />
                    <div class="flex items-center gap-0.5 text-[10px] font-black text-gray-800 dark:text-white leading-none font-nums">
                      <Icon name="arsenalTicket" class="w-3.5 h-3.5 text-white" style="filter: drop-shadow(0 0 2px #3b82f6) drop-shadow(0 0 4px #3b82f6);" />
                      <span>2480</span>
                    </div>
                  </div>
                {/if}
                {#if nextWeekly5}
                  <div class="flex flex-col items-center gap-1.5 shrink-0">
                    <WeaponCard weapon={nextWeekly5} variant="small" isEquipment={false} asLink={false} onClick={() => openItemModal(nextWeekly5.id)} className="w-[60px] h-[60px] 2xl:w-[75px] 2xl:h-[75px]" />
                    <div class="flex items-center gap-0.5 text-[10px] font-black text-gray-800 dark:text-white leading-none font-nums">
                      <Icon name="arsenalTicket" class="w-3.5 h-3.5 text-white" style="filter: drop-shadow(0 0 2px #3b82f6) drop-shadow(0 0 4px #3b82f6);" />
                      <span>400</span>
                    </div>
                  </div>
                {/if}
              </div>
            {:else}
              <div class="flex-1 flex flex-col items-center justify-center min-h-[96px] py-3 text-gray-400 dark:text-[#7A7A7A] w-full">
                <Icon name="noData" class="w-8 h-8 mb-1.5 opacity-40" />
                <span class="text-xs font-medium">{$t("global.noData")}</span>
              </div>
            {/if}
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 2xl:gap-4 pt-3 border-t border-gray-100 dark:border-[#444444]/40">
          <div class="flex flex-col gap-1 items-center md:items-left justify-between">
            <div class="flex items-center justify-center gap-1.5 flex-wrap">
              <span class="text-xs font-bold text-gray-800 dark:text-gray-100 leading-none">
                {$t("home.today")}
              </span>
              <span class="px-1.5 py-0.5 rounded text-[9px] font-bold font-nums bg-[#05D774]/15 text-[#05D774] border border-[#05D774]/10 inline-block leading-none">
                {getDailyResetCountdown(now)}
              </span>
            </div>
            {#if todayWeapons && todayWeapons.length > 0}
              <div class="flex gap-2.5 flex-wrap justify-center md:justify-left mt-2">
                {#each todayWeapons as wpn}
                  <div class="flex flex-col items-center gap-1.5 shrink-0">
                    <WeaponCard weapon={wpn} variant="small" isEquipment={false} asLink={false} onClick={() => openItemModal(wpn.id)} className="w-[60px] h-[60px] 2xl:w-[75px] 2xl:h-[75px]" />
                    <div class="flex items-center gap-0.5 text-[10px] font-black text-gray-800 dark:text-white leading-none font-nums">
                      <Icon name="arsenalTicket" class="w-3.5 h-3.5 text-white" style="filter: drop-shadow(0 0 2px #3b82f6) drop-shadow(0 0 4px #3b82f6);" />
                      <span>{wpn.rarity === 6 ? 2480 : 400}</span>
                    </div>
                  </div>
                {/each}
              </div>
            {:else}
              <div class="flex-1 flex flex-col items-center justify-center min-h-[96px] py-3 text-gray-400 dark:text-[#7A7A7A] w-full">
                <Icon name="noData" class="w-8 h-8 mb-1.5 opacity-40" />
                <span class="text-xs font-medium">{$t("global.noData")}</span>
              </div>
            {/if}
          </div>

          <div class="flex flex-col gap-1 items-center md:items-left justify-between">
            <span class="text-xs font-bold text-gray-800 dark:text-gray-100 leading-none">
              {$t("home.tomorrow")}
            </span>
            {#if tomorrowWeapons && tomorrowWeapons.length > 0}
              <div class="flex gap-2.5 flex-wrap justify-center md:justify-left mt-2">
                {#each tomorrowWeapons as wpn}
                  <div class="flex flex-col items-center gap-1.5 shrink-0">
                    <WeaponCard weapon={wpn} variant="small" isEquipment={false} asLink={false} onClick={() => openItemModal(wpn.id)} className="w-[60px] h-[60px] 2xl:w-[75px] 2xl:h-[75px]" />
                    <div class="flex items-center gap-0.5 text-[10px] font-black text-gray-800 dark:text-white leading-none font-nums">
                      <Icon name="arsenalTicket" class="w-3.5 h-3.5 text-white" style="filter: drop-shadow(0 0 2px #3b82f6) drop-shadow(0 0 4px #3b82f6);" />
                      <span>{wpn.rarity === 6 ? 2480 : 400}</span>
                    </div>
                  </div>
                {/each}
              </div>
            {:else}
              <div class="flex-1 flex flex-col items-center justify-center min-h-[96px] py-3 text-gray-400 dark:text-[#7A7A7A] w-full">
                <Icon name="noData" class="w-8 h-8 mb-1.5 opacity-40" />
                <span class="text-xs font-medium">{$t("global.noData")}</span>
              </div>
            {/if}
          </div>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-3 lg:col-span-1 xl:col-span-1 2xl:col-span-1 w-full">
      {#if updateStatus}
        <div
          class="bg-white/80 dark:bg-[#383838]/80 backdrop-blur-md rounded-xl p-4 shadow-sm border border-gray-100 dark:border-[#444444] flex flex-col gap-3 w-full relative overflow-hidden group"
        >
          <div
            class="absolute -right-6 -bottom-6 w-24 h-24 bg-[#FFE145]/10 rounded-full blur-xl pointer-events-none"
          ></div>

          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-[#21272C] dark:text-[#FDFDFD] truncate leading-tight">
              {$t("home.currentGameVersion", { version: updateStatus.version })}
            </span>

            {#if updateStatus.state === "maintenance"}
              <div class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/15 border border-amber-500/30 rounded-full shrink-0">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                <span class="text-[10px] font-bold text-amber-600 dark:text-amber-400 leading-none">
                  {$t("home.maintenanceInProgress")}
                </span>
              </div>
            {:else if updateStatus.timeLeft}
              <div
                class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-black/40 backdrop-blur-md border {updateStatus.urgency === 'critical'
                  ? 'border-red-500/50 text-red-300'
                  : updateStatus.urgency === 'warning'
                    ? 'border-orange-500/50 text-orange-300'
                    : 'border-white/20 text-white'} rounded-full shadow-sm shrink-0"
              >
                <span
                  class="w-1.5 h-1.5 rounded-full {updateStatus.urgency === 'critical'
                    ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                    : updateStatus.urgency === 'warning'
                      ? 'bg-orange-500 shadow-[0_0_4px_#fb923c]'
                      : 'bg-green-400 shadow-[0_0_4px_#4ade80]'} animate-pulse"
                ></span>
                <span class="text-[10px] font-bold font-nums leading-none">
                  {updateStatus.timeLeft}
                </span>
              </div>
            {/if}
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-[#444444]/40">
            <div class="flex items-center gap-1.5 text-[11px] font-nums font-bold text-gray-600 dark:text-gray-300 min-w-0">
              {#if updateStatus.formattedStartDate && updateStatus.formattedEndDate}
                <span>{updateStatus.formattedStartDate}</span>
                <span class="text-gray-400 font-normal">—</span>
                <span>{updateStatus.formattedEndDate}</span>
              {:else if updateStatus.formattedEndDate}
                <span>{updateStatus.formattedEndDate}</span>
              {/if}
            </div>

            <button
              type="button"
              on:click={() => goto("/changelog")}
              class="text-[11px] select-none font-bold text-gray-500 hover:text-[#FACC15] dark:text-gray-400 dark:hover:text-[#FACC15] transition-colors flex items-center gap-1 group cursor-pointer shrink-0 ml-2"
            >
              <span>{$t("home.goToChangelog")}</span>
              <span>→</span>
            </button>
          </div>
        </div>
      {/if}

      <a
        href="https://discord.gg/nqfuaRbWWn"
        target="_blank"
        rel="noreferrer"
        class="w-full min-h-[60px] flex items-center justify-between p-4 bg-[#5865F2] hover:bg-[#4752C4] border border-transparent hover:border-white dark:hover:border-white text-white rounded-xl shadow-sm transition-colors group"
      >
        <div class="flex items-center gap-3">
          <Icon name="discord" class="w-6 h-6" />
          <span class="font-bold text-sm">{$t("home.discordJoin")}</span>
        </div>
        <Icon
          name="sendToLink"
          class="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity"
        />
      </a>

      <a
        href="https://github.com/ivaqis/arknights-tracker"
        target="_blank"
        rel="noopener noreferrer"
        class="w-full min-h-[60px] flex items-center justify-between p-4 bg-[#24292F] border border-gray-100 dark:border-[#333333] hover:bg-[#1C2128] hover:border-white dark:hover:border-white text-white rounded-xl shadow-sm transition-colors group"
      >
        <div class="flex items-center">
          <Icon name="gitHubBig" class="h-[22px] w-auto text-white" />
        </div>
        <Icon
          name="sendToLink"
          class="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity"
        />
      </a>

      <button
        on:click={() => (isSupportOpen = true)}
        class="w-full flex items-center justify-between p-3 bg-white dark:bg-[#383838] border border-gray-100 dark:border-[#444444] hover:border-amber-400 dark:hover:border-amber-500 rounded-xl shadow-sm transition-colors group"
      >
        <div class="flex items-center gap-2">
          <Image
            id="item_originium_recharge"
            variant="item-game"
            size={32}
            className="object-contain"
          />
          <span
            class="font-bold text-sm text-[#21272C] dark:text-[#FDFDFD] group-hover:text-[#FACC15]"
            >{$t("footer.supportProject")}</span
          >
        </div>
      </button>

      <div class="flex flex-col gap-2 px-1 mt-1 text-xs text-gray-500 dark:text-[#B7B6B3] leading-relaxed">
        <div class="flex flex-wrap items-center gap-1.5">
          <span>{$t("home.siteCreator")}</span>
          <a
            href="/u/ivawa"
            class="inline-flex items-center gap-1.5 pl-0.5 pr-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 font-medium text-inherit hover:text-[#FACC15] dark:hover:text-[#FACC15] transition-colors"
          >
            {#if creditAvatars.ivawa}
              <img
                src={creditAvatars.ivawa}
                alt="ivawa"
                class="w-4 h-4 rounded-full object-cover shrink-0"
              />
            {:else}
              <span class="w-4 h-4 rounded-full bg-black/10 dark:bg-white/15 flex items-center justify-center text-[9px] font-bold shrink-0">i</span>
            {/if}
            <span>ivawa</span>
          </a>
        </div>

        <p class="leading-relaxed">
          {$t("home.specialThanksPrefix")}
          <a
            href="/u/goht"
            class="inline-flex items-center gap-1.5 align-middle mx-0.5 pl-0.5 pr-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 font-medium text-inherit hover:text-[#FACC15] dark:hover:text-[#FACC15] transition-colors"
          >
            {#if creditAvatars.goht}
              <img
                src={creditAvatars.goht}
                alt="goht"
                class="w-4 h-4 rounded-full object-cover shrink-0"
              />
            {:else}
              <span class="w-4 h-4 rounded-full bg-black/10 dark:bg-white/15 flex items-center justify-center text-[9px] font-bold shrink-0">g</span>
            {/if}
            <span>goht</span>
          </a>
          {$t("home.specialThanksSuffix")}
        </p>

        <p>
          {$t("home.thanksSupporters")}
        </p>
      </div>

      <div class="flex mt-2">
        <div
          class="w-[2px] shrink-0 bg-gray-200 dark:bg-[#B7B6B3] rounded-full"
        ></div>
        <div
          class="text-[11px] text-gray-400 dark:text-[#B7B6B3] text-justify leading-relaxed pl-3"
        >
          {$t("home.disclaimer")}
        </div>
      </div>
    </div>
  </div>
</div>

<BannerModal banner={selectedBanner} on:close={() => (selectedBanner = null)} />

<SupportModal isOpen={isSupportOpen} on:close={() => (isSupportOpen = false)} />

<TableModal
    bind:isOpen={showCalendarModal}
    title={$t("home.arsenalExchange")}
    showCopyButton={false}
    maxWidthClass="max-w-7xl"
>
    <div class="p-4 pb-0 select-none">
        <div class="p-4 bg-yellow-50 dark:bg-yellow-600/20 border border-yellow-100 dark:border-yellow-500/10 rounded-lg flex items-start gap-3 transition-colors">
            <div class="text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0">
                <Icon name="info" style="width: 20px; height: 20px;" />
            </div>
            <div class="text-sm text-yellow-850 dark:text-yellow-200 leading-relaxed font-medium">
                {$t("home.arsenalExchangeWarning")}
            </div>
        </div>
    </div>

    <div class="p-4">
        <table class="w-full text-center border-collapse min-w-[1000px]">
            <thead class="sticky top-0 shadow-sm text-xs font-bold text-gray-600 dark:text-[#E4E4E4] z-40">
                <tr>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">№</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("home.duration")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838]">
                        <div class="flex items-center justify-center gap-0.5 select-none">
                            <span class="font-nums font-black text-amber-500 text-[11px]">6</span>
                            <Icon name="star" class="w-3 h-3 fill-amber-500 text-amber-500" />
                        </div>
                    </th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838]">
                        <div class="flex items-center justify-center gap-0.5 select-none">
                            <span class="font-nums font-black text-yellow-500 text-[11px]">5</span>
                            <Icon name="star" class="w-3 h-3 fill-yellow-500 text-yellow-500" />
                        </div>
                    </th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.thu")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.fri")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.sat")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.sun")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.mon")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.tue")}</th>
                    <th class="sticky top-0 z-40 py-3 px-2 border-b dark:border-[#444] bg-gray-50 dark:bg-[#383838] text-[11px] font-bold">{$t("weekdays.wed")}</th>
                </tr>
            </thead>
            <tbody class="text-[11px] font-nums text-gray-800 dark:text-gray-300">
                {#each visibleWeeklyRotations as w (w.week)}
                    {@const isCurrentWeek = currentWeekConfig && currentWeekConfig.week === w.week}
                    <tr class="transition-colors {isCurrentWeek ? 'active-week-row bg-yellow-500/20 dark:bg-yellow-500/15 border-y-2 border-yellow-500/80 dark:border-yellow-400/80 font-bold' : 'border-b border-gray-100 dark:border-[#333] even:bg-gray-50/50 dark:even:bg-[#383838]/50'}">
                        <td class="py-4 px-2 border-r dark:border-[#444] {isCurrentWeek ? 'text-yellow-600 dark:text-yellow-400 font-black' : ''}">{w.week}</td>
                        <td class="py-4 px-2 border-r dark:border-[#444] text-[10px] whitespace-nowrap {isCurrentWeek ? 'text-yellow-700 dark:text-yellow-300 font-bold' : ''}">
                            {formatWeekLabel(w, $currentUiLocale)}
                        </td>
                        <td class="py-4 px-2 border-r dark:border-[#444]">
                            <div class="flex justify-center">
                                {#if weapons[w.weekly6]}
                                    <WeaponCard weapon={{ id: w.weekly6, ...weapons[w.weekly6] }} variant="small" isEquipment={false} isStatic={true} asLink={false} onClick={() => openItemModal(w.weekly6)} />
                                {:else}
                                    <span class="text-xs">{w.weekly6}</span>
                                  {/if}
                            </div>
                        </td>
                        <td class="py-4 px-2 border-r dark:border-[#444]">
                            <div class="flex justify-center">
                                {#if weapons[w.weekly5]}
                                    <WeaponCard weapon={{ id: w.weekly5, ...weapons[w.weekly5] }} variant="small" isEquipment={false} isStatic={true} asLink={false} onClick={() => openItemModal(w.weekly5)} />
                                {:else}
                                    <span class="text-xs">{w.weekly5}</span>
                                {/if}
                            </div>
                        </td>
                        {#each ["thu", "fri", "sat", "sun", "mon", "tue", "wed"] as day}
                            {@const dayWeaponIds = weaponRotations.dailyTemplates[w.dailyTemplate][day] || []}
                            {@const isCurrentDay = w.week === currentDailyWeekNumber && day === currentDayKey}
                            <td class="py-4 px-2 border-r dark:border-[#444] last:border-r-0 {isCurrentDay ? 'bg-yellow-500/40 dark:bg-yellow-400/30 ring-1 ring-inset ring-yellow-500/60 font-black' : ''}">
                                <div class="flex flex-col gap-1.5 items-center justify-center">
                                    {#each dayWeaponIds as id}
                                        {#if weapons[id]}
                                            <WeaponCard weapon={{ id, ...weapons[id] }} variant="small" isEquipment={false} isStatic={true} asLink={false} onClick={() => openItemModal(id)} />
                                        {:else}
                                            <span class="text-[10px]">{id}</span>
                                        {/if}
                                    {/each}
                                </div>
                            </td>
                        {/each}
                    </tr>
                {/each}
            </tbody>
        </table>
    </div>
</TableModal>
