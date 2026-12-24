import { equipment } from "$lib/data/items/equipment";
import { characters } from "$lib/data/characters";

export function normalizeCharId(id?: string | null): string {
    if (!id) return "";
    const char = (characters as Record<string, any>)[id]
        || Object.values(characters as Record<string, any>).find((c: any) => c.gameId === id || c.apiId === id || c.id === id);
    return char ? char.id : id;
}

export function normalizeWeapon(wpn: any): any {
    if (!wpn) return null;
    let gem = wpn.gem;
    if (gem && !gem.gemData) {
        gem = {
            ...gem,
            gemData: {
                termId: gem.termId || "",
                name: gem.name || "",
                templateId: gem.templateId || "item_gem_rarity_4",
                icon: gem.iconUrl || gem.icon || ""
            }
        };
    }
    return {
        ...wpn,
        gem
    };
}

export function normalizeEquip(eq: any): any {
    if (!eq) return null;
    const rawId: string = eq.id || eq.equipId || eq.equipData?.id || "";
    const fullId = rawId.startsWith("item_") ? rawId : `item_${rawId}`;
    const equipMap = equipment as Record<string, any>;
    const staticEq = equipMap[fullId] || equipMap[rawId] || {};
    let enhanceStatus = eq.enhanceStatus;
    if (enhanceStatus === undefined || enhanceStatus === null) {
        if (eq.enhance && typeof eq.enhance === "object" && Object.keys(eq.enhance).length > 0) {
            enhanceStatus = Object.keys(eq.enhance).length + 1;
        } else {
            enhanceStatus = 1;
        }
    }
    const parsedLevel = (eq.level && Number(eq.level) > 0)
        ? Number(eq.level)
        : (eq.equipData?.level?.value ? parseInt(eq.equipData.level.value, 10) : (staticEq.level || 1));
    const mergedEquipData = {
        id: fullId,
        name: eq.equipData?.name || eq.name || staticEq.name || fullId,
        level: parsedLevel,
        rarity: staticEq.rarity || 4,
        properties: (staticEq.displayAttr || []).map((a: any) => `equip_attr_${a.attrType?.toLowerCase() || ""}`),
        ...staticEq,
        ...(eq.equipData || {})
    };
    return {
        ...eq,
        id: fullId,
        level: parsedLevel,
        enhanceStatus: Number(enhanceStatus),
        equipData: mergedEquipData
    };
}

