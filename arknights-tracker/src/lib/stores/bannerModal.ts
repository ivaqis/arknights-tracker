import { get, writable } from "svelte/store";

export const activeBannerModalData = writable<any | null>(null);
export const openLocalBannerId = writable<string | null>(null);

export function openBannerModal(data: any): void {
    if (!data) return;
    if (data.id && get(openLocalBannerId) === data.id) {
        return;
    }
    activeBannerModalData.set(data);
}

export function closeBannerModal(): void {
    activeBannerModalData.set(null);
}
