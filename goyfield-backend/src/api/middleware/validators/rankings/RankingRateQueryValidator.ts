import { RankingRateQuery } from "@api/contracts/rankings/RankingRateQuery.js";
import { DbBannerType } from "@models/banners/DbBannerType.js";
import { BooleanStringValidationRule } from "@models/validation/BooleanStringValidationRule.js";
import { ValidationRule } from "@models/validation/ValidationRule.js";
import { Validator } from "@models/validation/Validator.js";

export class RankingRateQueryValidator extends Validator<RankingRateQuery> {
    private static readonly NUMBER_REGEX = /^\d+$/;

    public constructor(item: RankingRateQuery) {
        super(item, RankingRateQueryValidator.getRules());
    }

    private static getRules(): ValidationRule<RankingRateQuery>[] {
        return [
            this.getBannerTypeRule(),
            this.getTotalPullsRule(),
            this.getTotal5050Rule(),
            this.getWon5050Rule(),
            this.get5050Rule(),
            this.getTotal5PullsRule(),
            this.getTotal6PullsRule(),
            this.getRateUpPullsRule(),
            this.getRateUp6PullsRule(),
            this.getCountMeRule()
        ];
    }

    private static getBannerTypeRule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.bannerType === "string"
                && (DbBannerType.isDbBannerType(item.bannerType) || item.bannerType === "all"),
            "bannerType must be DbBannerType or 'all'"
        );
    }

    private static getTotalPullsRule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.totalPulls === "string"
                && this.NUMBER_REGEX.test(item.totalPulls),
            "totalPulls must be a number"
        );
    }

    private static getTotal5050Rule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.total5050 === "string"
                && this.NUMBER_REGEX.test(item.total5050)
                || item.total5050 === undefined,
            "total5050 must be a number or undefined"
        );
    }

    private static getWon5050Rule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.won5050 === "string"
                && this.NUMBER_REGEX.test(item.won5050)
                || item.won5050 === undefined,
            "won5050 must be a number or undefined"
        );
    }

    private static get5050Rule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.bannerType === "string"
                && ((item.bannerType === "all" || DbBannerType.isEvent(item.bannerType))
                    ? item.total5050 !== undefined && item.won5050 !== undefined
                    : true),
            "if bannerType is 'all' or EVENT type, total5050 and won5050 must be provided"
        );
    }

    private static getTotal5PullsRule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.total5Pulls === "string"
                && this.NUMBER_REGEX.test(item.total5Pulls),
            "total5Pulls must be a number"
        );
    }

    private static getTotal6PullsRule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.total6Pulls === "string"
                && this.NUMBER_REGEX.test(item.total6Pulls),
            "total6Pulls must be a number"
        );
    }

    private static getRateUpPullsRule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.rateUpPulls === "string"
                && this.NUMBER_REGEX.test(item.rateUpPulls)
                || item.rateUpPulls === undefined,
            "rateUpPulls must be a number or undefined"
        );
    }

    private static getRateUp6PullsRule(): ValidationRule<RankingRateQuery> {
        return new ValidationRule(
            item => typeof item.rateUp6Pulls === "string"
                && this.NUMBER_REGEX.test(item.rateUp6Pulls)
                || item.rateUp6Pulls === undefined,
            "rateUp6Pulls must be a number or undefined"
        );
    }

    private static getCountMeRule(): ValidationRule<RankingRateQuery> {
        const rule = new BooleanStringValidationRule();

        return new ValidationRule(
            item => rule.isValid(item.countMe),
            "countMe must be a boolean"
        );
    }
}