export interface CharacterGuideWeapon {
    id: string;
    lvl: number;
    terms: string[];
}

export interface CharacterGuideEquipItem {
    id: string;
    t?: [string, number][];
}

export type CharacterGuideEquipSlot = string | CharacterGuideEquipItem;

export interface CharacterGuideEquips {
    body?: CharacterGuideEquipSlot;
    arm?: CharacterGuideEquipSlot;
    acc1?: CharacterGuideEquipSlot;
    acc2?: CharacterGuideEquipSlot;
}

export interface CharacterGuideData {
    weapons?: CharacterGuideWeapon[];
    equips?: CharacterGuideEquips[];
}
