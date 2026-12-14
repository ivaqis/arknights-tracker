import { FoodFieldComparatorName } from "$lib/classes/comparators/items/FoodFieldComparatorName";
import { ItemFieldComparatorName } from "$lib/classes/comparators/items/ItemFieldComparatorName";
import { LocaleOrder } from "$lib/classes/comparators/LocaleOrder";
import { EnemyComparatorName } from "$lib/classes/comparators/names/EnemyComparatorName";
import { EquipmentComparatorName } from "$lib/classes/comparators/names/EquipmentComparatorName";
import type { IFactoryEvent } from "$lib/classes/events/IFactoryEvent";
import { FilterSelector } from "$lib/classes/filters/FilterSelector";
import { FilterSelectorMany } from "$lib/classes/filters/FilterSelectorMany";
import { GroupedFilterSelector } from "$lib/classes/filters/GroupedFilterSelector";
import { GroupedFilterSelectorMany } from "$lib/classes/filters/GroupedFilterSelectorMany";
import { EquipableItemConditionType } from "$lib/classes/gameData/items/equipable/EquipableItemConditionType";
import { ItemGroup } from "$lib/classes/gameData/items/ItemGroup";
import { ItemMaterial } from "$lib/classes/gameData/items/ItemMaterial";
import { ItemType } from "$lib/classes/gameData/items/ItemType";
import { UsableTargetType } from "$lib/classes/gameData/items/usable/UsableTargetType";
import type { EnemyFilters } from "$lib/stores/filters/enemies/EnemyFilters";
import type { EnemyGroupOption } from "$lib/stores/filters/enemies/EnemyGroupField";
import type { EnemySortParams } from "$lib/stores/filters/enemies/EnemySortParams";
import type { EquipmentFilters } from "$lib/stores/filters/equipment/EquipmentFilters";
import type { EquipmentGroupOption } from "$lib/stores/filters/equipment/EquipmentGroupField";
import type { EquipmentSortParams } from "$lib/stores/filters/equipment/EquipmentSortParams";
import { changelogData } from "$lib/data/versions.js";
import type {
    AllItemsFilters,
    AllItemsGroupOption,
    AllItemsSortParams
} from "$lib/stores/filters/items/AllItemsTypes";
import type { FoodFilters } from "$lib/stores/filters/food/FoodFilters";
import type { FoodGroupOption } from "$lib/stores/filters/food/FoodGroupField";
import type { FoodSortParams } from "$lib/stores/filters/food/FoodSortParams";
import type {
    OperatorAttribute,
    OperatorDetails,
    OperatorFilters,
    OperatorGroupOption,
    OperatorItem,
    OperatorSkillMaterialType,
    OperatorSortParams
} from "$lib/stores/filters/operators/OperatorTypes";
import { getBaseSkillMappedFilter } from "$lib/utils/filterUtils";
import type { RecipeFilters } from "$lib/stores/filters/recipes/RecipeFilters";
import type { RecipeGroupOption } from "$lib/stores/filters/recipes/RecipeGroupField";
import type { RecipeSortParams } from "$lib/stores/filters/recipes/RecipeSortParams";
import type {
    WeaponFilters,
    WeaponGroupOption,
    WeaponItem,
    WeaponSortParams
} from "$lib/stores/filters/weapon/WeaponTypes";
import { get, type Writable, writable } from "svelte/store";

function createPersistentStore<T>(key: string, startValue: T): Writable<T> {
    const isBrowser = typeof window !== "undefined";
    let initial = startValue;

    if (isBrowser) {
        try {
            const storedValue = localStorage.getItem(key);
            if (storedValue !== null) {
                initial = JSON.parse(storedValue) as T;
            }
        } catch {
            initial = startValue;
        }
    }

    const store = writable(initial);

    if (isBrowser) {
        let isFirstRun = true;
        store.subscribe(value => {
            if (isFirstRun) {
                isFirstRun = false;
                return;
            }
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch {
            }
        });
    }

    return store;
}

export const operatorSkillMaterialTypes: OperatorSkillMaterialType[] = [
    "any",
    "basic_combo",
    "battle_ultimate",
    "ascension"
];

