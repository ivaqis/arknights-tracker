import { characters } from '$lib/data/characters';
import { weapons } from '$lib/data/weapons';
import { enemyVariantMap } from '$lib/data/enemies';
import { characterStickers } from '$lib/data/characterStickers';

const apiIdToCharId: Record<string, string> = Object.values(characters || {}).reduce((acc: Record<string, string>, char: any) => {
    if (char?.apiId) {
        acc[char.apiId] = char.id;
    }
    if (char?.gameId) {
        acc[char.gameId] = char.id;
    }
    return acc;
}, {});

const weaponIdToGameId: Record<string, string> = Object.values(weapons || {}).reduce((acc: Record<string, string>, w: any) => {
    if (w?.id && w?.gameId) {
        acc[w.id] = w.gameId;
    }
    return acc;
}, {});

const ITEM_ALIAS_MAP: Record<string, string> = {
    item_expcard_2_1: 'item_expcard_stage1_low',
    item_expcard_2_2: 'item_expcard_stage1_mid',
    item_expcard_2_3: 'item_expcard_stage1_high'
};

type IdInput = string | number | null | undefined;

const IMAGE_EXT_REGEX = /\.(png|jpg|jpeg|webp|gif|svg)$/i;
const SKILL_ICON_REGEX = /^([a-z0-9]+)_(battleSkill|comboSkill|ultimate|talent[12]|skill[12]|normalAttack|basicAttack)$/i;

function findCharacter(key: string): any {
    return (characters as Record<string, any>)[key]
        || Object.values(characters || {}).find((c: any) => c.id === key || c.gameId === key || c.apiId === key);
}

function buildCharSkillIcon(char: any, skillType: string): string | null {
    const shortName = char.gameId.replace(/^chr_\d+_/, '');
    const skillShortName = (shortName === 'endminm' || shortName === 'endminf') ? 'endmin' : shortName;
    const talentShortName = shortName === 'endminf' ? 'endminm' : shortName;

    switch (skillType) {
        case 'battleskill':
        case 'skill1':
            return `icon_skill_${skillShortName}_01`;
        case 'comboskill':
            return `icon_combo_skill_${skillShortName}_01`;
        case 'ultimate':
            return `icon_ultimate_skill_${skillShortName}_01`;
        case 'talent1':
            return `icon_talent_${talentShortName}_01`;
        case 'talent2':
            return `icon_talent_${talentShortName}_02`;
        case 'basicattack':
        case 'normalattack':
            return char.weapon ? WEAPON_ATTACK_ICON_MAP[char.weapon] || null : null;
        default:
            return null;
    }
}

export function normalizeId(str: IdInput): string {
    if (!str) return "";
    const strVal = str.toString();
    if (strVal.startsWith("http")) return strVal;
    const clean = strVal.trim();
    if (apiIdToCharId[clean]) {
        return apiIdToCharId[clean];
    }
    return clean.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_\-./]/g, "");
}

export function resolveArtName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("pic_")) return clean;

    const parts = clean.split("_");
    let charId = "";
    let potPart = "";

    const potIdx = parts.findIndex(p => p.startsWith("potential") || p.startsWith("ex"));
    if (potIdx !== -1) {
        charId = parts.slice(0, potIdx).join("_");
        potPart = parts.slice(potIdx).join("_");
    } else {
        charId = parts[0];
        potPart = parts.slice(1).join("_") || "potential1";
    }

    let potNum = "1";
    if (potPart.includes("potential6") || potPart.includes("potential5")) potNum = "5";
    else if (potPart.includes("potential3")) potNum = "3";

    if (potPart.includes("ex01")) {
        potNum = "1_ex01";
    }

    const char = (characters as Record<string, any>)[charId] || Object.values(characters || {}).find((c: any) => c.id === charId || c.gameId === charId);
    if (char?.gameId) {
        return `pic_${potNum}_${char.gameId}`;
    }
    return clean;
}

export function resolveWeaponName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("wpn_")) return clean;
    const w = (weapons as Record<string, any>)[clean] || Object.values(weapons || {}).find((item: any) => item.id === clean || item.gameId === clean);
    return w?.gameId || weaponIdToGameId[clean] || clean;
}

