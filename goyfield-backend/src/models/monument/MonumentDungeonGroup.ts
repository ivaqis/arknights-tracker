import { Character } from "@models/gameProfile/Character.js";
import { MonumentRecord } from "@models/monument/MonumentRecord.js";
import { MonumentDungeonGroupData } from "@services/monumentFetcher/contracts/MonumentDungeonGroupData.js";

export class MonumentDungeonGroup {
    private readonly _normalDungeon: MonumentRecord | null;
    private readonly _hardDungeon: MonumentRecord | null;
    private readonly _dungeons: MonumentRecord[];

    private constructor(
        normalDungeon: MonumentRecord | null,
        hardDungeon: MonumentRecord | null,
        dungeons: MonumentRecord[]
    ) {
        this._normalDungeon = normalDungeon;
        this._hardDungeon = hardDungeon;
        this._dungeons = dungeons;
    }

    public static getFromData(data: MonumentDungeonGroupData, profileChars: Character[]): MonumentDungeonGroup {
        let normal = MonumentRecord.getFromData(data.normalDungeon, profileChars);
        let hard = MonumentRecord.getFromData(data.hardDungeon, profileChars);
        let dungeons: MonumentRecord[] = [];

        if (Array.isArray(data.dungeons)) {
            for (const dungeonData of data.dungeons) {
                let record = MonumentRecord.getFromData(dungeonData, profileChars);

                if (record) {
                    dungeons.push(record);
                }
            }
        }

        return new MonumentDungeonGroup(
            normal,
            hard,
            dungeons
        );
    }

    public get normalDungeon(): MonumentRecord | null {
        return this._normalDungeon;
    }

    public get hardDungeon(): MonumentRecord | null {
        return this._hardDungeon;
    }

    public get dungeons(): MonumentRecord[] {
        return this._dungeons;
    }

    public getAll(): MonumentRecord[] {
        const result: MonumentRecord[] = [];

        if (this._hardDungeon) {
            result.push(this._hardDungeon);
        }
        if (this._normalDungeon) {
            result.push(this._normalDungeon);
        }
        if (this._dungeons.length) {
            result.push(...this._dungeons);
        }

        return result;
    }
}