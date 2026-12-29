import type { PromocodeData } from "$lib/data/types/promocodes";

export const promocodes: PromocodeData[] = [
    {
        code: "RETURNOFALL",
        rewards: [
            { id: "item_diamond", count: 500 },
            { id: "item_gold", count: 6000 },
            { id: "item_expcard_stage1_low", count: 30 },
            { id: "item_char_break_stage_1_2", count: 5 },
            { id: "item_char_skill_level_1_6", count: 5 },
            { id: "item_gold", count: 30 }
        ],
        startTime: "2024-01-22 00:00:00",
        condition: null,
        endTime: "2026-01-29 23:59:59",
        url: null,
    },
    {
        code: "ALLFIELD",
        rewards: [
            { id: "item_diamond", count: 1500 },
            { id: "item_gold", count: 6000 },
            { id: "item_expcard_stage1_low", count: 30 },
            { id: "item_char_break_stage_1_2", count: 5 },
            { id: "item_char_skill_crown", count: 1 },
            { id: "item_char_skill_level_1_6", count: 5 },
            { id: "item_gold", count: 30 }
        ],
        startTime: "2026-01-22 00:00:00",
        condition: null,
        endTime: "2026-01-29 23:59:59",
        url: null
    },
    {
        code: "ENDFIELDGIFT",
        rewards: [
            { id: "item_diamond", count: 150 },
            { id: "item_gold", count: 10000 },
            { id: "item_expcard_stage1_mid", count: 20 },
            { id: "item_weapon_expcard_mid", count: 20 }
        ],
        startTime: "2026-01-22 00:00:00",
        condition: null,
        endTime: null,
        url: null
    },
    {
        code: "ENDFIELD4PC",
        rewards: [
            { id: "item_gold", count: 13000 },
            { id: "item_expcard_stage1_high", count: 2 },
            { id: "item_weapon_expcard_mid", count: 2 }
        ],
        startTime: "2026-01-22 00:00:00",
        condition: "home.conditions.onlyPc",
        endTime: null,
        url: null
    },
    {
        code: "ZAU2SYXHWX5L4ZH",
        rewards: [
            { id: "item_gold", count: 5000 },
            { id: "item_weapon_expcard_mid", count: 10 }
        ],
        startTime: "2026-04-18 00:00:00",
        condition: null,
        endTime: "N/A",
        url: null
    },
    {
        code: "ENDFIELDRENEW",
        rewards: [
            { id: "item_gold", count: 71600 },
            { id: "item_shot_sticker_channel_v1d3d6_1", count: 1 }
        ],
        startTime: "2026-07-10 00:00:00",
        condition: null,
        endTime: "2026-08-24 17:00:00",
        url: null
    },
    {
        code: "ENDFIELDSTEAM",
        rewards: [
            { id: "item_gold", count: 8000 },
            { id: "item_expcard_stage2_low", count: 2 },
            { id: "item_weapon_expcard_high", count: 2 },
            { id: "item_user_avatar_frame_channel_v1d5_3", count: 1 }
        ],
        startTime: "2026-10-06 06:30:00",
        condition: null,
        endTime: "2026-11-25 10:59:00",
        url: null
    },
    {
        code: "AKEGACHAGAMING",
        rewards: [
            { id: "item_ap_supply_lt_n", count: 1 },
            { id: "item_gold", count: 5000 },
            { id: "item_expcard_stage1_mid", count: 10 }
        ],
        startTime: "2026-10-05 21:00:00",
        condition: null,
        endTime: "2026-12-31 10:59:00",
        url: "https://www.reddit.com/r/Endfield/comments/1xowlbb/new_redemption_code_akegachagaming/"
    },
    {
        code: "ZWS4UNNDPZ2C4XNM",
        rewards: [
            { id: "item_gold", count: 5000 },
            { id: "item_expcard_stage1_mid", count: 10 }
        ],
        startTime: "2026-12-23 11:00:00",
        condition: null,
        endTime: "2027-01-03 18:59:00",
        url: ""
    },
    {
        code: "ENDFIELDV2",
        rewards: [
            { id: "item_gold", count: 107000 },
            { id: "item_shot_sticker_channel_v2d0_2", count: 1 }
        ],
        startTime: "2026-12-29 11:15:00",
        condition: null,
        endTime: "2027-01-06 17:00:00",
        url: ""
    }
];