import type { LocaleOrder } from "$lib/classes/comparators/LocaleOrder";
import type { IFilterSelector } from "$lib/classes/filters/IFilterSelector";
import type { Rarity } from "$lib/classes/Rarity";

export type WeaponSortField = "rarity" | "type" | "essence" | "localeName";

export type WeaponFilterGroup = "rarity" | "type" | "essence";

export interface WeaponItem {
    id: string;
    name: string;
    rarity: Rarity;
    type?: string;
    weapon?: string;
    skills?: string[];
    isNew?: boolean;
    isForesight?: boolean;
    [key: string]: unknown;
}

export interface WeaponSortParamMap {
    rarity: Rarity[];
    type: string[];
    essence: number[];
    localeName: LocaleOrder;
}

export interface WeaponSortParams {
    sortFieldOrder: WeaponSortField[];
    sortFieldParams: WeaponSortParamMap;
}

export interface WeaponFilters {
    rarity: IFilterSelector<WeaponItem, Rarity>;
    type: IFilterSelector<WeaponItem, string>;
    attr1: IFilterSelector<WeaponItem, string>;
    attr2: IFilterSelector<WeaponItem, string>;
    attr3: IFilterSelector<WeaponItem, string>;
    essence: IFilterSelector<WeaponItem, number>;
}

export type WeaponGroupField = WeaponSortField;

export type WeaponGroupOption = WeaponGroupField | "inherit_sort";