export const operatorSkillMaterials: string[] = [
    "item_char_skill_specialize_1",
    "item_char_skill_specialize_2",
    "item_char_skill_specialize_3",
    "item_char_skill_specialize_4",
    "item_char_skill_specialize_5",
    "item_char_skill_specialize_6"
];

export const operatorBaseSkills: string[] = [
    "weaponMaterialEfficiency",
    "operatorMaterialEfficiency",
    "operatorClueCollectingEfficiency",
    "fungiGrowthEfficiency",
    "vitrosGrowthEfficiency",
    "mineralGrowthEfficiency",
    "moodRegen",
    "clueEfficiencyBoost",
    "moodDropHour_receptionRoom",
    "moodDropHour_manufacturingCabin",
    "moodDropHour_growthChamber"
];

export function getDefaultOperatorSortParams(): OperatorSortParams {
    return {
        sortFieldOrder: [
            "rarity",
            "release",
            "class",
            "element",
            "weapon",
            "mainAttribute",
            "secondaryAttribute",
            "localeName"
        ],
        sortFieldParams: {
            rarity: [6, 5, 4],
            release: "desc",
            class: ["guard", "vanguard", "caster", "defender", "supporter", "striker"],
            element: ["cryo", "nature", "heat", "electric", "physical"],
            weapon: ["sword", "polearm", "artsUnit", "greatSword", "handcannon"],
            mainAttribute: ["str", "agi", "int", "will"],
            secondaryAttribute: ["str", "agi", "int", "will"],
            localeName: LocaleOrder.A_Z
        }
    };
}

export function getOperatorFilters(
    getDetails: (opId: string) => OperatorDetails | undefined,
    getSkillMaterialCount: (opId: string, matId: string, category: OperatorSkillMaterialType) => number,
    getSkillMaterialType: () => OperatorSkillMaterialType
): OperatorFilters {
    const params = get(operatorSortParams).sortFieldParams;

    return {
        rarity: new FilterSelector(params.rarity, (op: OperatorItem) => op.rarity),
        class: new FilterSelector(params.class, (op: OperatorItem) => (op.class ?? "").toLowerCase()),
        element: new FilterSelector(params.element, (op: OperatorItem) => (op.element ?? "").toLowerCase()),
        weapon: new FilterSelector(params.weapon, (op: OperatorItem) => op.weapon ?? ""),
        baseSkill: new FilterSelectorMany(operatorBaseSkills, (op: OperatorItem) => {
            const facSkills = getDetails(op.id)?.facSkills;
            if (!facSkills) return [];
            const mapped: string[] = [];
            for (const key of Object.keys(facSkills)) {
                const skill = facSkills[key];
                if (skill?.name) {
                    const filterId = getBaseSkillMappedFilter(op.id, skill.name);
                    if (filterId) mapped.push(filterId);
                }
            }
            return mapped;
        }),
        mainAttribute: new FilterSelector(
            params.mainAttribute,
            (op: OperatorItem) => (getDetails(op.id)?.mainAttribute ?? "") as OperatorAttribute
        ),
        secondaryAttribute: new FilterSelector(
            params.secondaryAttribute,
            (op: OperatorItem) => (getDetails(op.id)?.secondaryAttribute ?? "") as OperatorAttribute
        ),
        skillMaterial: new FilterSelectorMany(
            operatorSkillMaterials,
            (op: OperatorItem) => {
                const category = getSkillMaterialType();
                return operatorSkillMaterials.filter(matId => getSkillMaterialCount(op.id, matId, category) > 0);
            },
            1
        )
    };
}

export const weaponAttr1Skills: string[] = [
    "attr_agi",
    "attr_str",
    "attr_will",
    "attr_wisd",
    "attr_main"
];

export const weaponAttr2Skills: string[] = [
    "attr_firedam",
    "attr_icedam",
    "attr_naturaldam",
    "attr_pulsedam",
    "attr_phydam",
    "attr_atk",
    "attr_crirate",
    "attr_hp",
    "attr_heal",
    "attr_usp",
    "attr_physpell",
    "attr_magicdam"
];

export const weaponAttr3Skills: string[] = [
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
    "smash"
];

