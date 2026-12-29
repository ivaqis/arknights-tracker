export interface CharacterData {
    id: string;
    name: string;
    rarity: number;
    element: string;
    class: string;
    weapon: string;
    birthDate: string;
    gameId: string;
    apiId: string | null;
    readonly materials?: readonly string[];
    readonly isForesight?: boolean;
}
