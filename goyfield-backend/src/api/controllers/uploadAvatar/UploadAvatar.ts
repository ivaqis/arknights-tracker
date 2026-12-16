import { config } from "@/config.js";
import { authenticator, avatarUploader, database, nsfwValidator } from "@/serviceInstances.js";
import { ResponseBody } from "@api/contracts/ResponseBody.js";
import { UploadAvatarQuery } from "@api/contracts/uploadAvatar/UploadAvatarQuery.js";
import { UploadAvatarRequest } from "@api/contracts/uploadAvatar/UploadAvatarRequest.js";
import { UploadAvatarResponse } from "@api/contracts/uploadAvatar/UploadAvatarResponse.js";
import { Controller } from "@api/controllers/Controller.js";
import { Database } from "@database/Database.js";
import { Authenticator } from "@services/auth/Authenticator.js";
import { AvatarUploader } from "@services/avatarUploader/AvatarUploader.js";
import { ImageValidator } from "@services/imageValidator/ImageValidator.js";
import { INsfwValidator } from "@services/nsfwValidator/INsfwValidator.js";
import e from "express";

export class UploadAvatar extends Controller<
    {},
    UploadAvatarResponse,
    UploadAvatarRequest,
    UploadAvatarQuery
> {
    private static readonly _inFlightUploads = new Set<string>();

    public readonly name = "UploadAvatar";

    private readonly _database: Database = database;
    private readonly _auth: Authenticator = authenticator;
    private readonly _uploader: AvatarUploader = avatarUploader;
    private readonly _nsfwValidator: INsfwValidator = nsfwValidator;
    private readonly _dailyUploadLimit: number = config.dailyUploadLimit;

    private readonly _uid: string;
    private readonly _image: string;
    private readonly _filename: string | null;

    private constructor(req: e.Request<{}, ResponseBody<UploadAvatarResponse>, UploadAvatarRequest, UploadAvatarQuery>, res: e.Response<ResponseBody<UploadAvatarResponse>>) {
        super(req, res);

        this._uid = req.query.uid;
        this._image = req.body.image;
        this._filename = req.body.filename ?? null;
    }

    public static async post(req: e.Request<{}, ResponseBody<UploadAvatarResponse>, UploadAvatarRequest, UploadAvatarQuery>, res: e.Response<ResponseBody<UploadAvatarResponse>>): Promise<void> {
        const controller = new UploadAvatar(req, res);

        await controller.safeExecute();
    }

    protected async execute(): Promise<void> {
        const match = ImageValidator.getMatch(this._image);

        if (!match) {
            this.status = 400;
            this.message = "Invalid image format.";

            return;
        }

        const cred = Authenticator.getAuthCredentials(this.req)!;
        const authData = await this._auth.authByFirebase(cred.cred);

        if (!authData) {
            this.status = 401;
            this.message = "Unauthorized";

            return;
        }

        const firebaseUid = authData.firebaseUid;

        if (UploadAvatar._inFlightUploads.has(firebaseUid)) {
            this.status = 429;
            this.message = "Upload already in progress";

            return;
        }

        UploadAvatar._inFlightUploads.add(firebaseUid);

        try {
            const profile = await this._database.users.findUserByPublicUid(this._uid);

            if (!profile) {
                this.status = 404;
                this.message = "Profile not found";

                return;
            }

            if (profile.firebaseUid.initValue !== firebaseUid) {
                this.status = 403;
                this.message = "No access";

                return;
            }

            profile.resetUploadsIfMust();

            if (profile.uploadCount.value >= this._dailyUploadLimit) {
                this.status = 429;
                this.message = "Reached upload limit";

                return;
            }

            const nsfwCheckResult = await this._nsfwValidator.isNsfwImage(this._image, this._filename ?? undefined);

            if (!nsfwCheckResult.success) {
                this.status = 503;
                this.message = "NSFW service unavailable";

                return;
            }

            if (nsfwCheckResult.isNsfw) {
                this.status = 200;
                this.message = "NSFW image";
                this.data = {
                    avatarId: null,
                    code: 1,
                    nsfw: true
                };

                profile.displayAvatar.value = false;
                profile.uploadCount.value += 1;

                await this._database.users.updateUser(profile);

                return;
            }

            const avatarId = await this._uploader.uploadAvatar(this._image);

            if (!avatarId) {
                this.status = 400;
                this.message = "Invalid image";

                return;
            }

            if (profile.avatarId.initValue) {
                await this._uploader.deleteAvatar(profile.avatarId.initValue);
            }

            profile.avatarId.value = avatarId;
            profile.displayAvatar.value = true;
            profile.uploadCount.value += 1;

            await this._database.users.updateUser(profile);

            this.status = 200;
            this.data = {
                avatarId,
                nsfw: false,
                code: 0
            };
        } finally {
            UploadAvatar._inFlightUploads.delete(firebaseUid);
        }
    }
}