import { config } from "$lib/config";
import { normalizeProfile } from "$lib/api/profile/normalizeProfile";

const API_V2 = `${config.API_BASE}/api/v2`;

export interface ProfileUpdates {
    newUid?: string;
    isPrivate?: boolean;
    hideLeaderboard?: boolean;
    hideUid?: boolean;
    backgroundId?: string | null;
    favoriteChars?: any[];
}

export interface UploadAvatarResult {
    status: number;
    nsfw: boolean;
    picture: string | null;
    avatarId: string | null;
    code: number;
    message?: string;
}

async function getPublicUidFromToken(token: string): Promise<string | null> {
    try {
        const res = await fetch(`${API_V2}/user/list`, {
            headers: { Authorization: `Firebase ${token}` }
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json.data?.list?.[0] || null;
    } catch {
        return null;
    }
}

export async function getUserProfile(
    uid: string | null | undefined,
    token: string | null = null,
    customFetch: typeof fetch = fetch
): Promise<any | null> {
    const fetcher = customFetch || fetch;
    try {
        const headers: Record<string, string> = {};
        if (token) {
            headers["Authorization"] = `Firebase ${token}`;
        }
        let targetUid = uid;
        if (!targetUid && token) {
            targetUid = await getPublicUidFromToken(token);
            if (!targetUid) return null;
        }
        let res = await fetcher(`${API_V2}/user/profile/get?uid=${encodeURIComponent(String(targetUid ?? ""))}`, { headers });
        if (res.status === 404 && token && targetUid === uid) {
            const listUid = await getPublicUidFromToken(token);
            if (listUid && listUid !== targetUid) {
                targetUid = listUid;
                res = await fetcher(`${API_V2}/user/profile/get?uid=${encodeURIComponent(targetUid)}`, { headers });
            }
        }
        if (!res.ok) return null;
        const json = await res.json();
        return normalizeProfile(json.data);
    } catch (e) {
        console.error("getUserProfile Error:", e);
        return null;
    }
}

export async function getUserProfileByName(
    name: string | null | undefined,
    token: string | null = null,
    customFetch: typeof fetch = fetch
): Promise<any | null> {
    return getUserProfile(name, token, customFetch);
}

export async function createUserProfile(
    idToken: string,
    name: string,
    isPrivate = false,
    avatarImage: string | null = null,
    filename: string | null = null,
    backgroundId: string | null = null,
    hideUid = true
): Promise<any | null> {
    const res = await fetch(`${API_V2}/user/profile/create`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Firebase ${idToken}`
        },
        body: JSON.stringify({
            publicUid: name,
            isPrivate: !!isPrivate,
            hideUid: hideUid !== undefined ? !!hideUid : true,
            avatarImage,
            filename,
            backgroundId
        })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to create profile");
    return normalizeProfile(json.data);
}

export async function updateUserProfile(
    idToken: string,
    currentUid: string | null | undefined,
    updates: ProfileUpdates = {}
): Promise<any | null> {
    let uid = currentUid;
    if (!uid) {
        uid = await getPublicUidFromToken(idToken);
    }
    const body: ProfileUpdates = {};
    if (updates.newUid !== undefined) body.newUid = updates.newUid;
    if (updates.isPrivate !== undefined) body.isPrivate = !!updates.isPrivate;
    if (updates.hideLeaderboard !== undefined) body.hideLeaderboard = !!updates.hideLeaderboard;
    if (updates.hideUid !== undefined) body.hideUid = !!updates.hideUid;
    if (updates.backgroundId !== undefined) body.backgroundId = updates.backgroundId;
    if (updates.favoriteChars !== undefined) body.favoriteChars = updates.favoriteChars;

    const res = await fetch(`${API_V2}/user/profile/update?uid=${encodeURIComponent(String(uid ?? ""))}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Firebase ${idToken}`
        },
        body: JSON.stringify(body)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to update profile");
    return normalizeProfile(json.data);
}

export async function syncGameAccount(
    idToken: string,
    gameToken: string,
    _testRecords: unknown = null,
    serverId: string | null = null,
    currentUid: string | null = null
): Promise<any> {
    let uid = currentUid;
    if (!uid) {
        uid = await getPublicUidFromToken(idToken);
    }
    const serverIds = serverId === "both" ? ["2", "3"] : [String(serverId || "3")];
    const res = await fetch(`${API_V2}/user/sync?uid=${encodeURIComponent(String(uid ?? ""))}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Firebase ${idToken}`
        },
        body: JSON.stringify({ token: gameToken, serverIds })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to sync game account");
    return json.data;
}

export async function uploadAvatar(
    idToken: string,
    base64Image: string,
    filename = "avatar.webp",
    currentUid: string | null = null
): Promise<UploadAvatarResult> {
    let uid = currentUid;
    if (!uid) {
        uid = await getPublicUidFromToken(idToken);
    }
    const res = await fetch(`${API_V2}/user/avatar/upload?uid=${encodeURIComponent(String(uid ?? ""))}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Firebase ${idToken}`
        },
        body: JSON.stringify({ image: base64Image, filename })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to upload avatar");
    return {
        status: res.status,
        nsfw: json.data?.nsfw || false,
        picture: json.data?.avatarId || null,
        avatarId: json.data?.avatarId || null,
        code: json.data?.code ?? 0,
        message: json.message
    };
}

export async function deleteGameAccount(
    idToken: string,
    gameUid: string,
    currentUid: string | null = null
): Promise<any> {
    let uid = currentUid;
    if (!uid) {
        uid = await getPublicUidFromToken(idToken);
    }
    const res = await fetch(`${API_V2}/user/game-account/delete?uid=${encodeURIComponent(String(uid ?? ""))}&gameUid=${encodeURIComponent(gameUid)}`, {
        method: "DELETE",
        headers: {
            "Authorization": `Firebase ${idToken}`
        }
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to delete game account");
    return json.data;
}

export async function linkUserPulls(idToken: string, gameUid: string, privateId: string): Promise<any> {
    const res = await fetch(`${API_V2}/user/pulls/link?gameUid=${encodeURIComponent(gameUid)}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Firebase ${idToken}`
        },
        body: JSON.stringify({ privateId })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to link user pulls");
    return json.data;
}

export async function unlinkUserPulls(idToken: string, gameUid: string): Promise<any> {
    const res = await fetch(`${API_V2}/user/pulls/unlink?gameUid=${encodeURIComponent(gameUid)}`, {
        method: "DELETE",
        headers: {
            "Authorization": `Firebase ${idToken}`
        }
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || "Failed to unlink user pulls");
    return json.data;
}
