import { MonumentLeaderboardCharEntity } from "@models/monumentLeaderboard/entities/MonumentLeaderboardCharEntity.js";

export interface MonumentLeaderboardRunEntity {
    recordId: string;
    dungeonId: string;
    ts: string;
    passTs: number;
    videoUrl?: string | null;
    chars: MonumentLeaderboardCharEntity[];
}