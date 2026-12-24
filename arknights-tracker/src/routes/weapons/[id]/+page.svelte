<script lang="ts">
    import type { PageData } from "./$types";
    import { page } from "$app/stores";
    import { goto } from "$app/navigation";
    import { onMount } from "svelte";
    import { splitEquipmentView } from "$lib/stores/settings";
    import { t } from "$lib/i18n";
    import { weapons } from "$lib/data/weapons";
    import { getImagePath } from "$lib/utils/imageUtils";
    import WeaponDetailsView from "$lib/components/weapons/WeaponDetailsView.svelte";

    export let data: PageData;

    $: id = data.id;

    onMount(() => {
        if ($splitEquipmentView) {
            goto(`/weapons?id=${id}`, { replaceState: true });
        }
    });

    $: weaponMap = weapons as Record<string, any>;
    $: weaponName = $t(`weaponsList.${id}`) !== `weaponsList.${id}` ? $t(`weaponsList.${id}`) : (weaponMap[id]?.name || id);
    $: pageTitle = weaponName ? `${weaponName} - ${$t("pages.weapons")} - Goyfield` : `${$t("pages.weapons")} - Goyfield`;
    $: weaponData = weaponMap[id];
    $: metaDetails = weaponData?.rarity ? `${weaponData.rarity}★ ${weaponData.weapon || ""}`.trim() : "";
    $: baseDesc = $t("seo.descriptions.weaponDetail", { name: weaponName || id });
    $: pageDescription = metaDetails ? `${metaDetails}. ${baseDesc}` : baseDesc;
    $: imageUrl = `${$page.url.origin}${getImagePath(id, "weapon-icon")}`;
</script>

<svelte:head>
    <title>{pageTitle}</title>
    <meta name="description" content={pageDescription} />
    <meta property="og:title" content={pageTitle} />
    <meta property="og:description" content={pageDescription} />
    <meta property="og:image" content={imageUrl} />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content={pageTitle} />
    <meta name="twitter:description" content={pageDescription} />
    <meta name="twitter:image" content={imageUrl} />
</svelte:head>

<WeaponDetailsView {id} showBackButton={true} />
