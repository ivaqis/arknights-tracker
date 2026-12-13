<script>
    import { browser } from "$app/environment";
    import { page } from "$app/stores";
    import BottomSheet from "$lib/components/BottomSheet.svelte";
    import Button from "$lib/components/Button.svelte";
    import WeaponCard from "$lib/components/cards/WeaponCard.svelte";
    import DataToolbar from "$lib/components/dataToolbarV2/DataToolbar.svelte";
    import SelectableParamList from "$lib/components/dataToolbarV2/filterDropdowns/SelectableParamList.svelte";
    import WeaponFilterDropdown from "$lib/components/dataToolbarV2/filterDropdowns/WeaponFilterDropdown.svelte";
    import GroupTitle from "$lib/components/dataToolbarV2/GroupTitle.svelte";
    import SkillParamBox from "$lib/components/dataToolbarV2/paramBoxes/SkillParamBox.svelte";
    import SortSelectorDropdown from "$lib/components/dataToolbarV2/sortDropdowns/SortSelectorDropdown.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import Image from "$lib/components/Image.svelte";
    import Modal from "$lib/components/modals/Modal.svelte";
    import Tooltip from "$lib/components/Tooltip.svelte";
    import { essences } from "$lib/data/items/essences.js";
    import { enemyVariantMap } from "$lib/data/enemies.js";
    import { locations } from "$lib/data/locations.js";
    import { weapons } from "$lib/data/weapons.js";
    import { t } from "$lib/i18n";
    import { accountStore } from "$lib/stores/accounts";
    import {
        essenceWeaponFilters,
        essenceWeaponOwnedOnly,
        essenceWeaponSearch,
        getWeaponFilters,
        getWeaponSortOptions
    } from "$lib/stores/filterStore";
    import { manualPotentials } from "$lib/stores/potentials";
    import { pullData } from "$lib/stores/pulls";
    import { weaponEssences } from "$lib/stores/weaponEssences.js";
    import { splitEquipmentView } from "$lib/stores/settings.js";
    import { openItemModal } from "$lib/stores/itemModal";
    import { getEnemyUrl } from "$lib/utils/linkUtils";
    import { getRarityColor } from "$lib/utils/colorUtils";
    import { filterCheck, filterCheckLowerCase } from "$lib/utils/filterUtils";
    import { scale } from "svelte/transition";

    $: selectedFilters = $essenceWeaponFilters;
    $: searchQuery = $essenceWeaponSearch;
    $: showOwnedOnly = $essenceWeaponOwnedOnly;

    const baseWeapons = Object.values(weapons || {}).filter((wp) => wp && wp.id);
    let customWeapon = (() => {
        if (browser) {
            try {
                const stored = localStorage.getItem("custom_weapon_essence");
                if (stored) return JSON.parse(stored);
            } catch (e) {}
        }
        return null;
    })();

    $: allWeapons = customWeapon ? [...baseWeapons, customWeapon] : baseWeapons;

    let isCustomModalOpen = false;
    let modalAttr1Set = new Set();
    let modalAttr2Set = new Set();
    let modalAttr3Set = new Set();

    $: modalAttr1 = modalAttr1Set.size > 0 ? Array.from(modalAttr1Set)[0] : null;
    $: modalAttr2 = modalAttr2Set.size > 0 ? Array.from(modalAttr2Set)[0] : null;
    $: modalAttr3 = modalAttr3Set.size > 0 ? Array.from(modalAttr3Set)[0] : null;

    function openCustomModal() {
        if (customWeapon && customWeapon.skills) {
            modalAttr1Set = new Set(customWeapon.skills[0] ? [customWeapon.skills[0]] : []);
            modalAttr2Set = new Set(customWeapon.skills[1] ? [customWeapon.skills[1]] : []);
            modalAttr3Set = new Set(customWeapon.skills[2] ? [customWeapon.skills[2]] : []);
        } else {
            modalAttr1Set = new Set();
            modalAttr2Set = new Set();
            modalAttr3Set = new Set();
        }
        isCustomModalOpen = true;
    }

    function closeCustomModal() {
        isCustomModalOpen = false;
    }

    function saveCustomWeapon() {
        if (!modalAttr1 || !modalAttr2 || !modalAttr3) return;
        const isNewCustom = !customWeapon;
        customWeapon = {
            id: "custom_weapon",
            name: "Custom weapon",
            rarity: 1,
            weapon: "sword",
            skills: [modalAttr1, modalAttr2, modalAttr3]
        };
        if (browser) {
            try {
                localStorage.setItem("custom_weapon_essence", JSON.stringify(customWeapon));
            } catch (e) {}
        }
        if (isNewCustom) {
            selectedWeaponIds.add("custom_weapon");
            if (!primaryWeaponId) primaryWeaponId = "custom_weapon";
            selectedWeaponIds = new Set(selectedWeaponIds);
            isBottomSheetOpen = true;
        }
        isCustomModalOpen = false;
    }

    let sortField = "rarity";
    let sortDirection = "desc";
    let searchQuery = "";
    let showOwnedOnly = false;

    const skillIcons = {
        attr_atk: "atk",
        attr_hp: "hp",
        attr_agi: "agi",
        attr_str: "str",
        attr_wisd: "int",
        attr_will: "will",
        attr_firedam: "heat",
        attr_icedam: "cryo",
        attr_naturaldam: "nature",
        attr_phydam: "physical",
        attr_pulsedam: "electric",
        attr_crirate: "crirate",
        attr_usp: "usp",
        attr_heal: "heal",
        attr_physpell: "magicdam",
    };

    const elementColors = {
        attr_firedam: "text-[#FE633D]",
        attr_icedam: "text-[#22C6D0]",
        attr_naturaldam: "text-[#AFCD47] dark:text-[#C3E354]",
        attr_pulsedam: "text-[#FEC001]",
        attr_phydam: "text-slate-500 dark:text-slate-300",
    };

    const attr1Skills = [
        "attr_str",
        "attr_agi",
        "attr_wisd",
        "attr_will",
        "attr_main",
    ];
    const attr2Skills = [
        "attr_firedam", // Heat
        "attr_icedam", // Cryo
        "attr_naturaldam", // Nature
        "attr_phydam", // Physical
        "attr_pulsedam", // Electric
        "attr_magicdam", // Arts
        "attr_atk", // Attack
        "attr_crirate", // Crit Rate
        "attr_heal", // Healing
        "attr_hp", // HP
        "attr_physpell", // Arts Intensity
        "attr_usp", // Ultimate Gain
    ];
    const attr3Skills = [
        "tacafter",
        "magabn",
        "burst",
        "spirit",
        "tactic",
        "ult",
        "break",
        "combo",
        "crit",
        "force",
        "heal",
        "keyword",
        "phyabn",
        "smash",
    ];

    const { selectedId } = accountStore;
    $: accountEssences = $weaponEssences[$selectedId] || {};

    $: filteredWeapons = baseWeapons
        .filter((wp) => {
            if (showOwnedOnly) {
                const activeId = $selectedId;
                const manualPots = $manualPotentials[activeId] || {};
                let pullsCount = 0;
                if ($pullData) {
                    Object.values($pullData).forEach((banner) => {
                        pullsCount += (banner?.pulls || []).filter(
                            (p) =>
                                p.id === wp.id ||
                                p.name === wp.id ||
                                p.itemId === wp.id ||
                                (p.name &&
                                    wp.name &&
                                    p.name.toLowerCase() ===
                                        wp.name.toLowerCase()),
                        ).length;
                    });
                }
                const basePot = pullsCount > 0 ? pullsCount - 1 : -1;
                const finalPot =
                    manualPots[wp.id] !== undefined
                        ? manualPots[wp.id]
                        : basePot;
                if (finalPot < 0) return false;
            }

            const locName = ($t(`weaponsList.${wp.id}`) || "").toLowerCase();
            const query = searchQuery.toLowerCase().trim();
            const baseName = (wp.name || "").toLowerCase();
            const idName = wp.id.toLowerCase();
            const matchesSearch =
                !query ||
                baseName.includes(query) ||
                locName.includes(query) ||
                idName.includes(query);
            if (!matchesSearch) return false;

            const matchesRarity = filterCheck(selectedFilters.rarity, wp.rarity);
            const wpType = wp.type || wp.weapon;
            const matchesType = filterCheckLowerCase(selectedFilters.type, wpType);
            const wpEssence = accountEssences[wp.id] || 0;
            const matchesEssence = filterCheck(selectedFilters.essence, wpEssence);
            const passesAttr1 = wp.skills?.some((skill) => filterCheck(selectedFilters.attr1, skill));
            const passesAttr2 = wp.skills?.some((skill) => filterCheck(selectedFilters.attr2, skill));
            const passesAttr3 = wp.skills?.some((skill) => filterCheck(selectedFilters.attr3, skill));

            return matchesRarity && matchesType && matchesEssence && passesAttr1 && passesAttr2 && passesAttr3;
        })
        .sort((a, b) => {
            let valA = sortField === "type" ? a.type || a.weapon : a[sortField];
            let valB = sortField === "type" ? b.type || b.weapon : b[sortField];
            if (sortField === "rarity") {
                let rarityDiff =
                    sortDirection === "asc" ? valA - valB : valB - valA;
                if (rarityDiff === 0) {
                    let typeA = String(a.type || a.weapon || "");
                    let typeB = String(b.type || b.weapon || "");
                    return typeA.localeCompare(typeB);
                }
                return rarityDiff;
            }
            if (!valA) valA = "";
            if (!valB) valB = "";
            let compareResult =
                sortDirection === "asc"
                    ? String(valA).localeCompare(String(valB))
                    : String(valB).localeCompare(String(valA));
            if (sortField === "type" && compareResult === 0) {
                return (b.rarity || 0) - (a.rarity || 0);
            }
            return compareResult;
        });

    let isFilterActive = false;
    $: isFilterActive = Object.values(selectedFilters).some((set) => set.size > 0)
        || $essenceWeaponOwnedOnly;

    function resetFilters() {
        $essenceWeaponFilters = {};
        $essenceWeaponOwnedOnly = false;
    }

    let displayLimit = 40;
    $: if (
        searchQuery !== undefined ||
        filters ||
        sortField ||
        sortDirection ||
        showOwnedOnly
    )
        displayLimit = 40;
    $: displayedWeapons = filteredWeapons.slice(0, displayLimit);

    function infiniteScroll(node) {
        const observer = new IntersectionObserver(
            (entries) => {
                if (
                    entries[0].isIntersecting &&
                    displayLimit < filteredWeapons.length
                )
                    displayLimit += 40;
            },
            { rootMargin: "400px" },
        );
        observer.observe(node);
        return {
            destroy() {
                observer.disconnect();
            },
        };
    }

    let activeTab = "optimizer";
    let isBottomSheetOpen = false;
    let invAttr1 = null;
    let invAttr2 = null;
    let invAttr3 = null;

    let invAttr1Set = new Set();
    let invAttr2Set = new Set();
    let invAttr3Set = new Set();

    $: if (invAttr1Set) {
        let skill = invAttr1Set.values().next().value ?? null;

        setInvAttr(1, skill);
    }

    $: if (invAttr2Set) {
        let skill = invAttr2Set.values().next().value ?? null;

        setInvAttr(2, skill);
    }

    $: if (invAttr3Set) {
        let skill = invAttr3Set.values().next().value ?? null;

        setInvAttr(3, skill);
    }



    function setInvAttr(group, skillId) {
        if (group === 1) invAttr1 = invAttr1 === skillId ? null : skillId;
        if (group === 2) invAttr2 = invAttr2 === skillId ? null : skillId;
        if (group === 3) invAttr3 = invAttr3 === skillId ? null : skillId;

        const hasSelection = invAttr1 || invAttr2 || invAttr3;
        if (hasSelection) {
            isBottomSheetOpen = true;
        } else {
            isBottomSheetOpen = false;
        }
    }

    function clearInvFilters() {
        invAttr1 = null;
        invAttr2 = null;
        invAttr3 = null;
        isBottomSheetOpen = false;

        invAttr1Set = new Set();
        invAttr2Set = new Set();
        invAttr3Set = new Set();
    }

    $: invSelectedCount = [invAttr1, invAttr2, invAttr3].filter(Boolean).length;

    $: invMatches = allWeapons
        .filter((wp) => wp.id !== "custom_weapon")
        .map((wp) => {
            const selectedStats = [invAttr1, invAttr2, invAttr3].filter(
                Boolean,
            );
            const matchedStats = selectedStats.filter((s) =>
                wp.skills.includes(s),
            );
            return {
                weapon: wp,
                matchCount: matchedStats.length,
                matchedStats,
            };
        })
        .filter((m) => m.matchCount > 0 && invSelectedCount > 0);

    $: invGroup3 = invMatches
        .filter((m) => m.matchCount === 3)
        .sort((a, b) => b.weapon.rarity - a.weapon.rarity);
    $: invGroup2 = invMatches
        .filter((m) => m.matchCount === 2)
        .sort((a, b) => b.weapon.rarity - a.weapon.rarity);
    $: invGroup1 = invMatches
        .filter((m) => m.matchCount === 1)
        .sort((a, b) => b.weapon.rarity - a.weapon.rarity);
    let selectedWeaponIds = new Set();
    let primaryWeaponId = null;
    let hasLoadedUrlParam = false;

    $: if (browser && $page?.url && !hasLoadedUrlParam) {
        const wpParam =
            $page.url.searchParams.get("weapons") ||
            $page.url.searchParams.get("weapon");
        if (wpParam) {
            hasLoadedUrlParam = true;
            if (!selectedWeaponIds.has(wpParam)) {
                selectedWeaponIds.add(wpParam);
                if (!primaryWeaponId) primaryWeaponId = wpParam;
                selectedWeaponIds = new Set(selectedWeaponIds);
                isBottomSheetOpen = true;
            }
        }
    }

    function toggleWeaponSelection(wpId) {
        if (selectedWeaponIds.has(wpId)) {
            selectedWeaponIds.delete(wpId);
            if (primaryWeaponId === wpId) {
                primaryWeaponId =
                    selectedWeaponIds.size > 0
                        ? Array.from(selectedWeaponIds)[0]
                        : null;
            }
        } else {
            selectedWeaponIds.add(wpId);
            if (!primaryWeaponId) primaryWeaponId = wpId;
            isBottomSheetOpen = true;
        }
        selectedWeaponIds = new Set(selectedWeaponIds);
        if (selectedWeaponIds.size === 0) {
            isBottomSheetOpen = false;
        }
    }

    function setPrimaryWeapon(wpId) {
        primaryWeaponId = wpId;
    }

    function clearSelection() {
        selectedWeaponIds.clear();
        selectedWeaponIds = new Set();
        primaryWeaponId = null;
        isBottomSheetOpen = false;
    }

    $: wishlistData = computeWishlist(
        selectedWeaponIds,
        primaryWeaponId,
        allWeapons,
    );

    function computeWishlist(selectedIds, primaryId, weaponsList) {
        let wishlist = {
            primary: null,
            secondary: [],
            attr1: [],
            lockedAttr23: null,
            totalConflicts: 0,
        };

        if (selectedIds.size === 0 || !primaryId) return wishlist;

        let selectedWeapons = Array.from(selectedIds)
            .map((id) => weaponsList.find((w) => w.id === id))
            .filter(Boolean);
        wishlist.primary = selectedWeapons.find((w) => w.id === primaryId);

        if (!wishlist.primary) return wishlist;

        let pAttr1 = wishlist.primary.skills.filter((s) =>
            attr1Skills.includes(s),
        );
        let pAttr23 = wishlist.primary.skills.filter(
            (s) => attr2Skills.includes(s) || attr3Skills.includes(s),
        );

        let bestLock = null;
        let maxIntersections = -1;

        if (pAttr23.length > 0) {
            pAttr23.forEach((stat) => {
                let intersections = 0;
                selectedWeapons.forEach((w) => {
                    if (w.id !== primaryId && w.skills.includes(stat))
                        intersections++;
                });
                if (intersections > maxIntersections) {
                    maxIntersections = intersections;
                    bestLock = stat;
                }
            });
            wishlist.lockedAttr23 = bestLock || pAttr23[0];
        }

        wishlist.attr1.push(...pAttr1);
        selectedWeapons.forEach((w) => {
            if (w.id === primaryId) return;
            let wAttr1 = w.skills.filter((s) => attr1Skills.includes(s));
            wAttr1.forEach((s) => {
                if (wishlist.attr1.length < 3 && !wishlist.attr1.includes(s)) {
                    wishlist.attr1.push(s);
                }
            });
        });

        selectedWeapons.forEach((w) => {
            if (w.id === primaryId) return;
            let weaponData = { weapon: w, stats: [], hasConflict: false };

            let wAttr23 = w.skills.filter(
                (s) => attr2Skills.includes(s) || attr3Skills.includes(s),
            );
            let hasAttr23Conflict =
                wAttr23.length > 0 &&
                wishlist.lockedAttr23 &&
                !wAttr23.includes(wishlist.lockedAttr23);

            w.skills.forEach((s) => {
                let isConflict = false;

                if (attr1Skills.includes(s)) {
                    isConflict = !wishlist.attr1.includes(s);
                } else if (attr2Skills.includes(s) || attr3Skills.includes(s)) {
                    isConflict = hasAttr23Conflict;
                }

                if (isConflict) {
                    weaponData.hasConflict = true;
                    wishlist.totalConflicts++;
                }

                weaponData.stats.push({ id: s, isConflict });
            });

            wishlist.secondary.push(weaponData);
        });

        return wishlist;
    }

    let isEssenceModalOpen = false;
    let activeDungeonId = null;

    function openEssencesModal(dungeonId) {
        activeDungeonId = dungeonId;
        isEssenceModalOpen = true;
    }

    function closeEssencesModal() {
        isEssenceModalOpen = false;
        activeDungeonId = null;
    }

    function getDungeonAttributes(dungeonId) {
        if (!dungeonId) return { attr1: [], attr2: [], attr3: [] };
        const dungeonEssences = Object.values(essences).filter(
            (e) => e.obtain && e.obtain.includes(dungeonId)
        );

        const skills = new Set();
        dungeonEssences.forEach((essence) => {
            essence.skills.forEach((s) => {
                skills.add(s.id);
            });
        });

        const attr1 = Array.from(skills).filter((s) => attr1Skills.includes(s));
        const attr2 = Array.from(skills).filter((s) => attr2Skills.includes(s));
        const attr3 = Array.from(skills).filter((s) => attr3Skills.includes(s));

        return { attr1, attr2, attr3 };
    }

    $: optimizerResults = computeOptimizer(
        selectedWeaponIds,
        primaryWeaponId,
        allWeapons,
        essences,
        wishlistData,
    );

    function computeOptimizer(
        selectedIds,
        primaryId,
        weaponsList,
        essencesData,
        wishlist,
    ) {
        if (selectedIds.size === 0) return [];

        const selectedWeapons = Array.from(selectedIds)
            .map((id) => weaponsList.find((w) => w.id === id))
            .filter(Boolean);
        const dungeonMap = {};

        const allDungeons = new Set();
        Object.values(essencesData).forEach((essence) => {
            if (essence.obtain) {
                essence.obtain.forEach((d) => allDungeons.add(d));
            }
        });

        allDungeons.forEach((dungeonId) => {
            const dungeonEssences = Object.values(essencesData).filter(
                (essence) => essence.obtain && essence.obtain.includes(dungeonId)
            );

            selectedWeapons.forEach((wp) => {
                const matchedSkills = wp.skills.filter((skillId) =>
                    dungeonEssences.some((essence) =>
                        essence.skills.some((s) => s.id === skillId)
                    )
                );

                const matchCount = matchedSkills.length;
                if (matchCount === 0) return;

                let effectiveCount = matchCount;
                if (wishlist && primaryId !== wp.id) {
                    const secData = wishlist.secondary.find(
                        (s) => s.weapon.id === wp.id,
                    );
                    if (secData) {
                        effectiveCount = matchedSkills.filter((skillId) => {
                            const stat = secData.stats.find(
                                (s) => s.id === skillId,
                            );
                            return stat ? !stat.isConflict : true;
                        }).length;
                    }
                }

                let bestEssence = null;
                let bestEssenceMatchCount = -1;
                let bestEssenceRarity = -1;
                let bestEssenceLevelSum = -1;

                dungeonEssences.forEach((essence) => {
                    const essenceSkillIds = essence.skills.map((s) => s.id);
                    const essenceMatchCount = wp.skills.filter((s) =>
                        essenceSkillIds.includes(s)
                    ).length;
                    if (essenceMatchCount === 0) return;

                    const essenceLevelSum = essence.skills.reduce(
                        (sum, s) => sum + s.level,
                        0,
                    );

                    const isBetter =
                        !bestEssence ||
                        essenceMatchCount > bestEssenceMatchCount ||
                        (essenceMatchCount === bestEssenceMatchCount &&
                            essence.rarity > bestEssenceRarity) ||
                        (essenceMatchCount === bestEssenceMatchCount &&
                            essence.rarity === bestEssenceRarity &&
                            essenceLevelSum > bestEssenceLevelSum);

                    if (isBetter) {
                        bestEssence = essence;
                        bestEssenceMatchCount = essenceMatchCount;
                        bestEssenceRarity = essence.rarity;
                        bestEssenceLevelSum = essenceLevelSum;
                    }
                });

                if (!dungeonMap[dungeonId]) dungeonMap[dungeonId] = {};
                dungeonMap[dungeonId][wp.id] = {
                    bestEssence: bestEssence || dungeonEssences[0],
                    matchCount,
                    effectiveCount,
                    matchedSkills,
                    eLevelSum: bestEssenceLevelSum > -1 ? bestEssenceLevelSum : 0,
                };
            });
        });

        let results = Object.entries(dungeonMap).map(
            ([dungeonId, weaponsMatched]) => {
                let hasPrimaryPerfect = false;

                const matchedList = Object.entries(weaponsMatched)
                    .map(([wpId, data]) => {
                        if (wpId === primaryId && data.effectiveCount === 3) {
                            hasPrimaryPerfect = true;
                        }
                        return {
                            weapon: selectedWeapons.find((w) => w.id === wpId),
                            ...data,
                        };
                    })
                    .sort((a, b) => {
                        if (a.weapon.id === primaryId) return -1;
                        if (b.weapon.id === primaryId) return 1;
                        return b.effectiveCount - a.effectiveCount;
                    });

                const perfectMatches = matchedList.filter(
                    (m) => m.effectiveCount === 3,
                ).length;

                const pWeapon = wishlist.primary;
                let suggestionBlocks = [];
                let totalSuggestionsCount = 0;

                if (pWeapon && weaponsMatched[pWeapon.id]) {
                    const dungeonEssences = Object.values(essencesData).filter(
                        (e) => e.obtain && e.obtain.includes(dungeonId),
                    );

                    let possibleLocks = pWeapon.skills.filter(
                        (s) =>
                            attr2Skills.includes(s) || attr3Skills.includes(s),
                    );
                    let validLocks = possibleLocks.filter((lockStat) => {
                        return wishlist.secondary.every((sec) => {
                            let wAttr23 = sec.weapon.skills.filter(
                                (s) =>
                                    attr2Skills.includes(s) ||
                                    attr3Skills.includes(s),
                            );
                            return (
                                wAttr23.length === 0 ||
                                wAttr23.includes(lockStat)
                            );
                        });
                    });

                    validLocks.forEach((lockStat) => {
                        let isAttr2 = attr2Skills.includes(lockStat);
                        let block = { lock: lockStat, isAttr2, groups: {} };

                        weaponsList.forEach((wp) => {
                            if (selectedIds.has(wp.id)) return;
                            if (wp.id === "custom_weapon") return;

                            const wAttr23 = wp.skills.filter(
                                (s) =>
                                    attr2Skills.includes(s) ||
                                    attr3Skills.includes(s),
                            );
                            if (
                                wAttr23.length > 0 &&
                                !wAttr23.includes(lockStat)
                            )
                                return;

                            const can3_3 = wp.skills.every((skill) =>
                                dungeonEssences.some((essence) =>
                                    essence.skills.some((s) => s.id === skill)
                                )
                            );

                            if (can3_3) {
                                const wAttr1 = wp.skills.find((s) =>
                                    attr1Skills.includes(s),
                                );
                                if (!wAttr1) return;

                                const isFree = wishlist.attr1.includes(wAttr1);

                                if (isFree || wishlist.attr1.length < 3) {
                                    const groupKey = isFree
                                        ? "FREE_GROUP"
                                        : wAttr1;
                                    if (!block.groups[groupKey]) {
                                        block.groups[groupKey] = {
                                            isFree,
                                            weapons: [],
                                        };
                                    }
                                    block.groups[groupKey].weapons.push(wp);
                                }
                            }
                        });

                        if (Object.keys(block.groups).length > 0) {
                            block.groupsList = Object.entries(block.groups)
                                .map(([key, data]) => {
                                    totalSuggestionsCount +=
                                        data.weapons.length;
                                    return {
                                        attr: key === "FREE_GROUP" ? null : key,
                                        isFree: data.isFree,
                                        weapons: data.weapons
                                            .sort((a, b) => b.rarity - a.rarity)
                                            .slice(0, 16),
                                    };
                                })
                                .sort((a, b) =>
                                    a.isFree === b.isFree
                                        ? 0
                                        : a.isFree
                                          ? -1
                                          : 1,
                                );

                            suggestionBlocks.push(block);
                        }
                    });
                }

                return {
                    dungeonId,
                    matchedList,
                    perfectMatches,
                    totalCovered: matchedList.length,
                    hasPrimaryPerfect,
                    suggestionBlocks,
                    totalSuggestionsCount,
                };
            },
        );

        results.sort((a, b) => {
            if (a.hasPrimaryPerfect && !b.hasPrimaryPerfect) return -1;
            if (!a.hasPrimaryPerfect && b.hasPrimaryPerfect) return 1;
            if (b.perfectMatches !== a.perfectMatches)
                return b.perfectMatches - a.perfectMatches;
            if (b.totalCovered !== a.totalCovered)
                return b.totalCovered - a.totalCovered;
            const isBaseA = locations[a.dungeonId]?.region === "theBase";
            const isBaseB = locations[b.dungeonId]?.region === "theBase";
            if (isBaseA && !isBaseB) return -1;
            if (!isBaseA && isBaseB) return 1;
            return b.totalSuggestionsCount - a.totalSuggestionsCount;
        });

        return results.slice(0, 3);
    }

    function getLocationIcon(dungeonId) {
        const loc = locations[dungeonId];
        if (loc && loc.region) {
            return loc.region;
        }
        return "theHub";
    }

    const regionColors = {
        theBase: "#BCE200",
        wuling: "#00B4A8",
        default: "#00B4A8",
    };

    function getRegionColor(regionId) {
        return regionColors[regionId] || regionColors["default"];
    }

    let collapsedSuggestions = {};

    function toggleSuggestions(dungeonId) {
        collapsedSuggestions[dungeonId] = !collapsedSuggestions[dungeonId];
        collapsedSuggestions = { ...collapsedSuggestions };
    }

    let dimmedWeaponIds = new Set();

    $: {
        let newDimmed = new Set();
        if (selectedWeaponIds.size > 0) {
            let selectedWeaponsDungeons = [];

            Array.from(selectedWeaponIds).forEach((wpId) => {
                let dSet = new Set();
                const wp = allWeapons.find((w) => w.id === wpId);
                if (wp) {
                    // Find all unique dungeons
                    const dungeons = new Set();
                    Object.values(essences).forEach((ess) => {
                        if (ess.obtain) {
                            ess.obtain.forEach((dId) => dungeons.add(dId));
                        }
                    });
                    
                    // Check if all 3 skills of the weapon are dropped in that dungeon
                    dungeons.forEach((dId) => {
                        const dungeonEssences = Object.values(essences).filter(
                            (e) => e.obtain && e.obtain.includes(dId)
                        );
                        const allCovered = wp.skills.every((skillId) =>
                            dungeonEssences.some((e) =>
                                e.skills.some((es) => es.id === skillId)
                            )
                        );
                        if (allCovered) {
                            dSet.add(dId);
                        }
                    });
                }
                selectedWeaponsDungeons.push(dSet);
            });

            let commonDungeons = new Set(selectedWeaponsDungeons[0] || []);
            for (let i = 1; i < selectedWeaponsDungeons.length; i++) {
                commonDungeons = new Set(
                    [...commonDungeons].filter((x) =>
                        selectedWeaponsDungeons[i].has(x),
                    ),
                );
            }

            allWeapons.forEach((wp) => {
                if (selectedWeaponIds.has(wp.id)) return;
                let hasConflict = false;
                let wAttr23 = wp.skills.filter(
                    (s) => attr2Skills.includes(s) || attr3Skills.includes(s),
                );
                if (selectedWeaponIds.size === 1) {
                    const pWp = allWeapons.find(
                        (w) => w.id === primaryWeaponId,
                    );
                    const pAttr23 = pWp
                        ? pWp.skills.filter(
                              (s) =>
                                  attr2Skills.includes(s) ||
                                  attr3Skills.includes(s),
                          )
                        : [];
                    if (
                        wAttr23.length > 0 &&
                        pAttr23.length > 0 &&
                        !wAttr23.some((s) => pAttr23.includes(s))
                    ) {
                        hasConflict = true;
                    }
                } else {
                    if (
                        wAttr23.length > 0 &&
                        wishlistData.lockedAttr23 &&
                        !wAttr23.includes(wishlistData.lockedAttr23)
                    ) {
                        hasConflict = true;
                    }
                }

                let wAttr1 = wp.skills.filter((s) => attr1Skills.includes(s));
                wAttr1.forEach((s) => {
                    if (
                        wishlistData.attr1.length >= 3 &&
                        !wishlistData.attr1.includes(s)
                    ) {
                        hasConflict = true;
                    }
                });

                let canFarm3_3 = false;
                if (!hasConflict && commonDungeons.size > 0) {
                    for (const dId of commonDungeons) {
                        const dungeonEssences = Object.values(essences).filter(
                            (e) => e.obtain && e.obtain.includes(dId)
                        );
                        const allCovered = wp.skills.every((skillId) =>
                            dungeonEssences.some((e) =>
                                e.skills.some((es) => es.id === skillId)
                            )
                        );
                        if (allCovered) {
                            canFarm3_3 = true;
                            break;
                        }
                    }
                }

                if (hasConflict || !canFarm3_3) {
                    newDimmed.add(wp.id);
                }
            });
        }
        dimmedWeaponIds = newDimmed;
    }