export function resolvePreviewName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("icon_") || clean.startsWith("common_")) return clean;
    const char = (characters as Record<string, any>)[clean] || Object.values(characters || {}).find((c: any) => c.id === clean || c.gameId === clean || c.apiId === clean);
    const gameId = char?.gameId || (clean.startsWith("chr_") ? clean : null);
    if (gameId) {
        return `icon_${gameId}`;
    }
    return clean;
}

const WEAPON_ATTACK_ICON_MAP: Record<string, string> = {
    sword: 'icon_attack_sword',
    greatSword: 'icon_attack_claym',
    claymore: 'icon_attack_claym',
    claym: 'icon_attack_claym',
    polearm: 'icon_attack_lance',
    lance: 'icon_attack_lance',
    artsUnit: 'icon_attack_funnel',
    funnel: 'icon_attack_funnel',
    pistol: 'icon_attack_pistol',
    handcannon: 'icon_attack_pistol'
};

export function resolveBattleIconName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("icon_")) return clean;
    const char = (characters as Record<string, any>)[clean] || Object.values(characters || {}).find((c: any) => c.id === clean || c.gameId === clean || c.apiId === clean);
    const gameId = char?.gameId || (clean.startsWith("chr_") ? clean : null);
    if (gameId) return `icon_${gameId}`;
    return clean;
}

export function resolveBarkIconName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("aibark_")) return clean;
    const char = (characters as Record<string, any>)[clean] || Object.values(characters || {}).find((c: any) => c.id === clean || c.gameId === clean || c.apiId === clean);
    const gameId = char?.gameId || (clean.startsWith("chr_") ? clean : null);
    if (gameId) return `aibark_${gameId}`;
    return clean;
}

export function resolveCharGameId(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    const char = (characters as Record<string, any>)[clean] || Object.values(characters || {}).find((c: any) => c.id === clean || c.gameId === clean || c.apiId === clean);
    return char?.gameId || clean;
}

export function resolveCharInfoName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("bg_charinfo_")) return clean;
    const char = (characters as Record<string, any>)[clean] || Object.values(characters || {}).find((c: any) => c.id === clean || c.gameId === clean || c.apiId === clean);
    const gameId = char?.gameId || (clean.startsWith("chr_") ? clean : null);
    if (gameId) return `bg_charinfo_${gameId}`;
    return clean;
}

export function resolveReceptionPosterName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("poster_")) return clean;
    const char = (characters as Record<string, any>)[clean] || Object.values(characters || {}).find((c: any) => c.id === clean || c.gameId === clean || c.apiId === clean);
    const gameId = char?.gameId || (clean.startsWith("chr_") ? clean : null);
    if (gameId) return `poster_${gameId}`;
    return clean;
}

export function resolveSkillIconName(idOrName: IdInput): string {
    if (!idOrName) return "";
    let clean = idOrName.toString().trim();
    if (clean.startsWith("http")) return clean;
    if (clean.includes(".")) clean = clean.split(".")[0];
    if (clean.startsWith("icon_") || clean.startsWith("btn_") || clean.startsWith("decal_")) {
        return clean;
    }
    if (WEAPON_ATTACK_ICON_MAP[clean]) {
        return WEAPON_ATTACK_ICON_MAP[clean];
    }

    const match = SKILL_ICON_REGEX.exec(clean);
    if (!match) return clean;

    const char = findCharacter(match[1]);
    if (!char?.gameId) return clean;

    return buildCharSkillIcon(char, match[2].toLowerCase()) || clean;
}

const CHAPTER_ICON_MAP: Record<string, string> = {
    chr_0006_wolfgd: 'chapter_character_char_icon_01',
    chr_0013_aglina: 'chapter_character_char_icon_02',
    chr_0016_laevat: 'chapter_character_char_icon_03',
    chr_0017_yvonne: 'chapter_character_char_icon_04',
    chr_0028_wulfa: 'chapter_character_char_icon_06',
    chr_0031_mifu: 'chapter_character_char_icon_07',
    chr_0033_camille: 'chapter_character_char_icon_08',
    chr_0032_lizhiyan: 'chapter_character_char_icon_09',
    chr_0035_liino: 'chapter_character_char_icon_010',
    chr_0034_typhoea: 'chapter_character_char_icon_011'
};

