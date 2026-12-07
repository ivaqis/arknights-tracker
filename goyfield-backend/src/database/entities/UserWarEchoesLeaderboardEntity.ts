export interface UserWarEchoesLeaderboardEntity {
    id: string;
    userGroupId: string;
    gameUid: string;
    dungeonId: string;
    groupId: string;
    difficulty: string;
    clearTimeSec: number;
    videoUrl?: string | null;
    videoCode?: string | null;
    data: string;
    updatedAt: Date;
}
