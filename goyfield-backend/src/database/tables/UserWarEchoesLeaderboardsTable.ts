import { MonumentFilters } from "@database/MonumentFilters.js";
import { UserGameProfileRecord } from "@database/records/UserGameProfileRecord.js";
import { UserWarEchoesLeaderboardRecord } from "@database/records/UserWarEchoesLeaderboardRecord.js";
import { UserRecord } from "@database/records/UserRecord.js";
import { Table } from "@database/tables/Table.js";
import { Prisma, PrismaClient } from "@generated/prisma-v2/index.js";
import { WarEchoesRecord } from "@models/warEchoes/WarEchoesRecord.js";
import { WarEchoesLeaderboardSortField } from "@models/warEchoesLeaderboard/WarEchoesLeaderboardSortField.js";
import { SortOrder } from "@models/SortOrder.js";
import crypto from "node:crypto";

export class UserWarEchoesLeaderboardsTable extends Table<Prisma.UserWarEchoesLeaderboardDelegate> {
    public constructor(prisma: PrismaClient) {
        super(prisma, prisma.userWarEchoesLeaderboard);
    }

    private static getDungeonOrderOptions(sortField: WarEchoesLeaderboardSortField, sortOrder: SortOrder) {
        switch (sortField) {
            case WarEchoesLeaderboardSortField.LEVEL:
                return [
                    {
                        userGameProfile: {
                            level: sortOrder
                        }
                    },
                    {
                        clearTimeSec: "asc" as const
                    },
                    {
                        updatedAt: "asc" as const
                    }
                ];
            case WarEchoesLeaderboardSortField.TIME:
                return [
                    {
                        clearTimeSec: sortOrder
                    },
                    {
                        updatedAt: "asc" as const
                    }
                ];
        }
    }

    private static getDungeonWhereCondition(dungeonId: string, publicOnly: boolean, serverId: string | null) {
        if (publicOnly) {
            return {
                dungeonId,
                userGameProfile: {
                    serverId: serverId ?? undefined,
                    user: {
                        isPrivate: false,
                        hideLeaderboard: false
                    }
                }
            };
        }

        return {
            dungeonId,
            userGameProfile: serverId ? {
                serverId
            } : undefined
        };
    }

    private static getSumClearTimeWhereCondition(groupId: string, difficulty: string, publicOnly: boolean, serverId: string | null) {
        if (publicOnly) {
            return {
                groupId,
                difficulty,
                userGameProfile: {
                    serverId: serverId ?? undefined,
                    user: {
                        isPrivate: false,
                        hideLeaderboard: false
                    }
                }
            };
        }

        return {
            groupId,
            difficulty,
            userGameProfile: serverId ? {
                serverId
            } : undefined
        };
    }

    public async find(id: string): Promise<UserWarEchoesLeaderboardRecord | null> {
        const entity = await this.table.findUnique({
            where: {
                id
            }
        });

        if (!entity) {
            return null;
        }

        return UserWarEchoesLeaderboardRecord.createFromEntity(entity);
    }

    public async findMany(ids: string[]): Promise<UserWarEchoesLeaderboardRecord[]> {
        const entities = await this.table.findMany({
            where: {
                id: {
                    in: ids
                }
            }
        });

        const entityMap = new Map(entities.map(e => [e.id, e]));
        return ids.map(id => entityMap.get(id)).filter((e): e is NonNullable<typeof e> => Boolean(e)).map(UserWarEchoesLeaderboardRecord.createFromEntity);
    }

