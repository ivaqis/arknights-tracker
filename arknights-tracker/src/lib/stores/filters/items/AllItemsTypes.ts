import type { LocaleOrder } from "$lib/classes/comparators/LocaleOrder";
import type { IFilterSelector } from "$lib/classes/filters/IFilterSelector";
import type { IItem } from "$lib/classes/gameData/items/IItem";
import type { ItemGroup } from "$lib/classes/gameData/items/ItemGroup";
import type { Rarity } from "$lib/classes/Rarity";

export type AllItemsSortField = "rarity" | "version" | "itemGroups" | "localeName";

export type AllItemsFilterGroup = "rarity" | "version" | "itemGroups";

export interface AllItemsSortParamMap {
    rarity: Rarity[];
    version: string[];
    itemGroups: ItemGroup[];
    localeName: LocaleOrder;
}

export interface AllItemsSortParams {
    sortFieldOrder: AllItemsSortField[];
    sortFieldParams: AllItemsSortParamMap;
}

export interface AllItemsFilters {
    rarity: IFilterSelector<IItem, Rarity>;
    version: IFilterSelector<IItem, string>;
    itemGroups: IFilterSelector<IItem, ItemGroup>;
}

export type AllItemsGroupField = AllItemsSortField | "type";

export type AllItemsGroupOption = AllItemsGroupField | "inherit_sort";
