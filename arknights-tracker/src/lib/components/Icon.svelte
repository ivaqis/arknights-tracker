<script lang="ts">
    export let name: string;

    const iconMeta: Record<string, any> = {
        "siteLogo": {
            "viewBox": "0 0 126 55",
            "width": "200",
            "height": "100",
            "fill": "none"
        },
        "siteLogo2": {
            "viewBox": "0 0 263 32",
            "width": "263",
            "height": "32",
            "fill": "none"
        },
        "discrodBig": {
            "viewBox": "0 0 81 12",
            "width": "90",
            "height": "20",
            "fill": "none"
        },
        "gitHubBig": {
            "viewBox": "0 0 62 14",
            "width": "80",
            "height": "20",
            "fill": "currentColor"
        },
        "achPattern": {
            "viewBox": "0 0 302 360",
            "fill": "none"
        },
        "buttonGrid": {
            "viewBox": "0 0 24 24",
            "fill": "currentColor"
        },
        "buttonTopo": {
            "viewBox": "0 0 135 53",
            "fill": "none",
            "preserveAspectRatio": "xMidYMid slice"
        }
    };

    const splitIcons: Record<string, [string, string]> = {
        "crystandpulsedamageincrease": ["cryo", "electric"],
        "fireandnaturaldamageincrease": ["heat", "nature"]
    };

    const aliases: Record<string, string> = {
        "wisd": "int",
        "criticalrate": "crirate",
        "crit": "crirate",
        "crit_up": "crirate",
        "ultimatespgainscalar": "usp",
        "usgs": "usp",
        "sp_gain": "usp",
        "spelldamageincrease": "alldamagetakenscalar",
        "allskilldamageincrease": "alldamagetakenscalar",
        "sub": "alldamagetakenscalar",
        "main": "alldamagetakenscalar",
        "circle": "alldamagetakenscalar",
        "healoutputincrease": "heal",
        "originiumarts": "magicdam",
        "physical_damage": "physicaldamageincrease",
        "phy_dmg_up": "physicaldamageincrease",
        "cryst_dmg_up": "cryo",
        "fire_dmg_up": "heat",
        "pulse_dmg_up": "electric",
        "ice_dmg_up": "cryo",
        "spell_dmg_up": "magicdam"
    };

    $: splitPair = splitIcons[name] || null;
    $: resolvedName = aliases[name] || name;
    $: meta = iconMeta[resolvedName] || { viewBox: "0 0 24 24", fill: "none" };
    $: viewBox = meta.viewBox;
    $: width = meta.width || null;
    $: height = meta.height || null;
    $: fill = meta.fill || "none";
    $: stroke = meta.stroke || null;
    $: strokeWidth = meta.strokeWidth || null;
    $: strokeLinecap = meta.strokeLinecap || null;
    $: strokeLinejoin = meta.strokeLinejoin || null;
    $: opacity = meta.opacity || null;
    $: preserveAspectRatio = meta.preserveAspectRatio || $$props.preserveAspectRatio || null;
</script>

{#if splitPair}
<svg class="{$$props.class || ''} rounded-[20%] overflow-hidden" style={$$props.style} viewBox="0 0 20 20" fill="none">
    <svg x="0" y="0" width="10" height="20" viewBox="0 0 10 20">
        <use href="#{splitPair[0]}" width="20" height="20" />
    </svg>
    <svg x="10" y="0" width="10" height="20" viewBox="10 0 10 20">
        <use href="#{splitPair[1]}" width="20" height="20" />
    </svg>
</svg>
{:else}
<svg class={$$props.class} style={$$props.style} {viewBox} {width} {height} {fill} {stroke} stroke-width={strokeWidth} stroke-linecap={strokeLinecap} stroke-linejoin={strokeLinejoin} {opacity} {preserveAspectRatio}>
    <use href="#{resolvedName}" {fill} {stroke} stroke-width={strokeWidth} stroke-linecap={strokeLinecap} stroke-linejoin={strokeLinejoin} />
</svg>
{/if}