export function getDefaultWeaponSortParams(): WeaponSortParams {
    return {
        sortFieldOrder: [
            "rarity",
            "type",
            "essence",
            "localeName"
        ],
        sortFieldParams: {
            rarity: [6, 5, 4, 3],
            type: ["sword", "polearm", "artsUnit", "greatSword", "handcannon"],
            essence: [0, 1, 2, 3],
            localeName: LocaleOrder.A_Z
        }
    };
}

export function getWeaponFilters(
    getEssence: (weaponId: string) => number,
    sortParamsStore: Writable<WeaponSortParams> = weaponSortParams
): WeaponFilters {
    const params = get(sortParamsStore).sortFieldParams;

    return {
        rarity: new FilterSelector(params.rarity, (wp: WeaponItem) => wp.rarity),
        type: new FilterSelector(params.type, (wp: WeaponItem) => wp.type || wp.weapon || ""),
        attr1: new FilterSelectorMany(weaponAttr1Skills, (wp: WeaponItem) => wp.skills ?? []),
        attr2: new FilterSelectorMany(weaponAttr2Skills, (wp: WeaponItem) => wp.skills ?? []),
        attr3: new FilterSelectorMany(weaponAttr3Skills, (wp: WeaponItem) => wp.skills ?? []),
        essence: new FilterSelector(params.essence, (wp: WeaponItem) => getEssence(wp.id))
    };
}

export function getDefaultEquipmentSortParams(): EquipmentSortParams {
    return {
        sortFieldOrder: [
            EquipmentComparatorName.PACK,
            EquipmentComparatorName.RARITY,
            EquipmentComparatorName.PART_TYPE,
            EquipmentComparatorName.LEVEL,
            EquipmentComparatorName.LOCALE_NAME
        ],
        sortFieldParams: {
            rarity: [5, 4, 3, 2, 1],
            partType: ["body", "hand", "edc"],
            pack: [
                "suit_spellburst",
                "suit_generaltype",
                "suit_crush_fracture",
                "suit_expend_spell01",
                "suit_combo_cd01",
                "suit_atb01",
                "suit_atk02",
                "suit_attri01",
                "suit_burst01",
                "suit_criti01",
                "suit_fire_natr01",
                "suit_heal01",
                "suit_phy01",
                "suit_poise01",
                "suit_pulse_cryst01",
                "suit_usp02",
                "suit_agi01",
                "suit_atk01",
                "suit_str01",
                "suit_usp01",
                "suit_will01",
                "suit_wisd01",
                "suit_stragi01",
                "suit_wisdwill01",
                "none"
            ],
            level: "desc",
            localeName: LocaleOrder.A_Z
        }
    };
}

export function getAllEquipmentStatsGrouped(): string[][] {
    return [
        [
            "Def",
            "Str",
            "Agi",
            "Wisd",
            "Will",
            "Atk",
            "CriticalRate",
            "UltimateSpGainScalar",
            "OriginiumArts",
            "Main",
            "Sub",
            "NoAttr",
        ],
        [
            "NormalSkillEfficiency",
            "ComboSkillEfficiency",
            "UltimateSkillEfficiency",
            "SpellDamageIncrease",
            "AllSkillDamageIncrease"
        ],
        [
            "PhysicalDamageIncrease",
            "AttrDamageToBrokenUnitIncrease",
            "NormalAttackDamageIncrease",
            "CrystAndPulseDamageIncrease",
            "FireAndNaturalDamageIncrease"
        ],
        [
            "MaxHp",
            "AllDamageTakenScalar",
            "HealOutputIncrease"
        ]
    ];
}

