export interface MonumentFilters {
    chars: string[] | null;
    charCount: number[] | null;
    withVideo?: boolean;
    includeChars?: string[];
    excludeChars?: string[];
}