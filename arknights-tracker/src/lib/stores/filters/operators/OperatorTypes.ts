import type { LocaleOrder } from "$lib/classes/comparators/LocaleOrder";
import type { IFilterSelector } from "$lib/classes/filters/IFilterSelector";
import type { Rarity } from "$lib/classes/Rarity";
import type { SortDirection } from "$lib/classes/SortDirection";

export type OperatorAttribute = "str" | "agi" | "int" | "will";

export type OperatorSkillMaterialType = "any" | "basic_combo" | "battle_ultimate" | "ascension";

export type OperatorSortField =
    | "rarity"
    | "release"
    | "class"
    | "element"
    | "weapon"
    | "mainAttribute"
    | "secondaryAttribute"
    | "localeName";

export type OperatorFilterGroup =
    | "rarity"
    | "class"
    | "element"
    | "weapon"
    | "mainAttribute"
    | "secondaryAttribute";

export interface OperatorItem {
    id: string;
    name: string;
    rarity: Rarity;
    element: string;
    class: string;
    weapon: string;
    isNew?: boolean;
    isForesight?: boolean;
    [key: string]: unknown;
}

export interface OperatorDetails {
    id: string;
    mainAttribute?: string;
    secondaryAttribute?: string;
    materials?: Record<string, Array<{ name: string; amount: number }>>;
    facSkills?: Record<string, { name?: string }>;
}

export interface OperatorSortParamMap {
    rarity: Rarity[];
    release: SortDirection;
    class: string[];
    element: string[];
    weapon: string[];
    mainAttribute: OperatorAttribute[];
    secondaryAttribute: OperatorAttribute[];
    localeName: LocaleOrder;
}

export interface OperatorSortParams {
    sortFieldOrder: OperatorSortField[];
    sortFieldParams: OperatorSortParamMap;
}

export interface OperatorFilters {
    rarity: IFilterSelector<OperatorItem, Rarity>;
    class: IFilterSelector<OperatorItem, string>;
    element: IFilterSelector<OperatorItem, string>;
    weapon: IFilterSelector<OperatorItem, string>;
    baseSkill: IFilterSelector<OperatorItem, string>;
    mainAttribute: IFilterSelector<OperatorItem, OperatorAttribute>;
    secondaryAttribute: IFilterSelector<OperatorItem, OperatorAttribute>;
    skillMaterial: IFilterSelector<OperatorItem, string>;
}

export type OperatorGroupField = Exclude<OperatorSortField, "release">;

export type OperatorGroupOption = OperatorGroupField | "inherit_sort";
