export function parseYouTubeVideoId(url: string | null | undefined): string | null {
    if (!url) return null;
    try {
        const u = new URL(url.trim());
        const hostname = u.hostname.toLowerCase();
        const validHosts = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];
        if (!validHosts.includes(hostname)) return null;

        let videoId: string | null = null;
        if (hostname === "youtu.be") {
            videoId = u.pathname.slice(1).split("/")[0] || null;
        } else if (u.pathname === "/watch") {
            videoId = u.searchParams.get("v");
        } else if (u.pathname.startsWith("/embed/")) {
            videoId = u.pathname.split("/")[2] || null;
        } else if (u.pathname.startsWith("/v/")) {
            videoId = u.pathname.split("/")[2] || null;
        } else if (u.pathname.startsWith("/shorts/")) {
            videoId = u.pathname.split("/")[2] || null;
        } else if (u.pathname.startsWith("/live/")) {
            videoId = u.pathname.split("/")[2] || null;
        }

        if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
            return videoId;
        }
    } catch {}
    return null;
}

export function isValidYouTubeUrl(url: string | null | undefined): boolean {
    return !!parseYouTubeVideoId(url);
}

export function getYouTubeEmbedUrl(url: string | null | undefined): string | null {
    const videoId = parseYouTubeVideoId(url);
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
}
