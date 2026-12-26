import { writable } from "svelte/store";
import { browser } from "$app/environment";

export type TimeFormat = "auto" | "12" | "24";

const storedDarkening = browser ? localStorage.getItem("disableDarkening") === "true" : false;
const storedSkillMode = browser ? localStorage.getItem("preferredSkillMode") || "list" : "list";
const storedSplitEquipmentView = browser ? localStorage.getItem("splitEquipmentView") === "true" : false;
const rawTimeFormat = browser ? localStorage.getItem("timeFormat") : null;
const storedTimeFormat: TimeFormat = rawTimeFormat === "12" || rawTimeFormat === "24" ? rawTimeFormat : "auto";

export const disableDarkening = writable<boolean>(storedDarkening);
export const preferredSkillMode = writable<string>(storedSkillMode);
export const splitEquipmentView = writable<boolean>(storedSplitEquipmentView);
export const timeFormat = writable<TimeFormat>(storedTimeFormat);

if (browser) {
    disableDarkening.subscribe((value) => {
        localStorage.setItem("disableDarkening", value.toString());
    });
    preferredSkillMode.subscribe((value) => {
        localStorage.setItem("preferredSkillMode", value);
    });
    splitEquipmentView.subscribe((value) => {
        localStorage.setItem("splitEquipmentView", value.toString());
    });
    timeFormat.subscribe((value) => {
        localStorage.setItem("timeFormat", value);
    });
}
