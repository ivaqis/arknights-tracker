export interface ChestItem {
    id: string;
    gameId?: string;
    type: 'weapon' | 'character' | 'item';
    count: number;
}

export interface ChestData {
    id: string;
    type: number;
    selectedCount: number;
    options: ChestItem[][];
}
