import { get } from "svelte/store";
import { normalizeLocale } from "$lib/stores/locale";
import { timeFormat, type TimeFormat } from "$lib/stores/settings";

type DateInput = string | number | Date | null;

export interface DateFormatConfig extends Intl.DateTimeFormatOptions {
    locale?: string;
    serverId?: string;
    showServerTime?: boolean;
    timeFormat?: TimeFormat;
}

export function getServerTimeZone(serverId: string = "3"): string {
    return serverId === "2" || serverId === "1" ? "Asia/Shanghai" : "America/New_York";
}

export function getServerOffsetHours(serverId: string = "3"): number {
    return serverId === "2" || serverId === "1" ? 8 : -5;
}

export function parseWithServerOffset(
    dateInput?: string | Date | null,
    serverId: string = "3",
    fallback: Date = new Date(0)
): Date {
    if (!dateInput) return fallback;
    if (dateInput instanceof Date) return dateInput;
    if (typeof dateInput !== "string") return fallback;
    const str = dateInput.replaceAll("/", "-").trim();
    if (str.includes("Z") || (str.includes("T") && (str.includes("+") || str.includes("-")))) {
        const d = new Date(str);
        return Number.isNaN(d.getTime()) ? fallback : d;
    }
    const offset = getServerOffsetHours(serverId);
    const sign = offset >= 0 ? "+" : "-";
    const pad = (n: number) => String(Math.abs(n)).padStart(2, "0");
    const formatted = str.includes(":") ? str.replace(" ", "T") : `${str}T00:00:00`;
    const iso = `${formatted}${sign}${pad(offset)}:00`;
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export function parseDateInput(input: string | number | Date, serverId?: string): Date {
    if (input instanceof Date) return input;
    if (typeof input === "number") return new Date(input);
    const str = String(input).trim();
    if (serverId) return parseWithServerOffset(str, serverId);
    const normalized = str.includes(" ") ? str.replace(" ", "T") : str;
    const d = new Date(normalized);
    if (!Number.isNaN(d.getTime())) return d;
    return new Date(str.replaceAll("/", "-"));
}

export function isEventStarted(
    item?: { startTime?: string; startTimeAsia?: string } | null,
    serverId: string = "all",
    now: Date = new Date()
): boolean {
    if (!item) return true;
    if (serverId === "2" || serverId === "1") {
        const str = item.startTimeAsia || item.startTime;
        if (!str) return true;
        return now >= parseWithServerOffset(str, serverId);
    }
    if (serverId === "3") {
        const str = item.startTime;
        if (!str) return true;
        return now >= parseWithServerOffset(str, "3");
    }
    const westStr = item.startTime;
    const asiaStr = item.startTimeAsia || item.startTime;
    const westDate = westStr ? parseWithServerOffset(westStr, "3") : null;
    const asiaDate = asiaStr ? parseWithServerOffset(asiaStr, "2") : null;
    if (!westDate && !asiaDate) return true;
    if (westDate && asiaDate) {
        return now >= westDate || now >= asiaDate;
    }
    return now >= (westDate || asiaDate)!;
}

export function formatDate(
    dateInput?: DateInput,
    options?: DateFormatConfig,
    config?: DateFormatConfig
): string {
    if (!dateInput) return "";
    const merged: DateFormatConfig = { ...options, ...config };
    let d: Date;
    if (typeof dateInput === "string") {
        d = merged.serverId ? parseWithServerOffset(dateInput, merged.serverId) : parseDateInput(dateInput);
    } else if (dateInput instanceof Date) {
        d = dateInput;
    } else {
        d = new Date(dateInput);
    }
    if (Number.isNaN(d.getTime())) return "";
    const loc = normalizeLocale(merged.locale);
    const { locale: _, serverId, showServerTime, timeFormat: explicitTimeFormat, ...intlOptions } = merged;
    const finalOptions: Intl.DateTimeFormatOptions = {
        month: "short",
        day: "numeric",
        ...intlOptions
    };
    if (finalOptions.hour !== undefined && finalOptions.hour12 === undefined && finalOptions.hourCycle === undefined) {
        const fmt = explicitTimeFormat ?? get(timeFormat);
        if (fmt === "24") {
            finalOptions.hourCycle = "h23";
        } else if (fmt === "12") {
            finalOptions.hourCycle = "h12";
        }
    }
    if (showServerTime) {
        finalOptions.timeZone = getServerTimeZone(serverId);
    }
    try {
        return d.toLocaleString(loc, finalOptions);
    } catch {
        return "";
    }
}

export function formatDateTime(
    dateInput?: DateInput,
    config?: DateFormatConfig
): string {
    return formatDate(
        dateInput,
        { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" },
        config
    );
}

export function formatDateRange(
    startInput?: DateInput,
    endInput?: DateInput,
    config?: DateFormatConfig | string,
    options?: Intl.DateTimeFormatOptions
): string {
    if (!startInput || !endInput) return "";
    const userConfig: DateFormatConfig = typeof config === "string" ? { locale: config } : (config || {});
    const defaultOptions: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };
    const customOptions = options || (typeof config === "object" ? config : null);
    const finalOptions: Intl.DateTimeFormatOptions = customOptions ? { ...customOptions } : defaultOptions;
    const start = parseDateInput(startInput, userConfig.serverId);
    const end = parseDateInput(endInput, userConfig.serverId);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return `${String(startInput).slice(0, 10)} - ${String(endInput).slice(0, 10)}`;
    }
    const loc = normalizeLocale(userConfig.locale);
    return `${start.toLocaleDateString(loc, finalOptions)} - ${end.toLocaleDateString(loc, finalOptions)}`;
}
