import type { PullRecord } from "$lib/classes/pulls/PullTypes";
import { PullDateHelper } from "$lib/classes/pulls/PullDateHelper";
import { PullParser } from "$lib/classes/pulls/PullParser";

export class PullPityCalculator {
    public static calculate(
        pulls: PullRecord[],
        bannerId: string,
        accountServerId: string | null = null
    ): PullRecord[] {
        const isWeaponCategory = PullParser.isWeaponBanner(bannerId);
        const isSpecialCategory = bannerId?.includes("special") && !isWeaponCategory;
        const isJointCategory = bannerId?.includes("joint");
        const isRerunCategory = bannerId === "rerun" || (bannerId?.includes("rerun") && !isWeaponCategory);

        let pityCounter = 0;
        const bannerSpecificCounts: Record<string, number> = {};

        return pulls.map((pull) => {
            const uniqueBannerKey = PullDateHelper.getDistinctBannerId(pull, accountServerId);

            if (!bannerSpecificCounts[uniqueBannerKey]) {
                bannerSpecificCounts[uniqueBannerKey] = 0;
            }

            let isFreePull: boolean;
            if (typeof pull.isFree === "boolean") {
                isFreePull = pull.isFree;
            } else {
                const countInThisBanner = bannerSpecificCounts[uniqueBannerKey];
                if (isSpecialCategory || isJointCategory) {
                    isFreePull = 30 <= countInThisBanner && countInThisBanner < 40;
                } else if (isRerunCategory) {
                    isFreePull = (30 <= countInThisBanner && countInThisBanner < 40)
                        || (60 <= countInThisBanner && countInThisBanner < 70)
                        || (90 <= countInThisBanner && countInThisBanner < 100);
                } else {
                    isFreePull = false;
                }
            }

            bannerSpecificCounts[uniqueBannerKey]++;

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
