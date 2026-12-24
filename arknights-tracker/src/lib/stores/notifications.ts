import { writable } from "svelte/store";

export interface NotificationItem {
    id: string;
    type: string;
    message: string;
    subtitle: string | null;
    duration: number;
    action: any;
}

export interface NotificationOptions {
    duration?: number;
    subtitle?: string | null;
    action?: any;
}

export const notifications = writable<NotificationItem[]>([]);

export function addNotification(
    type: string,
    message: string,
    durationOrSubtitle: number | string | NotificationOptions = 4000,
    action: any = null
): string {
    const id = Math.random().toString(36).substring(2, 9) + Date.now();

    let duration = 4000;
    let subtitle: string | null = null;
    let finalAction = action;

    if (typeof durationOrSubtitle === "number") {
        duration = durationOrSubtitle;
    } else if (typeof durationOrSubtitle === "string" && durationOrSubtitle) {
        if (/^\d+$/.test(durationOrSubtitle)) {
            const parsed = parseInt(durationOrSubtitle, 10);
            if (parsed > 1000) {
                duration = parsed;
            } else {
                subtitle = durationOrSubtitle;
                duration = 5000;
            }
        } else {
            subtitle = durationOrSubtitle;
        }
    } else if (typeof durationOrSubtitle === "object" && durationOrSubtitle !== null) {
        duration = durationOrSubtitle.duration ?? 4000;
        subtitle = durationOrSubtitle.subtitle ?? null;
        finalAction = durationOrSubtitle.action ?? action;
    }

    const newNotification: NotificationItem = {
        id,
        type,
        message,
        subtitle,
        duration,
        action: finalAction,
    };

    notifications.update((all) => [...all, newNotification]);

    if (duration > 0) {
        setTimeout(() => {
            removeNotification(id);
        }, duration);
    }

    return id;
}

export function removeNotification(id: string): void {
    notifications.update((all) => all.filter((n) => n.id !== id));
}
