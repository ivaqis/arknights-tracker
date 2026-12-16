import { CreateUserProfileRequest } from "@api/contracts/userProfile/CreateUserProfileRequest.js";
import { StringValidationRule } from "@models/validation/StringValidationRule.js";
import { UsernameValidationRule } from "@models/validation/UsernameValidationRule.js";
import { ValidationRule } from "@models/validation/ValidationRule.js";
import { Validator } from "@models/validation/Validator.js";

export class CreateUserProfileBodyValidator extends Validator<CreateUserProfileRequest> {

    public constructor(item: CreateUserProfileRequest) {
        super(item, CreateUserProfileBodyValidator.getRules());
    }

    private static getRules(): ValidationRule<CreateUserProfileRequest>[] {
        return [
            this.getPublicUidRule(),
            this.getIsPrivateRule(),
            this.getHideUidRule(),
            this.getBackgroundIdRule(),
            this.getAvatarImageRule(),
            this.getFilenameRule()
        ];
    }

    private static getPublicUidRule(): ValidationRule<CreateUserProfileRequest> {
        const rule = new UsernameValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.publicUid),
            "publicUid must be a string matches \\w"
        );
    }

    private static getIsPrivateRule(): ValidationRule<CreateUserProfileRequest> {
        return new ValidationRule(
            item => typeof item.isPrivate === "boolean",
            "isPrivate must be a boolean"
        );
    }

    private static getHideUidRule(): ValidationRule<CreateUserProfileRequest> {
        return new ValidationRule(
            item => typeof item.hideUid === "boolean" || typeof item.hideUid === "undefined",
            "hideUid must be a boolean"
        );
    }

    private static getAvatarImageRule(): ValidationRule<CreateUserProfileRequest> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => rule.isValid(item.avatarImage) || item.avatarImage === null,
            "avatarImage must be a string or null"
        );
    }

    private static getFilenameRule(): ValidationRule<CreateUserProfileRequest> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => item.filename === null || (rule.isValid(item.filename) && item.filename.length <= 255),
            "filename must be a string up to 255 characters or null"
        );
    }

    private static getBackgroundIdRule(): ValidationRule<CreateUserProfileRequest> {
        const rule = new StringValidationRule(true);

        return new ValidationRule(
            item => item.backgroundId === null || (rule.isValid(item.backgroundId) && item.backgroundId.length <= 128),
            "backgroundId must be a string up to 128 characters or null"
        );
    }
}