export function getImagePath(idOrName: IdInput, variant: string = 'operator-icon'): string {
    if (!idOrName) return "";
    const str = idOrName.toString();
    if (str.startsWith("http")) return str;

    const name = normalizeId(idOrName);
    const withExt = (n: string, defaultExt: string = 'png') => {
        if (!IMAGE_EXT_REGEX.test(n)) return `${n}.${defaultExt}`;
        if (defaultExt === 'webp') {
            return n.replace(IMAGE_EXT_REGEX, '.webp');
        }
        return n;
    };

    switch (variant) {
        case 'operator-splash':
            return `/images/operators/splash/${withExt(name, 'webp')}`;
        
        case 'game-item':
        case 'item-game':
        case 'item':
        case 'item-icon':
        case 'currency':
            return `/images/items/${withExt(ITEM_ALIAS_MAP[name] || name, 'webp')}`;

        case 'building-icon':
            return `/images/buildings/icons/${withExt(name)}`;

        case 'item-icon-bg':
            return `/images/items/icon-bg/${withExt(name)}`;

        case 'banner-icon':
            return `/images/banners/icon/${withExt(name, 'webp')}`;

        case 'banner-mini':
            return `/images/banners/miniIcon/${withExt(name, 'webp')}`;

        case 'event-icon':
            return `/images/events/icon/${withExt(name, 'webp')}`; 

        case 'monument-icon':
            return `/images/umbralMonument/icon/${withExt(name, 'webp')}`; 

        case 'monument-cover':
            return `/images/umbralMonument/cover/${withExt(name, 'webp')}`;

        case 'skill-icon':
            return `/images/operators/skills/${withExt(resolveSkillIconName(name), 'webp')}`;

        case 'operator-preview':
        case 'preview':
            return `/images/operators/preview/${withExt(resolvePreviewName(name), 'webp')}`;

        case 'weapon-icon':
            return `/images/weapons/${withExt(resolveWeaponName(name), 'webp')}`;

        case 'weapons-big':
            return `/images/weaponsBig/${withExt(resolveWeaponName(name), 'webp')}`;

        case 'enemy-icon': {
            const mappedName = (enemyVariantMap as Record<string, any>)[name]?.baseId || name;
            return `/images/enemies/${withExt(mappedName, 'webp')}`;
        }

        case 'equipment':
            return `/images/equipment/${withExt(name, 'webp')}`;

        case 'suit-logo-w':
            return `/images/suitLogoW/${withExt(name, 'webp')}`;

        case 'suit-logo-d':
            return `/images/suitLogoD/${withExt(name, 'webp')}`;

        case 'attribute-icon':
            return `/images/operators/attributes/${withExt(name, 'webp')}`;
            
        case 'fac-skill':
            return `/images/operators/facSkills/${withExt(name, 'webp')}`;

        case 'operator-art':
            return `/images/operators/arts/${withExt(resolveArtName(name), 'webp')}`;

        case 'operator-art-lq':
            return `/images/operators/artsLQ/${withExt(resolveArtName(name), 'webp')}`;

        case 'contract-tag-icon':
            return `/images/crisisContract/tags/icon_${withExt(name)}`;

        case 'essence-icon':
            return `/images/essences/${withExt(name, 'webp')}`;

        case 'essence-type-icon':
            return `/images/essencesTypes/${withExt(name, 'webp')}`;

        case 'achievement':
        case 'achievement-icon':
            return `/images/achievments/${withExt(name, 'webp')}`;

        case 'item-tips':
        case 'item-obtain':
            return `/images/itemTips/${withExt(name, 'webp')}`;

        case 'operator-battle-icon':
        case 'charbattleicon':
            return `/images/operators/charbattleicon/${withExt(resolveBattleIconName(name), 'webp')}`;

        case 'operator-bark-icon':
        case 'aibarkcharicon':
            return `/images/operators/aibarkcharicon/${withExt(resolveBarkIconName(name), 'webp')}`;

        case 'operator-gacha':
        case 'chargacha':
            return `/images/operators/chargacha/${withExt(resolveCharGameId(name), 'webp')}`;

        case 'operator-head-icon':
        case 'charhorheadicon':
            return `/images/operators/charhorheadicon/${withExt(resolveCharGameId(name), 'webp')}`;

        case 'operator-info-bg':
        case 'charinfo':
            return `/images/operators/charinfo/${withExt(resolveCharInfoName(name), 'webp')}`;

        case 'operator-gacha-shadow':
        case 'gachashadow':
            return `/images/operators/gachashadow/${withExt(resolveCharGameId(name), 'webp')}`;

        case 'operator-chapter-icon':
        case 'chaptchariconnew': {
            const mapped = CHAPTER_ICON_MAP[name] || CHAPTER_ICON_MAP[(characters as Record<string, any>)[name]?.gameId] || name;
            return `/images/operators/chaptchariconnew/${withExt(mapped, 'webp')}`;
        }

        case 'operator-reception-room':
        case 'receptionroom':
            return `/images/operators/receptionroom/${withExt(resolveReceptionPosterName(name), 'webp')}`;

        case 'war-echoes':
        case 'seasontower':
            return `/images/warEchoes/${withExt(name, 'webp')}`;

        case 'monument-theme':
        case 'highdifficulty':
            return `/images/umbralMonument/themes/${withExt(name, 'webp')}`;

        case 'sticker':
            return `/images/stickers/${withExt(name, 'webp')}`;

        case 'operator-icon':
        default:
            return `/images/operators/icons/${withExt(name, 'webp')}`;
    }
}

