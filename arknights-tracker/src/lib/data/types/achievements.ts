export interface AchievementCondition {
    conditionId: string;
    progressToCompare: number;
}

export interface AchievementLevelInfo {
    achieveLevel: number;
    conditions: AchievementCondition[];
}

export interface AchievementData {
    id: string;
    type: string;
    groupId: string;
    order: number;
    initLevel: number;
    upgradable: boolean;
    plateable: boolean;
    specialProgress: boolean;
    applyRareEffect: boolean;
    levelInfos: Record<number, AchievementLevelInfo>;
    plateConditions: AchievementCondition[];
}

export interface AchievementCategoryData {
    id: string;
    priority: number;
    noObtainCanView: boolean;
    groupIds: string[];
}
