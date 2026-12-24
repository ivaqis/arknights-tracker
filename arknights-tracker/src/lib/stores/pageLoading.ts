import { writable } from "svelte/store";

export const isPageLoading = writable<boolean>(false);
export const hasProfileBackground = writable<boolean>(false);