export function getEquipmentFilters(): EquipmentFilters {
    return {
        rarity: new FilterSelector(get(equipmentSortParams).sortFieldParams.rarity, item => item.rarity),
        partType: new FilterSelector(get(equipmentSortParams).sortFieldParams.partType, item => item.partType === 0 ? "body" : item.partType === 1 ? "hand" : "edc"),
        pack: new FilterSelector(get(equipmentSortParams).sortFieldParams.pack, item => item.pack || "none"),
        stats_any: new GroupedFilterSelectorMany(
            [
                [
                    "Def",
                    "Str",
                    "Agi",
                    "Wisd",
                    "Will",
                    "Atk",
                    "CriticalRate",
                    "UltimateSpGainScalar",
                    "OriginiumArts",
                    "Main",
                    "Sub",
                ],
                [
                    "NormalSkillEfficiency",
                    "ComboSkillEfficiency",
                    "UltimateSkillEfficiency",
                    "SpellDamageIncrease",
                    "AllSkillDamageIncrease"
                ],
                [
                    "PhysicalDamageIncrease",
                    "AttrDamageToBrokenUnitIncrease",
                    "NormalAttackDamageIncrease",
                    "CrystAndPulseDamageIncrease",
                    "FireAndNaturalDamageIncrease"
                ],
                [
                    "MaxHp",
                    "AllDamageTakenScalar",
                    "HealOutputIncrease"
                ]
            ],
            item => item.displayAttr.map((attr: any) => attr.attrType)
        ),
        stats_1: new GroupedFilterSelector([], item => item.displayAttr.length >= 3 ? item.displayAttr[1].attrType : "NoAttr"),
        stats_2: new GroupedFilterSelector([], item => item.displayAttr.length >= 4 ? item.displayAttr[2].attrType : "NoAttr"),
        stats_3: new GroupedFilterSelector([], item => item.displayAttr.length >= 2 ? item.displayAttr.at(-1).attrType : "NoAttr"),
    };
}

export function getDefaultEnemySortParams(): EnemySortParams {
    return {
        sortFieldOrder: [
            EnemyComparatorName.GROUP_ID,
            EnemyComparatorName.RARITY,
            EnemyComparatorName.LOCALE
        ],
        sortFieldParams: {
            rarity: [6, 5, 4, 3],
            groupId: [
                "wiki_group_monster_witchcraft",
                "wiki_group_monster_js",
                "wiki_group_monster_kl",
                "wiki_group_monster_angel",
                "wiki_group_monster_landbreaker",
                "wiki_group_monster_hongshan",
                "wiki_group_monster_animal",
                "wiki_group_monster_else",
                "wiki_group_monster_ml",
                "none"
            ],
            locale: LocaleOrder.A_Z
        }
    };
}

export function getEnemyFilters2(): EnemyFilters {
    return {
        rarity: new FilterSelector(get(enemySortParams).sortFieldParams.rarity, enemy => enemy.rarity),
        groupId: new FilterSelector(get(enemySortParams).sortFieldParams.groupId, enemy => enemy.groupId || "none")
    };
}

