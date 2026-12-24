import { config } from "$lib/config";
import { normalizeCharId, normalizeEquip, normalizeWeapon } from "$lib/api/profile/normalizeProfile";

const API_V2 = `${config.API_BASE}/api/v2`;

export interface LeaderboardParams {
    event?: string;
    dungeonId?: string;
    contractId?: string;
    groupId?: string;
    sortField?: string;
    sortOrder?: string;
    serverId?: string;
    page?: number | string;
    recordsOnPage?: number | string;
    charsFilter?: string;
    charCountFilter?: string;
    withVideo?: boolean;
    includeChars?: string | string[];
    excludeChars?: string | string[];
}

export interface LeaderboardResult {
    list: any[];
    totalCount: number;
    filters: any | null;
}

export async function fetchLeaderboard(params: string | LeaderboardParams = "contract"): Promise<LeaderboardResult> {
    try {
        const options: LeaderboardParams = typeof params === "string" ? { event: params } : (params || {});
        const eventType = options.event || (options.dungeonId ? "monument" : "contract");

        if (eventType === "monument" || eventType === "echoesOfWar") {
            const isEchoes = eventType === "echoesOfWar";
            const endpoint = isEchoes ? `${API_V2}/leaderboard/war-echoes/list` : `${API_V2}/leaderboard/monument/list`;
            const dungeonId = options.dungeonId || (isEchoes ? "indie_battletower012" : "indie_hard001");
            const sortField = options.sortField === "level" ? "level" : "time";
            const sortOrder = options.sortOrder || (sortField === "time" ? "asc" : "desc");
            const serverId = options.serverId || "all";
            const page = String(options.page || "1");
            const recordsOnPage = String(options.recordsOnPage || "20");
            const charsFilter = options.charsFilter || "";
            const charCountFilter = options.charCountFilter || "";

            const query = new URLSearchParams({
                dungeonId,
                sortField,
                sortOrder,
                serverId,
                page,
                recordsOnPage,
                charsFilter,
                charCountFilter
            });

            if (options.groupId) {
                query.set("groupId", options.groupId);
            }
            if (options.withVideo) {
                query.set("withVideo", "true");
            }
            if (options.includeChars) {
                query.set("includeChars", Array.isArray(options.includeChars) ? options.includeChars.join(",") : options.includeChars);
            }
            if (options.excludeChars) {
                query.set("excludeChars", Array.isArray(options.excludeChars) ? options.excludeChars.join(",") : options.excludeChars);
            }

            const res = await fetch(`${endpoint}?${query.toString()}`);
            if (!res.ok) throw new Error(`Failed to fetch ${eventType} leaderboard`);
            const json = await res.json();
            const list = json.data?.list || [];
            const totalCount = typeof json.data?.totalCount === "number" ? json.data.totalCount : list.length;

            return {
                list: list.map((r: any) => ({
                    id: r.recordId,
                    recordId: r.recordId,
                    user: {
                        name: r.uid,
                        picture: r.avatarId,
                        avatar_strike: 0
                    },
                    level: r.level,
                    contractLevel: 0,
                    clear_time: r.passTs,
                    videoUrl: r.videoUrl || null,
                    updatedAt: r.updatedAt || r.ts,
                    serverId: r.serverId,
                    chars: (r.chars || []).map((c: any) => ({
                        id: normalizeCharId(c.id),
                        gameId: c.id,
                        level: c.level,
                        potential: c.potentialLevel,
                        weapon: normalizeWeapon(c.weapon)
                    }))
                })),
                totalCount,
                filters: json.data?.filters || null
            };
        }

        const contractId = options.contractId || "indie_contract001";
        let sortField = "indicatorCount";
        let sortOrder = "desc";
        const serverId = options.serverId || "all";
        const page = String(options.page || "1");
        const recordsOnPage = String(options.recordsOnPage || "20");

        if (options.sortField && options.sortField !== "default") {
            sortField = options.sortField === "contractLevel" ? "indicatorCount" : options.sortField;
            if (options.sortOrder) {
                sortOrder = options.sortOrder;
            } else if (sortField === "time") {
                sortOrder = "asc";
            }
        } else {
            sortField = "indicatorCount";
            sortOrder = "desc";
        }

        const query = new URLSearchParams({
            contractId,
            sortField,
            sortOrder,
            serverId,
            page,
            recordsOnPage
        });

        if (options.charCountFilter) {
            query.set("charCountFilter", options.charCountFilter);
        }
        if (options.withVideo) {
            query.set("withVideo", "true");
        }
        if (options.includeChars) {
            query.set("includeChars", Array.isArray(options.includeChars) ? options.includeChars.join(",") : options.includeChars);
        }
        if (options.excludeChars) {
            query.set("excludeChars", Array.isArray(options.excludeChars) ? options.excludeChars.join(",") : options.excludeChars);
        }

        const res = await fetch(`${API_V2}/leaderboard/contract/list?${query.toString()}`);
        if (!res.ok) throw new Error("Failed to fetch contract leaderboard");
        const json = await res.json();
        const list = json.data?.list || [];
        const totalCount = typeof json.data?.totalCount === "number" ? json.data.totalCount : list.length;

        return {
            list: list.map((r: any) => ({
                id: r.recordId,
                recordId: r.recordId,
                user: {
                    name: r.uid,
                    picture: r.avatarId,
                    avatar_strike: 0
                },
                level: r.level,
                contractLevel: r.indicatorCount,
                clear_time: r.passTs,
                videoUrl: r.videoUrl || null,
                updatedAt: r.updatedAt || r.ts,
                serverId: r.serverId,
                chars: (r.chars || []).map((c: any) => ({
                    id: normalizeCharId(c.id),
                    gameId: c.id,
                    level: c.level,
                    potential: c.potentialLevel,
                    weapon: normalizeWeapon(c.weapon)
                }))
            })),
            totalCount,
            filters: json.data?.filters || null
        };
    } catch (e) {
        console.error("fetchLeaderboard Error:", e);
        return {
            list: [],
            totalCount: 0,
            filters: null
        };
    }
}

