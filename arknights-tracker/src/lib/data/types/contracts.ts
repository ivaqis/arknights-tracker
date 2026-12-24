export interface ContingencyContractStage {
    id: string;
    activityId?: string;
    name: string;
    picPath: string;
    startTime?: string;
    endTime?: string;
    startTimeAsia?: string;
    endTimeAsia?: string;
    enemyIds: string[];
    enemyLevels: number[];
}
