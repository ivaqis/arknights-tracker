import type { LocaleOrder } from "$lib/classes/comparators/LocaleOrder";
import type { IFilterSelector } from "$lib/classes/filters/IFilterSelector";
import type { IItem } from "$lib/classes/gameData/items/IItem";
import type { Rarity } from "$lib/classes/Rarity";

export type AllItemsSortField = "rarity" | "version" | "localeName";

export type AllItemsFilterGroup = "rarity" | "version";

export interface AllItemsSortParamMap {
    rarity: Rarity[];
    version: string[];
    localeName: LocaleOrder;
}

export interface AllItemsSortParams {
    sortFieldOrder: AllItemsSortField[];
    sortFieldParams: AllItemsSortParamMap;
}

export interface AllItemsFilters {
    rarity: IFilterSelector<IItem, Rarity>;
    type: IFilterSelector<IItem, string>;
}

export type AllItemsGroupField = AllItemsSortField | "type";

export type AllItemsGroupOption = AllItemsGroupField | "inherit_sort";
