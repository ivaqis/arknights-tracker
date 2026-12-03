import { MonumentDungeonData } from "@services/skportDetailFetcher/contracts/MonumentDungeonData.js";

export interface MonumentDungeonGroupData {
    normalDungeon: MonumentDungeonData | null;
    hardDungeon: MonumentDungeonData | null;
    id?: string;
    name?: string;
    dungeons?: MonumentDungeonData[];
    openAtTs?: string;
    keyDifficultyLevels?: number[];
}