export function getDefaultItemSortParams(): RecipeSortParams {
    return {
        sortFieldOrder: [
            ItemFieldComparatorName.ITEM_GROUP,
            ItemFieldComparatorName.ITEM_TYPE,
            ItemFieldComparatorName.EVENT,
            ItemFieldComparatorName.RARITY,
            ItemFieldComparatorName.ITEM_MATERIAL,
            ItemFieldComparatorName.LOCALE_NAME
        ],
        sortFieldParams: {
            itemGroups: [
                ItemGroup.NATURE,
                ItemGroup.PRODUCT,
                ItemGroup.USABLE,
                ItemGroup.GATHERABLE,
                ItemGroup.DEVICE,
                ItemGroup.NURTURANCE,
                ItemGroup.FACILITY,
                ItemGroup.OTHER
            ],
            itemTypes: [
                ItemType.SPECIAL_STONE,
                ItemType.MUSHROOM,
                ItemType.CRYLPLANT,
                ItemType.ORE,
                ItemType.LIQUID,
                ItemType.GAS,
                ItemType.PLANT,
                ItemType.PLANT_SEED,
                ItemType.PLANT_SPECIAL,
                ItemType.WOOD,
                ItemType.INGOT,
                ItemType.POWDER,
                ItemType.COMPRESSED_POWDER,
                ItemType.PART,
                ItemType.COMPONENT,
                ItemType.BATTERY,
                ItemType.BOTTLE,
                ItemType.JAR,
                ItemType.BALLOON_RECYCLE,
                ItemType.HULU,
                ItemType.TOOL,
                ItemType.LUNG_BOX,
                ItemType.LUNG,
                ItemType.XIRANITE_RADAR,
                ItemType.XIRANITE_NEXUS,
                ItemType.ARROW_CHIP,
                ItemType.BYPRODUCT,
                ItemType.MILK,
                ItemType.INGREDIENT,
                ItemType.MUCK,
                ItemType.FODDER,
                ItemType.DRINK,
                ItemType.FULL_BOTTLE,
                ItemType.FULL_GAS_JAR,
                ItemType.BOMB,
                ItemType.HP_RECOVERY,
                ItemType.FOOD,
                ItemType.SPECIAL_FOOD,
                ItemType.INSECT,
                ItemType.DROP,
                ItemType.MINER,
                ItemType.GAS_MINER,
                ItemType.PUMP,
                ItemType.CRAFTER,
                ItemType.POWER,
                ItemType.VAPORIZER,
                ItemType.SOIL,
                ItemType.BATTLE,
                ItemType.SANITY,
                ItemType.OTHER
            ],
            itemMaterials: [
                ItemMaterial.WATER,
                ItemMaterial.ACID,
                ItemMaterial.INERT,
                ItemMaterial.SEWAGE,
                ItemMaterial.ORIGINIUM,
                ItemMaterial.AMETHYST,
                ItemMaterial.IRON,
                ItemMaterial.ORIGINIUM_ENR,
                ItemMaterial.AMETHYST_ENR,
                ItemMaterial.IRON_ENR,
                ItemMaterial.XIRANITE,
                ItemMaterial.XIRANITE_ENR,
                ItemMaterial.COPPER,
                ItemMaterial.COPPER_ENR,
                ItemMaterial.COPPER_XIRANITE,
                ItemMaterial.COPPER_POLY,
                ItemMaterial.CARBON,
                ItemMaterial.CARBON_ENR,
                ItemMaterial.PLANT_FLOWER_1,
                ItemMaterial.PLANT_FLOWER_2,
                ItemMaterial.PLANT_FLOWER_3,
                ItemMaterial.PLANT_GRASS_1,
                ItemMaterial.PLANT_GRASS_2,
                ItemMaterial.PLANT_FLOWER_SPC_1,
                ItemMaterial.PLANT_FLOWER_SPC_2,
                ItemMaterial.PLANT_GRASS_SPC_1,
                ItemMaterial.PLANT_GRASS_SPC_2,
                ItemMaterial.PLANT_BBFLOWER_1,
                ItemMaterial.PLANT_SP_1,
                ItemMaterial.PLANT_SP_2,
                ItemMaterial.PLANT_SP_3,
                ItemMaterial.PLANT_SP_4,
                ItemMaterial.BEAN_1,
                ItemMaterial.POTATO_1,
                ItemMaterial.CABBAGE_1,
                ItemMaterial.CANOLAFLOWER_1,
                ItemMaterial.MUSHROOM_1,
                ItemMaterial.STRAWBERRY_1,
                ItemMaterial.SUGARCANE_1,
                ItemMaterial.TOMATO_1,
                ItemMaterial.WHITEGOURD_1,
                "nonMaterial"
            ],
            rarity: [1, 2, 3, 4, 5, 6],
            events: ["nonEvent", "ev4-v1.2", "ev3-v1.5"],
            localeName: LocaleOrder.A_Z
        }
    };
}

export function getItemFilters(eventMap: Map<string, IFactoryEvent>): RecipeFilters {
    return {
        rarity: new FilterSelector(get(itemSortParams).sortFieldParams.rarity, item => item.rarity),
        itemGroups: new FilterSelector(get(itemSortParams).sortFieldParams.itemGroups, item => item.groupId),
        itemTypes: new FilterSelector(get(itemSortParams).sortFieldParams.itemTypes, item => item.type),
        itemMaterials: new FilterSelector(get(itemSortParams).sortFieldParams.itemMaterials, item => item.material ?? "nonMaterial"),
        events: new FilterSelector(get(itemSortParams).sortFieldParams.events, item => eventMap.get(item.gameId)?.id ?? "nonEvent"),
    }
}