    public async findManyIncludeGameProfileAndUser(ids: string[]): Promise<{
        record: UserWarEchoesLeaderboardRecord,
        gameProfile: UserGameProfileRecord,
        user: UserRecord
    }[]> {
        const entities = await this.table.findMany({
            where: {
                id: {
                    in: ids
                }
            },
            include: {
                userGameProfile: {
                    include: {
                        user: true
                    }
                }
            }
        });

        const entityMap = new Map(entities.map(e => [e.id, e]));

        return ids.map(id => {
            const e = entityMap.get(id);
            if (!e) return null;
            return {
                record: UserWarEchoesLeaderboardRecord.createFromEntity(e),
                gameProfile: UserGameProfileRecord.createFromEntity(e.userGameProfile),
                user: new UserRecord(e.userGameProfile.user)
            };
        }).filter((item): item is NonNullable<typeof item> => Boolean(item));
    }

    public async findIncludeGameProfileAndUser(id: string): Promise<{
        record: UserWarEchoesLeaderboardRecord,
        gameProfile: UserGameProfileRecord,
        user: UserRecord
    } | null> {
        const entity = await this.table.findUnique({
            where: {
                id
            },
            include: {
                userGameProfile: {
                    include: {
                        user: true
                    }
                }
            }
        });

        if (!entity) {
            return null;
        }

        return {
            record: UserWarEchoesLeaderboardRecord.createFromEntity(entity),
            gameProfile: UserGameProfileRecord.createFromEntity(entity.userGameProfile),
            user: new UserRecord(entity.userGameProfile.user)
        };
    }

    public async findByGameUid(gameUid: string, dungeonId?: string, groupId?: string): Promise<UserWarEchoesLeaderboardRecord[]> {
        const entities = await this.table.findMany({
            where: {
                gameUid: gameUid,
                dungeonId: dungeonId,
                groupId: groupId
            }
        });

        return entities.map(UserWarEchoesLeaderboardRecord.createFromEntity);
    }

    public async findByDungeonId(dungeonId: string): Promise<UserWarEchoesLeaderboardRecord[]> {
        const entities = await this.table.findMany({
            where: {
                dungeonId
            }
        });

        return entities.map(UserWarEchoesLeaderboardRecord.createFromEntity);
    }

    public async findByGroupId(groupId: string, difficulty?: string, gameUid?: string): Promise<UserWarEchoesLeaderboardRecord[]> {
        const entities = await this.table.findMany({
            where: {
                groupId,
                difficulty,
                gameUid
            }
        });

        return entities.map(UserWarEchoesLeaderboardRecord.createFromEntity);
    }

    public async findByUserGroupId(userGroupId: string): Promise<UserWarEchoesLeaderboardRecord[]> {
        const entities = await this.table.findMany({
            where: {
                userGroupId
            }
        });

        return entities.map(UserWarEchoesLeaderboardRecord.createFromEntity);
    }

    public async findByDungeonIdIncludeGameProfileAndUser(dungeonId: string,
                                                          publicOnly: boolean,
                                                          serverId: string | null,
                                                          sortField?: WarEchoesLeaderboardSortField,
                                                          sortOrder?: SortOrder,
                                                          take?: number,
                                                          skip?: number
    ): Promise<{
        record: UserWarEchoesLeaderboardRecord,
        gameProfile: UserGameProfileRecord,
        user: UserRecord
    }[]> {
        const entities = await this.table.findMany({
            take,
            skip,
            where: UserWarEchoesLeaderboardsTable.getDungeonWhereCondition(dungeonId, publicOnly, serverId),
            orderBy: sortField && sortOrder
                ? UserWarEchoesLeaderboardsTable.getDungeonOrderOptions(sortField, sortOrder)
                : undefined,
            include: {
                userGameProfile: {
                    include: {
                        user: true
                    }
                }
            }
        });

        return entities.map(entity => {
            return {
                record: UserWarEchoesLeaderboardRecord.createFromEntity(entity),
                gameProfile: UserGameProfileRecord.createFromEntity(entity.userGameProfile),
                user: new UserRecord(entity.userGameProfile.user)
            };
        });
    }

