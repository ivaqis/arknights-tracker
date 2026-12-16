import { ValidationRule } from "@models/validation/ValidationRule.js";

export class UsernameValidationRule extends ValidationRule<unknown> {
    public static readonly REGEX = /^\w+$/;
    public static readonly MAX_LENGTH = 64;

    public constructor(notEmpty: boolean = false, invalidMsg?: string, validMsg?: string) {
        super(
            item => typeof item === "string"
                && (notEmpty ? item.length > 0 : true)
                && item.length <= UsernameValidationRule.MAX_LENGTH
                && UsernameValidationRule.REGEX.test(item),
            invalidMsg,
            validMsg
        );
    }
}