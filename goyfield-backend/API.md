# API Reference

Standard JSON response wrapper: `{ message: string, data: T | null }`.
Auth header format: `Authorization: Firebase <token>` or `Authorization: Admin-Secret <secret>`.

## Overview

* GET `/api/v2/admin/errors/import`
* GET `/api/v2/global/stats`
* GET `/api/v2/import`
* POST `/api/v2/import`
* POST `/api/v2/import/sync`
* GET `/api/v2/import/profile-id`
* GET `/api/v2/leaderboard/contract/list`
* GET `/api/v2/leaderboard/contract/run`
* POST `/api/v2/leaderboard/contract/video`
* DELETE `/api/v2/leaderboard/contract/video`
* GET `/api/v2/leaderboard/monument/list`
* GET `/api/v2/leaderboard/monument/group-list`
* GET `/api/v2/leaderboard/monument/run`
* GET `/api/v2/leaderboard/monument/group-run`
* POST `/api/v2/leaderboard/monument/video`
* DELETE `/api/v2/leaderboard/monument/video`
* GET `/api/v2/leaderboard/war-echoes/list`
* GET `/api/v2/leaderboard/war-echoes/group-list`
* GET `/api/v2/leaderboard/war-echoes/run`
* GET `/api/v2/leaderboard/war-echoes/group-run`
* POST `/api/v2/leaderboard/war-echoes/video`
* DELETE `/api/v2/leaderboard/war-echoes/video`
* GET `/api/v2/rankings/rate`
* GET `/api/v2/user/exist`
* GET `/api/v2/user/list`
* DELETE `/api/v2/user/game-account/delete`
* GET `/api/v2/user/profile/get`
* POST `/api/v2/user/profile/create`
* POST `/api/v2/user/profile/update`
* DELETE `/api/v2/user/profile/delete`
* POST `/api/v2/user/sync`
* POST `/api/v2/user/avatar/upload`
* DELETE `/api/v2/user/avatar/delete`
* POST `/api/v2/user/pulls/link`
* DELETE `/api/v2/user/pulls/unlink`
* GET `/uploads/:filename`

## Endpoints

### GET `/api/v2/admin/errors/import`

Headers

* Authorization: `Admin-Secret <secret>`

Response

* list: ImportErrorEntity[]

### GET `/api/v2/global/stats`

Query

* bannerId: string

Response

* bannerId: string
* stats: GlobalBannerData

### GET `/api/v2/import`

Query

* token: string
* serverIds: string (comma-separated, e.g. `"2,3"`)
* lastPullTs?: string
* lastPulls?: string (JSON map `{ [bannerType]: number }`)

Response (SSE stream)

* progress: `{ type: BannerType, count: number }`
* complete: `{ serverId: string, pulls: BannersPullsEntity }`
* error: `{ message: string, data: null }`

### POST `/api/v2/import`

Query

* token: string
* serverIds: string (comma-separated, e.g. `"2,3"`)

Body

* privateId: string | null
* recovery?: boolean
* lastPulls?: Record<string, number>

Response (SSE stream)

* progress: `{ type: BannerType, count: number }`
* complete: `{ profileId: string | null, token: string, serverId: string, pulls: BannersPullsEntity }`
* error: `{ message: string, data: null }`

### POST `/api/v2/import/sync`

Query

* token: string (signed token from `POST /api/v2/import`)

Body

* confirm: boolean

Response

* profile: `{ publicId: string, privateId: string } | null`

### GET `/api/v2/import/profile-id`

Query

* privateId: string

Response

* profile: `{ publicId: string, privateId: string }`

### GET `/api/v2/leaderboard/contract/list`

Query

* contractId: string
* sortField: `"level" | "indicatorCount" | "time"`
* sortOrder: `"asc" | "desc"`
* serverId: `"2" | "3" | "all"`
* page: string
* recordsOnPage: `"10" | "20" | "40" | "50" | "60" | "80" | "100"`
* charCountFilter?: string
* withVideo?: string
* includeChars?: string
* excludeChars?: string

Response

