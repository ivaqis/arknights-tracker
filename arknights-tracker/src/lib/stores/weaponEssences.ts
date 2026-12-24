import { writable } from "svelte/store";

const isBrowser = typeof window !== "undefined";
const storedEssences = isBrowser ? localStorage.getItem("weaponEssencesByAccount") : null;
const initialEssences: Record<string, any> = storedEssences ? JSON.parse(storedEssences) : {};

export const weaponEssences = writable<Record<string, any>>(initialEssences);

if (isBrowser) {
    weaponEssences.subscribe((value) => {
        localStorage.setItem("weaponEssencesByAccount", JSON.stringify(value));
    });
}
