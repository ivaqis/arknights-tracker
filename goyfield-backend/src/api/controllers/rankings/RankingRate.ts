import { database } from "@/serviceInstances.js";
import { RankingRateQuery } from "@api/contracts/rankings/RankingRateQuery.js";
import { RankingRateResponse } from "@api/contracts/rankings/RankingRateResponse.js";
import { ResponseBody } from "@api/contracts/ResponseBody.js";
import { Controller } from "@api/controllers/Controller.js";
import { Database } from "@database/Database.js";
import { DbBannerType } from "@models/banners/DbBannerType.js";
import { BannerTypeStatEntity } from "@models/pullProfile/entities/BannerTypeStatEntity.js";
import { EventBannerTypeStatEntity } from "@models/pullProfile/entities/EventBannerTypeStatEntity.js";
import { PullProfileSearcher } from "@models/pullProfile/PullProfileSearcher.js";
import e from "express";

export class RankingRate extends Controller<
    {},
    RankingRateResponse,
    undefined,
    RankingRateQuery
> {
    public readonly name = "RankingRate";

    private readonly _database: Database = database;

    private readonly _bannerType: DbBannerType | null;
    private readonly _totalPulls: number;
    private readonly _total5050: number | null;
    private readonly _won5050: number | null;
    private readonly _total5Pulls: number;
    private readonly _total6Pulls: number;
    private readonly _rateUpPulls: number | undefined;
    private readonly _rateUp6Pulls: number | undefined;
    private readonly _countMe: boolean;

    public constructor(req: e.Request<{}, ResponseBody<RankingRateResponse>, undefined, RankingRateQuery>, res: e.Response<ResponseBody<RankingRateResponse>>) {
        super(req, res);

        this._bannerType = req.query.bannerType === "all" ? null : req.query.bannerType;
        this._totalPulls = parseInt(req.query.totalPulls);
        this._total5050 = req.query.total5050 === undefined ? null : parseInt(req.query.total5050);
        this._won5050 = req.query.won5050 === undefined ? null : parseInt(req.query.won5050);
        this._total5Pulls = parseInt(req.query.total5Pulls);
        this._total6Pulls = parseInt(req.query.total6Pulls);
        this._rateUpPulls = req.query.rateUpPulls === undefined ? undefined : parseInt(req.query.rateUpPulls);
        this._rateUp6Pulls = req.query.rateUp6Pulls === undefined ? undefined : parseInt(req.query.rateUp6Pulls);
        this._countMe = req.query.countMe === "true"
    }

    protected async execute(): Promise<void> {
        if (this._total5050 !== null && this._won5050 !== null && this._won5050 > this._total5050) {
            this.status = 400;
            this.message = "won5050 must be less or equal to total5050";

            return;
        }

        if (this._total5Pulls !== null && this._total5Pulls > this._totalPulls) {
            this.status = 400;
            this.message = "total5Pulls must be less or equal to totalPulls";

            return;
        }

        if (this._total6Pulls !== null && this._total6Pulls > this._totalPulls) {
            this.status = 400;
            this.message = "total6Pulls must be less or equal to totalPulls";
        }

        if (this._rateUpPulls !== undefined && this._rateUp6Pulls !== undefined && this._rateUp6Pulls > this._rateUpPulls) {
            this.status = 400;
            this.message = "rateUp6Pulls must be less or equal to rateUpPulls";

            return;
        }

        const searcher = new PullProfileSearcher(this._database);

        const stats: EventBannerTypeStatEntity | BannerTypeStatEntity | null = this._bannerType === null || DbBannerType.isEvent(this._bannerType)
            ? await searcher.getEventBannerTypeStats(
                this._bannerType,
                this._totalPulls,
                this._total5050!,
                this._won5050!,
                this._total6Pulls,
                this._total5Pulls,
                this._countMe,
                this._rateUpPulls,
                this._rateUp6Pulls
            )
            : await searcher.getBannerTypeStats(this._bannerType, this._totalPulls, this._total6Pulls, this._total5Pulls, this._countMe);

        this.status = 200;
        this.data = {
            stats
        };
    }
}