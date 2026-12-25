import type { PullRecord } from "$lib/classes/pulls/PullTypes";
import { PullDateHelper } from "$lib/classes/pulls/PullDateHelper";
import { PullParser } from "$lib/classes/pulls/PullParser";

export class PullPityCalculator {
    public static resolveFreeFlags(
        pulls: PullRecord[],
        bannerId: string,
        accountServerId: string | null = null
    ): boolean[] {
        const isWeaponCategory = PullParser.isWeaponBanner(bannerId);
        const isSpecialCategory = bannerId?.includes("special") && !isWeaponCategory;
        const isJointCategory = bannerId?.includes("joint");
        const isRerunCategory = bannerId === "rerun" || (bannerId?.includes("rerun") && !isWeaponCategory);

        if (!isSpecialCategory && !isJointCategory && !isRerunCategory) {
            return pulls.map((p) => p.isFree === true);
        }

        const thresholds = isRerunCategory ? [30, 60, 90] : [30];
        const result = new Array<boolean>(pulls.length).fill(false);

        const bannerGroups = new Map<string, number[]>();
        pulls.forEach((pull, idx) => {
            const key = PullDateHelper.getDistinctBannerId(pull, accountServerId);
            const list = bannerGroups.get(key);
            if (list) list.push(idx);
            else bannerGroups.set(key, [idx]);
        });

        for (const indices of bannerGroups.values()) {
            const batches: number[][] = [];
            let currentBatch: number[] = [];
            for (const idx of indices) {
                const prevIdx = currentBatch[currentBatch.length - 1];
                if (
                    prevIdx !== undefined &&
                    Math.abs(new Date(pulls[prevIdx].time).getTime() - new Date(pulls[idx].time).getTime()) > 1000
                ) {
                    batches.push(currentBatch);
                    currentBatch = [];
                }
                currentBatch.push(idx);
            }
            if (currentBatch.length > 0) batches.push(currentBatch);

            const allHaveBoolean = indices.every((i) => typeof pulls[i].isFree === "boolean");
            const hasInconsistentBatch = allHaveBoolean && batches.some((batch) => {
                const freeCount = batch.filter((i) => pulls[i].isFree === true).length;
                if (freeCount === 0) return false;
                return freeCount !== batch.length || (batch.length < 10 && batch[0] !== indices[0]);
            });

            if (allHaveBoolean && !hasInconsistentBatch) {
                for (const i of indices) {
                    result[i] = pulls[i].isFree === true;
                }
                continue;
            }

            const hasTenPullBatch = batches.some((b) => b.length >= 10);
            if (hasTenPullBatch) {
                let seenCount = 0;
                let thresholdIdx = 0;
                for (const batch of batches) {
                    if (
                        thresholdIdx < thresholds.length &&
                        seenCount >= thresholds[thresholdIdx] &&
                        batch.length >= 10
                    ) {
                        for (const i of batch) result[i] = true;
                        thresholdIdx++;
                    }
                    seenCount += batch.length;
                }
            } else {
                indices.forEach((i, pos) => {
                    if (isRerunCategory) {
                        result[i] = (30 <= pos && pos < 40) || (60 <= pos && pos < 70) || (90 <= pos && pos < 100);
                    } else {
                        result[i] = 30 <= pos && pos < 40;
                    }
                });
            }
        }

        return result;
    }

    public static calculate(
        pulls: PullRecord[],
        bannerId: string,
        accountServerId: string | null = null
    ): PullRecord[] {
        const freeFlags = this.resolveFreeFlags(pulls, bannerId, accountServerId);
        let pityCounter = 0;

        return pulls.map((pull, idx) => {
            const isFreePull = freeFlags[idx];

            if (!isFreePull) {
                pityCounter++;
            }

            if (pull.rarity === 6) {
                const currentPityValue = isFreePull ? 1 : pityCounter;
                if (!isFreePull) {
                    pityCounter = 0;
                }
                return {
                    ...pull,
                    pity: currentPityValue,
                    isFree: isFreePull
                };
            }

            return {
                ...pull,
                pity: isFreePull ? 1 : pityCounter,
                isFree: isFreePull
            };
        });
    }
}