    public async findManyByUserGroupId(userGroupIds: string[]): Promise<UserWarEchoesLeaderboardRecord[]> {
        const entities = await this.table.findMany({
            where: {
                userGroupId: {
                    in: userGroupIds
                }
            }
        });

        return entities.map(UserWarEchoesLeaderboardRecord.createFromEntity);
    }

    private static getCharFilterSql(includeChars?: string[], excludeChars?: string[]): Prisma.Sql {
        let charFilterSql = Prisma.sql``;
        if (includeChars && includeChars.length > 0) {
            const uniqueIncludes = Array.from(new Set(includeChars));
            const hasEndmin = uniqueIncludes.includes("chr_0002_endminm") || uniqueIncludes.includes("chr_0003_endminf");
            const regularIncludes = uniqueIncludes.filter(c => c !== "chr_0002_endminm" && c !== "chr_0003_endminf");
            if (hasEndmin) {
                charFilterSql = Prisma.sql`${charFilterSql} AND EXISTS (SELECT 1 FROM "UserWarEchoesCharacter" uc WHERE uc."recordId" = L.id AND uc."charId" IN ('chr_0002_endminm', 'chr_0003_endminf'))`;
            }
            if (regularIncludes.length > 0) {
                charFilterSql = Prisma.sql`${charFilterSql} AND (SELECT COUNT(DISTINCT uc."charId") FROM "UserWarEchoesCharacter" uc WHERE uc."recordId" = L.id AND uc."charId" = ANY(${regularIncludes}::text[])) = ${regularIncludes.length}`;
            }
        }
        if (excludeChars && excludeChars.length > 0) {
            const uniqueExcludes = Array.from(new Set(excludeChars));
            const hasEndmin = uniqueExcludes.includes("chr_0002_endminm") || uniqueExcludes.includes("chr_0003_endminf");
            const regularExcludes = uniqueExcludes.filter(c => c !== "chr_0002_endminm" && c !== "chr_0003_endminf");
            if (hasEndmin) {
                charFilterSql = Prisma.sql`${charFilterSql} AND NOT EXISTS (SELECT 1 FROM "UserWarEchoesCharacter" uc WHERE uc."recordId" = L.id AND uc."charId" IN ('chr_0002_endminm', 'chr_0003_endminf'))`;
            }
            if (regularExcludes.length > 0) {
                charFilterSql = Prisma.sql`${charFilterSql} AND NOT EXISTS (SELECT 1 FROM "UserWarEchoesCharacter" uc WHERE uc."recordId" = L.id AND uc."charId" = ANY(${regularExcludes}::text[]))`;
            }
        }
        return charFilterSql;
    }

    public async findIdsByDungeonId(dungeonId: string,
                                    publicOnly: boolean,
                                    serverId: string | null,
                                    sortField: WarEchoesLeaderboardSortField,
                                    sortOrder: SortOrder,
                                    filters: MonumentFilters,
                                    take?: number,
                                    skip?: number,
                                    groupId?: string
    ): Promise<string[]> {
        const charFilterSql = UserWarEchoesLeaderboardsTable.getCharFilterSql(filters.includeChars, filters.excludeChars);
        const query = Prisma.sql`
            SELECT DISTINCT L.id, G.level, L."clearTimeSec" clear_time_sec, CharCount.n count, L."updatedAt"
            FROM "UserWarEchoesLeaderboard" L
                     LEFT JOIN "UserGameProfile" G ON L."gameUid" = G."gameUid"
                     LEFT JOIN "User" U ON G.uid = U.uid
                     INNER JOIN "UserWarEchoesCharacter" C ON L.id = C."recordId"
                     INNER JOIN (SELECT C3."recordId", count(*) n
                                 FROM "UserWarEchoesCharacter" C3
                                 GROUP BY C3."recordId") CharCount ON CharCount."recordId" = L.id
            WHERE L."dungeonId" = ${dungeonId}
                ${groupId ? Prisma.sql`AND L."groupId" = ${groupId}` : Prisma.sql``}
                ${serverId ? Prisma.sql`AND G."serverId" = ${serverId}` : Prisma.sql``}
                ${publicOnly ? Prisma.sql`AND U."isPrivate" = false AND U."hideLeaderboard" = false` : Prisma.sql``}
                ${filters.chars ? Prisma.sql`AND C."charId" IN (${Prisma.join(filters.chars, ", ")})` : Prisma.sql``}
                ${filters.charCount ? Prisma.sql`AND CharCount.n IN (${Prisma.join(filters.charCount, ", ")})` : Prisma.sql``}
                ${filters.withVideo ? Prisma.sql`AND L."videoUrl" IS NOT NULL` : Prisma.sql``}
                ${charFilterSql}
            ${UserWarEchoesLeaderboardsTable.getOrderSql(sortField, sortOrder)}
            ${skip !== undefined ? Prisma.sql`OFFSET ${skip}` : Prisma.sql``} 
            ${take !== undefined ? Prisma.sql`LIMIT ${take}` : Prisma.sql``}`;

        const entities = await this.prisma.$queryRaw<{
            id: string,
            level: number,
            clear_time_sec: number,
            count: bigint
        }[]>(query);

        return entities.map(e => e.id);
    }

