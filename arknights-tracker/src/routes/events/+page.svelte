<script lang="ts">
    import { t } from "$lib/i18n";
    import { banners } from "$lib/data/banners";
    import { rawEvents } from "$lib/data/timeline";
    import Select from "$lib/components/Select.svelte";
    import Timeline from "$lib/components/events/Timeline.svelte";

    const availableVersions = [
        ...new Set(
            [...rawEvents, ...banners]
                .map((item) => String(item.version))
                .filter((v) => v !== "undefined" && v !== "null"),
        ),
    ].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

    let selectedVersion = "latest";

    $: versionOptions = [
        {
            value: "latest",
            label: $t("systemNames.latest"),
        },
        ...availableVersions.map((v) => ({
            value: v,
            label: `${$t("systemNames.version")} ${v}`,
        })),
    ];
</script>

<svelte:head>
    <title>{$t("pages.events")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.events")} />
    <meta property="og:title" content={`${$t("pages.events")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.events")} />
</svelte:head>

<div class="fixed inset-0 z-20 w-full md:w-[calc(100%-var(--sb-w))] h-full flex flex-col overflow-hidden bg-canvas md:p-8 p-4 md:ml-[var(--sb-w)]">

    <div class="flex flex-wrap items-center justify-between gap-4 mb-3 shrink-0 relative z-50">
        <h1 class="font-sdk text-5xl tracking-wide text-primary flex items-center gap-3">
            {$t("pages.events")}
        </h1>

        <div class="w-56 sm:w-64">
            <Select
                options={versionOptions}
                bind:value={selectedVersion}
                placeholder={$t("systemNames.latest")}
                variant="black"
            />
        </div>
    </div>

    <div class="relative flex-1 min-h-0 w-full rounded-2xl overflow-hidden">
        <Timeline {selectedVersion} />
    </div>
</div>
