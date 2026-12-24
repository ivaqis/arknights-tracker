import { writable } from "svelte/store";

const isBrowser = typeof window !== "undefined";
const storedPots = isBrowser ? localStorage.getItem("operatorPotentialsByAccount") : null;
const initialPots: Record<string, any> = storedPots ? JSON.parse(storedPots) : {};

export const manualPotentials = writable<Record<string, any>>(initialPots);

if (isBrowser) {
    manualPotentials.subscribe((value) => {
        localStorage.setItem("operatorPotentialsByAccount", JSON.stringify(value));
    });
}
