import { UpdateUserProfileRequest } from "@api/contracts/userProfile/UpdateUserProfileRequest.js";
import { OptionalValidationRule } from "@models/validation/OptionalValidationRule.js";
import { StringValidationRule } from "@models/validation/StringValidationRule.js";
import { UsernameValidationRule } from "@models/validation/UsernameValidationRule.js";
import { ValidationRule } from "@models/validation/ValidationRule.js";
import { Validator } from "@models/validation/Validator.js";

export class UpdateUserProfileBodyValidator extends Validator<UpdateUserProfileRequest> {
    public constructor(item: UpdateUserProfileRequest) {
        super(item, UpdateUserProfileBodyValidator.getRules());
    }

    private static getRules(): ValidationRule<UpdateUserProfileRequest>[] {
        return [
            this.getIsPrivateRule(),
            this.getHideLeaderboardRule(),
            this.getHideUidRule(),
            this.getBackgroundIdRule(),
            this.getFavoriteCharsRule(),
            this.getNewUidRule()
        ];
    }

    private static getIsPrivateRule(): ValidationRule<UpdateUserProfileRequest> {
        return new ValidationRule(
            item => typeof item.isPrivate === "boolean" || typeof item.isPrivate === "undefined",
            "isPrivate must be true or false",
        );
    }

    private static getHideLeaderboardRule(): ValidationRule<UpdateUserProfileRequest> {
        return new ValidationRule(
            item => typeof item.hideLeaderboard === "boolean" || typeof item.hideLeaderboard === "undefined",
            "hideLeaderboard must be true or false",
        );
    }

    private static getHideUidRule(): ValidationRule<UpdateUserProfileRequest> {
        return new ValidationRule(
            item => typeof item.hideUid === "boolean" || typeof item.hideUid === "undefined",
            "hideUid must be true or false",
        );
    }

    private static getBackgroundIdRule(): ValidationRule<UpdateUserProfileRequest> {
        const rule = new OptionalValidationRule(
            new ValidationRule<unknown>(val => new StringValidationRule(true).isValid(val) && (val as string).length <= 128)
        );

        return new ValidationRule(
            item => rule.isValid(item.backgroundId),
            "backgroundId must be a string up to 128 characters",
        );
    }

    private static getFavoriteCharsRule(): ValidationRule<UpdateUserProfileRequest> {
        return new ValidationRule(
            item => item.favoriteChars === undefined
                || item.favoriteChars === null
                || (
                    Array.isArray(item.favoriteChars)
                    && item.favoriteChars.length <= 20
                    && item.favoriteChars.every(c => typeof c === "string" && c.length > 0 && c.length <= 64 && /^[a-zA-Z0-9_-]+$/.test(c))
                ),
            "favoriteChars must be an array of up to 20 valid character ids",
        );
    }

    private static getNewUidRule(): ValidationRule<UpdateUserProfileRequest> {
        const rule = new OptionalValidationRule(new UsernameValidationRule(true));

        return new ValidationRule(
            item => rule.isValid(item.newUid),
            "newUid must be a string matches \\w",
        );
    }
}