export function getDefaultFoodSortParams(): FoodSortParams {
    return {
        sortFieldOrder: [
            FoodFieldComparatorName.BUFF,
            FoodFieldComparatorName.TARGET_TYPE,
            FoodFieldComparatorName.EQUIP_COND,
            FoodFieldComparatorName.RARITY,
            FoodFieldComparatorName.LOCALE
        ],
        sortFieldParams: {
            buff: [
                "buff_common_heal_potion_1",
                "buff_common_heal_potion_2",
                "buff_common_heal_moss_1",
                "buff_common_heal_moss_2",
                "buff_custom_revive_1",
                "buff_common_ultsp_potion_1",
                "buff_common_def_buff_potion_1",
                "buff_common_def_buff_potion_2",
                "buff_common_def_buff_potion_3",
                "buff_common_resis_up_potion_1",
                "buff_common_dmg_up_potion_1",
                "buff_common_phydmg_up_potion_1",
                "buff_common_mainattri_up_potion_1",
                "buff_common_atk_buff_potion_1",
                "buff_common_atk_buff_potion_2",
                "buff_common_ctr_buff_potion_1",
                "buff_common_cdr_buff_potion_1",
                "buff_common_usprt_buff_potion_1",
                "buff_common_healrt_buff_potion_1",
                "buff_common_healrt_buff_potion_2",
                "buff_common_dispel_potion",
            ],
            equipCond: [
                EquipableItemConditionType.CHAR_HP,
                EquipableItemConditionType.CHAR_DOWN,
                EquipableItemConditionType.ARTS_REACTION,
                EquipableItemConditionType.ULT_ENERGY,
                EquipableItemConditionType.DAMAGE_TAKEN,
                "null"
            ],
            targetType: [
                UsableTargetType.USER,
                UsableTargetType.TEAM
            ],
            rarity: [2, 3, 4, 5],
            locale: LocaleOrder.A_Z
        }
    };
}

export function getFoodFilters(): FoodFilters {
    return {
        rarity: new FilterSelector(get(foodSortParams).sortFieldParams.rarity, food => food.rarity),
        buff: new FilterSelectorMany(get(foodSortParams).sortFieldParams.buff, food => food.buffs.map(buff => buff.buffId)),
        equipCond: new FilterSelector(get(foodSortParams).sortFieldParams.equipCond, food => food.tactical?.condType ?? "null"),
        targetType: new FilterSelector(get(foodSortParams).sortFieldParams.targetType, food => food.targetType)
    };
}

export const equipmentSortParams: Writable<EquipmentSortParams> = createPersistentStore("equipmentSortParams", getDefaultEquipmentSortParams());
export const equipmentSearch: Writable<string> = writable("");
export const equipmentGroupMode: Writable<boolean> = createPersistentStore("equipmentGroupMode", true);
export const equipmentGroupOption: Writable<EquipmentGroupOption> = createPersistentStore("equipmentGroupOption", "pack");
export const equipmentGroupSort: Writable<boolean> = createPersistentStore("equipmentGroupSort", false);

export const weaponSortParams: Writable<WeaponSortParams> = createPersistentStore("weaponSortParams", getDefaultWeaponSortParams());
export const weaponSearch: Writable<string> = writable("");
export const weaponOwnedOnly: Writable<boolean> = writable(false);
export const weaponGroupMode: Writable<boolean> = createPersistentStore("weaponGroupMode", false);
export const weaponGroupOption: Writable<WeaponGroupOption> = createPersistentStore("weaponGroupOption", "inherit_sort");
export const weaponGroupSort: Writable<boolean> = createPersistentStore("weaponGroupSort", false);

export const essenceWeaponSortParams: Writable<WeaponSortParams> = createPersistentStore("essenceWeaponSortParams", getDefaultWeaponSortParams());
export const essenceWeaponSearch: Writable<string> = writable("");
export const essenceWeaponOwnedOnly: Writable<boolean> = writable(false);

export const operatorSortParams: Writable<OperatorSortParams> = createPersistentStore("operatorSortParams", getDefaultOperatorSortParams());
export const operatorSearch: Writable<string> = writable("");
export const operatorOwnedOnly: Writable<boolean> = writable(false);
export const operatorGroupMode: Writable<boolean> = createPersistentStore("operatorGroupMode", false);
export const operatorGroupOption: Writable<OperatorGroupOption> = createPersistentStore("operatorGroupOption", "inherit_sort");
export const operatorGroupSort: Writable<boolean> = createPersistentStore("operatorGroupSort", false);