    private static getOrderSql(sortField: WarEchoesLeaderboardSortField, sortOrder: SortOrder) {
        switch (sortField) {
            case WarEchoesLeaderboardSortField.LEVEL:
                return sortOrder === SortOrder.DESC
                    ? Prisma.sql`ORDER BY G.level DESC, L."clearTimeSec" ASC, L."updatedAt" ASC`
                    : Prisma.sql`ORDER BY G.level ASC, L."clearTimeSec" ASC, L."updatedAt" ASC`;
            case WarEchoesLeaderboardSortField.TIME:
                return sortOrder === SortOrder.DESC
                    ? Prisma.sql`ORDER BY L."clearTimeSec" DESC, L."updatedAt" ASC`
                    : Prisma.sql`ORDER BY L."clearTimeSec" ASC, L."updatedAt" ASC`;
        }
    }

    public async sumClearTimeByUserGroupIdSorted(groupId: string,
                                                 difficulty: string,
                                                 publicOnly: boolean,
                                                 serverId: string | null,
                                                 sortOrder: SortOrder,
                                                 minCountInGroup: number = 0,
                                                 take?: number,
                                                 skip?: number
    ): Promise<{
        userGroupId: string,
        clearTimeSec: number
    }[]> {
        const groups = await this.table.groupBy({
            take,
            skip,
            by: ["userGroupId"],
            where: UserWarEchoesLeaderboardsTable.getSumClearTimeWhereCondition(groupId, difficulty, publicOnly, serverId),
            having: {
                id: {
                    _count: { gte: minCountInGroup }
                },
                clearTimeSec: {
                    _sum: { gte: 0 },
                }
            },
            _sum: {
                clearTimeSec: true
            },
            orderBy: [
                {
                    _sum: {
                        clearTimeSec: sortOrder as "asc" | "desc"
                    }
                }
            ]
        });

        return groups.map(group => {
            if (group._sum.clearTimeSec === null) {
                throw new Error(`Sum clearTimeSec is null ${JSON.stringify(group, null, 2)}`);
            }

            return {
                userGroupId: group.userGroupId,
                clearTimeSec: group._sum.clearTimeSec as number
            };
        });
    }

