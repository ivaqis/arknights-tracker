import { database } from "@/serviceInstances.js";
import { GetContractListQuery } from "@api/contracts/contract/GetContractListQuery.js";
import { GetContractListResponse } from "@api/contracts/contract/GetContractListResponse.js";
import { ResponseBody } from "@api/contracts/ResponseBody.js";
import { Controller } from "@api/controllers/Controller.js";
import { Database } from "@database/Database.js";
import { ContractLeaderboardSearcher } from "@models/contractLeaderboard/ContractLeaderboardSearcher.js";
import { ContractLeaderboardSortField } from "@models/contractLeaderboard/ContractLeaderboardSortField.js";
import { GameServerId } from "@models/GameServerId.js";
import { SortOrder } from "@models/SortOrder.js";
import e from "express";

export class GetContractList extends Controller<
    {},
    GetContractListResponse,
    undefined,
    GetContractListQuery
> {
    public readonly name = "GetContractList";

    private readonly _database: Database = database;

    private readonly _contractId: string;
    private readonly _sortField: ContractLeaderboardSortField;
    private readonly _sortOrder: SortOrder;
    private readonly _serverId: GameServerId | "all";
    private readonly _page: number;
    private readonly _recordsOnPage: number;
    private readonly _charCountFilter: number | null;
    private readonly _withVideo: boolean;
    private readonly _includeChars: string[];
    private readonly _excludeChars: string[];

    public constructor(req: e.Request<{}, ResponseBody<GetContractListResponse>, undefined, GetContractListQuery>, res: e.Response<ResponseBody<GetContractListResponse>>) {
        super(req, res);

        this._contractId = req.query.contractId;
        this._sortField = req.query.sortField;
        this._sortOrder = req.query.sortOrder;
        this._serverId = req.query.serverId;
        this._page = parseInt(req.query.page, 10);
        this._recordsOnPage = parseInt(req.query.recordsOnPage, 10);
        this._charCountFilter = req.query.charCountFilter ? parseInt(req.query.charCountFilter, 10) : null;
        this._withVideo = req.query.withVideo === "true";
        this._includeChars = req.query.includeChars ? Array.from(new Set(req.query.includeChars.split(',').map(s => s.trim()).filter(Boolean))) : [];
        this._excludeChars = req.query.excludeChars ? Array.from(new Set(req.query.excludeChars.split(',').map(s => s.trim()).filter(Boolean))) : [];
    }

    protected async execute(): Promise<void> {
        const searcher = new ContractLeaderboardSearcher(this._database);

        const serverId = this._serverId === "all" ? null : this._serverId;
        const take = this._recordsOnPage;
        const skip = this._recordsOnPage * (this._page - 1);

        const count = await searcher.countPublic(this._contractId, serverId, this._charCountFilter, this._withVideo, this._includeChars, this._excludeChars);
        const charFilters = await this._database.contractLeaderboard.getCharactersUsageByContractId(this._contractId);
        const charCountFilters = await this._database.contractLeaderboard.getCharactersNumberInRecordByContractId(this._contractId);

        const filters = {
            charCount: charCountFilters,
            chars: charFilters
        };

        if (count <= skip) {
            this.data = {
                list: [],
                totalCount: count,
                filters
            };

            return;
        }

        const list = await searcher.findPublic(this._contractId, serverId, this._sortField, this._sortOrder, take, skip, this._charCountFilter, this._withVideo, this._includeChars, this._excludeChars);

        this.data = {
            list: list.map(record => record.getEntity()),
            totalCount: count,
            filters
        };
    }
}