export const enemySortParams: Writable<EnemySortParams> = createPersistentStore("enemySortParams", getDefaultEnemySortParams());
export const enemySearch: Writable<string> = writable("");
export const enemyGroupMode: Writable<boolean> = createPersistentStore("enemyGroupMode", true);
export const enemyGroupOption: Writable<EnemyGroupOption> = createPersistentStore("enemyGroupOption", "groupId");
export const enemyGroupSort: Writable<boolean> = createPersistentStore("enemyGroupSort", false);

export const itemSearch: Writable<string> = writable("");
export const itemSortParams: Writable<RecipeSortParams> = createPersistentStore("itemSortParams", getDefaultItemSortParams());
export const itemGroupMode: Writable<boolean> = createPersistentStore("itemGroupMode", true);
export const itemGroupOption: Writable<RecipeGroupOption> = createPersistentStore("itemGroupOption", "inherit_sort");
export const itemGroupSort: Writable<boolean> = createPersistentStore("itemGroupSort", false);

export const allItemVersions: string[] = [...changelogData]
    .filter(v => Array.isArray(v.items) && v.items.length > 0)
    .map(v => v.version)
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

export function getDefaultAllItemsSortParams(): AllItemsSortParams {
    return {
        sortFieldOrder: [
            "rarity",
            "version",
            "itemGroups",
            "localeName"
        ],
        sortFieldParams: {
            rarity: [6, 5, 4, 3, 2, 1],
            version: [...allItemVersions],
            itemGroups: [
                ItemGroup.USABLE,
                ItemGroup.PRODUCT,
                ItemGroup.FACILITY,
                ItemGroup.NATURE,
                ItemGroup.GATHERABLE,
                ItemGroup.DEVICE,
                ItemGroup.NURTURANCE,
                ItemGroup.OTHER
            ],
            localeName: LocaleOrder.A_Z
        }
    };
}

export function getAllItemsFilters(itemVersionMap: Map<string, string>): AllItemsFilters {
    return {
        rarity: new FilterSelector(get(allItemsSortParams).sortFieldParams.rarity, item => item.rarity),
        version: new FilterSelector(get(allItemsSortParams).sortFieldParams.version, item => itemVersionMap.get(item.gameId) ?? allItemVersions[allItemVersions.length - 1]),
        itemGroups: new FilterSelector(get(allItemsSortParams).sortFieldParams.itemGroups, item => item.groupId)
    };
}

export const allItemsSearch: Writable<string> = writable("");
export const allItemsSortParams: Writable<AllItemsSortParams> = createPersistentStore("allItemsSortParams", getDefaultAllItemsSortParams());
export const allItemsGroupMode: Writable<boolean> = createPersistentStore("allItemsGroupMode", true);
export const allItemsGroupOption: Writable<AllItemsGroupOption> = createPersistentStore("allItemsGroupOption", "type");
export const allItemsGroupSort: Writable<boolean> = createPersistentStore("allItemsGroupSort", false);

export const foodSortParams: Writable<FoodSortParams> = createPersistentStore("foodSortParams", getDefaultFoodSortParams());
export const foodSearch: Writable<string> = writable("");
export const foodGroupMode: Writable<boolean> = createPersistentStore("foodGroupMode", false);
export const foodGroupOption: Writable<FoodGroupOption> = createPersistentStore("foodGroupOption", "inherit_sort");
export const foodGroupSort: Writable<boolean> = createPersistentStore("foodGroupSort", false);

export const recordsExcludedBannerTypes: Writable<string[]> = createPersistentStore("recordsExcludedBannerTypes", []);
export const recordsExcludedBanners: Writable<string[]> = createPersistentStore("recordsExcludedBanners", []);
export const recordsShowMonthlyChart: Writable<boolean> = createPersistentStore("recordsShowMonthlyChart", true);
export const recordsShowRating: Writable<boolean> = createPersistentStore("recordsShowRating", true);
export const recordsShowTotalCost: Writable<boolean> = createPersistentStore("recordsShowTotalCost", true);
export const recordsMaxCols: Writable<number> = createPersistentStore("recordsMaxCols", 3);
export const recordsEnableDragDrop: Writable<boolean> = createPersistentStore("recordsEnableDragDrop", false);
export const recordsCardsOrder: Writable<string[]> = createPersistentStore("recordsCardsOrder", []);
