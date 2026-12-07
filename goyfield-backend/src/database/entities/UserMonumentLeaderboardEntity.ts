export interface UserMonumentLeaderboardEntity {
    id: string,
    userGroupId: string,
    gameUid: string,
    dungeonId: string,
    groupId: string,
    isHard: boolean,
    clearTimeSec: number,
    videoUrl?: string | null,
    videoCode?: string | null,
    data: string,
    updatedAt: Date
}