function normalizeGameProfiles(data: any): any[] {
    if (Array.isArray(data.gameProfiles)) {
        return data.gameProfiles.map((gp: any) => {
            const profile = gp.gameProfile || gp.detail || gp;
            const base = profile.base || {};
            const dungeon = profile.dungeon || {};
            const bpSystem = profile.bpSystem || {};
            const daily = profile.dailyMission || {};
            const weekly = profile.weeklyMission || {};
            const roleId = base.roleId || gp.roleId || "";
            const serverId = base.serverId || gp.serverId || "3";
            const stats = {
                charCount: base.charNum || 0,
                explorationLevel: base.worldLevel || 0,
                weaponCount: base.weaponNum || 0,
                fileCount: base.docNum || 0,
                sanity: parseInt(dungeon.curStamina, 10) || 0,
                maxSanity: parseInt(dungeon.maxStamina, 10) || 358,
                protoPass: bpSystem.curLevel || 0,
                protoPassMax: bpSystem.maxLevel || 60,
                weeklyRoutine: weekly.score || 0,
                weeklyRoutineMax: weekly.total || 10,
                activityPoints: daily.dailyActivation || 0,
                activityPointsMax: daily.maxDailyActivation || 100
            };
            const contract = gp.contract ? {
                ...gp.contract,
                rank: gp.contract.rank,
                totalCount: gp.contract.totalCount,
                level: gp.contract.indicatorCount || 0,
                contractLevel: gp.contract.indicatorCount || 0,
                clearTime: gp.contract.passTs || 0,
                clear_time: gp.contract.passTs || 0,
                indicators: gp.contract.indicators || [],
                chars: (gp.contract.chars || []).map((c: any) => {
                    const normId = normalizeCharId(c.id);
                    const equipsObj = c.equips || {};
                    const bodyEquip = normalizeEquip(c.bodyEquip || equipsObj.bodyEquip);
                    const armEquip = normalizeEquip(c.armEquip || equipsObj.armEquip);
                    const firstAccessory = normalizeEquip(c.firstAccessory || equipsObj.firstAccessory);
                    const secondAccessory = normalizeEquip(c.secondAccessory || equipsObj.secondAccessory);
                    const lvl = Number(c.level) || 1;
                    let evolvePhase = c.evolvePhase;
                    if (evolvePhase === undefined || evolvePhase === null) {
                        if (lvl > 80) evolvePhase = 4;
                        else if (lvl > 60) evolvePhase = 3;
                        else if (lvl > 40) evolvePhase = 2;
                        else if (lvl > 20) evolvePhase = 1;
                        else evolvePhase = 0;
                    }
                    return {
                        ...c,
                        id: normId,
                        gameId: c.id,
                        potential: c.potentialLevel ?? c.potential ?? 0,
                        evolvePhase: Number(evolvePhase),
                        weapon: normalizeWeapon(c.weapon),
                        bodyEquip,
                        armEquip,
                        firstAccessory,
                        secondAccessory,
                        equips: {
                            bodyEquip,
                            armEquip,
                            firstAccessory,
                            secondAccessory
                        }
                    };
                })
            } : null;
            const rawChars = profile.chars || [];
            const chars = rawChars.map((c: any) => {
                const userSkills: Record<string, { level: any; maxLevel: any }> = {};
                (c.skills || []).forEach((s: any) => {
                    if (s.type) userSkills[s.type] = { level: s.level, maxLevel: s.maxLevel };
                    if (s.id) userSkills[s.id] = { level: s.level, maxLevel: s.maxLevel };
                });
                const normId = normalizeCharId(c.id);
                const lvl = Number(c.level) || 1;
                const breakNode = c.talent?.latestBreakNode || "";
                let evolvePhase = c.evolvePhase;
                if (evolvePhase === undefined || evolvePhase === null) {
                    if (breakNode.includes("70") || breakNode.includes("T5")) evolvePhase = 4;
                    else if (breakNode.includes("60") || breakNode.includes("T4")) evolvePhase = 3;
                    else if (breakNode.includes("40") || breakNode.includes("T3")) evolvePhase = 2;
                    else if (breakNode.includes("20") || breakNode.includes("T2")) evolvePhase = 1;
                    else if (lvl > 80) evolvePhase = 4;
                    else if (lvl > 60) evolvePhase = 3;
                    else if (lvl > 40) evolvePhase = 2;
                    else if (lvl > 20) evolvePhase = 1;
                    else evolvePhase = 0;
                }
                return {
                    ...c,
                    id: normId,
                    gameId: c.id,
                    potential: c.potentialLevel ?? c.potential ?? 0,
                    evolvePhase: Number(evolvePhase),
                    userSkills,
                    weapon: normalizeWeapon(c.weapon),
                    bodyEquip: normalizeEquip(c.bodyEquip),
                    armEquip: normalizeEquip(c.armEquip),
                    firstAccessory: normalizeEquip(c.firstAccessory),
                    secondAccessory: normalizeEquip(c.secondAccessory),
                    equips: [c.bodyEquip, c.armEquip, c.firstAccessory, c.secondAccessory].map(normalizeEquip).filter(Boolean)
                };
            });
            const achieve = profile.achieve || null;
            return {
                ...gp,
                game_uid: roleId,
                records_uid: gp.pulls ? (gp.pulls.profileId || roleId) : null,
                serverId,
                pulls: gp.pulls,
                detail: profile,
                info: {
                    base,
                    chars,
                    contract,
                    stats,
                    achieve,
                    monument: gp.monument || [],
                    warEchoes: gp.warEchoes || []
                },
                monument: gp.monument || [],
                warEchoes: gp.warEchoes || []
            };
        });
    }
    if (Array.isArray(data.details)) {
        return data.details.map((d: any) => {
            try {
                let parsedInfo = typeof d.account_info === "string" ? JSON.parse(d.account_info) : (d.info || d.account_info || {});
                if (parsedInfo && typeof parsedInfo === "object") {
                    if (parsedInfo.detail && !parsedInfo.achieve && parsedInfo.detail.achieve) {
                        parsedInfo.achieve = parsedInfo.detail.achieve;
                    }
                    if (parsedInfo.gameProfile && !parsedInfo.achieve && parsedInfo.gameProfile.achieve) {
                        parsedInfo.achieve = parsedInfo.gameProfile.achieve;
                    }
                }
                return {
                    ...d,
                    info: parsedInfo
                };
            } catch {
                return { ...d, info: d.info || {} };
            }
        });
    }
    return [];
}

export function normalizeProfile(data: any): any | null {
    if (!data) return null;
    const name = data.publicUid ?? data.name ?? "";
    const picture = data.avatarId ?? data.picture ?? null;
    const background = data.backgroundId ?? data.background ?? null;
    const is_private = data.isPrivate !== undefined ? (data.isPrivate ? 1 : 0) : (data.is_private ?? 0);
    const hide_leaderboard = data.hideLeaderboard !== undefined ? (data.hideLeaderboard ? 1 : 0) : (data.hide_leaderboard ?? 0);
    const hide_uid = data.hideUid !== undefined ? (data.hideUid ? 1 : 0) : (data.hide_uid !== undefined ? (data.hide_uid ? 1 : 0) : 1);
    let favoriteChars: any[] = [];
    if (Array.isArray(data.favoriteChars)) {
        favoriteChars = data.favoriteChars;
    } else if (typeof data.favoriteChars === "string") {
        try {
            favoriteChars = JSON.parse(data.favoriteChars);
        } catch {
            favoriteChars = [];
        }
    }
    const details = normalizeGameProfiles(data);
    return {
        ...data,
        name,
        publicUid: name,
        picture,
        avatarId: picture,
        background,
        backgroundId: background,
        is_private,
        isPrivate: is_private === 1,
        hide_leaderboard,
        hideLeaderboard: hide_leaderboard === 1,
        hide_uid,
        hideUid: hide_uid === 1,
        favoriteChars,
        details
    };
}
