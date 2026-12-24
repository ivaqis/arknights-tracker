import { rawEvents } from "$lib/data/timeline";

export const eventId2EventObj = getEventId2EventObj(rawEvents);

function getEventId2EventObj(list: any[]): Record<string, any> {
    const map: Record<string, any> = {};

    for (const eventObj of list) {
        const eventId: string = eventObj.id;
        map[eventId] = eventObj;
    }

    return map;
}