    public async countByGroupId(groupId: string, difficulty: string, publicOnly: boolean, serverId: string | null, minCount: number, filters: MonumentFilters): Promise<number> {
        const entities = await this.prisma.$queryRaw<{ group_count: number }[]>`
            SELECT count(*) as group_count
            FROM (SELECT l."userGroupId"
                  FROM "UserWarEchoesLeaderboard" l
                           LEFT JOIN "UserGameProfile" game ON game."gameUid" = l."gameUid"
                           LEFT JOIN "User" U ON U.uid = game.uid
                           INNER JOIN "UserWarEchoesCharacter" C ON L.id = C."recordId"
                           INNER JOIN (SELECT C3."recordId", count(*) n
                                       FROM "UserWarEchoesCharacter" C3
                                       GROUP BY C3."recordId") CharCount ON CharCount."recordId" = L.id
                  WHERE l."groupId" = ${groupId}
                    AND l."difficulty" = ${difficulty}
                      ${serverId ? Prisma.sql`AND game."serverId" = ${serverId}` : Prisma.sql``} 
                      ${publicOnly ? Prisma.sql`AND U."isPrivate" = false AND U."hideLeaderboard" = false` : Prisma.sql``}
                      ${filters.chars ? Prisma.sql`AND C."charId" IN (${Prisma.join(filters.chars, ', ')})` : Prisma.sql``}
                      ${filters.charCount ? Prisma.sql`AND CharCount.n IN (${Prisma.join(filters.charCount, ", ")})` : Prisma.sql``}
                  GROUP BY l."userGroupId"
                  HAVING count(DISTINCT l.id) >= ${minCount}) a`;

        return Number(entities[0].group_count);
    }

    public async countByDungeonId(dungeonId: string, publicOnly: boolean, serverId: string | null, filters: MonumentFilters, groupId?: string): Promise<number> {
        const charFilterSql = UserWarEchoesLeaderboardsTable.getCharFilterSql(filters.includeChars, filters.excludeChars);
        const query = Prisma.sql`
            SELECT count(DISTINCT L.id)
            FROM "UserWarEchoesLeaderboard" L
                     LEFT JOIN "UserGameProfile" Game ON Game."gameUid" = l."gameUid"
                     LEFT JOIN "User" U ON U.uid = Game.uid
                     INNER JOIN "UserWarEchoesCharacter" C ON L.id = C."recordId"
                     INNER JOIN (SELECT C3."recordId", count(*) n
                                 FROM "UserWarEchoesCharacter" C3
                                 GROUP BY C3."recordId") CharCount ON CharCount."recordId" = L.id
            WHERE L."dungeonId" = ${dungeonId}
                ${groupId ? Prisma.sql`AND L."groupId" = ${groupId}` : Prisma.sql``}
                ${serverId ? Prisma.sql`AND Game."serverId" = ${serverId}` : Prisma.sql``}
                ${publicOnly ? Prisma.sql`AND U."isPrivate" = false AND U."hideLeaderboard" = false` : Prisma.sql``}
                ${filters.chars ? Prisma.sql`AND C."charId" IN (${Prisma.join(filters.chars, ', ')})` : Prisma.sql``}
                ${filters.charCount ? Prisma.sql`AND CharCount.n IN (${Prisma.join(filters.charCount, ", ")})` : Prisma.sql``}
                ${filters.withVideo ? Prisma.sql`AND L."videoUrl" IS NOT NULL` : Prisma.sql``}
                ${charFilterSql}`;

        const result = await this.prisma.$queryRaw<{ count: bigint }[]>(query);

        return Number(result[0].count);
    }

    public async create(userGroupId: string, gameUid: string, data: WarEchoesRecord): Promise<UserWarEchoesLeaderboardRecord> {
        const videoCode = crypto.randomBytes(4).toString("hex");
        const entity = await this.table.create({
            data: {
                userGroupId,
                gameUid,
                dungeonId: data.dungeonId,
                groupId: data.groupId,
                difficulty: data.difficulty,
                clearTimeSec: data.passTS,
                videoCode,
                data: JSON.stringify(data.getEntity())
            }
        });

        return UserWarEchoesLeaderboardRecord.createFromEntity(entity);
    }

    public async updateVideo(id: string, videoUrl: string | null): Promise<UserWarEchoesLeaderboardRecord> {
        const entity = await this.table.update({
            where: { id },
            data: { videoUrl }
        });

        return UserWarEchoesLeaderboardRecord.createFromEntity(entity);
    }

