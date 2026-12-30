<script lang="ts">
    import { browser } from "$app/environment";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import BannerModal from "$lib/components/modals/BannerModal.svelte";
    import { banners } from "$lib/data/banners";
    import { rawEvents } from "$lib/data/timeline";
    import { t } from "$lib/i18n";
    import { currentUiLocale, normalizeLocale } from "$lib/stores/locale";
    import { assignTimelineLayers } from "$lib/utils/timelineLayout";
    import { onDestroy, onMount, tick } from "svelte";

    export let lastVersion: string | null = null;
    export let currentVersion: string | null = null;
    export let selectedVersion: string | null = null;

    let currentServerId = "3";

    const DAY_WIDTH = 32;
    const ROW_HEIGHT = 37;
    const GAP_HEIGHT = 8;
    const HEADER_HEIGHT_PX = 80;
    const EVENT_TOP_OFFSET = 2;

    $: serverOffset = currentServerId === "2" ? 8 : -5;
    $: serverName = currentServerId === "2" ? "Asia (UTC+8)" : "Global (UTC-5)";

    function parseServerDate(dateStr: string | null | undefined) {
        if (!dateStr) return null;
        if (dateStr.includes("Z") || dateStr.includes("+"))
            return new Date(dateStr);

        const offset = serverOffset;
        const sign = offset >= 0 ? "+" : "-";
        const pad = (n: number) => String(Math.abs(n)).padStart(2, "0");
        const isoStr = dateStr.replace(" ", "T") + `${sign}${pad(offset)}:00`;
        return new Date(isoStr);
    }
    $: TIMEZONES = {
        local: { name: $t("settings.cloud.localBtn"), offset: "local" },
        server: { name: serverName, offset: serverOffset },
    } as Record<string, { name: string; offset: number | "local" }>;

    let showServerTime = false;
    let isReadyForAnimation = false;
    $: selectedTimezone = showServerTime ? "server" : "local";

    $: allEvents = (() => {
        const isAsia = currentServerId === "2";
        const allAvailableVersions = [
            ...new Set(
                [...rawEvents, ...banners]
                    .map((e) => String(e.version))
                    .filter((v) => v !== "undefined" && v !== "null"),
            ),
        ];
        allAvailableVersions.sort((a, b) => {
            const pa = a.split(".").map(Number);
            const pb = b.split(".").map(Number);
            for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
                const va = pa[i] || 0;
                const vb = pb[i] || 0;
                if (va !== vb) return va - vb;
            }
            return 0;
        });

        const isSpecificVersion = Boolean(selectedVersion && selectedVersion !== "latest");

        let activeVersions: string[] = [];
        if (isSpecificVersion) {
            activeVersions = [String(selectedVersion)];
        } else if (lastVersion && currentVersion) {
            activeVersions = [String(lastVersion), String(currentVersion)];
        } else {
            const len = allAvailableVersions.length;
            if (len >= 2) {
                activeVersions = [
                    allAvailableVersions[len - 2],
                    allAvailableVersions[len - 1],
                ];
            } else if (len === 1) {
                activeVersions = [allAvailableVersions[0]];
            }
        }

        const extendedVersionsForWeapons = [...activeVersions];
        if (!isSpecificVersion) {
            const earliestIdx = allAvailableVersions.indexOf(activeVersions[0]);
            if (earliestIdx > 0) {
                extendedVersionsForWeapons.push(
                    allAvailableVersions[earliestIdx - 1],
                );
            }
        }

        const filterByVersion = (item: any) => {
            if (!item.version) return true;

            const isWeap =
                item.originalType === "weapon" ||
                item.originalType === "weapon_rerun" ||
                item.originalType === "weap-rerun" ||
                item.type === "weapon" ||
                item.type === "weapon_rerun" ||
                item.type === "weap-rerun" ||
                (item.id && (item.id.includes("weap") || item.id.includes("wpn")));
            const allowedVersions = isWeap
                ? extendedVersionsForWeapons
                : activeVersions;

            return allowedVersions.includes(String(item.version));
        };

        const mappedEvents = rawEvents.filter(filterByVersion).map((e) => {
            const startStr =
                isAsia && e.startTimeAsia ? e.startTimeAsia : e.startTime;
            const endStr = isAsia && e.endTimeAsia ? e.endTimeAsia : e.endTime;

            return {
                ...e,
                originalType: e.type,
                type: e.type || "ingame",
                realStartTime: parseServerDate(startStr),
                realEndTime: endStr ? parseServerDate(endStr) : null,
            };
        });

        const mappedBanners = banners
            .filter((b) => {
                const endStr =
                    isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime;
                return endStr !== null;
            })
            .filter(filterByVersion)
            .map((b) => {
                const startStr =
                    isAsia && b.startTimeAsia ? b.startTimeAsia : b.startTime;
                const endStr =
                    isAsia && b.endTimeAsia ? b.endTimeAsia : b.endTime;

                return {
                    ...b,
                    originalType: b.type,
                    type: "banner",
                    showOnMain: b.showOnMain,
                    realStartTime: parseServerDate(startStr),
                    realEndTime: endStr ? parseServerDate(endStr) : null,
                };
            });

        return [...mappedEvents, ...mappedBanners].sort((a, b) => {
            const timeA = a.realStartTime ? a.realStartTime.getTime() : 0;
            const timeB = b.realStartTime ? b.realStartTime.getTime() : 0;

            if (timeA !== timeB) return timeA - timeB;

            const mainA = !!(a as any).showOnMain;
            const mainB = !!(b as any).showOnMain;
            if (mainA !== mainB) return mainA ? 1 : -1;

            return (a.id || "").localeCompare(b.id || "");
        });
    })();

    let processedEvents: any[] = [];
    let separatorLines: any[] = [];
    let maxLayerIndex = 0;

    $: {
        const currentTz = selectedTimezone;
        const maxGapMs = 2 * 60 * 60 * 1000;
        const groupedByLayer: Record<number, any[]> = {};
        const tempEvents: any[] = assignTimelineLayers(allEvents).map((e) => ({
            ...e,
            connectLeft: false,
            connectRight: false,
        }));

        let maxL = 0;
        tempEvents.forEach((e) => {
            const l = e.layer;
            if (l > maxL) maxL = l;
            if (!groupedByLayer[l]) groupedByLayer[l] = [];
            groupedByLayer[l].push(e);
        });
        maxLayerIndex = maxL;

        const lines: any[] = [];

        Object.values(groupedByLayer).forEach((layerEvents) => {
            layerEvents.sort((a: any, b: any) => (a.realStartTime?.getTime() || 0) - (b.realStartTime?.getTime() || 0));

            for (let i = 0; i < layerEvents.length - 1; i++) {
                const current = layerEvents[i];
                const next = layerEvents[i + 1];

                if (!current.realEndTime || !next.realStartTime) continue;

                const diff = next.realStartTime.getTime() - current.realEndTime.getTime();

                if (diff >= 0 && diff <= maxGapMs) {
                    current.connectRight = true;
                    next.connectLeft = true;

                    const posX = getPositionX(current.realEndTime, currentTz, startDate);

                    lines.push({
                        left: posX,
                        top:
                            current.layer * (ROW_HEIGHT + GAP_HEIGHT) +
                            HEADER_HEIGHT_PX +
                            EVENT_TOP_OFFSET,
                        height: ROW_HEIGHT,
                        color: "rgba(255, 255, 255, 0.6)",
                    });
                }
            }
        });

        processedEvents = tempEvents;
        separatorLines = lines;
    }

    $: contentHeight =
        processedEvents.length > 0
            ? maxLayerIndex * (ROW_HEIGHT + GAP_HEIGHT) +
              ROW_HEIGHT +
              HEADER_HEIGHT_PX +
              EVENT_TOP_OFFSET +
              4
            : HEADER_HEIGHT_PX + 40;

    function getVariant(item: any) {
        if (!item) return "event-icon";
        if (
            item.featured6 ||
            item.type === "banner" ||
            item.type === "standard" ||
            item.type === "new-player" ||
            item.type === "special"
        ) {
            return "banner-icon";
        }
        return "event-icon";
    }

    function convertTime(dateInput: any, targetTzKey: string) {
        const date = new Date(dateInput);
        if (targetTzKey === "local") return date;
        const tzData = TIMEZONES[targetTzKey];
        if (!tzData || tzData.offset === "local") return date;
        const targetOffset = tzData.offset;
        const utc = date.getTime() + date.getTimezoneOffset() * 60000;
        return new Date(utc + 3600000 * targetOffset);
    }

    let now = new Date();
    const baseYear = now.getFullYear();
    const baseMonth = now.getMonth();
    let timerInterval: ReturnType<typeof setInterval> | undefined;

    $: ({ startDate, days, months, totalWidth } = (() => {
        const defaultStart = new Date(baseYear, baseMonth - 2, 1);
        const defaultEnd = new Date(baseYear, baseMonth + 3, 0);
        const tzBufferMs = 24 * 60 * 60 * 1000;
        const isSpecificVersion = Boolean(selectedVersion && selectedVersion !== "latest");

        let minTime = isSpecificVersion ? Infinity : defaultStart.getTime();
        let maxTime = isSpecificVersion ? -Infinity : defaultEnd.getTime();

        for (const e of allEvents) {
            if (e.realStartTime) {
                const t = e.realStartTime.getTime() - tzBufferMs;
                if (t < minTime) minTime = t;
            }
            if (e.realEndTime) {
                const t = e.realEndTime.getTime() + tzBufferMs;
                if (t > maxTime) maxTime = t;
            }
        }

        if (!Number.isFinite(minTime)) minTime = defaultStart.getTime();
        if (!Number.isFinite(maxTime)) maxTime = defaultEnd.getTime();

        const minDate = new Date(minTime);
        const maxDate = new Date(maxTime);
        const sDate = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
        const eDate = new Date(maxDate.getFullYear(), maxDate.getMonth() + 1, 0);

        const dList: Date[] = [];
        const cursor = new Date(sDate);
        while (cursor <= eDate) {
            dList.push(new Date(cursor));
            cursor.setDate(cursor.getDate() + 1);
        }

        const mList: Array<{ key: string; date: Date; daysCount: number }> = [];
        dList.forEach((day) => {
            const key = `${day.getFullYear()}-${day.getMonth()}`;
            const lastMonth = mList[mList.length - 1];
            if (!lastMonth || lastMonth.key !== key) {
                mList.push({ key, date: day, daysCount: 1 });
            } else {
                lastMonth.daysCount++;
            }
        });

        return {
            startDate: sDate,
            days: dList,
            months: mList,
            totalWidth: dList.length * DAY_WIDTH,
        };
    })());

    function getPositionX(dateInput: any, tz = selectedTimezone, origin = startDate) {
        const displayDate = convertTime(dateInput, tz);
        const diffTime = displayDate.getTime() - origin.getTime();
        return (diffTime / (1000 * 60 * 60 * 24)) * DAY_WIDTH;
    }

    function getWidth(startInput: any, endInput: any, tz = selectedTimezone) {
        if (!startInput || !endInput) return DAY_WIDTH;
        const start = convertTime(startInput, tz);
        const end = convertTime(endInput, tz);
        const diff = end.getTime() - start.getTime();
        return Math.max(
            (diff / (1000 * 60 * 60 * 24)) * DAY_WIDTH,
            DAY_WIDTH / 2,
        );
    }

    function getRemainingTime(endInput: Date | null, t: (key: string, vars?: any) => string) {
        if (!endInput) return null;
        const diff = endInput.getTime() - now.getTime();
        if (diff <= 0) return null;
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        if (d > 0) return t("timer.d_h", { d, h });
        return t("timer.left_h_m", { h, m });
    }

    function getTimeUntilStart(startInput: Date | null, t: (key: string, vars?: any) => string) {
        if (!startInput) return null;
        const diff = startInput.getTime() - now.getTime();
        if (diff <= 0) return null;
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        if (d > 0) return t("timer.starts_in_d_h", { d, h });
        if (h > 0) return t("timer.starts_in_h_m", { h, m });
        return t("timer.starts_in_m", { m: Math.max(1, m) });
    }

    $: currentTimeX = getPositionX(now, selectedTimezone, startDate);
    $: currentTimeData = formatCurrentTime(now, selectedTimezone);

    $: versionMarkers = (() => {
        const _tz = selectedTimezone;
        const _offset = serverOffset;
        const isAsia = currentServerId === "2";
        const VERSION_LINE_OFFSET_MS = 2.5 * 60 * 60 * 1000;
        const vMap = new Map<string, Date>();

        for (const b of banners) {
            if (
                !b.version ||
                b.id === "standard_01" ||
                b.id === "new_player_01" ||
                b.id.startsWith("weaponbox_constant_")
            ) {
                continue;
            }
            const startStr = isAsia && b.startTimeAsia ? b.startTimeAsia : b.startTime;
            const parsed = parseServerDate(startStr);
            if (!parsed) continue;
            const prev = vMap.get(String(b.version));
            if (!prev || parsed.getTime() < prev.getTime()) {
                vMap.set(String(b.version), parsed);
            }
        }

        const sorted = Array.from(vMap.entries()).sort(
            (a, b) => a[1].getTime() - b[1].getTime(),
        );

        const latestVersion = sorted[sorted.length - 1]?.[0];
        if (latestVersion) {
            const passEvent = rawEvents.find(
                (e) =>
                    String(e.version) === latestVersion &&
                    String(e.type || "").toLowerCase() === "protopass",
            );
            const endStr = passEvent
                ? isAsia && passEvent.endTimeAsia
                    ? passEvent.endTimeAsia
                    : passEvent.endTime
                : null;
            const passEnd = parseServerDate(endStr);
            if (passEnd) {
                const nextVersion =
                    latestVersion === "1.7"
                        ? "2.0"
                        : (() => {
                              const [maj, min] = latestVersion.split(".").map(Number);
                              return Number.isFinite(maj) && Number.isFinite(min)
                                  ? `${maj}.${min + 1}`
                                  : null;
                          })();
                if (nextVersion && !vMap.has(nextVersion)) {
                    const maintMs = (isAsia ? 7 : 5) * 60 * 60 * 1000;
                    sorted.push([nextVersion, new Date(passEnd.getTime() + maintMs)]);
                }
            }
        }

        return sorted
            .map(([version, date]) => ({
                version,
                x: getPositionX(new Date(date.getTime() - VERSION_LINE_OFFSET_MS), _tz, startDate),
            }))
            .filter((v) => v.x >= 0 && v.x <= totalWidth);
    })();

    function formatCurrentTime(date: Date, timezoneKey: string) {
        let adjustedDate = date;

        if (timezoneKey === "server") {
            const shiftedMs = date.getTime() + serverOffset * 3600000;
            adjustedDate = new Date(shiftedMs);

            const dd = String(adjustedDate.getUTCDate()).padStart(2, "0");
            const dayKey = adjustedDate
                .toLocaleString("en-US", { weekday: "short", timeZone: "UTC" })
                .toLowerCase();
            const hh = String(adjustedDate.getUTCHours()).padStart(2, "0");
            const mm = String(adjustedDate.getUTCMinutes()).padStart(2, "0");
            const ss = String(adjustedDate.getUTCSeconds()).padStart(2, "0");
            const time = `${hh}:${mm}:${ss}`;

            return { dd, dayKey, time };
        } else {
            const dd = String(adjustedDate.getDate()).padStart(2, "0");
            const dayKey = adjustedDate
                .toLocaleString("en-US", { weekday: "short" })
                .toLowerCase();
            const hh = String(adjustedDate.getHours()).padStart(2, "0");
            const mm = String(adjustedDate.getMinutes()).padStart(2, "0");
            const ss = String(adjustedDate.getSeconds()).padStart(2, "0");
            const time = `${hh}:${mm}:${ss}`;

            return { dd, dayKey, time };
        }
    }

    let headerContainer: HTMLElement | undefined;
    let bodyContainer: HTMLElement | undefined;
    let scrollLeft = 0;

    function dragScroll(node: HTMLElement) {
        let isDown = false;
        let startX = 0;
        let startY = 0;
        let scrollLeftStart = 0;
        let scrollTopStart = 0;
        let rafId: number | null = null;

        node.style.cursor = "grab";
        node.style.userSelect = "none";

        const mouseMoveHandler = (e: MouseEvent) => {
            if (!isDown) return;
            e.preventDefault();

            if (rafId) cancelAnimationFrame(rafId);

            rafId = requestAnimationFrame(() => {
                const x = e.pageX - node.offsetLeft;
                const y = e.pageY - node.offsetTop;
                const walkX = (x - startX) * 1.5;
                const walkY = (y - startY) * 1.5;
                node.scrollLeft = scrollLeftStart - walkX;
                if (node.scrollHeight > node.clientHeight) {
                    node.scrollTop = scrollTopStart - walkY;
                }
                targetScrollLeft = node.scrollLeft;
            });
        };

        const mouseUpHandler = () => {
            if (!isDown) return;
            isDown = false;
            node.style.cursor = "grab";
            window.removeEventListener("mousemove", mouseMoveHandler);
            window.removeEventListener("mouseup", mouseUpHandler);
        };

        const mouseDownHandler = (e: MouseEvent) => {
            if (e.button === 1) {
                e.preventDefault();
                return;
            }
            if (e.button !== 0) return;
            const target = e.target as HTMLElement | null;
            if (target?.closest("button") || target?.closest("a")) return;

            isScrollAnimating = false;
            targetScrollLeft = null;

            isDown = true;
            node.style.cursor = "grabbing";
            startX = e.pageX - node.offsetLeft;
            startY = e.pageY - node.offsetTop;
            scrollLeftStart = node.scrollLeft;
            scrollTopStart = node.scrollTop;

            if (rafId) cancelAnimationFrame(rafId);

            window.addEventListener("mousemove", mouseMoveHandler);
            window.addEventListener("mouseup", mouseUpHandler);
        };

        node.addEventListener("mousedown", mouseDownHandler);

        return {
            destroy() {
                if (rafId) cancelAnimationFrame(rafId);
                node.removeEventListener("mousedown", mouseDownHandler);
                window.removeEventListener("mousemove", mouseMoveHandler);
                window.removeEventListener("mouseup", mouseUpHandler);
            },
        };
    }

    function handleScroll() {
        if (headerContainer && bodyContainer) {
            headerContainer.scrollLeft = bodyContainer.scrollLeft;
            scrollLeft = bodyContainer.scrollLeft;
        }
    }

    let targetScrollLeft: number | null = null;
    let isScrollAnimating = false;

    function handleWheel(e: WheelEvent) {
        if (e.shiftKey) return;
        if (!bodyContainer) return;
        if (bodyContainer.scrollHeight > bodyContainer.clientHeight + 2) {
            return;
        }
        if (e.deltaY !== 0) {
            e.preventDefault();

            if (targetScrollLeft === null) {
                targetScrollLeft = bodyContainer.scrollLeft;
            }

            targetScrollLeft += e.deltaY * 1;

            const maxScroll =
                bodyContainer.scrollWidth - bodyContainer.clientWidth;
            targetScrollLeft = Math.max(
                0,
                Math.min(targetScrollLeft, maxScroll),
            );

            if (!isScrollAnimating) {
                isScrollAnimating = true;
                requestAnimationFrame(smoothWheelScroll);
            }
        }
    }

    function smoothWheelScroll() {
        if (!bodyContainer || targetScrollLeft === null) {
            isScrollAnimating = false;
            return;
        }

        const distance = targetScrollLeft - bodyContainer.scrollLeft;

        if (Math.abs(distance) < 1) {
            bodyContainer.scrollLeft = targetScrollLeft;
            targetScrollLeft = null;
            isScrollAnimating = false;
            return;
        }

        bodyContainer.scrollLeft += distance * 0.15;

        requestAnimationFrame(smoothWheelScroll);
    }

    let lastHandledVersion: string | null = selectedVersion;

    function scrollToActivePosition(version: string | null) {
        if (!bodyContainer) return;
        let nextScrollLeft = 0;
        if (version && version !== "latest") {
            const earliest = allEvents.reduce<Date | null>((acc, e) => {
                if (!e.realStartTime) return acc;
                if (!acc || e.realStartTime.getTime() < acc.getTime()) return e.realStartTime;
                return acc;
            }, null);
            nextScrollLeft = earliest
                ? Math.max(0, getPositionX(earliest, selectedTimezone, startDate) - 60)
                : 0;
        } else {
            nextScrollLeft = Math.max(0, currentTimeX - 300);
        }
        bodyContainer.scrollLeft = nextScrollLeft;
        if (headerContainer) {
            headerContainer.scrollLeft = bodyContainer.scrollLeft;
        }
        scrollLeft = bodyContainer.scrollLeft;
    }

    $: if (browser && bodyContainer && selectedVersion !== lastHandledVersion) {
        lastHandledVersion = selectedVersion;
        const targetVer = selectedVersion;
        tick().then(() => scrollToActivePosition(targetVer));
    }

    onMount(() => {
        if (browser) {
            currentServerId = localStorage.getItem("ark_server_id") || "3";

            const savedTimePref = localStorage.getItem("show_server_time");
            if (savedTimePref !== null) {
                showServerTime = savedTimePref === "true";
            }

            setTimeout(() => {
                scrollToActivePosition(selectedVersion);
            }, 100);

            setTimeout(() => {
                isReadyForAnimation = true;
            }, 500);

            timerInterval = setInterval(() => {
                now = new Date();
            }, 1000);
        }
    });

    onDestroy(() => {
        if (browser && timerInterval) clearInterval(timerInterval);
    });

    let bannerForModal: any = null;
    function openEvent(event: any) {
        const fullBanner = event.id
            ? banners.find((b) => b.id === event.id)
            : null;

        const baseData = fullBanner || event;

        let offsetForModal = serverOffset;

        if (selectedTimezone && TIMEZONES[selectedTimezone]) {
            const tz = TIMEZONES[selectedTimezone];
            if (tz.offset !== "local") {
                offsetForModal = tz.offset;
            } else {
                offsetForModal = serverOffset;
            }
        }

        bannerForModal = {
            ...baseData,
            name: getEventName(baseData),
            startTime: event.realStartTime
                ? event.realStartTime.toISOString()
                : baseData.startTime,
            endTime: event.realEndTime
                ? event.realEndTime.toISOString()
                : baseData.endTime,
            forcedOffset: offsetForModal,
        };
    }

    function getEventName(event: any) {
        if (!event) return "Unknown Event";
        if (event.title && typeof event.title === "string") {
            const translated = $t(event.title);
            if (translated && translated !== event.title) {
                return translated;
            }
        }
        if (event.id) {
            const bannerKey = `banners.${event.id}`;
            const bannerTranslated = $t(bannerKey);

            if (bannerTranslated && bannerTranslated !== bannerKey) {
                return bannerTranslated;
            }
        }
        return event.name || event.title || event.id || "Unknown Event";
    }

    function getEventBadge(event: any) {
        if (!event) return null;
        const origType = (event.originalType || "").toLowerCase();
        const type = (event.type || "").toLowerCase();

        const glassStyle =
            "bg-black/30 backdrop-blur-md border border-white/10 shadow-sm";

        if (type === "mailevent") {
            return { icon: "mail", label: "Mail Event", bg: glassStyle };
        }
        if (type === "protopass") {
            return { icon: "protoPass", label: "Proto Pass", bg: glassStyle };
        }
        if (type === "web") {
            return { icon: "link", label: "Web", bg: glassStyle };
        }
        if (type === "signin") {
            return { icon: "signIn", label: "Sign-In", bg: glassStyle };
        }
        if (type === "ingamepermanent") {
            return {
                icon: "permanent",
                label: "Permanent Event",
                bg: glassStyle,
            };
        }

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
            return {
                icon: "atkEvent",
                label: "Arsenal Issue",
                bg: glassStyle,
            };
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
            return {
                icon: "headhunting",
                label: "Headhunting",
                bg: glassStyle,
            };
        }

        return {
            icon: "clock",
            label: "Limited Event",
            bg: glassStyle,
        };
    }
    function isShortEvent(event: any) {
        if (!event.realEndTime || !event.realStartTime) return false;
        return (event.realEndTime - event.realStartTime) / 86400000 < 8;
    }
