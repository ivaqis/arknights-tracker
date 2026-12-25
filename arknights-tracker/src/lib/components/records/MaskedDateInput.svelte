<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import {
        formatDigitsWithMask,
        formatIsoToMaskedDisplay,
        getDateMaskConfig,
        parseMaskedDigitsToIso,
        validateManualDateIso
    } from "$lib/utils/manualPullsUtils";

    export let value = "";
    export let locale = "en-US";
    export let selectDateLabel = "";
    export let outOfRange = false;

    const dispatch = createEventDispatcher<{ change: string; validChange: boolean }>();

    let nativeInputEl: HTMLInputElement | undefined;
    let displayText = "";
    let lastSyncedValue = "";
    let lastSyncedLocale = "";
    let isInvalidInput = false;

    $: config = getDateMaskConfig(locale);

    $: if (value !== lastSyncedValue || locale !== lastSyncedLocale) {
        lastSyncedValue = value;
        lastSyncedLocale = locale;
        displayText = value ? formatIsoToMaskedDisplay(value, config) : "";
        setInvalid(validateManualDateIso(value) !== "ok");
    }

    function setInvalid(next: boolean) {
        if (isInvalidInput !== next) {
            isInvalidInput = next;
            dispatch("validChange", !next);
        }
    }

    $: remainingMask = config.template.slice(displayText.length);

    function handleInput(e: Event) {
        const input = e.currentTarget as HTMLInputElement;
        const digits = input.value.replace(/\D/g, "").slice(0, 14);
        const formatted = formatDigitsWithMask(digits, config);
        displayText = formatted;
        input.value = formatted;

        if (!digits) {
            setInvalid(false);
            if (value !== "") {
                lastSyncedValue = "";
                dispatch("change", "");
            }
            return;
        }

        if (digits.length >= 8) {
            const iso = parseMaskedDigitsToIso(digits, config);
            if (iso) {
                lastSyncedValue = iso;
                dispatch("change", iso);
                setInvalid(validateManualDateIso(iso) !== "ok");
                return;
            }
            setInvalid(true);
            return;
        }

        setInvalid(true);
    }

    function handleKeydown(e: KeyboardEvent) {
        if (e.key === " " || e.key === "." || e.key === "/" || e.key === "-" || e.key === ":") {
            e.preventDefault();
            return;
        }
        if (e.key === "Backspace") {
            const input = e.currentTarget as HTMLInputElement;
            const start = input.selectionStart ?? displayText.length;
            const end = input.selectionEnd ?? displayText.length;
            if (start === end && start > 0 && !/\d/.test(displayText[start - 1])) {
                e.preventDefault();
                const beforeDigits = displayText.slice(0, start).replace(/\D/g, "");
                const afterDigits = displayText.slice(end).replace(/\D/g, "");
                const nextDigits = beforeDigits.slice(0, -1) + afterDigits;
                const formatted = formatDigitsWithMask(nextDigits, config);
                displayText = formatted;
                input.value = formatted;
                if (!nextDigits && value !== "") {
                    lastSyncedValue = "";
                    dispatch("change", "");
                }
            }
        }
    }

    function handleBlur() {
        const digits = displayText.replace(/\D/g, "");
        if (!digits) {
            setInvalid(false);
            if (value !== "") {
                lastSyncedValue = "";
                dispatch("change", "");
            }
            return;
        }
        const iso = parseMaskedDigitsToIso(digits, config);
        if (iso) {
            lastSyncedValue = iso;
            displayText = formatIsoToMaskedDisplay(iso, config);
            dispatch("change", iso);
            setInvalid(validateManualDateIso(iso) !== "ok");
        } else {
            setInvalid(true);
        }
    }

    function handleNativeInput(e: Event) {
        const next = (e.currentTarget as HTMLInputElement).value;
        lastSyncedValue = next;
        displayText = next ? formatIsoToMaskedDisplay(next, config) : "";
        setInvalid(validateManualDateIso(next) !== "ok");
        dispatch("change", next);
    }

    function openPicker() {
        if (!nativeInputEl) return;
        if (typeof nativeInputEl.showPicker === "function") {
            try {
                nativeInputEl.showPicker();
                return;
            } catch {
                nativeInputEl.focus();
                return;
            }
        }
        nativeInputEl.focus();
    }
</script>

<div
    class="relative flex items-center w-full min-w-[195px] max-w-[225px] bg-surface-input border rounded-lg px-2 py-1 transition-colors {isInvalidInput
        ? 'border-red-500/80 focus-within:border-red-500'
        : outOfRange
            ? 'border-orange-500/80 focus-within:border-orange-500'
            : 'border-line focus-within:border-[#FFE145]'}"
>
    <div class="relative flex-1 min-w-0 font-mono text-xs leading-normal">
        <div
            aria-hidden="true"
            class="pointer-events-none select-none whitespace-pre overflow-hidden text-muted"
        ><span class="invisible">{displayText}</span><span>{remainingMask}</span></div>
        <input
            type="text"
            inputmode="numeric"
            value={displayText}
            on:input={handleInput}
            on:keydown={handleKeydown}
            on:blur={handleBlur}
            class="absolute inset-0 w-full h-full bg-transparent text-primary focus:outline-none font-mono text-xs leading-normal"
        />
    </div>

    <input
        bind:this={nativeInputEl}
        type="datetime-local"
        step="1"
        tabindex="-1"
        aria-hidden="true"
        {value}
        on:input={handleNativeInput}
        class="manual-date-input absolute left-0 bottom-0 opacity-0 pointer-events-none w-px h-px [color-scheme:light] dark:[color-scheme:dark]"
    />

    <Tooltip
        text={selectDateLabel}
        class="cursor-pointer shrink-0 ml-1"
    >
        <button
            type="button"
            aria-label={selectDateLabel}
            class="cursor-pointer p-0.5 text-secondary hover:text-primary transition-colors flex items-center justify-center"
            on:click|stopPropagation={openPicker}
        >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
        </button>
    </Tooltip>
</div>

<style>
    .manual-date-input::-webkit-calendar-picker-indicator {
        display: none;
        -webkit-appearance: none;
    }
</style>