</script>

<svelte:head>
    <title>{$t("pages.essences")} - Goyfield</title>
    <meta name="description" content={$t("seo.descriptions.essences")} />
    <meta property="og:title" content={`${$t("pages.essences")} - Goyfield`} />
    <meta property="og:description" content={$t("seo.descriptions.essences")} />
</svelte:head>

<div class="max-w-[100%] min-h-screen flex flex-col xl:flex-row gap-8">
    <h1 class="sr-only">{$t("pages.essences")}</h1>
    <div
        class="w-full xl:w-[45%] flex flex-col xl:border-r border-gray-200 dark:border-[#333] xl:pr-8"
    >
        <div
            class="flex items-center justify-between mb-6 border-b border-gray-200 dark:border-[#333] mt-2"
        >
            <div class="flex gap-6">
                <button
                    class="text-lg font-bold pb-2 border-b-2 transition-colors {activeTab ===
                    'optimizer'
                        ? 'border-[#F9B90C] text-[#21272C] dark:text-white'
                        : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}"
                    on:click={() => (activeTab = "optimizer")}
                >
                    {$t("essencesPage.optimizer")}
                </button>
                <button
                    class="text-lg font-bold pb-2 border-b-2 transition-colors {activeTab ===
                    'inventory'
                        ? 'border-[#F9B90C] text-[#21272C] dark:text-white'
                        : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}"
                    on:click={() => (activeTab = "inventory")}
                >
                    {$t("essencesPage.inventory")}
                </button>
            </div>

            {#if activeTab === "optimizer" && selectedWeaponIds.size > 0}
                <button
                    class="text-xs font-bold text-gray-500 mb-2 dark:text-gray-400 border border-gray-300 dark:border-[#444444] rounded-full px-4 py-1.5 hover:text-[#F9B90C] hover:border-[#F9B90C] hover:bg-white hover:dark:bg-[#FFB200]/80 hover:dark:border-[#FFB200] hover:dark:text-[#E0E0E0] transition-all uppercase tracking-wider"
                    on:click={clearSelection}
                >
                    {$t("essencesPage.reset")}
                </button>
            {:else if activeTab === "inventory" && invSelectedCount > 0}
                <button
                    class="text-xs font-bold text-gray-500 mb-2 dark:text-gray-400 border border-gray-300 dark:border-[#444444] rounded-full px-4 py-1.5 hover:text-[#F9B90C] hover:border-[#F9B90C] hover:bg-white hover:dark:bg-[#FFB200]/80 hover:dark:border-[#FFB200] hover:dark:text-[#E0E0E0] transition-all uppercase tracking-wider"
                    on:click={clearInvFilters}
                >
                    {$t("essencesPage.reset")}
                </button>
            {/if}
        </div>

        {#if activeTab === "optimizer"}
            <div>

                <DataToolbar
                    showSortDropdownButton={true}
                    showSortDirectionButton={true}
                    showFilterDropdownButton={true}
                    showSearchInput={true}
                    isFilterActive={isFilterActive}
                    onFilterReset={resetFilters}
                    bind:searchString={$essenceWeaponSearch}
                    bind:sortDirection={sortDirection}
                >

                    <SortSelectorDropdown
                        slot="sortDropdown"
                        optionList={getWeaponSortOptions()}
                        bind:selectedOption={sortField}
                    />

                    <WeaponFilterDropdown
                        slot="filterDropdown"
                        filters={getWeaponFilters()}
                        onFilterReset={resetFilters}
                        bind:selectedFilters={$essenceWeaponFilters}
                        bind:showOwnedOnly={$essenceWeaponOwnedOnly}
                    />

                </DataToolbar>

            </div>

            <div
                class="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-4 justify-start pb-8"
            >
                {#if !customWeapon}
                    <div class="relative w-full h-full aspect-square">
                        <Tooltip text={$t("essencesPage.addCustomWeapon")} class="w-full h-full block">
                            <button
                                type="button"
                                class="w-full h-full aspect-square rounded-[6px] border-2 border-dashed border-gray-400 dark:border-[#555] hover:border-[#F8B80C] dark:hover:border-[#F8B80C] hover:text-[#F8B80C] dark:hover:text-[#F8B80C] transition-colors flex items-center justify-center text-gray-400 dark:text-gray-500 bg-transparent cursor-pointer"
                                on:click={openCustomModal}
                            >
                                <span class="text-3xl font-bold select-none">+</span>
                            </button>
                        </Tooltip>
                    </div>
                {:else}
                    {@const isSelected = selectedWeaponIds.has(customWeapon.id)}
                    {@const isPrimary = primaryWeaponId === customWeapon.id}

                    <div
                        role="button"
                        tabindex="0"
                        class="relative w-full h-full rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300 group {dimmedWeaponIds.has(
                            customWeapon.id,
                        )
                            ? 'opacity-40 grayscale-[60%]'
                            : 'opacity-100 grayscale-0'}"
                        on:click|preventDefault|stopPropagation={() => toggleWeaponSelection(customWeapon.id)}
                        on:keydown={(e) => e.key === "Enter" && toggleWeaponSelection(customWeapon.id)}
                    >
                        <div
                            class="absolute inset-0 border-[2px] border-white rounded-[6px] z-30 pointer-events-none transition-opacity duration-200 opacity-0 group-hover:opacity-100"
                        ></div>

                        <div class="relative w-full h-full rounded-[6px] overflow-hidden bg-white dark:bg-[#2a2a2a]">
                            <div
                                class="absolute inset-0 bg-gradient-to-br from-[#4a4a4a] to-[#2d2d2d] dark:from-[#3a3a3a] dark:to-[#1a1a1a] transition-all duration-200 group-hover:from-[#5E5E5E] group-hover:to-[#3E3E3E] dark:group-hover:from-[#404040] dark:group-hover:to-[#2C2C2C]"
                            ></div>

                            <div class="absolute inset-0 flex items-center justify-center z-0 bottom-[6px]">
                                <Icon name="sword" class="w-10 h-10 text-white/50 drop-shadow-md" />
                            </div>

                            <div class="absolute bottom-[8px] left-0 right-0 z-20 flex justify-center px-1">
                                <span
                                    class="text-white text-[11px] mb-0.5 font-bold text-center leading-tight line-clamp-2 w-full block"
                                    style="text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 1px 1px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.8);"
                                >
                                    {$t("weaponsList.custom_weapon")}
                                </span>
                            </div>

                            <div
                                class="absolute bottom-0 left-0 w-full h-[6px] z-10"
                                style="background-color: {getRarityColor(customWeapon.rarity)};"
                            ></div>
                        </div>

                        <Tooltip text={$t("essencesPage.editCustomWeapon")} class="absolute -top-2.5 -left-2.5 z-40">
                            <div
                                role="button"
                                tabindex="0"
                                class="w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-colors border-2 bg-[#2A2A2A] border-[#444] text-gray-400 hover:bg-[#333] hover:text-white hover:border-gray-300 cursor-pointer"
                                on:click|preventDefault|stopPropagation={openCustomModal}
                                on:keydown={(e) => e.key === "Enter" && openCustomModal()}
                            >
                                <Icon name="pen" class="w-4 h-4" />
                            </div>
                        </Tooltip>

                        {#if isSelected}
                            <div class="absolute inset-[-3px] border-[3px] border-[#F9B90C] rounded-[9px] z-30 pointer-events-none"></div>

                            <button
                                class="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-lg z-30 transition-colors border-2 {isPrimary
                                    ? 'bg-[#F9B90C] border-[#F9B90C] text-black'
                                    : 'bg-[#2A2A2A] border-[#444] text-gray-400 hover:bg-[#333] hover:text-white'}"
                                on:click|preventDefault|stopPropagation={() => setPrimaryWeapon(customWeapon.id)}
                                title={isPrimary ? $t("essencesPage.primaryWeapon") : $t("essencesPage.makePrimary")}
                            >
                                <Icon name="favorite" class="w-5 h-5" />
                            </button>
                        {/if}
                    </div>
                {/if}

                {#each displayedWeapons as wp (wp.id)}
                    {@const isSelected = selectedWeaponIds.has(wp.id)}
                    {@const isPrimary = primaryWeaponId === wp.id}

                    <div
                        role="button"
                        tabindex="0"
                        class="relative w-full h-full rounded-[6px] cursor-pointer text-left aspect-square transition-all duration-300 {dimmedWeaponIds.has(
                            wp.id,
                        )
                            ? 'opacity-40 grayscale-[60%]'
                            : 'opacity-100 grayscale-0'}"
                        on:click|preventDefault|stopPropagation={() =>
                            toggleWeaponSelection(wp.id)}
                        on:keydown={(e) =>
                            e.key === "Enter" && toggleWeaponSelection(wp.id)}
                    >
                        <WeaponCard
                            weapon={wp}
                            isNew={wp.isNew}
                            asLink={false}
                            className="w-full h-full"
                            hidePot={false}
                        />

                        {#if isSelected}
                            <div
                                class="absolute inset-[-3px] border-[3px] border-[#F9B90C] rounded-[9px] z-30 pointer-events-none"
                            ></div>

                            <button
                                class="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-lg z-30 transition-colors border-2 {isPrimary
                                    ? 'bg-[#F9B90C] border-[#F9B90C] text-black'
                                    : 'bg-[#2A2A2A] border-[#444] text-gray-400 hover:bg-[#333] hover:text-white'}"
                                on:click|preventDefault|stopPropagation={() =>
                                    setPrimaryWeapon(wp.id)}
                                title={isPrimary
                                    ? $t("essencesPage.primaryWeapon")
                                    : $t("essencesPage.makePrimary")}
                            >
                                <Icon name="favorite" class="w-5 h-5" />
                            </button>
                        {/if}
                    </div>
                {/each}
            </div>

            {#if displayLimit < filteredWeapons.length}
                <div use:infiniteScroll class="h-10 w-full mt-4"></div>
            {/if}

            {#if filteredWeapons.length === 0}
                <div
                    class="text-center py-10 text-gray-400 italic flex flex-col items-center bg-gray-50 dark:bg-[#2C2C2C] rounded-2xl border border-dashed dark:border-[#333]"
                >
                    <Icon name="noData" class="w-8 h-8 mb-2 opacity-30" />
                    <p class="text-sm">
                        {$t("emptyState.noData") || "No weapons found"}
                    </p>
                </div>
            {/if}
        {:else if activeTab === "inventory"}
            <div class="flex flex-col gap-6 pt-2 pb-8">
                <div class="flex flex-col gap-2">

                    <GroupTitle>
                        {$t("essencesPage.attr1")}
                    </GroupTitle>

                    <SelectableParamList
                        paramBox={SkillParamBox}
                        paramList={attr1Skills}
                        maxSelectedParams={1}
                        bind:selectedParamSet={invAttr1Set}
                    />

                </div>

                <div class="flex flex-col gap-2">

                    <GroupTitle>
                        {$t("essencesPage.attr2")}
                    </GroupTitle>

                    <SelectableParamList
                        paramBox={SkillParamBox}
                        paramList={attr2Skills}
                        maxSelectedParams={1}
                        bind:selectedParamSet={invAttr2Set}
                    />

                </div>

                <div class="flex flex-col gap-2">

                    <GroupTitle>
                        {$t("essencesPage.attr3")}
                    </GroupTitle>

                    <SelectableParamList
                        paramBox={SkillParamBox}
                        paramList={attr3Skills}
                        maxSelectedParams={1}
                        bind:selectedParamSet={invAttr3Set}
                    />

                </div>

            </div>
        {/if}
    </div>

    <BottomSheet
        bind:isOpen={isBottomSheetOpen}
        title={activeTab === 'optimizer' ? ($t("essencesPage.optimizerResults") || "Optimization Results") : ($t("essencesPage.suitableWeapons") || "Suitable Weapons")}
        showReset={activeTab === 'optimizer' ? selectedWeaponIds.size > 0 : invSelectedCount > 0}
        onReset={activeTab === 'optimizer' ? clearSelection : clearInvFilters}
        resetLabel={$t("essencesPage.reset") || "Reset"}
        className="w-full xl:w-[55%] flex flex-col pb-8 pt-2"
    >
        {#if activeTab === "optimizer"}
            {#if selectedWeaponIds.size === 0}
                <div
                    class="flex-grow flex flex-col items-center justify-center text-center py-20 opacity-50"
                >
                    <Icon name="noData" class="w-16 h-16 mb-4 text-gray-500" />
                    <h3
                        class="text-xl font-bold dark:text-white text-gray-800 mb-2"
                    >
                        {$t("essencesPage.nothingSelected")}
                    </h3>
                    <p class="text-sm dark:text-gray-400">
                        {$t("essencesPage.clickToStart")}
                    </p>
                </div>
            {:else if optimizerResults.length === 0}
                <div class="text-center py-10 dark:text-gray-400">
                    {$t("essencesPage.noEssencesFound")}
                </div>
            {:else}
                <div class="flex flex-col gap-4">
                    {#each optimizerResults as dungeon}
                        {@const locData = locations[dungeon.dungeonId] || {}}
                        {@const firstEnemyId =
                            locData.enemyIds && locData.enemyIds.length > 0
                                ? locData.enemyIds[0]
                                : null}
                        {@const enemyMapping = firstEnemyId ? enemyVariantMap[firstEnemyId] : null}
                        {@const baseEnemyId = enemyMapping ? enemyMapping.baseId : firstEnemyId}
                        {@const enemyVariant = enemyMapping?.postfix}
                        {@const enemyUrl = firstEnemyId ? getEnemyUrl(baseEnemyId, $splitEquipmentView, { variant: enemyVariant }) : ''}
                        {@const regionId = getLocationIcon(dungeon.dungeonId)}
                        {@const rColor = getRegionColor(regionId)}

                        <div
                            class="bg-white dark:bg-[#1A1A1A] rounded-xl overflow-hidden shadow-sm"
                        >
                            <div
                                class="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-[#202020] border-l-4"
                                style="border-left-color: {rColor};"
                            >
                                <Icon
                                    name={regionId}
                                    class="w-5 h-5 shrink-0"
                                    style="color: {rColor};"
                                />
                                <h3
                                    class="text-md font-bold text-gray-900 dark:text-white"
                                >
                                    {$t(`energyPoints.${dungeon.dungeonId}`) ||
                                        dungeon.dungeonId}
                                </h3>
                            </div>

                            <div
                                class="px-4 py-3 flex flex-wrap gap-4 justify-between items-center border-b border-gray-200 dark:border-[#333]"
                            >
                                <div class="flex items-center gap-3 group">
                                    <div
                                        class="w-12 h-12 rounded-full border border-gray-400 dark:border-gray-600 bg-[#111] overflow-hidden flex-shrink-0 outline-gray-300 group-hover:outline group-hover:outline-white hover:shadow-lg transition-all duration-200"
                                    >
                                        {#if firstEnemyId}
                                            <a 
                                                href={enemyUrl}
                                                class="block w-full h-full overflow-hidden transition-all cursor-pointer rounded-[inherit]"
                                            >
                                                <img
                                                    src={`/images/enemies/${baseEnemyId}.png`}
                                                    alt={$t(`enemies.${baseEnemyId}`)}
                                                    class="w-full h-full object-cover"
                                                    on:error={(e) => (e.target.src = "/images/boss_placeholder.png")}
                                                />
                                            </a>
                                        {:else}
                                            <img
                                                src="/images/boss_placeholder.png"
                                                alt="boss"
                                                class="w-full h-full object-cover rounded-[inherit]"
                                            />
                                        {/if}
                                    </div>
                                    <div>
                                        <div
                                            class="text-md font-bold text-gray-900 dark:text-[#E0E0E0]"
                                        >
                                            {#if firstEnemyId}
                                                <a 
                                                    href={enemyUrl}
                                                    class="text-md font-bold text-gray-900 dark:text-[#E0E0E0] group-hover:text-black group-hover:dark:text-white transition-opacity block w-max"
                                                >
                                                    {$t(`enemies.${baseEnemyId}`)}
                                                </a>
                                            {:else}
                                                <div class="text-md font-bold text-gray-900 dark:text-[#E0E0E0]">
                                                    {$t("essencesPage.unknownBoss")}
                                                </div>
                                            {/if}
                                        </div>
                                        <div
                                            class="flex items-center gap-2 mt-0.5"
                                        >
                                            <span
                                                class="text-xs text-gray-500 dark:text-gray-400"
                                            >
                                                {$t("essencesPage.covers")}
                                                {dungeon.perfectMatches}/{selectedWeaponIds.size}
                                                {$t(
                                                    "essencesPage.selectedWeapons",
                                                )}
                                            </span>
                                            {#if wishlistData.totalConflicts > 0}
                                                <span
                                                    class="text-[10px] font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30 px-1.5 py-0.5 rounded border border-red-200 dark:border-red-800/50"
                                                >
                                                    {$t(
                                                        "essencesPage.conflicts",
                                                    )}
                                                    {wishlistData.totalConflicts}
                                                </span>
                                            {/if}
                                        </div>
                                    </div>
                                </div>
                                <div class="flex items-center gap-2">
                                    <Button
                                        variant="roundSmall"
                                        color="gray"
                                        onClick={() => openEssencesModal(dungeon.dungeonId)}
                                        title={$t("essencesPage.viewEssences") || "Essences"}
                                    >
                                        <span class="flex items-center justify-center">
                                            <Icon name="essence" class="w-4 h-4 text-current" />
                                        </span>
                                    </Button>
                                    <Button
                                        variant="roundSmall"
                                        color="gray"
                                        onClick={() => {
                                            const mapUrl =
                                                locData.url || locData.URL;
                                            if (mapUrl)
                                                window.open(mapUrl, "_blank");
                                        }}
                                    >
                                        <span class="flex items-center gap-2">
                                            {$t("essencesPage.openInMap")}
                                            <Icon
                                                name="sendToLink"
                                                class="w-3 h-3"
                                            />
                                        </span>
                                    </Button>
                                </div>
                            </div>

                            <div
                                class="px-4 py-3 bg-gray-50/50 dark:bg-[#202020] border-b border-gray-200 dark:border-[#333]"
                            >
                                <div
                                    class="text-[11px] font-bold text-gray-500 mb-2"
                                >
                                    {$t("essencesPage.requiredToSelect")}
                                </div>
                                <div class="flex flex-col gap-2">
                                    <div class="flex items-center gap-2">
                                        <span
                                            class="text-xs font-medium text-gray-700 dark:text-gray-300 w-[80px] shrink-0"
                                        >
                                            {$t("essencesPage.attr1")}:
                                        </span>
                                        <div class="flex flex-wrap gap-1.5">
                                            {#each wishlistData.attr1 as stat}
                                                <div
                                                    class="px-2 py-0.5 rounded text-[11px] font-bold border bg-[#F9B90C]/10 text-[#d9a009] dark:text-[#F9B90C] border-[#F9B90C]/30"
                                                >
                                                    {$t(`skills.${stat}`) ||
                                                        stat}
                                                </div>
                                            {/each}
                                            {#each Array(Math.max(0, 3 - wishlistData.attr1.length)) as _}
                                                <div
                                                    class="px-2 py-0.5 rounded text-[11px] font-bold border border-dashed border-gray-400 text-gray-500 dark:text-gray-400 bg-transparent"
                                                >
                                                    {$t("essencesPage.anyAttr")}
                                                </div>
                                            {/each}
                                        </div>
                                    </div>
                                    {#if wishlistData.lockedAttr23}
                                        <div class="flex items-center gap-2">
                                            <span
                                                class="text-xs font-medium text-gray-700 dark:text-gray-300 w-[80px] shrink-0"
                                            >
                                                {attr2Skills.includes(
                                                    wishlistData.lockedAttr23,
                                                )
                                                    ? $t("essencesPage.attr2")
                                                    : $t("essencesPage.attr3")}:
                                            </span>
                                            <div class="flex flex-wrap gap-1.5">
                                                <div
                                                    class="px-2 py-0.5 rounded text-[11px] font-bold border bg-[#00B4A8]/10 text-[#009288] dark:text-[#00B4A8] border-[#00B4A8]/30"
                                                >
                                                    {$t(
                                                        `skills.${wishlistData.lockedAttr23}`,
                                                    ) ||
                                                        wishlistData.lockedAttr23}
                                                </div>
                                            </div>
                                        </div>
                                    {/if}
                                </div>
                            </div>

                            <div class="p-4 flex flex-col gap-3">
                                {#each dungeon.matchedList as match}
                                    {@const isPrimary =
                                        wishlistData.primary &&
                                        wishlistData.primary.id ===
                                            match.weapon.id}
                                    {@const secData = !isPrimary
                                        ? wishlistData.secondary.find(
                                              (s) =>
                                                  s.weapon.id ===
                                                  match.weapon.id,
                                          )
                                        : null}

                                    <div
                                        class="flex items-center gap-3 bg-gray-50 dark:bg-[#252525] rounded-lg p-3"
                                    >
                                        <div
                                            class="relative w-12 h-12 flex-shrink-0 group/icon"
                                        >
                                            {#if match.weapon.id === "custom_weapon"}
                                                <div
                                                    class="block w-full h-full rounded border border-gray-300 dark:border-[#333] border-b-[3px] border-b-[#F4700C] scale-110 overflow-hidden bg-gradient-to-br from-gray-50 to-gray-200 dark:from-[#3a3a3a] dark:to-[#1a1a1a] flex items-center justify-center shadow-sm"
                                                >
                                                    <Icon name="sword" class="w-5 h-5 text-gray-400 dark:text-gray-300" />
                                                </div>
                                            {:else}
                                                <button
                                                    type="button"
                                                    on:click={() => openItemModal(match.weapon.id)}
                                                    class="block w-full h-full rounded border border-gray-300 dark:border-[#333] border-b-[3px] scale-110 overflow-hidden bg-gradient-to-br from-gray-50 to-gray-200 dark:from-[#3a3a3a] dark:to-[#1a1a1a] flex items-center justify-center shadow-sm transition-all duration-300 hover:ring-2 hover:ring-white dark:hover:ring-white hover:border-white cursor-pointer"
                                                    style="border-bottom-color: {getRarityColor(
                                                        match.weapon.rarity
                                                    )};"
                                                >
                                                    <Image
                                                        id={match.weapon.id}
                                                        interactive={true}
                                                        variant="weapon-icon"
                                                        className="w-full h-full scale-110 pt-1 pr-0.5 object-contain drop-shadow-md rotate-[0.01deg] transition-transform duration-300 group-hover/icon:scale-110"
                                                        alt={match.weapon.name}
                                                    />
                                                </button>
                                            {/if}
                                            {#if isPrimary}
                                                <div
                                                    class="absolute -top-1.5 -right-1.5 bg-[#F9B90C] text-black w-5 h-5 rounded-full flex items-center justify-center shadow-md border-2 border-white dark:border-[#252525] z-10 pointer-events-none"
                                                    title={$t(
                                                        "essencesPage.primaryWeapon",
                                                    )}
                                                >
                                                    <Icon name="favorite" class="w-3 h-3" />
                                                </div>
                                            {/if}
                                        </div>

                                        <div class="flex flex-col flex-1">
                                            <div
                                                class="text-sm font-bold text-gray-900 dark:text-[#E0E0E0]"
                                            >
                                                {$t(
                                                    `weaponsList.${match.weapon.id}`,
                                                ) || match.weapon.name}
                                                <span
                                                    class="ml-1 {match.effectiveCount ===
                                                    3
                                                        ? 'text-[#4ADE80]'
                                                        : match.effectiveCount ===
                                                            2
                                                          ? 'text-[#F9B90C]'
                                                          : 'text-gray-500'}"
                                                >
                                                    ({match.effectiveCount}/3)
                                                </span>
                                            </div>

                                            <div
                                                class="flex flex-wrap gap-2 mt-1"
                                            >
                                                {#each [...match.weapon.skills].sort( (a, b) => {
                                                        const isCoveredA = match.matchedSkills.includes(a);
                                                        const isConflictA = secData ? secData.stats.find((s) => s.id === a)?.isConflict : false;
                                                        const rankA = !isCoveredA ? 2 : isConflictA ? 1 : 0;

                                                        const isCoveredB = match.matchedSkills.includes(b);
                                                        const isConflictB = secData ? secData.stats.find((s) => s.id === b)?.isConflict : false;
                                                        const rankB = !isCoveredB ? 2 : isConflictB ? 1 : 0;

                                                        return rankA - rankB;
                                                    }, ) as skillId}
                                                    {@const isCovered =
                                                        match.matchedSkills.includes(
                                                            skillId,
                                                        )}
                                                    {@const isConflict = secData
                                                        ? secData.stats.find(
                                                              (s) =>
                                                                  s.id ===
                                                                  skillId,
                                                          )?.isConflict
                                                        : false}

                                                    {#if !isCovered}
                                                        <Tooltip
                                                            text={$t(
                                                                "essencesPage.missingAttribute",
                                                            )}
                                                        >
                                                            <div
                                                                class="px-2 py-0.5 rounded text-[11px] font-bold border bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"
                                                            >
                                                                {$t(
                                                                    `skills.${skillId}`,
                                                                ) || skillId}
                                                                {$t(
                                                                    "essencesPage.missing",
                                                                )}
                                                            </div>
                                                        </Tooltip>
                                                    {:else if isConflict}
                                                        <Tooltip
                                                            text={$t(
                                                                "essencesPage.attributeConflict",
                                                            )}
                                                        >
                                                            <div
                                                                class="px-2 py-0.5 rounded text-[11px] font-bold border bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"
                                                            >
                                                                {$t(
                                                                    `skills.${skillId}`,
                                                                ) || skillId}
                                                            </div>
                                                        </Tooltip>
                                                    {:else}
                                                        <div
                                                            class="px-2 py-0.5 rounded text-[11px] font-bold border bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-[#4ADE80] border-green-300 dark:border-green-800"
                                                        >
                                                            {$t(
                                                                `skills.${skillId}`,
                                                            ) || skillId}
                                                        </div>
                                                    {/if}
                                                {/each}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            class="w-7 h-7 rounded-md bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white flex items-center justify-center transition-colors border select-none border-red-500/30 flex-shrink-0 cursor-pointer ml-2"
                                            title={$t("common.remove") ||
                                                "Remove"}
                                            on:click|preventDefault|stopPropagation={() =>
                                                toggleWeaponSelection(
                                                    match.weapon.id,
                                                )}
                                        >
                                            −
                                        </button>
                                    </div>
                                {/each}
                            </div>
                            {#if dungeon.suggestionBlocks && dungeon.suggestionBlocks.length > 0}
                                <div
                                    class="px-4 py-3 bg-[#F9B90C]/5 dark:bg-[#F9B90C]/[0.03] border-t border-[#F9B90C]/20 transition-all"
                                >
                                    <button
                                        type="button"
                                        class="flex items-center justify-between w-full mb-2 cursor-pointer hover:opacity-80 transition-opacity outline-none"
                                        on:click={() =>
                                            toggleSuggestions(
                                                dungeon.dungeonId,
                                            )}
                                    >
                                        <div class="flex items-center gap-2">
                                            <span class="text-[12px] font-bold text-[#3AC76D] dark:text-[#4ADE80]">
                                                {$t("essencesPage.simultaneousFarming")}
                                            </span>
                                        </div>
                                        <Icon name="arrowDown" class="w-3 h-3 text-[#F9B90C] transition-transform duration-300 {collapsedSuggestions[dungeon.dungeonId]
                                                ? 'rotate-180'
                                                : ''}" />
                                    </button>

                                    {#if !collapsedSuggestions[dungeon.dungeonId]}
                                        <div class="flex flex-col gap-4 mt-3">
                                            {#each dungeon.suggestionBlocks as block}
                                                <div
                                                    class="flex flex-col gap-2"
                                                >
                                                    <div
                                                        class="text-[11px] font-bold text-gray-600 dark:text-gray-400"
                                                    >
                                                        {$t(
                                                            "essencesPage.ifLock",
                                                        )}
                                                        {block.isAttr2
                                                            ? $t(
                                                                  "essencesPage.attr2",
                                                              )
                                                            : $t(
                                                                  "essencesPage.attr3",
                                                              )}:
                                                        <span
                                                            class="text-[#00B4A8] bg-[#00B4A8]/10 px-1.5 text-[11px] py-0.5 rounded ml-1 border border-[#00B4A8]/30"
                                                        >
                                                            {$t(
                                                                `skills.${block.lock}`,
                                                            ) || block.lock}
                                                        </span>
                                                    </div>

                                                    <div
                                                        class="flex flex-col gap-2"
                                                    >
                                                        {#each block.groupsList as group}
                                                            <div
                                                                class="bg-white/50 dark:bg-[#252525]/50 rounded-lg p-2 border border-gray-100 dark:border-[#333]"
                                                            >
                                                                <div
                                                                    class="flex items-center gap-1.5 mb-2"
                                                                >
                                                                    {#if group.isFree}
                                                                        <span
                                                                            class="text-[11px] font-bold text-[#4ADE80]"
                                                                        >
                                                                            {$t(
                                                                                "essencesPage.attrAlreadySelected",
                                                                            )}
                                                                        </span>
                                                                    {:else}
                                                                        <span
                                                                            class="text-[11px] font-bold text-gray-500 dark:text-gray-400"
                                                                        >
                                                                            {$t(
                                                                                "essencesPage.addAttr1",
                                                                            )}:
                                                                        </span>
                                                                        <div
                                                                            class="px-1.5 py-0.5 rounded text-[11px] font-bold border bg-[#F9B90C]/10 text-[#d9a009] dark:text-[#F9B90C] border-[#F9B90C]/30"
                                                                        >
                                                                            {$t(
                                                                                `skills.${group.attr}`,
                                                                            ) ||
                                                                                group.attr}
                                                                        </div>
                                                                    {/if}
                                                                </div>

                                                                <div
                                                                    class="flex flex-wrap gap-2"
                                                                >
                                                                    {#each group.weapons as wp}
                                                                        <div
                                                                            class="group/weapon relative flex items-center justify-between bg-white dark:bg-[#1A1A1A] rounded-[6px] border border-gray-200 dark:border-[#444] shadow-sm transition-all overflow-hidden pr-1.5"
                                                                            style="min-height: 36px;"
                                                                        >
                                                                            <div
                                                                                class="relative w-10 h-full flex items-center justify-center dark:border-[#333] bg-gradient-to-br from-gray-50 to-gray-200 dark:from-[#3a3a3a] dark:to-[#1a1a1a] flex-shrink-0"
                                                                                style="border-left: 3px solid {getRarityColor(
                                                                                    wp
                                                                                        .rarity
                                                                                )};"
                                                                            >
                                                                                {#if wp.id === "custom_weapon"}
                                                                                    <div class="w-full h-full flex items-center justify-center">
                                                                                        <Icon name="sword" class="w-4 h-4 text-gray-400 dark:text-gray-300" />
                                                                                    </div>
                                                                                {:else}
                                                                                    <button
                                                                                        type="button"
                                                                                        on:click={() => openItemModal(wp.id)}
                                                                                        class="w-full h-full flex items-center justify-center hover:ring-2 hover:ring-white/70 ring-inset duration-300 cursor-pointer"
                                                                                    >
                                                                                        <Image
                                                                                            id={wp.id}
                                                                                            interactive={true}
                                                                                            variant="weapon-icon"
                                                                                            className="w-[90%] h-[90%] object-contain drop-shadow-sm scale-110"
                                                                                        />
                                                                                    </button>
                                                                                {/if}
                                                                            </div>

                                                                            <span
                                                                                class="text-[11px] font-bold text-gray-800 dark:text-[#E0E0E0] whitespace-nowrap px-2 flex-1 truncate"
                                                                            >
                                                                                {$t(
                                                                                    `weaponsList.${wp.id}`,
                                                                                ) ||
                                                                                    wp.name}
                                                                            </span>

                                                                            <button
                                                                                type="button"
                                                                                class="w-5 h-5 rounded-md bg-[#4ADE80]/10 text-[#4ADE80] hover:bg-[#4ADE80] hover:text-white flex items-center justify-center select-none transition-colors border border-[#4ADE80]/30 flex-shrink-0 cursor-pointer"
                                                                                title={$t(
                                                                                    "common.add",
                                                                                ) ||
                                                                                    "Add"}
                                                                                on:click|preventDefault|stopPropagation={() =>
                                                                                    toggleWeaponSelection(
                                                                                        wp.id,
                                                                                    )}
                                                                            >
                                                                                +
                                                                            </button>
                                                                        </div>
                                                                    {/each}
                                                                </div>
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
                    {/each}
                </div>
            {/if}
        {:else if activeTab === "inventory"}
            {#if invSelectedCount === 0}
                <div
                    class="flex-grow flex flex-col items-center justify-center text-center py-20 opacity-50"
                >
                    <Icon name="noData" class="w-16 h-16 mb-4 text-gray-500" />
                    <h3
                        class="text-xl font-bold dark:text-white text-gray-800 mb-2"
                    >
                        {$t("essencesPage.invEmptyTitle")}
                    </h3>
                    <p class="text-sm dark:text-gray-400 max-w-sm">
                        {$t("essencesPage.invEmptyDesc")}
                    </p>
                </div>
            {:else if invMatches.length === 0}
                <div class="text-center py-10 dark:text-gray-400">
                    {$t("essencesPage.noWeaponsFound")}
                </div>
            {:else}
                <div class="flex flex-col gap-8">
                    {#if invGroup3.length > 0}
                        <div>
                            <div
                                class="flex items-center gap-3 mb-4 border-b border-[#4ADE80]/30 pb-2"
                            >
                                <div
                                    class="w-2 h-6 bg-[#4ADE80] rounded-full"
                                ></div>
                                <h3 class="text-lg font-bold text-[#4ADE80]">
                                    {$t("essencesPage.perfectMatch")} (3/3)
                                </h3>
                            </div>
                            <div
                                class="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-4"
                            >
                                {#each invGroup3 as match (match.weapon.id)}
                                    <div
                                        class="w-full aspect-square relative rounded-[6px] border-2 border-[#4ADE80]/50 shadow-[0_0_10px_rgba(74,222,128,0.2)]"
                                    >
                                        <WeaponCard
                                            weapon={match.weapon}
                                            isNew={match.weapon.isNew}
                                            asLink={false}
                                            onClick={() => openItemModal(match.weapon.id)}
                                            className="w-full h-full"
                                        />
                                    </div>
                                {/each}
                            </div>
                        </div>
                    {/if}

                    {#if invGroup2.length > 0}
                        <div>
                            <div
                                class="flex items-center gap-3 mb-4 border-b border-[#F9B90C]/30 pb-2"
                            >
                                <div
                                    class="w-2 h-6 bg-[#F9B90C] rounded-full"
                                ></div>
                                <h3 class="text-lg font-bold text-[#F9B90C]">
                                    {$t("essencesPage.partialMatch")} (2/3)
                                </h3>
                            </div>
                            <div
                                class="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-4"
                            >
                                {#each invGroup2 as match (match.weapon.id)}
                                    <div
                                        class="w-full aspect-square relative rounded-[6px]"
                                    >
                                        <WeaponCard
                                            weapon={match.weapon}
                                            isNew={match.weapon.isNew}
                                            asLink={false}
                                            onClick={() => openItemModal(match.weapon.id)}
                                            className="w-full h-full"
                                        />
                                    </div>
                                {/each}
                            </div>
                        </div>
                    {/if}

                    {#if invGroup1.length > 0}
                        <div>
                            <div
                                class="flex items-center gap-3 mb-4 border-b border-gray-400/30 pb-2"
                            >
                                <div
                                    class="w-2 h-6 bg-gray-400 rounded-full"
                                ></div>
                                <h3
                                    class="text-lg font-bold text-gray-500 dark:text-gray-400"
                                >
                                    {$t("essencesPage.minimalMatch")} (1/3)
                                </h3>
                            </div>
                            <div
                                class="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-4"
                            >
                                {#each invGroup1 as match (match.weapon.id)}
                                    <div
                                        class="w-full aspect-square relative rounded-[6px]"
                                    >
                                        <WeaponCard
                                            weapon={match.weapon}
                                            isNew={match.weapon.isNew}
                                            asLink={false}
                                            onClick={() => openItemModal(match.weapon.id)}
                                            className="w-full h-full"
                                        />
                                    </div>
                                {/each}
                            </div>
                        </div>
                    {/if}
                </div>
            {/if}
        {/if}
    </BottomSheet>
</div>

{#if !isBottomSheetOpen}
    {#if (activeTab === 'optimizer' && selectedWeaponIds.size > 0) || (activeTab === 'inventory' && invSelectedCount > 0)}
        <button
            type="button"
            class="xl:hidden fixed bottom-6 right-6 z-40 w-14 h-14 bg-[#F9B90C] hover:bg-[#FFC01E] text-black rounded-full shadow-lg flex items-center justify-center transition-all active:scale-95 border border-white dark:border-[#1A1A1A] cursor-pointer"
            on:click={() => (isBottomSheetOpen = true)}
            title="Results"
        >
            <Icon name="inbox" class="w-6 h-6 text-black" />
        </button>
    {/if}
{/if}

{#if isEssenceModalOpen && activeDungeonId}
  {@const dungeonAttrs = getDungeonAttributes(activeDungeonId)}
  {@const regionId = getLocationIcon(activeDungeonId)}
  {@const rColor = getRegionColor(regionId)}
  <Modal isOpen={isEssenceModalOpen} on:close={closeEssencesModal}>
    <div
      class="relative bg-white rounded-2xl dark:bg-[#383838] dark:border-[#444444] p-6 md:p-8 w-full max-w-3xl shadow-2xl border border-gray-100 flex flex-col max-h-[90vh]"
      transition:scale={{ duration: 200, start: 0.95 }}
    >
      <div class="flex justify-between items-start mb-6 shrink-0 border-b border-gray-100 dark:border-[#444444] pb-4">
        <h3 class="text-xl md:text-2xl font-bold font-sdk dark:text-[#FDFDFD] text-[#21272C] flex items-start gap-2.5 pr-4 leading-tight">
          <Icon name={regionId} class="w-7 h-7 shrink-0 mt-0.5" style="color: {rColor};" />
          <span>{$t(`energyPoints.${activeDungeonId}`) || activeDungeonId}</span>
        </h3>
        <button 
          on:click={closeEssencesModal}
          class="text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors p-1 shrink-0"
        >
          <Icon name="close" class="w-6 h-6" />
        </button>
      </div>

      <div class="overflow-y-auto custom-scrollbar pr-3 space-y-6 text-sm dark:text-[#B7B6B3] text-gray-600 leading-relaxed flex-1">
        
        <section>
          <h4 class="text-base font-bold text-gray-900 dark:text-[#E0E0E0] mb-3">
            {$t("essencesPage.attr1") || "Attribute 1"}
          </h4>
          {#if dungeonAttrs.attr1.length > 0}
            <div class="flex flex-wrap gap-2">
              {#each dungeonAttrs.attr1 as skill}
                <div class="h-[32px] px-3 rounded flex items-center justify-center gap-1.5 border border-gray-400/30 dark:border-[#444444] bg-gray-300/40 dark:bg-[#424242] text-black dark:text-[#E0E0E0] shadow-sm select-none">
                  {#if skillIcons[skill]}
                    <div class="w-5 h-5 bg-[#2A2A2A] border border-[#3A3A3A] rounded-[4px] flex items-center justify-center shrink-0">
                      <Icon name={skillIcons[skill]} class="w-3.5 h-3.5 text-white" />
                    </div>
                  {/if}
                  <span class="text-xs font-bold">{$t(`skills.${skill}`) || skill}</span>
                </div>
              {/each}
            </div>
          {:else}
            <p class="text-xs text-gray-400 italic">{$t("emptyState.noData") || "No attributes"}</p>
          {/if}
        </section>

        <section>
          <h4 class="text-base font-bold text-gray-900 dark:text-[#E0E0E0] mb-3">
            {$t("essencesPage.attr2") || "Attribute 2"}
          </h4>
          {#if dungeonAttrs.attr2.length > 0}
            <div class="flex flex-wrap gap-2">
              {#each dungeonAttrs.attr2 as skill}
                <div class="h-[32px] px-3 rounded flex items-center justify-center gap-1.5 border border-gray-400/30 dark:border-[#444444] bg-gray-300/40 dark:bg-[#424242] text-black dark:text-[#E0E0E0] shadow-sm select-none">
                  {#if skillIcons[skill]}
                    {#if elementColors[skill]}
                      <Icon name={skillIcons[skill]} class="w-4 h-4 shrink-0 {elementColors[skill]}" />
                    {:else}
                      <div class="w-5 h-5 bg-[#2A2A2A] border border-[#3A3A3A] rounded-[4px] flex items-center justify-center shrink-0">
                        <Icon name={skillIcons[skill]} class="w-3.5 h-3.5 text-white" />
                      </div>
                    {/if}
                  {/if}
                  <span class="text-xs font-bold {elementColors[skill] || ''}">{$t(`skills.${skill}`) || skill}</span>
                </div>
              {/each}
            </div>
          {:else}
            <p class="text-xs text-gray-400 italic">{$t("emptyState.noData") || "No attributes"}</p>
          {/if}
        </section>

        <section>
          <h4 class="text-base font-bold text-gray-900 dark:text-[#E0E0E0] mb-3">
            {$t("essencesPage.attr3") || "Attribute 3"}
          </h4>
          {#if dungeonAttrs.attr3.length > 0}
            <div class="flex flex-wrap gap-2">
              {#each dungeonAttrs.attr3 as skill}
                <div class="h-[32px] px-3 rounded flex items-center justify-center gap-1.5 border border-gray-400/30 dark:border-[#444444] bg-gray-300/40 dark:bg-[#424242] text-black dark:text-[#E0E0E0] shadow-sm select-none">
                  {#if skillIcons[skill]}
                    <Icon name={skillIcons[skill]} class="w-4 h-4 shrink-0 text-current" />
                  {/if}
                  <span class="text-xs font-bold">{$t(`skills.${skill}`) || skill}</span>
                </div>
              {/each}
            </div>
          {:else}
            <p class="text-xs text-gray-400 italic">{$t("emptyState.noData") || "No attributes"}</p>
          {/if}
        </section>

      </div>

      <div class="mt-6 pt-4 flex justify-end shrink-0 border-t border-gray-100 dark:border-[#444444]">
        <div class="w-auto min-w-[120px]">
          <Button variant="round" color="gray" onClick={closeEssencesModal}>
            {$t("privacy.close")}
          </Button>
        </div>
      </div>
    </div>
  </Modal>
{/if}

<Modal isOpen={isCustomModalOpen} on:close={closeCustomModal}>
    <div class="bg-white dark:bg-[#383838] dark:border-[#444444] text-gray-900 dark:text-white rounded-2xl p-6 w-full max-w-lg shadow-xl border border-gray-200 flex flex-col gap-6">
        <div class="flex items-center justify-between border-b border-gray-100 dark:border-[#444] pb-4">
            <h2 class="text-xl font-bold">
                {$t("weaponsList.custom_weapon")}
            </h2>
            <button
                type="button"
                class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1 cursor-pointer"
                on:click={closeCustomModal}
            >
                <Icon name="close" class="w-5 h-5" />
            </button>
        </div>

        <div class="flex flex-col gap-6 max-h-[60vh] overflow-y-auto pr-1">
            <div class="flex flex-col gap-2">
                <GroupTitle>
                    {$t("essencesPage.attr1")}
                </GroupTitle>
                <SelectableParamList
                    paramBox={SkillParamBox}
                    paramList={attr1Skills}
                    maxSelectedParams={1}
                    bind:selectedParamSet={modalAttr1Set}
                />
            </div>

            <div class="flex flex-col gap-2">
                <GroupTitle>
                    {$t("essencesPage.attr2")}
                </GroupTitle>
                <SelectableParamList
                    paramBox={SkillParamBox}
                    paramList={attr2Skills}
                    maxSelectedParams={1}
                    bind:selectedParamSet={modalAttr2Set}
                />
            </div>

            <div class="flex flex-col gap-2">
                <GroupTitle>
                    {$t("essencesPage.attr3")}
                </GroupTitle>
                <SelectableParamList
                    paramBox={SkillParamBox}
                    paramList={attr3Skills}
                    maxSelectedParams={1}
                    bind:selectedParamSet={modalAttr3Set}
                />
            </div>
        </div>

        <div class="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-[#444]">
            <Button
                variant="roundSmall"
                color="gray"
                onClick={closeCustomModal}
            >
                {$t("settings.account.cancel")}
            </Button>
            <Button
                variant="roundSmall"
                color="yellow"
                onClick={saveCustomWeapon}
                disabled={!modalAttr1 || !modalAttr2 || !modalAttr3}
            >
                {$t("buttons.saveBtn")}
            </Button>
        </div>
    </div>
</Modal>