</script>

<div
    class="w-full max-w-full max-h-full flex flex-col relative overflow-hidden"
    style="height: {contentHeight + 18}px;"
>
    <div
        class="absolute left-0 right-0 z-40 pointer-events-none overflow-hidden max-w-full"
    >
        <div
            class="tl-header bg-[#21272C] dark:bg-[#1E1E1E] dark:border-[#3F3F3F] text-white rounded-2xl shadow-lg border border-gray-700 overflow-hidden pointer-events-auto"
        >
            <div
                bind:this={headerContainer}
                class="overflow-hidden flex flex-col relative"
            >
                <div class="relative" style="width: {totalWidth}px">
                    <div class="flex h-10 border-b border-gray-600/30 dark:border-line-dim relative">
                        {#each months as month}
                            <div
                                class="flex items-center border-l border-gray-600/50 dark:border-line-dim first:border-0 relative"
                                style="width: {month.daysCount * DAY_WIDTH}px;"
                            >
                                <span
                                    class="tl-sticky sticky left-0 dark:bg-[#1E1E1E] px-4 whitespace-nowrap font-bold text-sm z-10 block bg-[#21272C]"
                                >
                                    {$t(
                                        `mouths.${month.date.toLocaleString("en-US", { month: "long" }).toLowerCase()}`,
                                    )}
                                </span>
                            </div>
                        {/each}

                        {#each versionMarkers as vm}
                            <div
                                class="absolute top-0 bottom-0 z-[26] pointer-events-none flex items-center -translate-x-1/2"
                                style="left: {vm.x}px;"
                            >
                                <span
                                    class="text-[11px] font-bold text-gray-200 dark:text-gray-300 leading-none px-1.5 py-0.5 rounded bg-[#323A42] dark:bg-[#2C2C2C] border border-white/15 whitespace-nowrap shadow-sm"
                                >
                                    {vm.version}
                                </span>
                            </div>
                        {/each}
                    </div>
                    {#each versionMarkers as vm}
                        <div
                            class="absolute top-5 bottom-0 w-px bg-gray-400/50 dark:bg-white/25 z-[25] pointer-events-none -translate-x-1/2"
                            style="left: {vm.x}px;"
                        ></div>
                    {/each}
                    <div
                        class="absolute top-0 left-0 h-10 z-30 flex items-center pointer-events-none"
                    >
                        <div
                            class="relative pointer-events-auto"
                            style="transform: translateX({currentTimeX}px) translateX(-50%); transition: {isReadyForAnimation
                                ? 'transform 200ms linear'
                                : 'none'};"
                        >
                            <button
                                data-timezone-badge
                                class="backdrop-blur-sm bg-[#FACC15] text-white hover:text-gray-800 text-[10px] bg-opacity-[18%] font-bold px-3 py-1 rounded-full whitespace-nowrap shadow-md border border-yellow-600 hover:bg-yellow-400"
                            >
                                &lt; {currentTimeData.dd}
                                {$t(`weekdays.${currentTimeData.dayKey}`)}
                                {currentTimeData.time} &gt;
                            </button>
                        </div>
                    </div>

                    <div class="relative z-20 flex h-8 text-gray-400 text-xs">
                        {#each days as day}
                            <div
                                class="relative flex-shrink-0"
                                style="width: {DAY_WIDTH}px;"
                            >
                                <span
                                    class="tl-sticky absolute left-0 top-1/2 -translate-y-1/2 transform -translate-x-1/2 bg-[#21272C] dark:bg-[#1E1E1E] px-1"
                                >
                                    {day.getDate()}
                                </span>
                            </div>
                        {/each}
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div
        bind:this={bodyContainer}
        use:dragScroll
        on:scroll={handleScroll}
        on:wheel={handleWheel}
        class="mt-0.5 ml-0.5 rounded-tl-xl overflow-x-auto overflow-y-auto custom-scrollbar flex-grow relative w-full outline-none"
        style="scrollbar-gutter: stable;"
    >
        <div
            class="relative min-h-full"
            style="width: {totalWidth}px; height: {contentHeight}px;"
        >
            <div
                class="absolute left-0 right-0 top-5 bottom-0 pointer-events-none z-0 flex overflow-hidden"
            >
                {#each days as day}
                    <div
                        class="border-l border-gray-300/40 dark:border-line-dim h-full flex-shrink-0"
                        style="width: {DAY_WIDTH}px;"
                    ></div>
                {/each}
            </div>

            {#each versionMarkers as vm}
                <div
                    class="absolute top-5 bottom-0 w-px bg-gray-400/50 dark:bg-white/25 z-[25] pointer-events-none -translate-x-1/2"
                    style="left: {vm.x}px;"
                ></div>
            {/each}

            <div
                class="absolute top-0 bottom-0 w-[4px] bg-[#FACC15] z-30 mt-1 pointer-events-none transform -translate-x-1/2"
                style="left: {currentTimeX}px; transition: {isReadyForAnimation
                    ? 'left 200ms linear'
                    : 'none'};"
            ></div>

            <div
                class="relative px-0"
                style="padding-top: {HEADER_HEIGHT_PX}px;"
            >
                {#each separatorLines as line}
                    <div
                        class="absolute z-30 pointer-events-none"
                        style="
                            left: {line.left}px;
                            top: {line.top}px;
                            height: {line.height}px;
                            width: 3px;
                            background-color: {line.color};
                            transform: translateX(-50%);
                            box-shadow: 0 0 4px rgba(0,0,0,0.3);
                        "
                    ></div>
                {/each}

                {#each processedEvents as event}
                    {@const badge = getEventBadge(event)}
                    {@const isPermEvent = Boolean(event.isPermanent || event.originalType === "inGamePermanent")}
                    {@const showPermTail = isPermEvent && !event.connectRight}

                    <div
                        class="absolute group"
                        style="
                            left: {getPositionX(event.realStartTime, selectedTimezone, startDate)}px;
                            width: {getWidth(event.realStartTime, event.realEndTime, selectedTimezone,)}px;
                            top: {event.layer * (ROW_HEIGHT + GAP_HEIGHT) + HEADER_HEIGHT_PX + EVENT_TOP_OFFSET}px; 
                            height: {ROW_HEIGHT}px;
                            z-index: 20;
                            transition: left 200ms ease, width 200ms ease;">
                        <button
                            on:click={() => openEvent(event)}
                            class="relative block w-full h-full text-left focus:outline-none">
                            <div
                                class="absolute inset-0 overflow-hidden shadow-sm transition-all duration-300 outline outline-[2px] outline-transparent group-hover:[outline-color:var(--hover-outline-color)]
                                {event.connectLeft ? 'rounded-l-none border-l-0' : 'rounded-l'} 
                                {event.connectRight || showPermTail ? 'rounded-r-none border-r-0' : 'rounded-r'}"
                                style="background-color: {event.color}; --hover-outline-color: color-mix(in srgb, {event.color}, white 20%); border-right: {event.connectRight || showPermTail ? 'none' : `4px solid ${event.color}`};">
                                <div
                                    class="absolute top-0 right-0 bottom-0 w-[250px] max-w-full z-0 transition-transform"
                                >
                                    <Image
                                        item={event}
                                        variant={getVariant(event)}
                                        className="w-full h-full"
                                        style={`
                                            object-position: right ${event.iconPosition || 50}%;
                                            -webkit-mask-image: linear-gradient(to right, transparent 0%, black 50%);
                                            mask-image: linear-gradient(to right, transparent 0%, black 50%);
                                        `}
                                    />
                                </div>

                                <div
                                    class="absolute inset-0 z-10"
                                    style="background: linear-gradient(90deg, {event.color} 35%, {event.color}D9 50%, transparent 100%);"
                                ></div>
                            </div>

                            <div
                                class="relative z-20 h-full w-full pointer-events-none"
                            >
                                <div
                                    class="sticky left-0 inline-flex items-center {isShortEvent(event)
                                        ? 'gap-1.5 px-2'
                                        : 'gap-2 px-3'} h-full max-w-full pointer-events-auto">
                                    {#if badge}
                                        <div
                                            class="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-white shrink-0 shadow-sm border border-white/10 {badge.bg}"
                                        >
                                            <Icon
                                                name={badge.icon}
                                                class="w-3.5 h-3.5"
                                            />

                                            <span
                                                class="text-[10px] font-bold uppercase tracking-wide opacity-90"
                                            >
                                                {badge.label}
                                            </span>
                                        </div>
                                    {/if}

                                    {#if !isShortEvent(event)}
                                        <div
                                            class="h-6 w-[2px] bg-white/60 shrink-0 opacity-50"
                                        ></div>
                                    {/if}

                                    <div
                                        class="flex flex-col justify-center min-w-0"
                                    >
                                        <span
                                            class="text-white font-bold text-sm leading-tight truncate [text-shadow:_0_0_1px_rgba(0,0,0,1),_0_0_2px_rgba(0,0,0,0.5)]"
                                        >
                                            {getEventName(event)}
                                        </span>

                                        <span class="text-white/95 text-[10px] uppercase font-bold tracking-wider whitespace-nowrap truncate [text-shadow:_0_0_1px_rgba(0,0,0,1),_0_0_2px_rgba(0,0,0,0.5)]">
                                            {#if event.isPermanent}
                                                {#if !isShortEvent(event)}
                                                    {event.realStartTime.getDate()}
                                                    {$t(`months_gen.${event.realStartTime.toLocaleString("en-US", { month: "long" }).toLowerCase()}`)} - ∞
                                                {:else}
                                                    {event.realStartTime.toLocaleDateString(normalizeLocale($currentUiLocale), { day: '2-digit', month: '2-digit' })} - ∞
                                                {/if}
                                            {:else}
                                                {#if !isShortEvent(event)}
                                                    {event.realStartTime.getDate()}
                                                    {$t(`months_gen.${event.realStartTime.toLocaleString("en-US", { month: "long" }).toLowerCase()}`)} -
                                                    {event.realEndTime.getDate()}
                                                    {$t(`months_gen.${event.realEndTime.toLocaleString("en-US", { month: "long" }).toLowerCase()}`)}
                                                {:else}
                                                    {event.realStartTime.toLocaleDateString(normalizeLocale($currentUiLocale), { day: '2-digit', month: '2-digit' })} - 
                                                    {event.realEndTime.toLocaleDateString(normalizeLocale($currentUiLocale), { day: '2-digit', month: '2-digit' })}
                                                {/if}
                                            {/if}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </button>

                        {#if showPermTail}
                            <div
                                class="perm-tail absolute left-full top-0 bottom-0 w-6 pointer-events-none z-10 flex items-center justify-center"
                                aria-hidden="true"
                            >
                                <div class="perm-tail-stripes absolute inset-0"></div>
                                <svg
                                    class="relative z-10 w-2 h-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
                                    viewBox="0 0 8 10"
                                    fill="currentColor"
                                >
                                    <polygon points="0,0 8,5 0,10" />
                                </svg>
                            </div>
                        {/if}

                        {#if now < event.realStartTime && getTimeUntilStart(event.realStartTime, $t)}
                            <div
                                class="absolute right-1 top-1/2 -translate-y-1/2 z-30 pointer-events-none transition-opacity"
                            >
                                <div
                                    class="flex items-center gap-1.5 rounded px-1 py-0.5 shrink-0 shadow-sm border border-blue-400/30 bg-black/50"
                                >
                                    <span
                                        class="text-[10px] font-bold uppercase tracking-wide text-blue-300 shadow-sm"
                                    >
                                        {getTimeUntilStart(
                                            event.realStartTime,
                                            $t,
                                        )}
                                    </span>
                                </div>
                            </div>
                        {:else if isPermEvent}
                            <div
                                class="absolute right-1 top-1/2 -translate-y-1/2 z-30 pointer-events-none"
                            >
                                <div
                                    class="flex items-center gap-1.5 rounded px-1 py-0.5 shrink-0 shadow-sm border border-gray-400/30 bg-black/50"
                                >
                                    <span
                                        class="text-[10px] font-bold uppercase tracking-wide text-gray-300 shadow-sm"
                                    >
                                        {$t("timer.permanent")}
                                    </span>
                                </div>
                            </div>
                        {:else if now >= event.realStartTime && getRemainingTime(event.realEndTime, $t)}
                            <div
                                class="absolute right-1 top-1/2 -translate-y-1/2 z-30 pointer-events-none"
                            >
                                <div
                                    class="flex items-center gap-1.5 rounded px-1 py-0.5 shrink-0 shadow-sm border border-green-400/30 bg-black/50"
                                >
                                    <span
                                        class="text-[10px] font-bold uppercase tracking-wide text-green-300 shadow-sm"
                                    >
                                        {getRemainingTime(
                                            event.realEndTime,
                                            $t,
                                        )}
                                    </span>
                                </div>
                            </div>
                        {/if}
                    </div>
                {/each}
            </div>
        </div>
    </div>
</div>

<BannerModal banner={bannerForModal} on:close={() => (bannerForModal = null)} />

<style>
    .custom-scrollbar {
        scrollbar-width: auto;
        scrollbar-color: #a1a1aa transparent;
    }

    .custom-scrollbar::-webkit-scrollbar {
        width: 14px;
        height: 14px;
    }

    .custom-scrollbar::-webkit-scrollbar-track {
        background: rgba(0, 0, 0, 0.1);
    }

    .custom-scrollbar::-webkit-scrollbar-thumb {
        background-color: #a1a1aa;
        border-radius: 10px;
    }
    :global(.oled) .tl-header {
        background-color: #0d0d0d;
        border-color: #222222;
    }
    :global(.oled) .tl-sticky {
        background-color: #0d0d0d;
        border: 3px solid transparent;
        background-clip: content-box;
    }

    .custom-scrollbar::-webkit-scrollbar-thumb:hover {
        background-color: #71717a;
    }

    .custom-scrollbar::-webkit-scrollbar-corner {
        background: transparent;
    }

    .perm-tail-stripes {
        background: repeating-linear-gradient(
            -45deg,
            rgba(120, 128, 138, 0.58) 0px,
            rgba(120, 128, 138, 0.58) 4px,
            rgba(160, 168, 178, 0.34) 4px,
            rgba(160, 168, 178, 0.34) 8px
        );
        -webkit-mask-image: linear-gradient(to right, black 0%, rgba(0, 0, 0, 0.85) 40%, transparent 100%);
        mask-image: linear-gradient(to right, black 0%, rgba(0, 0, 0, 0.85) 40%, transparent 100%);
    }

    :global(.dark) .perm-tail-stripes,
    :global(.oled) .perm-tail-stripes {
        background: repeating-linear-gradient(
            -45deg,
            rgba(255, 255, 255, 0.24) 0px,
            rgba(255, 255, 255, 0.24) 4px,
            rgba(255, 255, 255, 0.1) 4px,
            rgba(255, 255, 255, 0.1) 8px
        );
    }
</style>