* list: ContractLeaderboardRecordEntity[]
* totalCount: number
* filters?: `{ chars: Amount[], charCount?: Amount[] }`

### GET `/api/v2/leaderboard/contract/run`

Query

* recordId: string

Response

* uid: string
* avatarId: string | null
* level: number
* serverId: string
* recordData: ContractRecordEntity

### POST `/api/v2/leaderboard/contract/video`

Headers

* Authorization: `Firebase <token>`

Body

* recordId: string
* videoUrl: string

Response

* success: boolean
* videoUrl?: string

### DELETE `/api/v2/leaderboard/contract/video`

Headers

* Authorization: `Firebase <token>`

Body

* recordId: string

Response

* success: boolean

### GET `/api/v2/leaderboard/monument/list`

Query

* dungeonId: string
* sortField: `"level" | "time"`
* sortOrder: `"asc" | "desc"`
* serverId: `"2" | "3" | "all"`
* page: string
* recordsOnPage: `"10" | "20" | "40" | "50" | "60" | "80" | "100"`
* charsFilter: string
* charCountFilter: string
* withVideo?: string
* includeChars?: string
* excludeChars?: string

Response

* list: MonumentLeaderboardRunRecordEntity[]
* totalCount: number
* filters: `{ chars: Amount[], charCount: Amount[] }`

### GET `/api/v2/leaderboard/monument/group-list`

Query

* groupId: string
* isHard: `"true" | "false"`
* sortField: `"level" | "time"`
* sortOrder: `"asc" | "desc"`
* serverId: `"2" | "3" | "all"`
* page: string
* recordsOnPage: `"10" | "20" | "40" | "50" | "60" | "80" | "100"`
* charsFilter: string
* charCountFilter: string

Response

* list: MonumentLeaderboardGroupRunRecordEntity[]
* totalCount: number
* filters: `{ chars: Amount[], charCount: Amount[] }`

### GET `/api/v2/leaderboard/monument/run`

Query

* recordId: string

Response

* uid: string
* avatarId: string | null
* level: number
* serverId: string
* recordData: MonumentLeaderboardRunEntity

### GET `/api/v2/leaderboard/monument/group-run`

Query

* groupId: string

Response

* uid: string
* avatarId: string | null
* level: number
* serverId: string
* groupId: string
* recordsData: MonumentLeaderboardRunEntity[]

### POST `/api/v2/leaderboard/monument/video`

Headers

* Authorization: `Firebase <token>`

Body

* recordId: string
* videoUrl: string

Response

* success: boolean
* videoUrl?: string

### DELETE `/api/v2/leaderboard/monument/video`

Headers

* Authorization: `Firebase <token>`

Body

* recordId: string

Response

* success: boolean

### GET `/api/v2/leaderboard/war-echoes/list`

Also mounted at `/api/v2/leaderboard/warEchoes/*`.

Query

* dungeonId: string
* groupId?: string
* sortField: `"level" | "time"`
* sortOrder: `"asc" | "desc"`
* serverId: `"2" | "3" | "all"`
* page: string
* recordsOnPage: `"10" | "20" | "40" | "50" | "60" | "80" | "100"`
* charsFilter: string
* charCountFilter: string
* withVideo?: string
* includeChars?: string
* excludeChars?: string

Response

* list: WarEchoesLeaderboardRunRecordEntity[]
* totalCount: number
* filters: `{ chars: Amount[], charCount: Amount[] }`

### GET `/api/v2/leaderboard/war-echoes/group-list`

Query

* groupId: string
* difficulty: `"normal" | "hard" | "brutal"`
* sortField: `"level" | "time"`
* sortOrder: `"asc" | "desc"`
* serverId: `"2" | "3" | "all"`
* page: string
* recordsOnPage: `"10" | "20" | "40" | "50" | "60" | "80" | "100"`
* charsFilter: string
* charCountFilter: string

Response

* list: WarEchoesLeaderboardGroupRunRecordEntity[]
* totalCount: number
* filters: `{ chars: Amount[], charCount: Amount[] }`

### GET `/api/v2/leaderboard/war-echoes/run`

Query

* recordId: string

Response

