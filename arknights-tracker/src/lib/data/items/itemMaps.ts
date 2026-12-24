import { factoryEvents } from "$lib/data/events/factoryEvents";
import { resourcePoints } from "$lib/data/items/resourcePoints";

export const itemId2ResourcePointId = getItemId2ResourcePointId(resourcePoints);
export const itemId2EventId = getItemId2EventId(factoryEvents);

function getItemId2ResourcePointId(table: Record<string, any>): Record<string, string> {
    const map: Record<string, string> = {};

    for (const resourcePoint of Object.values(table)) {
        const id: string = resourcePoint.id;
        const itemId: string = resourcePoint.itemId;
        map[itemId] = id;
    }

    return map;
}

function getItemId2EventId(table: Record<string, any>): Record<string, string[]> {
    const map: Record<string, string[]> = {};

    for (const factoryEventObj of Object.values(table)) {
        const eventId: string = factoryEventObj.id;

        for (const itemId of factoryEventObj.eventItemIds as string[]) {
            if (!Object.prototype.hasOwnProperty.call(map, itemId)) map[itemId] = [];
            map[itemId].push(eventId);
        }
    }

    return map;
}