    public async updateVideoCode(id: string, videoCode: string): Promise<UserWarEchoesLeaderboardRecord> {
        const entity = await this.table.update({
            where: { id },
            data: { videoCode }
        });

        return UserWarEchoesLeaderboardRecord.createFromEntity(entity);
    }

    public async delete(id: string): Promise<void> {
        await this.table.delete({
            where: {
                id
            }
        });
    }

    public async deleteByGameUid(gameUid: string, dungeonId?: string, groupId?: string): Promise<void> {
        await this.table.deleteMany({
            where: {
                gameUid,
                dungeonId,
                groupId
            }
        });
    }

    public async findRunsWithRanksByGameUids(gameUids: string[]): Promise<{
        id: string;
        userGroupId: string;
        gameUid: string;
        dungeonId: string;
        groupId: string;
        difficulty: string;
        clearTimeSec: number;
        videoUrl: string | null;
        videoCode: string | null;
        data: string;
        updatedAt: Date;
        rank: number;
        totalCount: number;
    }[]> {
        if (gameUids.length === 0) {
            return [];
        }

        const query = Prisma.sql`
            SELECT 
                l.id,
                l."userGroupId",
                l."gameUid",
                l."dungeonId",
                l."groupId",
                l.difficulty,
                l."clearTimeSec",
                l."videoUrl",
                l."videoCode",
                l.data,
                l."updatedAt",
                (
                    SELECT count(*)::integer + 1 
                    FROM "UserWarEchoesLeaderboard" l2
                    LEFT JOIN "UserGameProfile" gp2 ON l2."gameUid" = gp2."gameUid"
                    LEFT JOIN "User" u2 ON gp2.uid = u2.uid
                    WHERE l2."dungeonId" = l."dungeonId"
                      AND l2."groupId" = l."groupId"
                      AND ((u2."isPrivate" = false AND u2."hideLeaderboard" = false) OR l2."gameUid" = l."gameUid")
                      AND (
                          l2."clearTimeSec" < l."clearTimeSec"
                          OR (l2."clearTimeSec" = l."clearTimeSec" AND l2."updatedAt" < l."updatedAt")
                      )
                ) as rank,
                (
                    SELECT count(*)::integer 
                    FROM "UserWarEchoesLeaderboard" l3
                    LEFT JOIN "UserGameProfile" gp3 ON l3."gameUid" = gp3."gameUid"
                    LEFT JOIN "User" u3 ON gp3.uid = u3.uid
                    WHERE l3."dungeonId" = l."dungeonId"
                      AND l3."groupId" = l."groupId"
                      AND ((u3."isPrivate" = false AND u3."hideLeaderboard" = false) OR l3."gameUid" = l."gameUid")
                ) as total_count
            FROM "UserWarEchoesLeaderboard" l
            WHERE l."gameUid" IN (${Prisma.join(gameUids)})
        `;

        const rows = await this.prisma.$queryRaw<{
            id: string;
            userGroupId: string;
            gameUid: string;
            dungeonId: string;
            groupId: string;
            difficulty: string;
            clearTimeSec: number;
            videoUrl: string | null;
            videoCode: string | null;
            data: string;
            updatedAt: Date;
            rank: number;
            total_count: number;
        }[]>(query);

        return rows.map(r => ({
            id: r.id,
            userGroupId: r.userGroupId,
            gameUid: r.gameUid,
            dungeonId: r.dungeonId,
            groupId: r.groupId,
            difficulty: r.difficulty,
            clearTimeSec: r.clearTimeSec,
            videoUrl: r.videoUrl ?? null,
            videoCode: r.videoCode ?? null,
            data: r.data,
            updatedAt: r.updatedAt,
            rank: Number(r.rank),
            totalCount: Number(r.total_count)
        }));
    }
}
