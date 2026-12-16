import { GetContractListQuery } from "@api/contracts/contract/GetContractListQuery.js";
import { ContractLeaderboardSortField } from "@models/contractLeaderboard/ContractLeaderboardSortField.js";
import { GameServerId } from "@models/GameServerId.js";
import { SortOrder } from "@models/SortOrder.js";
import { StringValidationRule } from "@models/validation/StringValidationRule.js";
import { ValidationRule } from "@models/validation/ValidationRule.js";
import { Validator } from "@models/validation/Validator.js";
import { crisisContractRecords } from "@staticModels/instances.js";

export class GetContractListQueryValidator extends Validator<GetContractListQuery> {
    public static readonly recordsOnPage = ["10", "20", "40", "50", "60", "80", "100"] as const;
    private static readonly recordsOnPageSet = new Set(this.recordsOnPage);

    public constructor(item: GetContractListQuery) {
        super(item, GetContractListQueryValidator.getRules());
    }

    private static getRules(): ValidationRule<GetContractListQuery>[] {
        return [
            this.getContractIdRule(),
            this.getSortFieldRule(),
            this.getSortOrderRule(),
            this.getServerIdsRule(),
            this.getPageRule(),
            this.getRecordsOnPageRule(),
            this.getCharCountFilterRule(),
            this.getWithVideoRule(),
            this.getIncludeCharsRule(),
            this.getExcludeCharsRule()
        ];
    }

    private static getContractIdRule(): ValidationRule<GetContractListQuery> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.contractId) && !!crisisContractRecords.getContractById(item.contractId),
            "contractId must be a string"
        );
    }

    private static getSortFieldRule(): ValidationRule<GetContractListQuery> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.sortField) && ContractLeaderboardSortField.isSortField(item.sortField),
            "sortField must be level | indicatorCount | time"
        );
    }

    private static getSortOrderRule(): ValidationRule<GetContractListQuery> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.sortOrder) && SortOrder.isSortOrder(item.sortOrder),
            "sortOrder must be asc | desc"
        );
    }

    private static getServerIdsRule(): ValidationRule<GetContractListQuery> {
        return new ValidationRule(
            item => typeof item.serverId === "string" && (GameServerId.isServerId(item.serverId) || item.serverId === "all"),
            "serverId must be '2' or '3' or 'all'"
        );
    }

    private static getPageRule(): ValidationRule<GetContractListQuery> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.page) && !isNaN(parseInt(item.page, 10)) && parseInt(item.page, 10) > 0,
            "page must be a natural number"
        );
    }

    private static getRecordsOnPageRule(): ValidationRule<GetContractListQuery> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.recordsOnPage) && this.recordsOnPageSet.has(item.recordsOnPage),
            "recordsOnPage must be one of: 10, 20, 40, 50, 60, 80, 100"
        );
    }

    private static getCharCountFilterRule(): ValidationRule<GetContractListQuery> {
        return new ValidationRule(
            item => item.charCountFilter === undefined || item.charCountFilter === "" || /^[1-4]$/.test(item.charCountFilter),
            "charCountFilter must be 1, 2, 3, or 4"
        );
    }

    private static getWithVideoRule(): ValidationRule<GetContractListQuery> {
        return new ValidationRule(
            item => item.withVideo === undefined || item.withVideo === "true" || item.withVideo === "false",
            "withVideo must be true or false"
        );
    }

    private static isValidCharList(value: unknown, maxItems: number): boolean {
        if (value === undefined || value === "") {
            return true;
        }
        if (typeof value !== "string" || value.length > 2048) {
            return false;
        }
        const items = value.split(",").map(s => s.trim()).filter(Boolean);
        return items.length <= maxItems && items.every(id => /^[a-zA-Z0-9_]{1,64}$/.test(id));
    }

    private static getIncludeCharsRule(): ValidationRule<GetContractListQuery> {
        return new ValidationRule(
            item => this.isValidCharList(item.includeChars, 16),
            "includeChars must be a comma-separated list of up to 16 valid character ids"
        );
    }

    private static getExcludeCharsRule(): ValidationRule<GetContractListQuery> {
        return new ValidationRule(
            item => this.isValidCharList(item.excludeChars, 64),
            "excludeChars must be a comma-separated list of up to 64 valid character ids"
        );
    }
}