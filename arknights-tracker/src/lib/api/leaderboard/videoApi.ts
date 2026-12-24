import { config } from "$lib/config";

const API_V2 = `${config.API_BASE}/api/v2`;

async function requestVideo(
    path: string,
    method: "POST" | "DELETE",
    idToken: string,
    body: Record<string, unknown>,
    errorMessage: string
): Promise<any> {
    const res = await fetch(`${API_V2}${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Firebase ${idToken}`
        },
        body: JSON.stringify(body)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || json.error || errorMessage);
    return json.data;
}

export function attachContractVideo(idToken: string, recordId: string | number, videoUrl: string): Promise<any> {
    return requestVideo("/leaderboard/contract/video", "POST", idToken, { recordId, videoUrl }, "Failed to attach video");
}

export function deleteContractVideo(idToken: string, recordId: string | number): Promise<any> {
    return requestVideo("/leaderboard/contract/video", "DELETE", idToken, { recordId }, "Failed to delete video");
}

export function attachMonumentVideo(idToken: string, recordId: string | number, videoUrl: string): Promise<any> {
    return requestVideo("/leaderboard/monument/video", "POST", idToken, { recordId, videoUrl }, "Failed to attach video");
}

export function deleteMonumentVideo(idToken: string, recordId: string | number): Promise<any> {
    return requestVideo("/leaderboard/monument/video", "DELETE", idToken, { recordId }, "Failed to delete video");
}

export function attachWarEchoesVideo(idToken: string, recordId: string | number, videoUrl: string): Promise<any> {
    return requestVideo("/leaderboard/war-echoes/video", "POST", idToken, { recordId, videoUrl }, "Failed to attach video");
}

export function deleteWarEchoesVideo(idToken: string, recordId: string | number): Promise<any> {
    return requestVideo("/leaderboard/war-echoes/video", "DELETE", idToken, { recordId }, "Failed to delete video");
}