export async function fetchLeaderboardRun(id: string | number, eventType = "contract"): Promise<any | null> {
    try {
        let endpoint = `${API_V2}/leaderboard/contract/run?recordId=${encodeURIComponent(String(id))}`;
        if (eventType === "monument") {
            endpoint = `${API_V2}/leaderboard/monument/run?recordId=${encodeURIComponent(String(id))}`;
        } else if (eventType === "echoesOfWar") {
            endpoint = `${API_V2}/leaderboard/war-echoes/run?recordId=${encodeURIComponent(String(id))}`;
        }
        const res = await fetch(endpoint);
        if (!res.ok) throw new Error("Failed to fetch leaderboard run details");
        const json = await res.json();
        const run = json.data;
        if (!run) return null;
        const rd = run.recordData || {};
        return {
            ...rd,
            uid: run.uid,
            avatarId: run.avatarId,
            videoUrl: rd.videoUrl || null,
            videoCode: rd.videoCode || null,
            level: rd.indicatorCount ?? run.level,
            contractLevel: rd.indicatorCount ?? 0,
            clearTime: rd.passTs ?? 0,
            clear_time: rd.passTs ?? 0,
            indicators: rd.indicators || [],
            chars: (rd.chars || []).map((c: any) => {
                const normId = normalizeCharId(c.id);
                const equipsObj = c.equips || {};
                const bodyEquip = normalizeEquip(c.bodyEquip || equipsObj.bodyEquip);
                const armEquip = normalizeEquip(c.armEquip || equipsObj.armEquip);
                const firstAccessory = normalizeEquip(c.firstAccessory || equipsObj.firstAccessory);
                const secondAccessory = normalizeEquip(c.secondAccessory || equipsObj.secondAccessory);
                return {
                    ...c,
                    id: normId,
                    gameId: c.id,
                    potential: c.potentialLevel ?? c.potential ?? 0,
                    weapon: normalizeWeapon(c.weapon),
                    bodyEquip,
                    armEquip,
                    firstAccessory,
                    secondAccessory,
                    equips: [bodyEquip, armEquip, firstAccessory, secondAccessory].filter(Boolean)
                };
            })
        };
    } catch (e) {
        console.error("fetchLeaderboardRun Error:", e);
        return null;
    }
}
