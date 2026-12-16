import { logger } from "@/logger.js";
import { ResponseBody } from "@api/contracts/ResponseBody.js";
import { Middleware } from "@api/middleware/Middleware.js";
import e from "express";
import * as core from "express-serve-static-core";

export class RequestLogger extends Middleware<
    core.ParamsDictionary,
    unknown,
    unknown,
    unknown
> {
    public readonly name = "RequestLogger";

    private constructor(req: e.Request<core.ParamsDictionary, ResponseBody<unknown>, unknown, unknown>, res: e.Response<ResponseBody<unknown>>, next: e.NextFunction) {
        super(req, res, next);
    }

    public static async handle(req: e.Request<core.ParamsDictionary, ResponseBody<unknown>, unknown, unknown>, res: e.Response<ResponseBody<unknown>>, next: e.NextFunction) {
        const handler = new RequestLogger(req, res, next);

        await handler.safeExecute();
    }

    private static redact(obj: unknown): unknown {
        if (!obj || typeof obj !== "object") {
            return obj;
        }
        const copy: Record<string, unknown> = { ...(obj as Record<string, unknown>) };
        for (const key of Object.keys(copy)) {
            if (/token|secret|password/i.test(key)) {
                copy[key] = "[REDACTED]";
            }
        }
        return copy;
    }

    protected async execute(): Promise<void> {
        const safePath = `${this.req.baseUrl}${this.req.path}`;
        logger.http(`[REQUEST RECEIVED] ${this.req.method.toUpperCase()} ${safePath}`);
        logger.debug(`[REQUEST PARAMS] ${JSON.stringify(this.req.params, null, 2)}`);
        logger.debug(`[REQUEST QUERY] ${JSON.stringify(RequestLogger.redact(this.req.query), null, 2)}`);
        logger.debug(`[REQUEST BODY] ${JSON.stringify(RequestLogger.redact(this.req.body), null, 2)}`);
    }
}