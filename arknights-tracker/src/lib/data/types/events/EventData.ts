import type { GameEventType } from "$lib/classes/events/GameEventType";
import type { IData } from "$lib/classes/IData";

export interface EventRewardItem {
    readonly id: string;
    readonly count?: number;
}

export interface EventRewardGroup {
    readonly day?: number;
    readonly label?: string;
    readonly name?: string;
    readonly items?: readonly EventRewardItem[];
    readonly rewards?: readonly EventRewardItem[];
}

export type EventRewardEntry = EventRewardItem | EventRewardGroup;

export interface EventData<T extends GameEventType> extends IData {
    readonly title: string;
    readonly name?: string;
    readonly activityId?: string;
    readonly startTime: string;
    readonly endTime: string;
    readonly startTimeAsia?: string;
    readonly endTimeAsia?: string;
    readonly icon: string;
    readonly url?: string;
    readonly officialUrl?: string;
    readonly color: string;
    readonly layer: number;
    readonly type: `${T}`;
    readonly iconPosition: number;
    readonly version: string;
    readonly isPermanent?: boolean;
    readonly uniqueRewards?: readonly EventRewardEntry[];
    readonly rewards?: readonly EventRewardEntry[];
}