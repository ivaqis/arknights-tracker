import { browser } from "$app/environment";
import { writable } from "svelte/store";

const defaultValue = true;
const initialDark = browser
    ? localStorage.getItem("theme") === "dark" || (!("theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches)
    : defaultValue;
const initialOled = browser ? localStorage.getItem("oledTheme") === "true" : false;

export const isDarkMode = writable<boolean>(initialDark);
export const isOledMode = writable<boolean>(initialOled);

if (browser) {
    isOledMode.subscribe((value) => {
        localStorage.setItem("oledTheme", value.toString());
    });
}
