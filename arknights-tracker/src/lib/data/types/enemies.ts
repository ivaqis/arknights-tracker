export interface EnemyVariantRef {
    baseId: string;
    postfix: string;
}

export interface EnemyData {
    id: string;
    hp: number[];
    atk: number[];
    def: number[];
    displayType?: number;
    rarity?: number;
    drop?: unknown[];
    groupId?: string;
    staggerHP?: number;
    staggerRecovery?: number;
    finisherATKMultiplier?: number;
    AttackRange?: number;
    weight?: number;
    CriticalRate?: number;
    CriticalDamageIncrease?: number;
    BaseEnergy?: number;
    PhysicalDamageTakenScalar?: number;
    FireDamageTakenScalar?: number;
    PulseDamageTakenScalar?: number;
    CrystDamageTakenScalar?: number;
    NaturalDamageTakenScalar?: number;
    EtherDamageTakenScalar?: number;
    initialSuperArmor?: number;
    maxResilience?: number;
    zeroPoiseSuperArmor?: number;
    attackValueAgainstTower?: number;
    breakingAttackedAtbObtain?: number;
    poiseKnotPctList?: number[];
    aoiRadius?: number;
    variants?: { postfix: string; [key: string]: unknown }[];
    superArmorWhenResilienceZero?: number;
    resilienceDecreaseWhenHurt?: number;
    pushedBackCoefficient?: number;
    resilienceFullRecoverTime?: number;
    resilienceRecover?: number;
    resilienceRecoverInterval?: number;
}
