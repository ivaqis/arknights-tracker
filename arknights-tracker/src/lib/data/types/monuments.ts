export interface MonumentStage {
    id: string;
    hardId: string | null;
    name: string;
    picPath: string;
    enemyIds: string[];
    enemyLevels: number[];
    difficultyLevel?: number;
    bossGroupId?: string;
    startTime?: string;
    startTimeAsia?: string;
    isSpecial?: boolean;
    hardEnemyIds?: string[];
    hardEnemyLevels?: number[];
}

export interface MonumentGroup {
    id: string;
    seriesType?: string;
    startTime: string;
    startTimeAsia?: string;
    endTime: string;
    endTimeAsia?: string;
    stages: MonumentStage[];
}
