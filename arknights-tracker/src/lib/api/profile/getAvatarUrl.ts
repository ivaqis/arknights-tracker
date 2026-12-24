import { config } from "$lib/config";

export function getAvatarUrl(pictureId?: string | null): string {
    if (!pictureId) return "";
    if (pictureId.startsWith("http://") || pictureId.startsWith("https://")) return pictureId;
    return `${config.API_BASE}/uploads/${pictureId}.webp`;
}