* uid: string
* avatarId: string | null
* level: number
* serverId: string
* recordData: WarEchoesLeaderboardRunEntity

### GET `/api/v2/leaderboard/war-echoes/group-run`

Query

* groupId: string

Response

* uid: string
* avatarId: string | null
* level: number
* serverId: string
* groupId: string
* recordsData: WarEchoesLeaderboardRunEntity[]

### POST `/api/v2/leaderboard/war-echoes/video`

Headers

* Authorization: `Firebase <token>`

Body

* recordId: string
* videoUrl: string

Response

* success: boolean
* videoUrl?: string

### DELETE `/api/v2/leaderboard/war-echoes/video`

Headers

* Authorization: `Firebase <token>`

Body

* recordId: string

Response

* success: boolean

### GET `/api/v2/rankings/rate`

Query

* bannerType: `"new-player" | "standard" | "special" | "joint" | "rerun" | "weap-standard" | "weap-special" | "weapon_rerun" | "all"`
* totalPulls: string
* total5Pulls: string
* total6Pulls: string
* total5050?: string
* won5050?: string
* countMe: `"true" | "false"`

Response

* stats: EventBannerTypeStatEntity | BannerTypeStatEntity | null

### GET `/api/v2/user/exist`

Query

* uid: string

Response

* exists: boolean

### GET `/api/v2/user/list`

Headers

* Authorization: `Firebase <token>`

Response

* list: string[]

### DELETE `/api/v2/user/game-account/delete`

Headers

* Authorization: `Firebase <token>`

Query

* uid: string
* gameUid: string

Response

* code: number

### GET `/api/v2/user/profile/get`

Headers

* Authorization?: `Firebase <token>`

Query

* uid: string

Response

* publicUid: string
* isPrivate: boolean
* hideLeaderboard: boolean
* hideUid: boolean
* avatarId: string | null
* backgroundId: string | null
* favoriteChars: string[]
* gameProfiles: IGameProfile[]

### POST `/api/v2/user/profile/create`

Headers

* Authorization: `Firebase <token>`

Body

* publicUid: string
* isPrivate: boolean
* hideUid?: boolean
* avatarImage: string | null
* filename: string | null
* backgroundId: string | null

Response

* publicUid: string
* isPrivate: boolean
* hideUid: boolean
* avatarId: string | null
* backgroundId: string | null
* gameProfiles: IGameProfile[]

### POST `/api/v2/user/profile/update`

Headers

* Authorization: `Firebase <token>`

Query

* uid: string

Body

* newUid?: string
* isPrivate?: boolean
* hideLeaderboard?: boolean
* hideUid?: boolean
* backgroundId?: string
* favoriteChars?: string[]

Response

* publicUid: string
* isPrivate: boolean
* hideLeaderboard: boolean
* hideUid: boolean
* avatarId: string | null
* backgroundId: string | null
* gameProfiles: IGameProfile[]

### DELETE `/api/v2/user/profile/delete`

Headers

* Authorization: `Firebase <token>`

Query

* uid: string

Response

* code: number

### POST `/api/v2/user/sync`

Headers

* Authorization: `Firebase <token>`

Query

* uid: string

Body

* serverIds: string[]
* token: string

Response

* Record<string, boolean>

### POST `/api/v2/user/avatar/upload`

Headers

* Authorization: `Firebase <token>`

Query

* uid: string

Body

* image: string
* filename?: string | null

Response

* code: number
* nsfw: boolean
* avatarId: string | null

### DELETE `/api/v2/user/avatar/delete`

Headers

* Authorization: `Firebase <token>`

Query

* uid: string

Response

* code: number

### POST `/api/v2/user/pulls/link`

Headers

* Authorization: `Firebase <token>`

Query

* gameUid: string

Body

* privateId: string

Response

* unlinkedProfileId: string | null
* unlinkedGameUid: string | null

### DELETE `/api/v2/user/pulls/unlink`

Headers

* Authorization: `Firebase <token>`

Query

* gameUid: string

Response

* unlinkedProfileId: string | null

### GET `/uploads/:filename`

Static files served from `uploads/`.
