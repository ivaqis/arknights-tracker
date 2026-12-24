export interface ApiBannerTypeData {
    id: string;
    gameType: string;
    name?: string;
    i18nKey: string;
    order: number;
    showOnHome: boolean;
    showInRating: boolean;
    color?: string;
}
export const bannerTypes: ApiBannerTypeData[] = [
    {
        id: "standard",
        gameType: "standard",
        name: "Стандартный наем",
        i18nKey: 'bannerTypes.standard',
        order: 2,
        showOnHome: true,
        showInRating: true,
        color: "blue"
    },
    {
        id: "special",
        gameType: "special",
        name: "Специальный наем",
        i18nKey: 'bannerTypes.special',
        order: 1,
        showOnHome: true,
        showInRating: true,
        color: "yellow"
    },
    {
        id: "new-player",
        gameType: "new-player",
        name: "Наем «Новые горизонты»",
        i18nKey: 'bannerTypes.new-player',
        order: 3,
        showOnHome: true,
        showInRating: true,
        color: "green"
    },
    {
        id: "weap-special",
        gameType: "weapon",
        i18nKey: "bannerTypes.weap-special",
        order: 4,
        showOnHome: true,
        showInRating: true
    },
    {
        id: "weap-standard",
        gameType: "weapon",
        i18nKey: "bannerTypes.weap-standard",
        order: 5,
        showOnHome: true,
        showInRating: true
    },
    {
        id: "joint",
        gameType: "joint",
        i18nKey: "bannerTypes.joint",
        name: "Joint Operation",
        order: 6,
        showOnHome: true,
        showInRating: true
    },
    {
        id: "rerun",
        gameType: "rerun",
        i18nKey: "bannerTypes.rerun",
        order: 7,
        showOnHome: true,
        showInRating: true,
        color: "pink"
    },
    {
        id: "weapon_rerun",
        gameType: "weapon",
        i18nKey: "bannerTypes.weapon_rerun",
        order: 8,
        showOnHome: true,
        showInRating: true
    }
];