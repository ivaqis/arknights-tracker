export type SmartTeam = string[];

export interface SmartTeamsData {
    common: SmartTeam[];
    monuments: Record<string, SmartTeam[]>;
    warEchoes: Record<string, SmartTeam[]>;
}
