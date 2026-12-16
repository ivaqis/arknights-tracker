import { authenticator, database } from "@/serviceInstances.js";
import { GetContractRunQuery } from "@api/contracts/contract/GetContractRunQuery.js";
import { GetContractRunResponse } from "@api/contracts/contract/GetContractRunResponse.js";
import { ResponseBody } from "@api/contracts/ResponseBody.js";
import { Controller } from "@api/controllers/Controller.js";
import { Database } from "@database/Database.js";
import { UserContractLeaderboardRecord } from "@database/records/UserContractLeaderboardRecord.js";
import { ContractRecordEntity } from "@models/contingencyContract/entities/ContractRecordEntity.js";
import { Authenticator } from "@services/auth/Authenticator.js";
import crypto from "node:crypto";
import e from "express";

export class GetContractRun extends Controller<
    {},
    GetContractRunResponse,
    undefined,
    GetContractRunQuery
> {
    public readonly name = "GetContractRun";

    private readonly _database: Database = database;
    private readonly _auth: Authenticator = authenticator;

    private readonly _recordId: string;

    public constructor(req: e.Request<{}, ResponseBody<GetContractRunResponse>, undefined, GetContractRunQuery>, res: e.Response<ResponseBody<GetContractRunResponse>>) {
        super(req, res);

        this._recordId = req.query.recordId;
    }

    public static getRecordData(record: UserContractLeaderboardRecord, overrideVideoCode?: string | null): ContractRecordEntity {
        const data = record.data.getEntity();
        data.recordId = record.id;
        data.videoUrl = record.videoUrl;
        data.videoCode = overrideVideoCode !== undefined ? overrideVideoCode : record.videoCode;
        return data;
    }

    protected async execute(): Promise<void> {
        const record = await this._database.contractLeaderboard.find(this._recordId);

        if (!record) {
            this.status = 404;
            this.message = "Record not found";

            return;
        }

        const cred = Authenticator.getAuthCredentials(this.req);
        const authData = cred ? await this._auth.authByFirebase(cred.cred) : null;

        const firebaseUid = authData?.firebaseUid ?? null;

        const gameProfile = await this._database.gameProfiles.find(record.gameUid);

        if (!gameProfile) {
            throw new Error(`Cannot find game profile for ${JSON.stringify(record, null, 2)}`);
        }

        const profile = await this._database.users.findUser(gameProfile.uid);

        if (!profile) {
            throw new Error(`Cannot find user profile for ${JSON.stringify(gameProfile, null, 2)}`);
        }

        const isOwner = !!firebaseUid && firebaseUid === profile.firebaseUid.initValue;

        if ((profile.isPrivate.initValue || profile.hideLeaderboard.initValue) && !isOwner) {
            this.status = 403;
            this.message = "No access";

            return;
        }

        let videoCode = record.videoCode;
        if (!videoCode && isOwner) {
            videoCode = crypto.randomBytes(4).toString("hex");
            this._database.contractLeaderboard.updateVideoCode(record.id, videoCode).catch(() => {});
        }

        this.data = {
            uid: profile.publicUid.initValue,
            avatarId: profile.avatarId.initValue,
            level: gameProfile.data.base.level,
            serverId: gameProfile.serverId,
            recordData: GetContractRun.getRecordData(record, isOwner ? videoCode : null)
        };
    }
}