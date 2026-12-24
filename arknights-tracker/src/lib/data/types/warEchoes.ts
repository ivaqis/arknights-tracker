export interface WarEchoesStage {
    id: string;
    hardId?: string;
    brutalId?: string;
    name: string;
    picPath: string;
    enemyIds: string[];
    enemyLevels: number[];
    hardEnemyLevels?: number[];
    brutalEnemyLevels?: number[];
}

export interface WarEchoesWeek {
    id: string;
    name: string;
    startTime: string;
    startTimeAsia?: string;
    endTime: string;
    stages: WarEchoesStage[];
}

export interface WarEchoesSeason {
    id: string;
    name: string;
    startTime: string;
    startTimeAsia?: string;
    endTime: string;
    weeks: WarEchoesWeek[];
}
