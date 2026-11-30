<script>
    import { browser } from "$app/environment";
    import { goto } from "$app/navigation";
    import { page } from "$app/stores";
    import { AUDIO_BASE } from "$lib/api.js";
    import Button from "$lib/components/Button.svelte";
    import ItemCard from "$lib/components/cards/ItemCard.svelte";
    import OperatorCard from "$lib/components/cards/OperatorCard.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import Select from "$lib/components/Select.svelte";
    import TableModal from "$lib/components/modals/TableModal.svelte";
    import NotFound from "$lib/components/NotFound.svelte";
    import AscensionIcon from "$lib/components/operators/AscensionIcon.svelte";
    import PotentialIcon from "$lib/components/operators/PotentialIcon.svelte";
    import SkillCard from "$lib/components/operators/SkillCard.svelte";
    import TalentCard from "$lib/components/operators/TalentCard.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import { characters } from "$lib/data/characters.js";
    import characterGuides from "$lib/data/characterGuides.json";
    import smartTeams from "$lib/data/smartTeams.json";
    import { equipment } from "$lib/data/items/equipment.js";
    import { items } from "$lib/data/items/items";
    import { levels as levelUpTable } from "$lib/data/levelUpTable.js";
    import { monumentGroups } from "$lib/data/monuments.js";
    import { warEchoesSeasons } from "$lib/data/warEchoes.js";
    import { weapons } from "$lib/data/weapons.js";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import { currentLocale } from "$lib/stores/locale";
    import { addNotification } from "$lib/stores/notifications.js";
    import { manualPotentials } from "$lib/stores/potentials";
    import { pullData } from "$lib/stores/pulls";
    import { getRarityColor } from "$lib/utils/colorUtils";
    import { interpolateBlackboard } from "$lib/utils/blackboardUtils";
    import { copyTableToClipboard } from "$lib/utils/clipboardUtils";
    import { loadCharacterLocale, loadLocaleNamespace } from "$lib/utils/localeLoader";
    import { getImagePath, getCharacterExtraArts } from "$lib/utils/imageUtils.js";
    import { hyperlinkAction, parseRichText } from "$lib/utils/richText.js";
    import { onDestroy, onMount } from "svelte";
    import { fly } from "svelte/transition";

    function formatBirthDate(raw, lang) {
        if (typeof raw !== "string" || !/^\d{1,2}-\d{1,2}$/.test(raw))
            return null;
        const [day, month] = raw.split("-");
        const date = new Date(2000, parseInt(month) - 1, parseInt(day));
        const langMap = { zhcn: "zh-CN", zhtw: "zh-TW" };
        let safeLang = langMap[lang?.toLowerCase()] || lang || "en";
        if (safeLang === "my") safeLang = "ms-MY";
        try {
            return new Intl.DateTimeFormat(safeLang, {
                month: "long",
                day: "numeric",
            }).format(date);
        } catch (e) {
            return null;
        }
    }

    const dataModules = import.meta.glob("/src/lib/data/charactersData/*.json");

    $: id = $page.params.id;
    $: char = Object.values(characters).find((c) => c.id === id) || {};
    $: isForesight = Boolean(char?.isForesight);

    export let data;

    let charLocale = {};
    let equipLocales = {};
    let dungeonLocales = {};
    let charDetails = {};
    let copiedArtId = null;

    $: extraArts = data?.extraArts ?? getCharacterExtraArts(char);
    $: sortedForesightMaterials = (char?.materials || [])
        .slice()
        .sort((a, b) => (items[b]?.rarity || 1) - (items[a]?.rarity || 1));

    $: loadCharacterData(id, $currentLocale);

    async function loadCharacterData(targetId, lang) {
        if (!targetId) return;

        lang = lang || "en";

        const safeLang = lang.toLowerCase().startsWith("en") ? "en" : lang.toLowerCase().replace("-", "");

        const dataPath = `/src/lib/data/charactersData/${targetId}.json`;
        if (dataModules[dataPath]) {
            const mod = await dataModules[dataPath]();
            charDetails = mod.default || mod;
        } else {
            console.warn(`Character data not found for ID: ${targetId}`);
            charDetails = {};
        }

        const [loadedLocale, loadedEquip, loadedDungeons] = await Promise.all([
            loadCharacterLocale(targetId, lang),
            loadLocaleNamespace("equipment", lang),
            loadLocaleNamespace("dungeons", lang),
        ]);
        charLocale = loadedLocale;
        equipLocales = loadedEquip || {};
        dungeonLocales = loadedDungeons || {};
    }

    $: skillsLocale = charLocale.skills || {};
    $: baseInfoLocale = charLocale.baseInfo || {};
    $: voiceLines =
        skillsLocale?.voiceLines ||
        baseInfoLocale?.voiceLines ||
        charLocale?.voiceLines ||
        [];
    $: skillsValuesData = charDetails.skills || {};
    $: charMaterials = charDetails.materials || {};

    let isEditingPot = false;
    let draftPot = 0;

    function startEditing() {
        draftPot = currentPot;
        isEditingPot = true;
    }

    function changeDraft(delta) {
        let newPot = draftPot + delta;
        const minPot = isAlwaysOwned ? 0 : -1;

        if (newPot < minPot) newPot = minPot;
        if (newPot > 9999) newPot = 9999;

        draftPot = newPot;
    }

    function savePot() {
        const activeId = currentAccountId;
        manualPotentials.update((pots) => {
            const currentAccPots = pots[activeId] || {};
            const updated = {
                ...currentAccPots,
                [id]: draftPot,
            };
            if (isAlwaysOwned) {
                updated["endministrator1"] = draftPot;
                updated["endministrator2"] = draftPot;
            }
            return {
                ...pots,
                [activeId]: updated,
            };
        });
        isEditingPot = false;
    }

    function cancelEdit() {
        isEditingPot = false;
    }

    function resetPot() {
        const activeId = currentAccountId;
        manualPotentials.update((pots) => {
            const currentAccPots = pots[activeId] || {};
            const newAccPots = { ...currentAccPots };
            delete newAccPots[id];
            if (isAlwaysOwned) {
                delete newAccPots["endministrator1"];
                delete newAccPots["endministrator2"];
            }

            return {
                ...pots,
                [activeId]: newAccPots,
            };
        });
        isEditingPot = false;
    }

    const { selectedId } = accountStore;

    $: gachaPulls = (() => {
        if (!$pullData) return 0;
        let count = 0;
        Object.entries($pullData).forEach(([_, banner]) => {
            const pulls = banner?.pulls || [];
            const matches = pulls.filter(
                (p) =>
                    p.id === char.id ||
                    p.name === char.id ||
                    p.itemId === char.id ||
                    (p.name &&
                        char.name &&
                        p.name.toLowerCase() === char.name.toLowerCase()),
            );
            count += matches.length;
        });
        return count;
    })();

    $: currentAccountId = $selectedId;
    $: isAlwaysOwned = id === "endministrator1" || id === "endministrator2";
    $: basePot = gachaPulls > 0 ? gachaPulls - 1 : isAlwaysOwned ? 0 : -1;
    $: accountPots = $manualPotentials[currentAccountId] || {};
    $: rawSavedPot =
        accountPots[id] !== undefined
            ? accountPots[id]
            : isAlwaysOwned
            ? accountPots["endministrator1"] ?? accountPots["endministrator2"]
            : undefined;
    $: currentPot =
        rawSavedPot !== undefined
            ? isAlwaysOwned
                ? Math.max(0, rawSavedPot)
                : rawSavedPot
            : basePot;

    $: isOwned = currentPot >= 0;

    function changePot(delta) {
        let newPot = currentPot + delta;

        const minPot = isAlwaysOwned ? 0 : -1;

        if (newPot < minPot) newPot = minPot;
        if (newPot > 9999) newPot = 9999;

        const activeId = currentAccountId;

        manualPotentials.update((pots) => {
            const currentAccPots = pots[activeId] || {};
            const updated = {
                ...currentAccPots,
                [id]: newPot,
            };
            if (isAlwaysOwned) {
                updated["endministrator1"] = newPot;
                updated["endministrator2"] = newPot;
            }
            return {
                ...pots,
                [activeId]: updated,
            };
        });
    }

    const skillKeys = ["basicAttack", "battleSkill", "comboSkill", "ultimate"];

    function getSkillMaterials(materials, skillKey) {
        if (!materials) return {};
        const mapped = { ...materials };
        for (let i = 2; i <= 12; i++) {
            const newKey = `${skillKey}Rank${i}`;
            if (materials[newKey]) {
                mapped[`skillLevel${i}`] = materials[newKey];
            }
        }
        return mapped;
    }

    $: charStats = {
        mainAttribute: charDetails.mainAttribute,
        secondaryAttribute: charDetails.secondaryAttribute,
        hp: charDetails.hp || [0, 0, 0],
        atk: charDetails.atk || [0, 0, 0],
        def: charDetails.def || [0, 0, 0],

        attributes: {
            str: charDetails.str || [],
            agi: charDetails.agi || [],
            int: charDetails.int || [],
            will: charDetails.will || [],
        },
    };

    $: rarityColor = getRarityColor(char.rarity || 1);

    let activeTab = $page.url.searchParams.get("tab") || "about";
    $: {
        const urlTab = $page.url.searchParams.get("tab") || "about";
        if (effectiveMenuItems.some((item) => item.id === urlTab)) {
            if (activeTab !== urlTab) activeTab = urlTab;
        } else {
            activeTab = "about";
        }
    }
    let maxLevel = 90;
    let level = maxLevel;
    let showAscension = true;
    let isCumulative = true;
    let isTotalMode = false;
    let isTableCopied = false;

    $: currentAscension = (() => {
        if (level > 80) return 4;
        if (level > 60) return 3;
        if (level > 40) return 2;
        if (level > 20) return 1;
        return 0;
    })();

    const audioLanguages = [
        { id: "zh", label: "CN" },
        { id: "en", label: "EN" },
        { id: "jp", label: "JP" },
        { id: "ko", label: "KO" },
    ];
    let selectedAudioLang = (browser && localStorage.getItem("operator_audio_lang")) || "en";
    let currentAudio = null;
    let currentPlayingVoId = null;
    let isAudioLoading = false;

    function changeAudioLang(langId) {
        selectedAudioLang = langId;
        if (browser) {
            localStorage.setItem("operator_audio_lang", langId);
        }
        if (currentAudio) {
            currentAudio.pause();
            currentAudio = null;
            currentPlayingVoId = null;
            isAudioLoading = false;
        }
    }

    function playAudio(voId) {
        if (!voId || !char.gameId) return;

        if (currentPlayingVoId === voId && currentAudio) {
            if (!currentAudio.paused) {
                currentAudio.pause();
                currentPlayingVoId = null;
                return;
            } else {
                currentAudio.play().catch(handleAudioError);
                return;
            }
        }

        if (currentAudio) {
            currentAudio.pause();
            currentAudio = null;
        }

        const cleanBase = AUDIO_BASE.replace(/\/+$/, "");
        const audioUrl = `${cleanBase}/${selectedAudioLang}/${char.gameId}/${voId}.mp3`;
        isAudioLoading = true;
        currentPlayingVoId = voId;

        const audio = new Audio(audioUrl);
        currentAudio = audio;

        audio.addEventListener(
            "canplaythrough",
            () => {
                isAudioLoading = false;
            },
            { once: true },
        );

        let hasHandledError = false;
        const handleAudioError = async () => {
            if (hasHandledError) return;
            hasHandledError = true;

            currentPlayingVoId = null;
            currentAudio = null;
            isAudioLoading = false;

            let is404 = false;
            let isDownloadError = false;
            try {
                const res = await fetch(audioUrl, { method: "HEAD" });
                if (res.status === 404) {
                    is404 = true;
                }
            } catch (e) {
                try {
                    const res = await fetch(audioUrl, { method: "GET" });
                    if (res.status === 404) {
                        is404 = true;
                    } else if (res.ok) {
                        const text = await res.text();
                        if (text.includes("0x00000000")) {
                            isDownloadError = true;
                        }
                    }
                } catch (_) {
                    if (typeof navigator === "undefined" || navigator.onLine) {
                        is404 = true;
                    }
                }
            }

            try {
                let errorMsg = $t("audio_player.playback_error");
                if (isDownloadError) {
                    errorMsg = $t("audio_player.download_error");
                } else if (is404) {
                    errorMsg = $t("audio_player.not_found");
                }

                addNotification(
                    "error",
                    errorMsg,
                    {
                        action: {
                            text: $t("audio_player.open_raw"),
                            url: audioUrl,
                        },
                    },
                );
            } catch (e) {}
        };

        audio.addEventListener("error", handleAudioError);

        audio.addEventListener("ended", () => {
            currentPlayingVoId = null;
            currentAudio = null;
            isAudioLoading = false;
        });

        audio.play().catch(handleAudioError);
    }

    async function downloadAudio(voId) {
        if (!voId || !char.gameId) return;
        const cleanBase = AUDIO_BASE.replace(/\/+$/, "");
        const audioUrl = `${cleanBase}/${selectedAudioLang}/${char.gameId}/${voId}.mp3`;
        try {
            const res = await fetch(audioUrl);
            const isOk = res.ok;
            const blob = await res.blob();
            if (blob.size <= 128) {
                const text = await blob.text();
                if (text.includes("0x00000000")) {
                    addNotification(
                        "error",
                        $t("audio_player.download_error"),
                        {
                            action: {
                                text: $t("audio_player.open_raw"),
                                url: audioUrl,
                            },
                        },
                    );
                    return;
                }
            }
            if (!isOk) {
                const is404 = res.status === 404;
                addNotification(
                    "error",
                    is404
                        ? $t("audio_player.not_found")
                        : $t("audio_player.playback_error"),
                    {
                        action: {
                            text: $t("audio_player.open_raw"),
                            url: audioUrl,
                        },
                    },
                );
                return;
            }
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = `${voId}_${selectedAudioLang}.mp3`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        } catch (e) {
            const link = document.createElement("a");
            link.href = audioUrl;
            link.download = `${voId}_${selectedAudioLang}.mp3`;
            link.target = "_blank";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    }

    onDestroy(() => {
        if (currentAudio) {
            currentAudio.pause();
            currentAudio = null;
        }
    });

    const menuItems = [
        { id: "about", label: "menu.about" },
        { id: "skills", label: "menu.combatSkills" },
        { id: "talents", label: "menu.talents" },
        { id: "potentials", label: "menu.potentials" },
        { id: "guides", label: "menu.guides" },
        { id: "artwork", label: "menu.artwork" },
        { id: "files", label: "menu.files" },
        { id: "audio", label: "menu.audio" },
    ];

    $: effectiveMenuItems = isForesight
        ? [
            { id: "about", label: "stats.materials" },
            { id: "artwork", label: "menu.artwork" },
          ]
        : menuItems;

    $: if (isForesight && activeTab !== "about" && activeTab !== "artwork") {
        activeTab = "about";
    }

    function getWeaponObj(wpnId) {
        if (!wpnId) return null;
        const found = Object.values(weapons || {}).find(
            (w) => w.gameId === wpnId || w.id === wpnId,
        );
        return found || { id: wpnId, gameId: wpnId };
    }

    $: skillWeapons = (charDetails?.rWpns?.skill || [])
        .map(getWeaponObj)
        .filter(Boolean);
    $: attrWeapons = (charDetails?.rWpns?.attr || [])
        .map(getWeaponObj)
        .filter(Boolean);

    const fileTitleMap = {
        main: "stats.basicInfo",
        humanResources: "stats.humanResourcesSummary",
        file1: "stats.file1",
        file2: "stats.file2",
        file3: "stats.file3",
        file4: "stats.file4",
    };

    function formatFileTitle(fileKey) {
        const key = fileTitleMap[fileKey];
        const raw = key ? $t(key) : fileKey;
        if (!raw) return "";
        return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
    }

    $: expertTags = Object.entries(skillsLocale?.tags || {}).filter(([k]) =>
        k.startsWith("expert"),
    );
    $: hobbyTags = Object.entries(skillsLocale?.tags || {}).filter(([k]) =>
        k.startsWith("hobby"),
    );
    $: hasFiles =
        skillsLocale?.files && Object.keys(skillsLocale.files).length > 0;
    $: hasTags = expertTags.length > 0 || hobbyTags.length > 0;

    function calculateStat(statArray, currentLvl) {
        if (!statArray || statArray.length === 0) return "0";

        if (statArray.length > 10) {
            let index = currentLvl - 1;
            if (currentLvl > 20) index += 1;
            if (currentLvl > 40) index += 1;
            if (currentLvl > 60) index += 1;
            if (currentLvl > 80) index += 1;
            if (index >= statArray.length) {
                index = statArray.length - 1;
            }

            return Math.round(parseFloat(statArray[index]));
        } else {
            const min = parseFloat(statArray[0]);
            const max = parseFloat(statArray[statArray.length - 1]);

            if (currentLvl === 1) return Math.round(min);
            if (currentLvl === maxLevel) return Math.round(max);

            const percent = (currentLvl - 1) / (maxLevel - 1);
            return Math.round(min + (max - min) * percent);
        }
    }

    function getAttrStyles(attrName, mainAttr, secAttr) {
        if (attrName === mainAttr) {
            return {
                bg: "bg-[#FFEE00]",
                icon: "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]",
            };
        }
        if (attrName === secAttr) {
            return {
                bg: "bg-[#323232]",
                icon: "text-white",
            };
        }
        return {
            bg: "bg-[#8F8F8F]",
            icon: "text-white",
        };
    }

    $: neededMaterials = (() => {
        const required = {};

        if (
            showAscension &&
            charMaterials &&
            Object.keys(charMaterials).length > 0
        ) {
            let phasesNeeded = [];
            const ascensions = [
                { cap: 20, key: "ascention1" },
                { cap: 40, key: "ascention2" },
                { cap: 60, key: "ascention3" },
                { cap: 80, key: "ascention4" },
            ];

            if (isCumulative) {
                ascensions.forEach((asc) => {
                    if (level >= asc.cap) phasesNeeded.push(asc.key);
                });
            } else {
                const exactAsc = ascensions.find((a) => a.cap === level);
                if (exactAsc) {
                    phasesNeeded.push(exactAsc.key);
                }
            }

            phasesNeeded.forEach((key) => {
                const mats = charMaterials[key];
                if (mats) {
                    mats.forEach((mat) => {
                        const itemId = mat.name;
                        if (!required[itemId]) required[itemId] = 0;
                        required[itemId] += mat.amount;
                    });
                }
            });
        }

        if (typeof levelUpTable !== "undefined") {
            let totalExp1to60 = 0;
            let totalExp60to90 = 0;
            let totalGold = 0;
            const table = Array.isArray(levelUpTable)
                ? levelUpTable[0]
                : levelUpTable;

            if (isCumulative) {
                for (let l = 2; l <= level; l++) {
                    const data = table[l.toString()];
                    if (data) {
                        if (l <= 60) totalExp1to60 += data.exp || 0;
                        else totalExp60to90 += data.exp || 0;
                        totalGold += data.gold || 0;
                    }
                }
            } else {
                if (level > 1) {
                    const data = table[level.toString()];
                    if (data) {
                        if (level <= 60) totalExp1to60 += data.exp || 0;
                        else totalExp60to90 += data.exp || 0;
                        totalGold += data.gold || 0;
                    }
                }
            }

            if (totalGold > 0) {
                const goldId = "item_gold";
                required[goldId] = (required[goldId] || 0) + totalGold;
            }

            const addExpItems = (expAmount, expList) => {
                let remaining = expAmount;
                for (const it of expList) {
                    if (remaining <= 0) break;
                    const count = Math.floor(remaining / it.val);
                    if (count > 0) {
                        required[it.id] = (required[it.id] || 0) + count;
                        remaining -= count * it.val;
                    }
                }
                if (remaining > 0 && expList.length > 0) {
                    const smallest = expList[expList.length - 1];
                    required[smallest.id] = (required[smallest.id] || 0) + 1;
                }
            };

            if (totalExp1to60 > 0) {
                addExpItems(totalExp1to60, [
                    { id: "item_expcard_stage1_high", val: 10000 },
                    { id: "item_expcard_stage1_mid", val: 1000 },
                    { id: "item_expcard_stage1_low", val: 200 },
                ]);
            }

            if (totalExp60to90 > 0) {
                addExpItems(totalExp60to90, [
                    { id: "item_expcard_stage2_high", val: 10000 },
                    { id: "item_expcard_stage2_low", val: 1000 },
                ]);
            }
        }

        if (Object.keys(required).length === 0) return [];

        return Object.entries(required)
            .map(([itemId, amount]) => {
                const fromItems = items[itemId];
                const itemData = {
                    id: itemId,
                    name: itemId,
                    rarity: fromItems?.rarity || 1,
                    icon: fromItems?.iconId || "",
                };
                return { ...itemData, amount };
            })
            .sort((a, b) => {
                if (a.id === "item_gold") return -1;
                if (b.id === "item_gold") return 1;
                return (b.rarity || 1) - (a.rarity || 1);
            });
    })();

    let shiftPressed = false;
    let selectedGuideMonumentGroup = "";
    let selectedGuideWarEchoSeason = "";

    $: charGuide =
        characterGuides[id] ||
        (id === "endministrator2" ? characterGuides.endministrator1 : null);

    function cleanDungeonName(rawName) {
        if (!rawName) return "";
        return rawName
            .replace(/[:—\-\u00a0·・]+\s*(Normal|Hard|Brutal|обычная|сложная|жестокая|обычный|сложный|жестокий|普通|困难|残酷|困難|殘酷|通常|苦難|苛烈|일반|고난|잔혹).*$/i, "")
            .replace(/[\u200b\s\-]+[NHBSD]$/, "")
            .trim();
    }

    $: matchGuideCharId = id === "endministrator2" ? "endministrator1" : id;

    $: guideCommonTeams = (smartTeams.common || []).filter((team) =>
        team.includes(matchGuideCharId),
    );

    $: guideMonumentEntries = monumentGroups.flatMap((group) =>
        (group.stages || [])
            .map((stage) => ({
                groupId: group.id,
                stageId: stage.id,
                teams: (smartTeams.monuments?.[stage.id] || []).filter((team) =>
                    team.includes(matchGuideCharId),
                ),
            }))
            .filter((entry) => entry.teams.length > 0),
    );

    $: guideMonumentGroupOptions = monumentGroups
        .filter((g) => guideMonumentEntries.some((e) => e.groupId === g.id))
        .map((g) => ({
            value: g.id,
            label: $t(`monument.${g.id}`),
            iconId: g.id,
        }));

    $: if (
        guideMonumentGroupOptions.length > 0 &&
        !guideMonumentGroupOptions.some((o) => o.value === selectedGuideMonumentGroup)
    ) {
        selectedGuideMonumentGroup = guideMonumentGroupOptions[0].value;
    }

    $: visibleGuideMonumentEntries = guideMonumentEntries.filter(
        (e) => e.groupId === selectedGuideMonumentGroup,
    );

    $: guideWarEchoEntries = (() => {
        const entries = [];
        for (const season of warEchoesSeasons) {
            const seenInSeason = new Set();
            for (const w of season.weeks || []) {
                for (const s of w.stages || []) {
                    if (seenInSeason.has(s.id)) continue;
                    const teams = (smartTeams.warEchoes?.[s.id] || []).filter(
                        (team) => team.includes(matchGuideCharId),
                    );
                    if (teams.length > 0) {
                        seenInSeason.add(s.id);
                        entries.push({
                            seasonId: season.id,
                            weekId: w.id,
                            stageId: s.id,
                            stageName: s.name,
                            teams,
                        });
                    }
                }
            }
        }
        return entries;
    })();

    $: guideWarEchoSeasonOptions = warEchoesSeasons
        .filter((s) => guideWarEchoEntries.some((e) => e.seasonId === s.id))
        .map((s) => ({
            value: s.id,
            label: $t(`warEchoesSeasons.${s.id}`),
        }));

    $: if (
        guideWarEchoSeasonOptions.length > 0 &&
        !guideWarEchoSeasonOptions.some((o) => o.value === selectedGuideWarEchoSeason)
    ) {
        selectedGuideWarEchoSeason = guideWarEchoSeasonOptions[0].value;
    }

    $: visibleGuideWarEchoEntries = guideWarEchoEntries.filter(
        (e) => e.seasonId === selectedGuideWarEchoSeason,
    );

    const equipSlotLabelKeys = {
        body: "equipmentTypes.body",
        arm: "equipmentTypes.hand",
        acc1: "equipmentTypes.edc",
        acc2: "equipmentTypes.edc",
    };

    const equipSlotPartIcon = {
        body: "body",
        arm: "hand",
        acc1: "edc",
        acc2: "edc",
    };

    function getEquipSetSummary(equipSet) {
        if (!equipSet) return null;
        const counts = {};
        for (const slotKey of ["body", "arm", "acc1", "acc2"]) {
            const raw = equipSet[slotKey];
            const eqId = typeof raw === "string" ? raw : raw?.id;
            const pack = eqId ? equipment[eqId]?.pack : null;
            if (pack && pack !== "none") {
                counts[pack] = (counts[pack] || 0) + 1;
            }
        }
        const entry = Object.entries(counts).find(([, count]) => count >= 3);
        return entry ? { pack: entry[0], count: entry[1] } : null;
    }

    function getEquipRecTier(attrType, eqTerms, eqInfo) {
        if (!eqTerms || eqTerms.length === 0) return 0;
        const direct = eqTerms.find(([k]) => k === attrType);
        if (direct) return direct[1];
        const nonDefAttrs = (eqInfo?.displayAttr || []).filter(
            (a) => a.attrType.toLowerCase() !== "def",
        );
        if (nonDefAttrs[0]?.attrType === attrType) {
            const m = eqTerms.find(([k]) => k === "Main");
            if (m) return m[1];
        }
        if (nonDefAttrs[1]?.attrType === attrType) {
            const s = eqTerms.find(([k]) => k === "Sub");
            if (s) return s[1];
        }
        return 0;
    }

    function handleKeydown(e) {
        if (e.key === "Shift") shiftPressed = true;
        if (e.key === "Escape") {
            selectedArtId = null;
            showStatsTable = false;
        }
    }

    function handleKeyup(e) {
        if (e.key === "Shift") shiftPressed = false;
    }

    function handleInput(e) {
        let val = parseInt(e.target.value);

        if (shiftPressed) {
            val = Math.round(val / 10) * 10;
            if (val < 1) val = 1;
            if (val > maxLevel) val = maxLevel;
        }

        level = val;
    }

    let showStatsTable = false;
    let selectedArtId = null;

    async function copyStatsTable() {
        const headers = [
            $t("stats.level"),
            "HP",
            "ATK",
            "STR",
            "AGI",
            "INT",
            "WILL",
        ];
        const rows = Array.from({ length: 90 }, (_, idx) => {
            const i = idx + 1;
            return [
                i,
                calculateStat(charStats.hp, i),
                calculateStat(charStats.atk, i),
                calculateStat(charStats.attributes.str, i),
                calculateStat(charStats.attributes.agi, i),
                calculateStat(charStats.attributes.int, i),
                calculateStat(charStats.attributes.will, i),
            ];
        });
        if (await copyTableToClipboard(headers, rows)) {
            isTableCopied = true;
            setTimeout(() => {
                isTableCopied = false;
            }, 2000);
        }
    }
    $: currentIndex = effectiveMenuItems.findIndex((item) => item.id === activeTab);
    $: prevTab = currentIndex > 0 ? effectiveMenuItems[currentIndex - 1] : null;
    $: nextTab =
        currentIndex < effectiveMenuItems.length - 1
            ? effectiveMenuItems[currentIndex + 1]
            : null;
    function switchTab(tabId, scroll = false) {
        activeTab = tabId;
        if (!browser) return;

        const nextUrl = new URL(window.location.href);
        if (tabId === "about") {
            nextUrl.searchParams.delete("tab");
        } else {
            nextUrl.searchParams.set("tab", tabId);
        }
        if (nextUrl.toString() !== window.location.href) {
            goto(nextUrl.pathname + nextUrl.search + nextUrl.hash, {
                replaceState: true,
                noScroll: true,
                keepFocus: true,
            });
        }

        if (scroll) {
            const target = document.getElementById("tab-content");
            if (target) {
                target.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        } else if (window.innerWidth >= 768 && window.scrollY > 0) {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    }

    let sidebarEl;
    let stickyTop = 32;
    let lastScrollY = 0;
    let sidebarTopStyle = "";

    function updateSmartSticky() {
        if (!browser || !sidebarEl || window.innerWidth < 1536) {
            sidebarTopStyle = "";
            stickyTop = 32;
            lastScrollY = browser ? window.scrollY : 0;
            return;
        }
        const currentY = window.scrollY;
        const delta = currentY - lastScrollY;
        lastScrollY = currentY;

        const maxTop = 32;
        const sidebarHeight = sidebarEl.offsetHeight;
        const viewportHeight = window.innerHeight;
        if (sidebarHeight + maxTop * 2 <= viewportHeight) {
            stickyTop = maxTop;
        } else {
            const minTop = viewportHeight - sidebarHeight - maxTop;
            stickyTop = Math.min(maxTop, Math.max(minTop, stickyTop - delta));
        }
        sidebarTopStyle = `top: ${stickyTop}px;`;
    }

    onMount(() => {
        lastScrollY = window.scrollY;
        updateSmartSticky();
        window.addEventListener("scroll", updateSmartSticky, { passive: true });
        window.addEventListener("resize", updateSmartSticky, { passive: true });
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateSmartSticky) : null;
        if (ro && sidebarEl) ro.observe(sidebarEl);
        return () => {
            window.removeEventListener("scroll", updateSmartSticky);
            window.removeEventListener("resize", updateSmartSticky);
            ro?.disconnect();
        };
    });

    $: operatorName =
        $t(`characters.${id}`) !== `characters.${id}`
            ? $t(`characters.${id}`)
            : char.name || id;
    $: pageTitle = operatorName
        ? `${operatorName} - ${$t("pages.operators")} - Goyfield`
        : `${$t("pages.operators")} - Goyfield`;
    $: baseDesc = $t("seo.descriptions.operatorDetail", {
        name: operatorName || id,
    });
    $: metaDetails = [
        char?.rarity ? `${char.rarity}★` : "",
        char?.element,
        char?.class,
        char?.weapon ? `(${char.weapon})` : ""
    ].filter(Boolean).join(" ");
    $: pageDescription = metaDetails ? `${metaDetails}. ${baseDesc}` : baseDesc;
    $: imageUrl = `${$page.url.origin}${getImagePath(char.id || id, "operator-icon")}`;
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

<svelte:window on:keydown={handleKeydown} on:keyup={handleKeyup} />

{#if !char.id}
    <NotFound />
{:else}
    <div class="min-h-screen relative flex flex-col md:px-8">
        <div
            class="fixed top-0 left-0 w-[100svw] h-[100svh] flex items-center justify-center pointer-events-none z-0 transition-opacity duration-500 will-change-transform {activeTab ===
            'about'
                ? 'opacity-100'
                : 'opacity-60'}"
            style="transform: translateZ(0);"
        >
            <div
                class="h-[110%] max-w-none object-cover opacity-100 mask-image-gradient"
            >
                <Image id={char.id} variant="operator-splash" size="100%" />
            </div>
            <div
                class="absolute inset-0 bg-gradient-to-r dark:from-[#5E5E5E] from-[#F9F9F9] via-[#F9F9F9]/80 to-transparent lg:via-[#F9F9F9]/40 z-10 opacity-20"
            ></div>
        </div>

        <div
            class="relative z-20 w-full max-w-[1600px] mx-auto flex flex-col 2xl:flex-row justify-between gap-8 h-full"
        >
            <div
                bind:this={sidebarEl}
                style={sidebarTopStyle}
                class="flex flex-col gap-2 2xl:sticky 2xl:top-8 2xl:self-start z-30 w-full 2xl:w-[380px] shrink-0"
            >
                <div class="flex flex-col gap-1">
                    <div>
                        <Button
                            variant="roundSmall"
                            color="white"
                            onClick={() => history.back()}
                        >
                            <Icon name="arrowLeft" class="w-5 h-5" />
                        </Button>
                    </div>

                    <div
                        class="flex items-start md:items-center flex-wrap gap-3 w-full max-w-full min-h-[36px]"
                    >
                        <h1
                            class="font-sdk text-4xl md:text-5xl font-bold text-[#21272C] dark:text-[#FDFDFD] leading-tight shrink drop-shadow-sm break-words transition-opacity duration-200"
                        >
                            {$t(`characters.${id}`) || char.name}
                        </h1>

                        {#if isForesight}
                            <div
                                class="px-2 py-0.5 self-center rounded text-[11px] font-bold bg-[#00E5FF]/20 text-[#00B8D4] dark:text-[#00E5FF] border border-[#00E5FF]/40 leading-none shrink-0"
                            >
                                {$t("systemNames.foresight")}
                            </div>
                        {:else}
                            <div
                                class="flex items-center shrink-0 relative mt-1 md:mt-0"
                            >
                                {#if !isEditingPot}
                                    <div
                                        class="flex items-center gap-3 transition-opacity"
                                    >
                                        {#if isOwned}
                                            <div
                                                class="bg-gradient-to-br from-[#F9B90C] to-[#E3A000] text-white text-[13px] font-black px-2 py-0.5 rounded shadow-sm border border-white/20 leading-none"
                                            >
                                                P{currentPot}
                                            </div>
                                        {/if}

                                        <Tooltip
                                            text={$t("stats.editPotential") ||
                                                "Edit Potential"}
                                        >
                                            <button
                                                on:click={startEditing}
                                                class="w-7 h-7 flex items-center justify-center rounded-lg bg-gray-100 dark:bg-[#383838] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#444] hover:bg-gray-200 dark:hover:bg-[#444] transition-all"
                                            >
                                                <Icon
                                                    name="pen"
                                                    class="w-3.5 h-3.5 opacity-80"
                                                />
                                            </button>
                                        </Tooltip>
                                    </div>
                                {:else}
                                    <div
                                        class="flex items-center gap-1 bg-white dark:bg-[#383838] border border-gray-200 dark:border-[#444] p-1.5 rounded-lg shadow-sm animate-fadeIn"
                                    >
                                        {#if rawSavedPot !== undefined}
                                            <Tooltip
                                                text={$t("stats.reset") || "Reset"}
                                            >
                                                <button
                                                    on:click={resetPot}
                                                    class="w-8 h-8 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 flex items-center justify-center transition-colors"
                                                >
                                                    <Icon
                                                        name="refresh"
                                                        class="w-4 h-4"
                                                    />
                                                </button>
                                            </Tooltip>
                                            <div
                                                class="w-[1px] h-6 bg-gray-300 dark:bg-gray-600 mx-1"
                                            ></div>
                                        {/if}

                                        <button
                                            on:click={() => changeDraft(-1)}
                                            class="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 dark:bg-[#444] dark:hover:bg-[#555] flex items-center justify-center transition-colors disabled:opacity-50 text-gray-700 dark:text-gray-300"
                                            disabled={draftPot ===
                                                (isAlwaysOwned ? 0 : -1)}
                                        >
                                            <span
                                                class="font-bold text-lg leading-none"
                                                >-</span
                                            >
                                        </button>

                                        <span
                                            class="font-nums font-bold px-2 text-center text-[#21272C] dark:text-white uppercase tracking-wider"
                                        >
                                            {draftPot === -1 ? "" : `P${draftPot}`}
                                        </span>

                                        <button
                                            on:click={() => changeDraft(1)}
                                            class="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 dark:bg-[#444] dark:hover:bg-[#555] flex items-center justify-center transition-colors disabled:opacity-50 text-gray-700 dark:text-gray-300"
                                            disabled={draftPot >= 9999}
                                        >
                                            <span
                                                class="font-bold text-lg leading-none"
                                                >+</span
                                            >
                                        </button>

                                        <div
                                            class="w-[1px] h-6 bg-gray-300 dark:bg-gray-600 mx-1"
                                        ></div>

                                        <Tooltip
                                            text={$t("settings.account.cancel") ||
                                                "Cancel"}
                                        >
                                            <button
                                                on:click={cancelEdit}
                                                class="w-8 h-8 rounded text-gray-500 hover:bg-gray-200 dark:hover:bg-[#444] flex items-center justify-center transition-colors"
                                            >
                                                <Icon
                                                    name="close"
                                                    class="w-4 h-4"
                                                />
                                            </button>
                                        </Tooltip>

                                        <Tooltip
                                            text={$t("settings.account.save") ||
                                                "Save"}
                                        >
                                            <button
                                                on:click={savePot}
                                                class="w-8 h-8 ml-1 rounded bg-[#FFC107] hover:bg-[#F9B90C] text-black flex items-center justify-center transition-colors"
                                            >
                                                <Icon name="save" class="w-4 h-4" />
                                            </button>
                                        </Tooltip>
                                    </div>
                                {/if}
                            </div>
                        {/if}
                    </div>

                    <div
                        class="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 mt-1.5"
                    >
                        <div class="flex items-center gap-4">
                            <Tooltip text={$t(`classes.${char.class}`)}>
                                <div
                                    class="w-10 h-10 rounded flex items-center justify-center shadow-sm"
                                >
                                    <Icon
                                        name={char.class}
                                        class="w-10 h-10 text-white rounded-md"
                                    />
                                </div>
                            </Tooltip>

                            <div
                                class="w-[1px] h-8 bg-gray-300 dark:bg-gray-500"
                            ></div>

                            <Tooltip text={$t(`elements.${char.element}`)}>
                                <div
                                    class="w-10 h-10 rounded flex items-center justify-center shadow-sm"
                                >
                                    <Icon
                                        name={char.element}
                                        class="w-10 h-10 text-white rounded-md"
                                    />
                                </div>
                            </Tooltip>
                        </div>

                        <div
                            class="hidden md:block w-[1px] h-8 bg-gray-300 dark:bg-gray-500"
                        ></div>

                        <div class="flex items-center gap-0">
                            {#each Array(char.rarity || 1) as _}
                                <Icon
                                    name="star"
                                    class="w-9 h-9"
                                    style="color: {rarityColor};"
                                />
                            {/each}
                        </div>
                    </div>

                    <div class="flex flex-wrap gap-1.5 mt-1.5 items-center">
                        {#if char.weapon}
                            <div
                                class="flex items-center gap-2 px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold tracking-wide text-gray-500 shadow-sm"
                                title={$t(`weapons.${char.weapon}`)}
                            >
                                <Icon
                                    name={char.weapon}
                                    class="w-4 h-4 text-gray-700"
                                />
                                <span
                                    >{$t(`weapons.${char.weapon}`) ||
                                        char.weapon}</span
                                >
                            </div>
                        {/if}

                        {#if baseInfoLocale.tags && baseInfoLocale.tags.length > 0}
                            {#each baseInfoLocale.tags as tag}
                                <div
                                    class="px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold tracking-wide text-gray-500 shadow-sm"
                                >
                                    {tag}
                                </div>
                            {/each}
                        {:else if char.tags}
                            {#each char.tags as tag}
                                <div
                                    class="px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold tracking-wide text-gray-500 shadow-sm"
                                >
                                    {$t(`tags.${tag}`) || tag}
                                </div>
                            {/each}
                        {/if}
                    </div>

                    {#if !isForesight}
                        <div class="flex flex-col items-start gap-1.5 mt-1 w-fit">
                            {#each [{ label: "bio.faction", localizedVal: baseInfoLocale.blocTag, rawVal: char.faction }, { label: "bio.race", localizedVal: baseInfoLocale.raceTag, rawVal: char.race }, { label: "bio.birth", type: "date", localizedVal: null, rawVal: char.birthDate }] as item}
                                <div
                                    class="flex items-stretch min-h-[32px] rounded-lg overflow-hidden shadow-sm text-sm"
                                >
                                    <div
                                        class="bg-[#333] text-white px-4 flex items-center justify-center font-bold whitespace-nowrap min-w-[120px]"
                                    >
                                        {$t(item.label) || item.label}
                                    </div>

                                    <div
                                        class="bg-[#E5E5E5] text-[#333] px-4 py-1.5 flex items-center font-medium leading-tight"
                                    >
                                        {#if item.localizedVal}
                                            {item.localizedVal}
                                        {:else if item.type === "date" && formatBirthDate(item.rawVal, $currentLocale)}
                                            {formatBirthDate(
                                                item.rawVal,
                                                $currentLocale,
                                            )}
                                        {:else}
                                            {$t(
                                                `bioValues.${item.rawVal || "Unknown"}`,
                                            ) ||
                                                item.rawVal ||
                                                "-"}
                                        {/if}
                                    </div>
                                </div>
                            {/each}

                            {#if charDetails?.cv && Object.keys(charDetails.cv).length > 0}
                                <div
                                    class="flex items-stretch min-h-[32px] rounded-lg overflow-hidden shadow-sm text-sm"
                                >
                                    <div
                                        class="bg-[#333] text-white px-2 flex items-center justify-center font-bold whitespace-nowrap min-w-[100px]"
                                    >
                                        {$t("stats.voiceOver")}
                                    </div>

                                    <div
                                        class="bg-[#E5E5E5] text-[#333] px-3 py-1.5 flex flex-col justify-center gap-0.5 font-medium text-sm"
                                    >
                                        {#each Object.entries(charDetails.cv) as [langKey, name]}
                                            {#if name}
                                                <div
                                                    class="leading-tight whitespace-nowrap"
                                                >
                                                    <strong
                                                        class="uppercase text-gray-700"
                                                        >{langKey}:</strong
                                                    >
                                                    {name}
                                                </div>
                                            {/if}
                                        {/each}
                                    </div>
                                </div>
                            {/if}
                        </div>
                    {/if}
                </div>

                <div
                    class="flex flex-col gap-1.5 w-full md:max-w-[240px] max-w-[550px]"
                >
                    {#each effectiveMenuItems as item}
                        <Button
                            variant="menuButton"
                            active={activeTab === item.id}
                            onClick={() => switchTab(item.id)}
                            className="transition-all duration-300 {activeTab !==
                            item.id
                                ? 'opacity-70 hover:opacity-100'
                                : 'scale-105'}"
                        >
                            {$t(item.label) || item.id}
                        </Button>
                    {/each}
                </div>
            </div>

            <div
                id="tab-content"
                class="relative z-10 w-full flex-1 2xl:max-w-[1300px] 2xl:ml-auto grid items-start min-w-0 scroll-mt-5 2xl:min-h-[calc(100vh-4rem)]"
            >
                {#key activeTab}
                    <div
                        in:fly={{ y: 15, duration: 100 }}
                        class="col-start-1 row-start-1 flex flex-col gap-1 min-w-0 w-full {activeTab ===
                        'about'
                            ? '2xl:max-w-[400px] 2xl:ml-auto'
                            : isForesight && activeTab === 'artwork'
                            ? 'md:max-w-[640px] md:ml-auto'
                            : ''}"
                    >
                        {#if activeTab === "about"}
                            <div class="flex flex-wrap gap-3 items-start">
                                {#if !isForesight}
                                <div
                                    class="w-full sm:flex-1 min-w-0 sm:min-w-[350px] max-w-[550px] bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 dark:border-[#444444] p-6 rounded-2xl shadow-xl border border-white/50 flex flex-col gap-5"
                                >
                                    <div class="flex flex-col gap-2">
                                        <div class="flex items-center justify-between">
                                            <div class="flex items-baseline gap-1">
                                                <span
                                                    class="text-6xl font-sdk font-bold dark:text-[#FDFDFD] text-[#21272C] leading-none"
                                                >
                                                    {level}
                                                </span>
                                                <span
                                                    class="text-xl font-bold text-gray-400 dark:text-[#B7B6B3] uppercase"
                                                    >Lv.</span
                                                >
                                            </div>
                                            <AscensionIcon
                                                ascension={currentAscension}
                                                size={60}
                                                className="text-[#FDFDFD]"
                                            />
                                        </div>

                                        <div
                                            class="w-full relative h-6 flex items-center"
                                        >
                                            <input
                                                type="range"
                                                min="1"
                                                max={maxLevel}
                                                step="1"
                                                value={level}
                                                on:input={handleInput}
                                                class="touch-none w-full h-2 bg-gray-200 dark:bg-[#2C2C2C] rounded-lg appearance-none cursor-pointer accent-[#F9B90C] outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div
                                        class="bg-[#333] rounded h-[36px] flex dark:bg-[#424242] items-center justify-between px-4 text-white shadow-sm"
                                    >
                                        <span class="font-bold text-sm">
                                            {$t("stats.attributes") ||
                                                "Attributes"}
                                        </span>

                                        <button
                                            on:click={() =>
                                                (showStatsTable = true)}
                                            class="flex items-center gap-2 text-sm font-normal text-gray-300 hover:text-white transition-colors"
                                        >
                                            <div
                                                class="w-[1px] h-4 bg-gray-500 mx-1"
                                            ></div>
                                            <span
                                                class="flex gap-0.5 items-center"
                                                ><Icon
                                                    name="table"
                                                    class="w-4 h-4"
                                                />
                                                {$t("stats.table") ||
                                                    "Table"}</span
                                            >
                                        </button>
                                    </div>

                                    <div class="flex flex-col gap-3 px-1">
                                        {#each ["str", "agi", "int", "will"] as attr}
                                            {@const styles = getAttrStyles(
                                                attr,
                                                charStats.mainAttribute,
                                                charStats.secondaryAttribute,
                                            )}
                                            {@const isMain =
                                                attr ===
                                                charStats.mainAttribute}

                                            <div
                                                class="flex items-center justify-between h-[40px]"
                                            >
                                                <div
                                                    class="flex items-center gap-3"
                                                >
                                                    <Tooltip
                                                        text={$t(
                                                            isMain
                                                                ? "stats.mainAttr"
                                                                : attr ===
                                                                    charStats.secondaryAttribute
                                                                  ? "stats.secAttr"
                                                                  : "",
                                                        )}
                                                    >
                                                        <div
                                                            class="w-10 h-10 rounded flex items-center justify-center {styles.bg}"
                                                        >
                                                            <Icon
                                                                name={attr}
                                                                class="w-6 h-6 {styles.icon}"
                                                            />
                                                        </div>
                                                    </Tooltip>
                                                    <span
                                                        class="text-lg font-bold text-[#21272C] dark:text-[#E4E4E4]"
                                                    >
                                                        {$t(`stats.${attr}`) ||
                                                            attr}
                                                    </span>
                                                </div>
                                                <span
                                                    class="text-2xl font-sdk font-bold text-[#21272C] dark:text-[#E4E4E4]"
                                                >
                                                    {calculateStat(
                                                        charStats.attributes[
                                                            attr
                                                        ],
                                                        level,
                                                    )}
                                                </span>
                                            </div>
                                        {/each}

                                        <div
                                            class="flex items-center justify-between h-[40px]"
                                        >
                                            <div
                                                class="flex items-center gap-3"
                                            >
                                                <div
                                                    class="w-10 h-10 rounded bg-[#8F8F8F] flex items-center justify-center"
                                                >
                                                    <Icon
                                                        name="hp"
                                                        class="w-6 h-6 text-white"
                                                    />
                                                </div>
                                                <span
                                                    class="text-lg font-bold text-[#21272C] dark:text-[#E4E4E4]"
                                                    >{$t("stats.baseHp") ||
                                                        "Base HP"}</span
                                                >
                                            </div>
                                            <span
                                                class="text-2xl font-sdk font-bold text-[#21272C] dark:text-[#E4E4E4]"
                                            >
                                                {calculateStat(
                                                    charStats.hp,
                                                    level,
                                                )}
                                            </span>
                                        </div>

                                        <div
                                            class="flex items-center justify-between h-[40px]"
                                        >
                                            <div
                                                class="flex items-center gap-3"
                                            >
                                                <div
                                                    class="w-10 h-10 rounded bg-[#8F8F8F] flex items-center justify-center"
                                                >
                                                    <Icon
                                                        name="atk"
                                                        class="w-6 h-6 text-white"
                                                    />
                                                </div>
                                                <span
                                                    class="text-lg font-bold text-[#21272C] dark:text-[#E4E4E4]"
                                                    >{$t("stats.baseAtk") ||
                                                        "Base ATK"}</span
                                                >
                                            </div>
                                            <span
                                                class="text-2xl font-sdk font-bold text-[#21272C] dark:text-[#E4E4E4]"
                                            >
                                                {calculateStat(
                                                    charStats.atk,
                                                    level,
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                {/if}

                                <div
                                    class="w-full sm:flex-1 min-w-0 sm:min-w-[350px] max-w-[550px] bg-white/90 backdrop-blur-md p-6 dark:bg-[#383838]/90 dark:border-[#444444] rounded-2xl shadow-xl border border-white/50 flex flex-col gap-4"
                                >
                                    <div
                                        class="flex flex-col md:flex-row md:items-center justify-between border-b border-gray-100 pb-3 dark:border-[#444444] gap-1"
                                    >
                                        <div class="flex items-center gap-2">
                                            <span
                                                class="font-bold text-[#21272C] text-lg dark:text-[#FDFDFD] mr-2"
                                            >
                                                {$t("stats.materials") ||
                                                    "Materials"}
                                            </span>
                                        </div>

                                        {#if !isForesight}
                                        <div
                                            class="flex items-center gap-2 flex-wrap"
                                        >
                                            <label
                                                class="flex items-center gap-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-[#B7B6B3] cursor-pointer select-none hover:text-black dark:hover:text-white transition-colors"
                                            >
                                                <input
                                                    type="checkbox"
                                                    bind:checked={showAscension}
                                                    class="accent-[#F9B90C] w-3.5 h-3.5 md:w-4 md:h-4 cursor-pointer rounded"
                                                />
                                                {$t("stats.ascension") ||
                                                    "Ascension"}
                                            </label>
                                            <label
                                                class="flex items-center gap-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-[#B7B6B3] cursor-pointer select-none hover:text-black dark:hover:text-white transition-colors"
                                            >
                                                <input
                                                    type="checkbox"
                                                    bind:checked={isCumulative}
                                                    class="accent-[#F9B90C] w-3.5 h-3.5 md:w-4 md:h-4 cursor-pointer rounded"
                                                />
                                                {$t("stats.cumulative") ||
                                                    "Cumulative"}
                                            </label>
                                        </div>
                                        {/if}
                                    </div>

                                    <div
                                        class="flex flex-wrap justify-center gap-2 pt-1"
                                    >
                                        {#if isForesight}
                                            {#if sortedForesightMaterials.length > 0}
                                                {#each sortedForesightMaterials as matId (matId)}
                                                    <ItemCard
                                                        item={{ id: matId }}
                                                        hideAmount={true}
                                                    />
                                                {/each}
                                            {:else}
                                                <div
                                                    class="w-full text-center text-gray-400 text-sm py-4 italic"
                                                >
                                                    {$t("systemNames.noMaterialsNeeded")}
                                                </div>
                                            {/if}
                                        {:else}
                                            {#if neededMaterials.length > 0}
                                                {#each neededMaterials as mat (mat.id)}
                                                    <ItemCard
                                                        item={mat}
                                                        amount={mat.amount}
                                                    />
                                                {/each}
                                            {:else}
                                                <div
                                                    class="w-full text-center text-gray-400 text-sm py-4 italic"
                                                >
                                                    {level === 1
                                                        ? $t(
                                                              "systemNames.noMaterialsNeeded",
                                                          )
                                                        : $t("stats.maxed")}
                                                </div>
                                            {/if}
                                        {/if}
                                    </div>
                                </div>
                            </div>
                        {:else if activeTab === "skills"}
                            <div
                                class="flex flex-col gap-3 animate-fadeIn w-full"
                            >
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] mb-1 font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.combatSkills") || "Combat Skills"}
                                </h2>

                                <div
                                    class="[container-type:inline-size] flex flex-wrap items-start gap-3 w-full justify-start 2xl:justify-end"
                                >
                                    {#each skillKeys as key}
                                        {#if skillsValuesData[key]}
                                            <SkillCard
                                                charId={id}
                                                skillKey={key}
                                                element={char.element}
                                                skillData={skillsLocale[key] ||
                                                    {}}
                                                skillValues={skillsValuesData[
                                                    key
                                                ]}
                                                blackboard={charDetails.blackboard}
                                                weaponType={char.weapon}
                                                materialsData={getSkillMaterials(
                                                    charMaterials,
                                                    key,
                                                )}
                                                charLevel={level}
                                                {charDetails}
                                            />
                                        {/if}
                                    {/each}
                                </div>
                            </div>
                        {:else if activeTab === "talents"}
                            <div class="flex flex-col gap-3 animate-fadeIn">
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.talents") || "Talents"}
                                </h2>

                                {#if skillsLocale?.talent1 || charMaterials?.talent1 || skillsLocale?.talent2 || charMaterials?.talent2}
                                    <section>
                                        <div
                                            class="[container-type:inline-size] flex flex-wrap items-start gap-3 w-full justify-start 2xl:justify-end"
                                        >
                                            {#if skillsLocale?.talent1 || charMaterials?.talent1}
                                                <TalentCard
                                                    charId={id}
                                                    type="talent"
                                                    dataKey="talent1"
                                                    materials={charMaterials?.talent1}
                                                    indicatorType={charDetails?.indicatorType}
                                                    localizedData={skillsLocale?.talent1}
                                                    blackboard={charDetails?.blackboard}
                                                />
                                            {/if}

                                            {#if skillsLocale?.talent2 || charMaterials?.talent2}
                                                <TalentCard
                                                    charId={id}
                                                    type="talent"
                                                    dataKey="talent2"
                                                    materials={charMaterials?.talent2}
                                                    localizedData={skillsLocale?.talent2}
                                                    indicatorType={charDetails?.indicatorType}
                                                    blackboard={charDetails?.blackboard}
                                                />
                                            {/if}
                                        </div>
                                    </section>
                                {/if}

                                {#if charDetails?.facSkills}
                                    {@const fac1Keys = Object.keys(
                                        charDetails.facSkills,
                                    )
                                        .filter((k) =>
                                            k.startsWith("facSkill1_"),
                                        )
                                        .sort()}
                                    {@const fac2Keys = Object.keys(
                                        charDetails.facSkills,
                                    )
                                        .filter((k) =>
                                            k.startsWith("facSkill2_"),
                                        )
                                        .sort()}

                                    {@const fac1 =
                                        charDetails.facSkills[fac1Keys[0]]}
                                    {@const fac2 =
                                        charDetails.facSkills[fac2Keys[0]]}

                                    {@const hasBase1 =
                                        skillsLocale?.baseSkill1 ||
                                        charMaterials?.baseSkill1}
                                    {@const hasBase2 =
                                        skillsLocale?.baseSkill2 ||
                                        charMaterials?.baseSkill2}

                                    {#if (fac1 && hasBase1) || (fac2 && hasBase2)}
                                        <section>
                                            <div
                                                class="[container-type:inline-size] flex flex-wrap items-start gap-3 w-full justify-start 2xl:justify-end"
                                            >
                                                {#if fac1 && hasBase1}
                                                    <TalentCard
                                                        charId={id}
                                                        type="base"
                                                        index={0}
                                                        dataKey="baseSkill1"
                                                        materials={charMaterials?.baseSkill1}
                                                        localizedData={skillsLocale?.baseSkill1}
                                                        facSkillImage={fac1.name}
                                                        blackboard={charDetails?.blackboard}
                                                        postfixes={fac1Keys
                                                            .map(
                                                                (k) =>
                                                                    charDetails
                                                                        .facSkills[
                                                                        k
                                                                    ]
                                                                        ?.skillNamePostfix,
                                                            )
                                                            .filter(
                                                                Boolean,
                                                            )}
                                                    />
                                                {/if}

                                                {#if fac2 && hasBase2}
                                                    <TalentCard
                                                        charId={id}
                                                        type="base"
                                                        index={1}
                                                        dataKey="baseSkill2"
                                                        materials={charMaterials?.baseSkill2}
                                                        localizedData={skillsLocale?.baseSkill2}
                                                        facSkillImage={fac2.name}
                                                        blackboard={charDetails?.blackboard}
                                                        postfixes={fac2Keys
                                                            .map(
                                                                (k) =>
                                                                    charDetails
                                                                        .facSkills[
                                                                        k
                                                                    ]
                                                                        ?.skillNamePostfix,
                                                            )
                                                            .filter(
                                                                Boolean,
                                                            )}
                                                    />
                                                {/if}
                                            </div>
                                        </section>
                                    {/if}

                                    {#if skillsLocale?.indicator || charMaterials?.indicator}
                                        <section>
                                            <div
                                                class="[container-type:inline-size] flex flex-wrap items-start gap-3 w-full justify-start 2xl:justify-end"
                                            >
                                                <TalentCard
                                                    charId={id}
                                                    type="indicator"
                                                    dataKey="indicator"
                                                    maxLevels={4}
                                                    materials={charMaterials?.indicator}
                                                    indicatorType={charDetails?.indicatorType}
                                                    localizedData={skillsLocale?.indicator}
                                                />
                                            </div>
                                        </section>
                                    {/if}
                                {/if}
                            </div>
                        {:else if activeTab === "files"}
                            <div
                                class="flex flex-col gap-3 animate-fadeIn w-full"
                            >
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.files")}
                                </h2>

                                {#if hasTags || hasFiles}
                                    {#each expertTags as [tagKey, tagData], index}
                                        <div
                                            class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-6 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex flex-col gap-3"
                                        >
                                            <div
                                                class="flex items-center justify-between gap-3 border-b border-gray-100 dark:border-[#444444] pb-1.5 flex-wrap"
                                            >
                                                <h3
                                                    class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4]"
                                                >
                                                    {$t("stats.profile")}: {index +
                                                        1}
                                                </h3>
                                                {#if tagData?.name}
                                                    <span
                                                        class="px-3 py-0.5 bg-gray-100 dark:bg-[#444] rounded-full text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-[#555]"
                                                    >
                                                        {tagData.name}
                                                    </span>
                                                {/if}
                                            </div>
                                            {#if tagData?.description}
                                                <div
                                                    class="text-gray-700 dark:text-[#E4E4E4] whitespace-pre-wrap text-sm leading-relaxed font-medium"
                                                    use:hyperlinkAction
                                                >
                                                    {@html parseRichText(
                                                        tagData.description,
                                                    )}
                                                </div>
                                            {/if}
                                        </div>
                                    {/each}

                                    {#each hobbyTags as [tagKey, tagData], index}
                                        <div
                                            class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-6 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex flex-col gap-3"
                                        >
                                            <div
                                                class="flex items-center justify-between gap-3 border-b border-gray-100 dark:border-[#444444] pb-1.5 flex-wrap"
                                            >
                                                <h3
                                                    class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4]"
                                                >
                                                    {$t("stats.hobbies")}: {index +
                                                        1}
                                                </h3>
                                                {#if tagData?.name}
                                                    <span
                                                        class="px-3 py-0.5 bg-gray-100 dark:bg-[#444] rounded-full text-xs font-semibold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-[#555]"
                                                    >
                                                        {tagData.name}
                                                    </span>
                                                {/if}
                                            </div>
                                            {#if tagData?.description}
                                                <div
                                                    class="text-gray-700 dark:text-[#E4E4E4] whitespace-pre-wrap text-sm leading-relaxed font-medium"
                                                    use:hyperlinkAction
                                                >
                                                    {@html parseRichText(
                                                        tagData.description,
                                                    )}
                                                </div>
                                            {/if}
                                        </div>
                                    {/each}

                                    {#if skillsLocale?.files}
                                        {#each Object.entries(skillsLocale.files) as [fileKey, fileContent]}
                                            <div
                                                class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-6 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex flex-col gap-3"
                                            >
                                                <h3
                                                    class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4] border-b border-gray-100 dark:border-[#444444] pb-1"
                                                >
                                                    {formatFileTitle(fileKey)}
                                                </h3>
                                                <div
                                                    class="text-gray-700 dark:text-[#E4E4E4] whitespace-pre-wrap text-sm leading-relaxed font-medium"
                                                    use:hyperlinkAction
                                                >
                                                    {@html parseRichText(
                                                        fileContent,
                                                    )}
                                                </div>
                                            </div>
                                        {/each}
                                    {/if}
                                {:else}
                                    <div
                                        class="text-gray-500 text-center italic mt-10"
                                    >
                                        {$t("global.noData")}
                                    </div>
                                {/if}
                            </div>
                        {:else if activeTab === "potentials"}
                            <div
                                class="flex flex-col gap-3 animate-fadeIn w-full potentials-wrapper"
                            >
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.potentials")}
                                </h2>

                                {#if charLocale?.potentials}
                                    <div class="flex flex-col gap-3">
                                        {#each Object.entries(charLocale.potentials) as [potKey, potData]}
                                            {@const bbData =
                                                charDetails.blackboard?.[
                                                    potKey
                                                ]}
                                            <div
                                                class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-5 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex gap-4 items-start transition-transform"
                                            >
                                                <div
                                                    class="relative flex items-center justify-center shrink-0 w-14 h-14 mt-0.5"
                                                >
                                                    <div
                                                        class="absolute -inset-6 rounded-full dark:hidden pointer-events-none"
                                                        style="background: radial-gradient(circle, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.1) 25%, rgba(0,0,0,0) 50%);"
                                                    ></div>
                                                    <PotentialIcon
                                                        pot={parseInt(
                                                            potKey.replace(
                                                                "potential",
                                                                "",
                                                            ),
                                                        )}
                                                        size={48}
                                                        showNumber={true}
                                                    />
                                                </div>

                                                <div
                                                    class="flex flex-col gap-1 w-full"
                                                >
                                                    <h3
                                                        class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4] dark:border-[#444444] border-b border-gray-100 pb-1.5"
                                                    >
                                                        {potData.name}
                                                    </h3>
                                                    <div
                                                        class="text-gray-700 text-sm dark:text-[#E4E4E4] leading-relaxed font-medium mt-1"
                                                        use:hyperlinkAction
                                                    >
                                                        {@html parseRichText(
                                                            interpolateBlackboard(
                                                                potData.description,
                                                                bbData,
                                                            ),
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        {/each}
                                    </div>
                                {:else}
                                    <div
                                        class="text-gray-500 text-center italic mt-10"
                                    >
                                        {$t("global.noData") || "No Data"}
                                    </div>
                                {/if}
                            </div>
                        {:else if activeTab === "guides"}
                            <div
                                class="flex flex-col gap-3 animate-fadeIn w-full"
                            >
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.guides")}
                                </h2>

                                <div class="flex flex-col gap-3 w-full">
                                    {#if charGuide}
                                        {#if charGuide.weapons?.length > 0}
                                            <div
                                                class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-6 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex flex-col gap-4"
                                            >
                                                <h3
                                                    class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4] border-b border-gray-100 dark:border-[#444444] pb-2"
                                                >
                                                    {$t("menu.matchingWeapon")}
                                                </h3>
                                                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    {#each charGuide.weapons as plan, idx}
                                                        {@const weaponObj = weapons[plan.id]}
                                                        {@const isMatchSkill = skillWeapons.some((w) => w.id === plan.id)}
                                                        {@const isMatchAttr = attrWeapons.some((w) => w.id === plan.id)}
                                                        <div class="flex flex-col gap-3 p-3.5 rounded-xl bg-gray-150/80 dark:bg-[#2B2B2B]/80 border border-gray-200/80 dark:border-[#444444]">
                                                            <div class="flex items-center justify-between gap-2 text-xs font-bold text-gray-500 dark:text-gray-400">
                                                                <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                                                                    <span class="shrink-0">{$t("guides.plan")} {idx + 1}</span>
                                                                    {#if isMatchSkill}
                                                                        <span class="px-2 py-0.5 rounded-full bg-gray-200/80 dark:bg-[#383838] border border-gray-300/70 dark:border-[#555] text-gray-700 dark:text-gray-300 text-[10px] font-semibold">
                                                                            {$t("stats.matchingSkills")}
                                                                        </span>
                                                                    {/if}
                                                                    {#if isMatchAttr}
                                                                        <span class="px-2 py-0.5 rounded-full bg-gray-200/80 dark:bg-[#383838] border border-gray-300/70 dark:border-[#555] text-gray-700 dark:text-gray-300 text-[10px] font-semibold">
                                                                            {$t("stats.matchingStats")}
                                                                        </span>
                                                                    {/if}
                                                                </div>
                                                                <span class="text-[#21272C] dark:text-[#E7FF66] font-nums shrink-0">Lv. {plan.lvl}</span>
                                                            </div>
                                                            {#if weaponObj}
                                                                <div class="flex justify-center">
                                                                    <WeaponCard weapon={{ id: plan.id, ...weaponObj }} />
                                                                </div>
                                                            {/if}
                                                            {#if plan.terms?.length > 0}
                                                                <div class="flex flex-col gap-1.5">
                                                                    <div class="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                                                        {$t("stats.attributes")}
                                                                    </div>
                                                                    <div class="flex flex-col gap-1.5">
                                                                        {#each plan.terms as term}
                                                                            <div class="flex items-center gap-1.5 min-w-0">
                                                                                <Icon name="circle" class="w-2.5 h-2.5 text-[#888888] shrink-0" />
                                                                                <span class="text-xs font-medium text-[#21272C] dark:text-[#E4E4E4] truncate">
                                                                                    {$t(`skills.${term}`)}
                                                                                </span>
                                                                            </div>
                                                                        {/each}
                                                                    </div>
                                                                </div>
                                                            {/if}
                                                        </div>
                                                    {/each}
                                                </div>
                                            </div>
                                        {/if}

                                        {#if charGuide.equips?.length > 0}
                                            <div
                                                class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-6 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex flex-col gap-4"
                                            >
                                                <h3 class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4] border-b border-gray-100 dark:border-[#444444] pb-2">
                                                    {$t("pages.equipment")}
                                                </h3>

                                                <div class="flex flex-col gap-4">
                                                    {#each charGuide.equips as equipSet, idx}
                                                        {@const setInfo = getEquipSetSummary(equipSet)}
                                                        <div class="flex flex-col gap-2.5">
                                                            <div class="flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-gray-400">
                                                                <span>{$t("guides.plan")} {idx + 1}</span>
                                                                {#if setInfo}
                                                                    <span class="px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-[#2B2B2B] text-[#21272C] dark:text-[#E7FF66] border border-gray-200 dark:border-[#444]">
                                                                        {$t(`packs.${setInfo.pack}`)} ({setInfo.count}/3)
                                                                    </span>
                                                                {/if}
                                                            </div>
                                                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                                                {#each ["body", "arm", "acc1", "acc2"] as slotKey}
                                                                    {@const slotRaw = equipSet?.[slotKey]}
                                                                    {@const eqId = typeof slotRaw === "string" ? slotRaw : slotRaw?.id}
                                                                    {@const eqTerms = typeof slotRaw === "object" && slotRaw ? slotRaw.t || [] : []}
                                                                    {@const eqInfo = eqId ? equipment[eqId] : null}
                                                                    {#if eqId}
                                                                        <div class="flex flex-col gap-2.5 p-3 rounded-xl bg-gray-150/80 dark:bg-[#2B2B2B]/80 border border-gray-200/80 dark:border-[#444444]">
                                                                            <div class="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
                                                                                <Icon name={equipSlotPartIcon[slotKey]} class="w-4 h-4 shrink-0" />
                                                                                <span>{$t(equipSlotLabelKeys[slotKey])}</span>
                                                                            </div>
                                                                            <div class="flex flex-col items-center gap-1.5">
                                                                                <WeaponCard
                                                                                    weapon={{ id: eqId, ...eqInfo }}
                                                                                    isEquipment={true}
                                                                                    variant="small"
                                                                                    hideName={true}
                                                                                />
                                                                                <div class="text-xs font-semibold text-center text-[#21272C] dark:text-gray-100 leading-snug min-h-[2.5rem] flex items-center justify-center">
                                                                                    {equipLocales[eqId]?.name || eqId}
                                                                                </div>
                                                                            </div>
                                                                            {#if eqInfo?.displayAttr}
                                                                                {@const nonDefAttrs = eqInfo.displayAttr.filter((a) => a.attrType.toLowerCase() !== "def")}
                                                                                <div class="flex flex-col gap-2.5 pt-2 border-t border-gray-200/60 dark:border-[#444444]">
                                                                                    {#each nonDefAttrs as attr}
                                                                                        {@const iconName = attr.attrType.toLowerCase() === "maxhp" ? "hp" : attr.attrType.toLowerCase()}
                                                                                        {@const recTier = getEquipRecTier(attr.attrType, eqTerms, eqInfo)}
                                                                                        <div class="flex items-center justify-between gap-2 text-xs">
                                                                                            <div class="flex items-center gap-1.5 min-w-0 text-[#21272C] dark:text-gray-200">
                                                                                                <Icon name={iconName} class="w-3 h-3 text-gray-600 dark:text-gray-300 shrink-0" />
                                                                                                <span class="truncate">{$t(`equipSkills.${attr.attrType}`)}</span>
                                                                                            </div>
                                                                                            <div class="flex items-center gap-1 shrink-0">
                                                                                                <svg class="w-[18px] h-[10px]" viewBox="0 0 54 30" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                                                                    <rect x="33.3789" y="15" width="4.23793" height="14.7562" rx="2.11897" transform="rotate(30 33.3789 15)" fill={recTier >= 1 ? "#26BAFB" : "#8F8F8F"} />
                                                                                                    <rect x="41.8555" y="15" width="4.23793" height="14.7562" rx="2.11897" transform="rotate(30 41.8555 15)" fill={recTier >= 2 ? "#26BAFB" : "#8F8F8F"} />
                                                                                                    <rect x="50.3281" y="15" width="4.23793" height="14.7562" rx="2.11897" transform="rotate(30 50.3281 15)" fill={recTier >= 3 ? "#26BAFB" : "#8F8F8F"} />
                                                                                                    <path d="M28 17L20 29H8L0 17L8 5H20L28 17ZM14 12C11.2386 12 9 14.2386 9 17C9 19.7614 11.2386 22 14 22C16.7614 22 19 19.7614 19 17C19 14.2386 16.7614 12 14 12Z" fill={recTier >= 3 ? "#26BAFB" : "#8F8F8F"} />
                                                                                                    {#if recTier >= 1}
                                                                                                        <path d="M28.0068 17L20.0068 29H8.00684L4.39844 23.5859L9.8877 19.834C10.7895 21.1422 12.2978 22 14.0068 22C16.7683 22 19.0068 19.7614 19.0068 17C19.0068 15.9584 18.6885 14.9912 18.1436 14.1904L23.625 10.4453L28.0068 17Z" fill="#26BAFB" />
                                                                                                    {/if}
                                                                                                    <path d="M31 0L36.1962 9H25.8038L31 0Z" fill={recTier >= 3 ? "#26BAFB" : "#8F8F8F"} />
                                                                                                    {#if recTier >= 1 && recTier < 3}
                                                                                                        <path d="M33.5981 4.5L36.197 9H25.8047L33.5981 4.5Z" fill="#26BAFB" />
                                                                                                    {/if}
                                                                                                </svg>
                                                                                                <span class="font-bold font-nums text-[11px] {recTier > 0 ? 'text-[#26BAFB]' : 'text-gray-400'}">+{recTier}</span>
                                                                                            </div>
                                                                                        </div>
                                                                                    {/each}
                                                                                </div>
                                                                            {/if}
                                                                        </div>
                                                                    {/if}
                                                                {/each}
                                                            </div>
                                                        </div>
                                                    {/each}
                                                </div>
                                            </div>
                                        {/if}
                                    {/if}

                                    {#if guideCommonTeams.length > 0 || guideMonumentEntries.length > 0 || guideWarEchoEntries.length > 0}
                                        <div
                                            class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-6 rounded-2xl dark:border-[#444444] shadow-xl border border-white/50 flex flex-col gap-5"
                                        >
                                            <h3 class="font-bold text-lg text-[#21272C] dark:text-[#E4E4E4] border-b border-gray-100 dark:border-[#444444] pb-2">
                                                {$t("leaderboard.team")}
                                            </h3>

                                            {#if guideCommonTeams.length > 0}
                                                <div class="flex flex-col gap-2.5">
                                                    <div class="sticky top-0 z-50 bg-white/95 dark:bg-[#383838]/95 backdrop-blur-md py-2.5 -mx-6 px-6 border-b border-gray-100 dark:border-[#444444] flex items-center gap-2 text-sm font-bold text-[#21272C] dark:text-[#E4E4E4]">
                                                        <Icon name="operators" class="w-4 h-4 shrink-0" />
                                                        <span>{$t("guides.commonTeams")}</span>
                                                    </div>
                                                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                                        {#each guideCommonTeams as team}
                                                            <div class="flex flex-wrap items-center justify-center gap-2 p-1 rounded-xl bg-gray-150/80 dark:bg-[#2B2B2B]/80 border border-gray-200/80 dark:border-[#444444]">
                                                                {#each team as memberId}
                                                                    <div class={memberId === matchGuideCharId ? "ring-2 ring-[#FFE145] shadow-md rounded-[6px]" : ""}>
                                                                        <OperatorCard
                                                                            operator={{ id: memberId, ...characters[memberId] }}
                                                                            variant="small"
                                                                        />
                                                                    </div>
                                                                {/each}
                                                            </div>
                                                        {/each}
                                                    </div>
                                                </div>
                                            {/if}

                                            {#if guideMonumentEntries.length > 0}
                                                <div class="flex flex-col gap-3 {guideCommonTeams.length > 0 ? 'pt-3 border-t border-gray-100 dark:border-[#444444]' : ''}">
                                                    <div class="sticky top-0 z-50 bg-white/95 dark:bg-[#383838]/95 backdrop-blur-md py-2.5 -mx-6 px-6 border-b border-gray-100 dark:border-[#444444] flex flex-wrap items-center justify-between gap-3">
                                                        <div class="flex items-center gap-2 text-sm font-bold text-[#21272C] dark:text-[#E4E4E4]">
                                                            <Icon name="monument" class="w-4 h-4 shrink-0" />
                                                            <span>{$t("leaderboard.monument")}</span>
                                                        </div>
                                                        <Select
                                                            options={guideMonumentGroupOptions}
                                                            bind:value={selectedGuideMonumentGroup}
                                                            iconVariant="monument-icon"
                                                            className="w-full sm:w-64"
                                                            variant="gray"
                                                        />
                                                    </div>
                                                    {#each visibleGuideMonumentEntries as entry}
                                                        <div class="flex flex-col gap-2">
                                                            <a
                                                                href="/leaderboard?event=monument&group={entry.groupId}&stage={entry.stageId}"
                                                                class="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-[#21272C] dark:hover:text-[#FFE145] hover:underline w-fit transition-colors"
                                                            >
                                                                <span>{$t(`monumentStages.${entry.stageId}`)}</span>
                                                                <Icon name="sendToLink" class="w-3.5 h-3.5 shrink-0" />
                                                            </a>
                                                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                                                {#each entry.teams as team}
                                                                    <div class="flex flex-wrap items-center justify-center gap-2 p-1 rounded-xl bg-gray-150/80 dark:bg-[#2B2B2B]/80 border border-gray-200/80 dark:border-[#444444]">
                                                                        {#each team as memberId}
                                                                            <div class={memberId === matchGuideCharId ? "ring-2 ring-[#FFE145] shadow-md rounded-[6px]" : ""}>
                                                                                <OperatorCard
                                                                                    operator={{ id: memberId, ...characters[memberId] }}
                                                                                    variant="small"
                                                                                />
                                                                            </div>
                                                                        {/each}
                                                                    </div>
                                                                {/each}
                                                            </div>
                                                        </div>
                                                    {/each}
                                                </div>
                                            {/if}

                                            {#if guideWarEchoEntries.length > 0}
                                                <div class="flex flex-col gap-3 {(guideCommonTeams.length > 0 || guideMonumentEntries.length > 0) ? 'pt-3 border-t border-gray-100 dark:border-[#444444]' : ''}">
                                                    <div class="sticky top-0 z-50 bg-white/95 dark:bg-[#383838]/95 backdrop-blur-md py-2.5 -mx-6 px-6 border-b border-gray-100 dark:border-[#444444] flex flex-wrap items-center justify-between gap-3">
                                                        <div class="flex items-center gap-2 text-sm font-bold text-[#21272C] dark:text-[#E4E4E4]">
                                                            <Icon name="echoesOfWar" class="w-4 h-4 shrink-0" />
                                                            <span>{$t("leaderboard.echoesOfWar")}</span>
                                                        </div>
                                                        <Select
                                                            options={guideWarEchoSeasonOptions}
                                                            bind:value={selectedGuideWarEchoSeason}
                                                            className="w-full sm:w-64"
                                                            variant="gray"
                                                        />
                                                    </div>
                                                    {#each visibleGuideWarEchoEntries as entry}
                                                        <div class="flex flex-col gap-2">
                                                            <a
                                                                href="/leaderboard?event=echoesOfWar&season={entry.seasonId}&cycle={entry.weekId}&stage={entry.stageId}"
                                                                class="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-[#21272C] dark:hover:text-[#FFE145] hover:underline w-fit transition-colors"
                                                            >
                                                                <span>{cleanDungeonName(dungeonLocales[entry.stageId]?.name || entry.stageName)}</span>
                                                                <Icon name="sendToLink" class="w-3.5 h-3.5 shrink-0" />
                                                            </a>
                                                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                                                {#each entry.teams as team}
                                                                    <div class="flex flex-wrap items-center justify-center gap-2 p-1 rounded-xl bg-gray-150/80 dark:bg-[#2B2B2B]/80 border border-gray-200/80 dark:border-[#444444]">
                                                                        {#each team as memberId}
                                                                            <div class={memberId === matchGuideCharId ? "ring-2 ring-[#FFE145] shadow-md rounded-[6px]" : ""}>
                                                                                <OperatorCard
                                                                                    operator={{ id: memberId, ...characters[memberId] }}
                                                                                    variant="small"
                                                                                />
                                                                            </div>
                                                                        {/each}
                                                                    </div>
                                                                {/each}
                                                            </div>
                                                        </div>
                                                    {/each}
                                                </div>
                                            {/if}
                                        </div>
                                    {/if}
                                </div>
                            </div>
                        {:else if activeTab === "artwork"}
                            <div
                                class="flex flex-col gap-3 animate-fadeIn w-full"
                            >
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.artwork")}
                                </h2>

                                {#if charLocale?.arts || isForesight}
                                    <div
                                        class="grid grid-cols-1 {isForesight
                                            ? ''
                                            : 'md:grid-cols-2'} gap-6 w-full items-start justify-items-start 2xl:justify-items-end"
                                    >
                                        {#if charLocale?.arts}
                                            {#each Object.entries(charLocale.arts) as [artKey, artData]}
                                            {@const realKey =
                                                artKey === "potential6"
                                                    ? "potential5"
                                                    : artKey}

                                            <div
                                                class="w-full bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 group flex flex-col shadow-xl rounded-2xl overflow-hidden border border-white/50 transition-all dark:border-[#444444]"
                                            >
                                                <div
                                                    role="button"
                                                    tabindex="0"
                                                    class="relative w-full aspect-[16/9] bg-gradient-to-br from-[#3A3A3A] to-[#1A1A1A] flex flex-col items-center justify-center overflow-hidden cursor-zoom-in outline-none focus:ring-4 focus:ring-gray-300"
                                                    on:click={() =>
                                                        (selectedArtId = `${id}_${realKey}`)}
                                                    on:keydown={(e) =>
                                                        (e.key === "Enter" ||
                                                            e.key === " ") &&
                                                        (selectedArtId = `${id}_${realKey}`)}
                                                >
                                                    <Image
                                                        id={`${id}_${realKey}`}
                                                        variant="operator-art"
                                                        className="w-full h-full object-cover"
                                                        alt={artData.name}
                                                    />

                                                    <div
                                                        class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-500 pointer-events-none"
                                                    ></div>

                                                    <div
                                                        class="absolute top-3 left-3 bg-black/60 backdrop-blur text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm z-10 pointer-events-none"
                                                    >
                                                        {$t("menu.potentials")} {realKey.replace(
                                                            "potential",
                                                            "",
                                                        )}
                                                    </div>

                                                    <div
                                                        class="absolute top-3 right-3 z-20 flex items-center gap-2"
                                                    >
                                                        <button
                                                            class="flex items-center justify-center w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full transition-all duration-300 shadow-md group/copy"
                                                            title="Copy image"
                                                            on:click|stopPropagation={async () => {
                                                                try {
                                                                    const imageUrl =
                                                                        getImagePath(
                                                                            `${id}_${realKey}`,
                                                                            "operator-art",
                                                                        );
                                                                    const response =
                                                                        await fetch(
                                                                            imageUrl,
                                                                        );
                                                                    const blob =
                                                                        await response.blob();
                                                                    await navigator.clipboard.write(
                                                                        [
                                                                            new ClipboardItem(
                                                                                {
                                                                                    [blob.type]:
                                                                                        blob,
                                                                                },
                                                                            ),
                                                                        ],
                                                                    );

                                                                    copiedArtId =
                                                                        realKey;

                                                                    setTimeout(
                                                                        () => {
                                                                            if (
                                                                                copiedArtId ===
                                                                                realKey
                                                                            )
                                                                                copiedArtId =
                                                                                    null;
                                                                        },
                                                                        2000,
                                                                    );
                                                                } catch (err) {
                                                                    console.error(
                                                                        "Error copying:",
                                                                        err,
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            {#if copiedArtId === realKey}
                                                                <Icon
                                                                    name="success"
                                                                    class="w-3.5 h-3.5 text-yellow-400"
                                                                />
                                                            {:else}
                                                                <Icon
                                                                    name="copy"
                                                                    class="w-4 h-4 transition-transform group-hover/copy:scale-110"
                                                                />
                                                            {/if}
                                                        </button>
                                                        <button
                                                            class="flex items-center justify-center w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full transition-all duration-300 shadow-md group/down"
                                                            title="Dowanload Art"
                                                            on:click|stopPropagation={() => {
                                                                const imageUrl =
                                                                    getImagePath(
                                                                        `${id}_${realKey}`,
                                                                        "operator-art",
                                                                    );
                                                                const link =
                                                                    document.createElement(
                                                                        "a",
                                                                    );
                                                                link.href =
                                                                    imageUrl;
                                                                link.download = `${id}_${realKey}.png`;
                                                                document.body.appendChild(
                                                                    link,
                                                                );
                                                                link.click();
                                                                document.body.removeChild(
                                                                    link,
                                                                );
                                                            }}
                                                        >
                                                            <Icon
                                                                name="import"
                                                                class="w-4 h-4 transition-transform group-hover/down:scale-110"
                                                            />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div
                                                    class="flex flex-col p-5 h-full dark:border-[#444444]"
                                                >
                                                    <div
                                                        class="flex justify-between items-start gap-4 mb-3"
                                                    >
                                                        <h3
                                                            class="font-bold text-xl text-[#21272C] dark:text-[#E4E4E4] leading-tight line-clamp-2"
                                                        >
                                                            {artData.name}
                                                        </h3>
                                                    </div>
                                                    <p
                                                        class="text-gray-600 text-sm dark:text-[#E4E4E4] leading-relaxed mb-4 flex-grow italic"
                                                    >
                                                        "{artData.description}"
                                                    </p>
                                                    <div
                                                        class="flex items-center gap-2 mt-auto pt-3 border-t border-gray-100 dark:border-[#444444]"
                                                    >
                                                        <div
                                                            class="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-400 dark:text-[#B7B6B3] shrink-0"
                                                        >
                                                            <Icon
                                                                name="person"
                                                                class="w-3 h-3"
                                                            />
                                                        </div>
                                                        <span
                                                            class="text-xs font-bold text-gray-500 dark:text-[#B7B6B3]"
                                                        >
                                                            {artData.author}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            {/each}
                                        {/if}
                                        <div
                                            class="w-full bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 group flex flex-col shadow-xl rounded-2xl overflow-hidden border border-white/50 transition-all dark:border-[#444444]"
                                        >
                                            <div
                                                role="button"
                                                tabindex="0"
                                                class="relative w-full aspect-[4/3] bg-gradient-to-br from-[#3A3A3A] to-[#1A1A1A] flex flex-col items-center justify-center overflow-hidden cursor-zoom-in outline-none focus:ring-4 focus:ring-gray-300"
                                                on:click={() =>
                                                    (selectedArtId = `splash_${id}`)}
                                                on:keydown={(e) =>
                                                    (e.key === "Enter" ||
                                                        e.key === " ") &&
                                                    (selectedArtId = `splash_${id}`)}
                                            >
                                                <Image
                                                    id={id}
                                                    variant="operator-splash"
                                                    className="w-full h-full object-cover"
                                                    alt="Splash Art"
                                                />

                                                <div
                                                    class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-500 pointer-events-none"
                                                ></div>

                                                <div
                                                    class="absolute top-3 left-3 bg-black/60 backdrop-blur text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm z-10 pointer-events-none"
                                                >
                                                    Splash
                                                </div>

                                                <div
                                                    class="absolute top-3 right-3 z-20 flex items-center gap-2"
                                                >
                                                    <button
                                                        class="flex items-center justify-center w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full transition-all duration-300 shadow-md group/copy"
                                                        title="Copy image"
                                                        on:click|stopPropagation={async () => {
                                                            try {
                                                                const imageUrl = getImagePath(id, "operator-splash");
                                                                const response =
                                                                    await fetch(
                                                                        imageUrl,
                                                                    );
                                                                const blob =
                                                                    await response.blob();
                                                                await navigator.clipboard.write(
                                                                    [
                                                                        new ClipboardItem(
                                                                            {
                                                                                [blob.type]:
                                                                                    blob,
                                                                            },
                                                                        ),
                                                                    ],
                                                                );

                                                                copiedArtId =
                                                                    "splash";
                                                                setTimeout(
                                                                    () => {
                                                                        if (
                                                                            copiedArtId ===
                                                                            "splash"
                                                                        )
                                                                            copiedArtId =
                                                                                null;
                                                                    },
                                                                    2000,
                                                                );
                                                            } catch (err) {
                                                                console.error(
                                                                    "Error copying:",
                                                                    err,
                                                                );
                                                            }
                                                        }}
                                                    >
                                                        {#if copiedArtId === "splash"}
                                                            <Icon
                                                                name="success"
                                                                class="w-3.5 h-3.5 text-yellow-400"
                                                            />
                                                        {:else}
                                                            <Icon
                                                                name="copy"
                                                                class="w-4 h-4 transition-transform group-hover/copy:scale-110"
                                                            />
                                                        {/if}
                                                    </button>

                                                    <button
                                                        class="flex items-center justify-center w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full transition-all duration-300 shadow-md group/down"
                                                        title="Download Art"
                                                        on:click|stopPropagation={() => {
                                                            const imageUrl = getImagePath(id, "operator-splash");
                                                            const link =
                                                                document.createElement(
                                                                    "a",
                                                                );
                                                            link.href =
                                                                imageUrl;
                                                            link.download = `${id}_splash.png`;
                                                            document.body.appendChild(
                                                                link,
                                                            );
                                                            link.click();
                                                            document.body.removeChild(
                                                                link,
                                                            );
                                                        }}
                                                    >
                                                        <Icon
                                                            name="import"
                                                            class="w-4 h-4 transition-transform group-hover/down:scale-110"
                                                        />
                                                    </button>
                                                </div>
                                            </div>

                                            <div
                                                class="flex flex-col p-5 h-full dark:border-[#444444]"
                                            >
                                                <div
                                                    class="flex justify-between items-start gap-4 mb-3"
                                                >
                                                    <h3
                                                        class="font-bold text-xl text-[#21272C] dark:text-[#E4E4E4] leading-tight line-clamp-2"
                                                    >
                                                        Splash Art
                                                    </h3>
                                                </div>
                                                <p
                                                    class="text-gray-600 text-sm dark:text-[#E4E4E4] leading-relaxed mb-4 flex-grow italic"
                                                ></p>
                                                <div
                                                    class="flex items-center gap-2 mt-auto pt-3 border-t border-gray-100 dark:border-[#444444]"
                                                >
                                                    <div
                                                        class="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-400 dark:text-[#B7B6B3] shrink-0"
                                                    >
                                                        <Icon
                                                            name="person"
                                                            class="w-3 h-3"
                                                        />
                                                    </div>
                                                    <span
                                                        class="text-xs font-bold text-gray-500 dark:text-[#B7B6B3]"
                                                    >
                                                        Official
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                {/if}

                                {#if extraArts.length > 0}
                                    <div
                                        class="{isForesight
                                            ? 'grid grid-cols-2 gap-4'
                                            : 'columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 [column-fill:_balance]'} pt-3 border-t border-gray-200/50 dark:border-[#444444]/50 w-full"
                                    >
                                        {#each extraArts as art (art.id)}
                                            <div
                                                class="break-inside-avoid {isForesight
                                                    ? 'mb-0 h-full'
                                                    : 'mb-6'} w-full bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 group flex flex-col shadow-xl rounded-2xl overflow-hidden border border-white/50 transition-all dark:border-[#444444]"
                                            >
                                                <div
                                                    role="button"
                                                    tabindex="0"
                                                    class="relative w-full h-full flex-1 bg-gradient-to-br from-[#3A3A3A] to-[#1A1A1A] flex items-center justify-center p-4 min-h-[160px] max-h-[440px] overflow-hidden cursor-zoom-in outline-none focus:ring-4 focus:ring-gray-300"
                                                    on:click={() =>
                                                        (selectedArtId =
                                                            art.url)}
                                                    on:keydown={(e) =>
                                                        (e.key === "Enter" ||
                                                            e.key === " ") &&
                                                        (selectedArtId =
                                                            art.url)}
                                                >
                                                    <img
                                                        src={art.url}
                                                        alt="Art"
                                                        loading="lazy"
                                                        class="max-h-[380px] w-auto max-w-full object-contain drop-shadow-md select-none"
                                                    />

                                                    <div
                                                        class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-500 pointer-events-none"
                                                    ></div>

                                                    <div
                                                        class="absolute top-3 right-3 z-20 flex items-center gap-2"
                                                    >
                                                        <button
                                                            class="flex items-center justify-center w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full transition-all duration-300 shadow-md group/copy"
                                                            title="Copy image"
                                                            on:click|stopPropagation={async () => {
                                                                try {
                                                                    const response =
                                                                        await fetch(
                                                                            art.url,
                                                                        );
                                                                    const blob =
                                                                        await response.blob();
                                                                    await navigator.clipboard.write(
                                                                        [
                                                                            new ClipboardItem(
                                                                                {
                                                                                    [blob.type]:
                                                                                        blob,
                                                                                },
                                                                            ),
                                                                        ],
                                                                    );
                                                                    copiedArtId =
                                                                        art.id;
                                                                    setTimeout(
                                                                        () => {
                                                                            if (
                                                                                copiedArtId ===
                                                                                art.id
                                                                            )
                                                                                copiedArtId =
                                                                                    null;
                                                                        },
                                                                        2000,
                                                                    );
                                                                } catch (
                                                                    err
                                                                ) {
                                                                    console.error(
                                                                        "Error copying:",
                                                                        err,
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            {#if copiedArtId === art.id}
                                                                <Icon
                                                                    name="success"
                                                                    class="w-3.5 h-3.5 text-yellow-400"
                                                                />
                                                            {:else}
                                                                <Icon
                                                                    name="copy"
                                                                    class="w-4 h-4 transition-transform group-hover/copy:scale-110"
                                                                />
                                                            {/if}
                                                        </button>
                                                        <button
                                                            class="flex items-center justify-center w-8 h-8 bg-black/60 hover:bg-[#FFD800] text-white hover:text-black backdrop-blur rounded-full transition-all duration-300 shadow-md group/down"
                                                            title="Download Art"
                                                            on:click|stopPropagation={() => {
                                                                const link =
                                                                    document.createElement(
                                                                        "a",
                                                                    );
                                                                link.href =
                                                                    art.url;
                                                                link.download = `${char.id}_${art.id}.png`;
                                                                document.body.appendChild(
                                                                    link,
                                                                );
                                                                link.click();
                                                                document.body.removeChild(
                                                                    link,
                                                                );
                                                            }}
                                                        >
                                                            <Icon
                                                                name="import"
                                                                class="w-4 h-4 transition-transform group-hover/down:scale-110"
                                                            />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        {/each}
                                    </div>
                                {:else if !charLocale?.arts && !isForesight}
                                    <div
                                        class="text-gray-500 text-center italic mt-10"
                                    >
                                        {$t("global.noData")}
                                    </div>
                                {/if}
                            </div>
                        {:else if activeTab === "audio"}
                            <div
                                class="flex flex-col gap-3 animate-fadeIn w-full relative"
                            >
                                <h2
                                    class="text-3xl dark:text-[#FDFDFD] font-bold text-[#21272C] drop-shadow-sm font-sdk text-left 2xl:text-right"
                                >
                                    {$t("menu.audio")}
                                </h2>

                                <div
                                    class="sticky top-4 z-20 self-start 2xl:self-end flex items-center gap-1.5 flex-wrap bg-white/90 dark:bg-[#2b2b2b]/95 backdrop-blur-md p-1.5 rounded-2xl border border-gray-200/80 dark:border-[#444] shadow-lg transition-all max-w-full"
                                >
                                    {#each audioLanguages as langOption}
                                        <button
                                            on:click={() =>
                                                changeAudioLang(langOption.id)}
                                            class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer {selectedAudioLang ===
                                            langOption.id
                                                ? 'bg-[#FFD800] text-black shadow-sm'
                                                : 'text-gray-600 dark:text-gray-300 hover:text-black dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#383838]'}"
                                        >
                                            {langOption.label}
                                        </button>
                                    {/each}
                                </div>

                                {#if voiceLines && voiceLines.length > 0}
                                    <div
                                        class="grid grid-cols-1 gap-2.5 w-full"
                                    >
                                        {#each voiceLines as line}
                                            {@const isPlaying =
                                                currentPlayingVoId ===
                                                line.voId}
                                            <div
                                                class="bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 p-5 rounded-2xl dark:border-[#444444] shadow-xl border flex items-start gap-4 transition-all hover:border-gray-300 dark:hover:border-[#555] {isPlaying
                                                    ? 'border-[#FFD800] dark:border-[#FFD800] ring-1 ring-[#FFD800]'
                                                    : 'border-white/50'}"
                                            >
                                                {#if line.voId}
                                                    <div
                                                        class="flex items-center gap-1.5 shrink-0 mt-0.5"
                                                    >
                                                        <button
                                                            on:click={() =>
                                                                playAudio(
                                                                    line.voId,
                                                                )}
                                                            class="w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow-sm {isPlaying
                                                                ? 'bg-[#FFD800] text-black scale-105'
                                                                : 'bg-gray-200 dark:bg-[#444] text-gray-700 dark:text-gray-200 hover:bg-[#FFD800] hover:text-black dark:hover:bg-[#FFD800] dark:hover:text-black'}"
                                                            title={isPlaying
                                                                ? "Pause"
                                                                : "Play"}
                                                        >
                                                            {#if isPlaying && isAudioLoading}
                                                                <div
                                                                    class="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"
                                                                ></div>
                                                            {:else if isPlaying}
                                                                <Icon
                                                                    name="pause"
                                                                    class="w-4 h-4 fill-current"
                                                                />
                                                            {:else}
                                                                <Icon
                                                                    name="play"
                                                                    class="w-4 h-4 fill-current ml-0.5"
                                                                />
                                                            {/if}
                                                        </button>

                                                        <button
                                                            on:click={() =>
                                                                downloadAudio(
                                                                    line.voId,
                                                                )}
                                                            class="w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-black bg-gray-200/60 dark:bg-[#444]/60 hover:bg-[#FFD800] hover:text-black dark:hover:bg-[#FFD800] dark:hover:text-black"
                                                            title="Download Audio"
                                                        >
                                                            <Icon
                                                                name="import"
                                                                class="w-4 h-4"
                                                            />
                                                        </button>
                                                    </div>
                                                {/if}

                                                <div
                                                    class="flex flex-col gap-1.5 flex-1 min-w-0"
                                                >
                                                    {#if line.title}
                                                        <div
                                                            class="font-bold text-[#21272C] dark:text-[#E4E4E4] font-sdk border-b border-gray-100 dark:border-[#444444] pb-1.5"
                                                        >
                                                            {line.title}
                                                        </div>
                                                    {/if}
                                                    {#if line.text}
                                                        <div
                                                            class="text-gray-700 dark:text-[#E4E4E4] whitespace-pre-wrap text-sm leading-relaxed font-medium"
                                                            use:hyperlinkAction
                                                        >
                                                            {@html parseRichText(
                                                                line.text,
                                                            )}
                                                        </div>
                                                    {/if}
                                                </div>
                                            </div>
                                        {/each}
                                    </div>
                                {:else}
                                    <div
                                        class="text-gray-500 text-center italic mt-10"
                                    >
                                        {$t("global.noData")}
                                    </div>
                                {/if}
                            </div>
                        {:else}
                            <div class="text-white text-xl font-bold mt-10">
                                WIP: {activeTab} section
                            </div>
                        {/if}
                        <div
                            class="flex md:hidden items-center justify-between w-full mt-5 gap-4 {activeTab ===
                            'about'
                                ? 'max-w-[550px]'
                                : ''}"
                        >
                            <div
                                class="flex-1 flex justify-start overflow-hidden"
                            >
                                {#if prevTab}
                                    <button
                                        on:click={() => switchTab(prevTab.id, true)}
                                        class="flex items-center gap-2 px-4 py-3 bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 rounded-2xl shadow-sm border border-white/50 dark:border-[#444444] active:scale-95 transition-all group max-w-full"
                                    >
                                        <Icon
                                            name="arrowLeft"
                                            class="w-5 h-5 shrink-0 text-gray-400"
                                        />
                                        <span
                                            class="font-bold text-sm text-[#21272C] dark:text-[#E4E4E4] truncate"
                                            >{$t(prevTab.label) ||
                                                prevTab.id}</span
                                        >
                                    </button>
                                {/if}
                            </div>

                            <div
                                class="flex-1 flex justify-end overflow-hidden"
                            >
                                {#if nextTab}
                                    <button
                                        on:click={() => switchTab(nextTab.id, true)}
                                        class="flex items-center justify-end gap-2 px-4 py-3 bg-white/90 backdrop-blur-md dark:bg-[#383838]/90 rounded-2xl shadow-sm border border-white/50 dark:border-[#444444] active:scale-95 transition-all group max-w-full"
                                    >
                                        <span
                                            class="font-bold text-sm text-[#21272C] dark:text-[#E4E4E4] truncate"
                                            >{$t(nextTab.label) ||
                                                nextTab.id}</span
                                        >
                                        <Icon
                                            name="arrowLeft"
                                            class="rotate-180 w-5 h-5 shrink-0 text-gray-400"
                                        />
                                    </button>
                                {/if}
                            </div>
                        </div>
                    </div>
                {/key}
            </div>
        </div>
    </div>

    <TableModal
        bind:isOpen={showStatsTable}
        title={$t("stats.attributesTable") || "Attributes Table"}
        {isTableCopied}
        maxWidthClass="max-w-4xl"
        on:copy={copyStatsTable}
    >
        <table class="w-full text-center border-collapse">
            <thead
                class="bg-gray-50 dark:bg-[#383838] font-bold sticky top-0 shadow-sm text-sm text-gray-600 dark:text-[#E4E4E4]"
            >
                <tr>
                    <th
                        class="py-3 px-2 border-b text-gray-600 dark:text-[#E4E4E4] dark:border-[#444]"
                        >{$t("stats.level") || "Level"}</th
                    >
                    <th
                        class="py-3 px-2 border-b text-gray-600 dark:text-[#E4E4E4] dark:border-[#444]"
                        >{$t("stats.baseHp") || "Base HP"}</th
                    >
                    <th
                        class="py-3 px-2 border-b text-gray-600 dark:text-[#E4E4E4] dark:border-[#444]"
                        >{$t("stats.baseAtk") || "Base ATK"}</th
                    >

                    {#each ["str", "agi", "int", "will"] as attr}
                        {@const isMain = attr === charStats.mainAttribute}
                        {@const isSec = attr === charStats.secondaryAttribute}

                        <th
                            class="py-3 px-2 border-b align-middle dark:border-[#444]"
                        >
                            <div class="flex justify-center w-full">
                                <Tooltip
                                    text={$t(
                                        isMain
                                            ? "stats.mainAttr"
                                            : isSec
                                              ? "stats.secAttr"
                                              : "",
                                    )}
                                >
                                    <div
                                        class="px-2 py-1 rounded transition-colors text-xs font-bold tracking-wider {isMain
                                            ? 'bg-[#FFEE00] text-[#21272C] shadow-sm'
                                            : ''} {isSec
                                            ? 'bg-[#3B3B3B] dark:bg-[#323232] text-white shadow-sm'
                                            : ''} {!isMain && !isSec
                                            ? 'text-gray-600 dark:text-[#E4E4E4]'
                                            : ''}"
                                    >
                                        {$t(`stats.${attr}`) || attr}
                                    </div>
                                </Tooltip>
                            </div>
                        </th>
                    {/each}
                </tr>
            </thead>
            <tbody class="text-sm font-nums text-gray-800 dark:text-gray-300">
                {#each Array(90) as _, i}
                    {@const lvl = i + 1}
                    <tr
                        class="hover:bg-gray-100 dark:hover:bg-[#3d3d3d] transition-colors border-b border-gray-100 dark:border-[#333] even:bg-gray-50/50 dark:even:bg-[#383838]/50"
                    >
                        <td class="py-2 px-4 text-gray-500 dark:text-gray-400"
                            >{lvl}</td
                        >
                        <td
                            class="py-2 px-4 font-bold text-[#21272C] dark:text-white"
                            >{calculateStat(charStats.hp, lvl)}</td
                        >
                        <td
                            class="py-2 px-4 font-bold text-[#21272C] dark:text-white"
                            >{calculateStat(charStats.atk, lvl)}</td
                        >
                        <td
                            class="py-2 px-4 font-bold text-[#21272C] dark:text-white"
                            >{calculateStat(charStats.attributes.str, lvl)}</td
                        >
                        <td
                            class="py-2 px-4 font-bold text-[#21272C] dark:text-white"
                            >{calculateStat(charStats.attributes.agi, lvl)}</td
                        >
                        <td
                            class="py-2 px-4 font-bold text-[#21272C] dark:text-white"
                            >{calculateStat(charStats.attributes.int, lvl)}</td
                        >
                        <td
                            class="py-2 px-4 font-bold text-[#21272C] dark:text-white"
                            >{calculateStat(charStats.attributes.will, lvl)}</td
                        >
                    </tr>
                {/each}
            </tbody>
        </table>
    </TableModal>
    {#if selectedArtId}
        <div
            role="dialog"
            aria-modal="true"
            tabindex="-1"
            class="md:ml-[var(--sb-w)] fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 md:p-10 animate-fadeIn outline-none cursor-zoom-out overflow-hidden"
            on:click={() => (selectedArtId = null)}
            on:keydown={(e) =>
                (e.key === "Enter" || e.key === " ") && (selectedArtId = null)}
        >
            <div
                role="presentation"
                class="relative max-w-full max-h-[90vh] flex items-center justify-center cursor-auto"
                on:click|stopPropagation
                on:keydown|stopPropagation
            >
                {#if selectedArtId.startsWith("/") || selectedArtId.startsWith("http")}
                    <img
                        src={selectedArtId}
                        class="max-w-full max-h-[90vh] object-contain rounded-lg drop-shadow-2xl select-none"
                        alt="Full Art"
                    />
                {:else if selectedArtId.startsWith("splash_")}
                    <Image
                        id={selectedArtId.replace("splash_", "")}
                        variant="operator-splash"
                        className="max-w-full max-h-[90vh] object-contain rounded-lg drop-shadow-2xl select-none"
                        alt="Splash Art Full"
                    />
                {:else}
                    <Image
                        id={selectedArtId}
                        interactive={true}
                        variant="operator-art"
                        className="max-w-full max-h-[90vh] object-contain rounded-lg drop-shadow-2xl select-none"
                    />
                {/if}

                <button
                    class="absolute -top-4 -right-4 md:top-4 md:right-4 p-3 bg-black/40 hover:bg-[#FFD800] text-white hover:text-black rounded-full transition-colors backdrop-blur-sm z-10 shadow-lg"
                    on:click={() => (selectedArtId = null)}
                >
                    <Icon name="close" class="w-6 h-6" />
                </button>
            </div>
        </div>
    {/if}
{/if}

<style>
    .mask-image-gradient {
        mask-image: linear-gradient(to bottom, black 80%, transparent 100%);
        -webkit-mask-image: linear-gradient(
            to bottom,
            black 80%,
            transparent 100%
        );
    }
</style>
