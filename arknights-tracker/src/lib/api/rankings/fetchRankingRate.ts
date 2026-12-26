import { config } from "$lib/config";

export interface RankingRateParams {
    bannerType: string;
    totalPulls: number;
    total5Pulls: number;
    total6Pulls: number;
    total5050?: number | null;
    won5050?: number | null;
    rateUpPulls?: number | null;
    rateUp6Pulls?: number | null;
    countMe?: boolean;
}

export async function fetchRankingRate(params: RankingRateParams): Promise<any | null> {
    try {
        const searchParams = new URLSearchParams();
        searchParams.set("bannerType", params.bannerType);
        searchParams.set("totalPulls", String(params.totalPulls));
        searchParams.set("total5Pulls", String(params.total5Pulls));
        searchParams.set("total6Pulls", String(params.total6Pulls));
        if (params.total5050 !== undefined && params.total5050 !== null) {
            searchParams.set("total5050", String(params.total5050));
        }
        if (params.won5050 !== undefined && params.won5050 !== null) {
            searchParams.set("won5050", String(params.won5050));
        }
        if (params.rateUpPulls !== undefined && params.rateUpPulls !== null) {
            searchParams.set("rateUpPulls", String(params.rateUpPulls));
        }
        if (params.rateUp6Pulls !== undefined && params.rateUp6Pulls !== null) {
            searchParams.set("rateUp6Pulls", String(params.rateUp6Pulls));
        }
        searchParams.set("countMe", params.countMe !== undefined ? String(params.countMe) : "true");

        const res = await fetch(`${config.API_BASE}/api/v2/rankings/rate?${searchParams.toString()}`);
        if (!res.ok) return null;
        const json = await res.json();
        return json.data?.stats ?? null;
    } catch (e) {
        console.error("fetchRankingRate Error:", e);
        return null;
    }
}
