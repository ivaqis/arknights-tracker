import { gasMiners } from "$lib/data/buildings/gasMiners";
import { miners } from "$lib/data/buildings/miners";
import { powerStations } from "$lib/data/buildings/powerStations";
import { pumps } from "$lib/data/buildings/pumps";
import { hubCrafts } from "$lib/data/crafts/hubCrafts";
import { machineCrafts } from "$lib/data/crafts/machineCrafts";
import { manualCrafts } from "$lib/data/crafts/manualCrafts";
import { fuel } from "$lib/data/items/fuel";

export const machineCraftItemAsIncome = getCraftItemAs("ingredients", machineCrafts);
export const machineCraftItemAsOutcome = getCraftItemAs("outcomes", machineCrafts);

export const manualCraftItemAsIncome = getCraftItemAs("ingredients", manualCrafts);
export const manualCraftItemAsOutcome = getCraftItemAs("outcomes", manualCrafts);

export const hubCraftItemAsIncome = getCraftItemAs("ingredients", hubCrafts);
export const hubCraftItemAsOutcome = getCraftItemAs("outcomes", hubCrafts);

export const miningItemId2MinerId = getMiningItemId2MinerId();
export const gasId2GasMinerId = getGasId2GasMinerId();
export const pumpingItemId2PumpId = getPumpingItemId2PumpId();
export const fuelItemId2PowerStationId = getFuelItemId2PowerStationId();

function getCraftItemAs(fieldName: "ingredients" | "outcomes", table: Record<string, any>): Record<string, string[]> {
    const map: Record<string, string[]> = {};

    for (const obj of Object.values(table)) {
        const formulaId: string = obj.id;

        for (const item of obj[fieldName]) {
            const itemId: string = item.itemId;
            if (!Object.prototype.hasOwnProperty.call(map, itemId)) map[itemId] = [];
            map[itemId].push(formulaId);
        }
    }

    return map;
}

function getGasId2GasMinerId(): Record<string, string[]> {
    const map: Record<string, string[]> = {};

    for (const obj of Object.values(gasMiners as Record<string, any>)) {
        const minerId: string = obj.id;

        for (const mineable of Object.values(obj.mineable as Record<string, any>)) {
            const itemId: string = mineable.miningItemId;
            if (!Object.prototype.hasOwnProperty.call(map, itemId)) map[itemId] = [];
            map[itemId].push(minerId);
        }
    }

    return map;
}

function getMiningItemId2MinerId(): Record<string, string[]> {
    const map: Record<string, string[]> = {};

    for (const obj of Object.values(miners as Record<string, any>)) {
        const minerId: string = obj.id;

        for (const mineable of Object.values(obj.mineable as Record<string, any>)) {
            const itemId: string = mineable.miningItemId;
            if (!Object.prototype.hasOwnProperty.call(map, itemId)) map[itemId] = [];
            map[itemId].push(minerId);
        }
    }

    return map;
}

function getPumpingItemId2PumpId(): Record<string, string[]> {
    const map: Record<string, string[]> = {};

    for (const obj of Object.values(pumps as Record<string, any>)) {
        const pumpId: string = obj.id;

        for (const itemId of obj.enableLiquidIds as string[]) {
            if (!Object.prototype.hasOwnProperty.call(map, itemId)) map[itemId] = [];
            map[itemId].push(pumpId);
        }
    }

    return map;
}

function getFuelItemId2PowerStationId(): Record<string, string[]> {
    const map: Record<string, string[]> = {};

    for (const obj of Object.values(powerStations as Record<string, any>)) {
        const powerStationId: string = obj.id;

        for (const itemId of Object.keys(fuel)) {
            if (!Object.prototype.hasOwnProperty.call(map, itemId)) map[itemId] = [];
            map[itemId].push(powerStationId);
        }
    }

    return map;
}
