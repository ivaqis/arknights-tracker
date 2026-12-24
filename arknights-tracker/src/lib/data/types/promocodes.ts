export interface PromocodeReward {
    id: string;
    count: number;
}

export interface PromocodeData {
    code: string;
    rewards: PromocodeReward[];
    startTime: string;
    condition: string | null;
    endTime: string | null;
    endTimeAsia?: string | null;
    url: string | null;
}