export interface CharacterExtraArt {
    id: string;
    url: string;
}

export function getCharacterExtraArts(characterOrId: any): CharacterExtraArt[] {
    const char = typeof characterOrId === 'object' && characterOrId !== null
        ? characterOrId
        : ((characters as Record<string, any>)[characterOrId] || Object.values(characters || {}).find((c: any) => c.id === characterOrId || c.gameId === characterOrId));

    if (!char?.gameId) return [];
    const gid = char.gameId;
    const isEndmin = char.id === 'endministrator1' || char.id === 'endministrator2';
    const isForesight = Boolean(char.isForesight);

    const arts: CharacterExtraArt[] = [
        { id: 'icon', url: getImagePath(char.id, 'operator-icon') },
        { id: 'preview', url: getImagePath(gid, 'operator-preview') }
    ];

    if (!isForesight) {
        arts.push(
            { id: 'receptionroom', url: getImagePath(gid, 'receptionroom') },
            { id: 'charhorheadicon', url: getImagePath(gid, 'charhorheadicon') },
            { id: 'chargacha', url: getImagePath(gid, 'chargacha') },
            { id: 'charbattleicon', url: getImagePath(gid, 'charbattleicon') },
            { id: 'charinfo', url: getImagePath(gid, 'charinfo') }
        );

        if (!isEndmin) {
            arts.push(
                { id: 'gachashadow', url: getImagePath(gid, 'gachashadow') },
                { id: 'gachashadow_s', url: getImagePath(`${gid}_s`, 'gachashadow') }
            );
        }

        arts.push({ id: 'aibarkcharicon', url: getImagePath(gid, 'aibarkcharicon') });

        const chapterIcon = CHAPTER_ICON_MAP[gid] || CHAPTER_ICON_MAP[char.id];
        if (chapterIcon) {
            arts.push({ id: 'chaptcharicon', url: getImagePath(chapterIcon, 'chaptchariconnew') });
        }
    }

    const stickers = (characterStickers as Record<string, string[]>)[char.id] || [];
    for (const file of stickers) {
        const id = file.replace(/^.*[\\/]/, '').replace(/\.[^/.]+$/, '');
        arts.push({
            id,
            url: getImagePath(file, 'sticker')
        });
    }

    return arts;
}

