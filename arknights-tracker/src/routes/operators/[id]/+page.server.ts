import fs from 'node:fs';
import path from 'node:path';
import type { PageServerLoad } from './$types';
import { getCharacterExtraArts } from '$lib/utils/imageUtils';

const IMAGE_EXT_REGEX = /\.(webp|png|jpg|jpeg|gif)$/i;

export interface OperatorSkinArt {
    id: string;
    name: string;
    url: string;
    filename: string;
}

function getStaticRoots(): string[] {
    return ['static', 'build/client']
        .map((dir) => path.resolve(dir))
        .filter((dir) => fs.existsSync(dir));
}

function formatSkinName(raw: string): string {
    return raw
        .split(/[-_]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function readDirSafe(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];
    try {
        return fs.readdirSync(dir);
    } catch {
        return [];
    }
}

function toSkinArt(file: string, prefix: string): OperatorSkinArt | null {
    if (!IMAGE_EXT_REGEX.test(file)) return null;
    const baseName = file.replace(IMAGE_EXT_REGEX, '');
    if (!baseName.toLowerCase().startsWith(prefix)) return null;
    const rawSkinName = baseName.slice(prefix.length);
    if (!rawSkinName) return null;

    return {
        id: baseName,
        name: formatSkinName(rawSkinName),
        url: `/images/operators/skins/${encodeURIComponent(file)}`,
        filename: baseName
    };
}

function getCharacterSkins(charId: string, staticRoots: string[]): OperatorSkinArt[] {
    if (!charId || staticRoots.length === 0) return [];
    const prefix = `${charId.toLowerCase()}-`;
    const files = new Set(
        staticRoots.flatMap((root) => readDirSafe(path.join(root, 'images', 'operators', 'skins')))
    );

    return Array.from(files)
        .map((file) => toSkinArt(file, prefix))
        .filter((skin): skin is OperatorSkinArt => skin !== null)
        .sort((a, b) => a.id.localeCompare(b.id));
}

export const load: PageServerLoad = ({ params }) => {
    const arts = getCharacterExtraArts(params.id);
    const staticRoots = getStaticRoots();
    const skins = getCharacterSkins(params.id, staticRoots);

    if (staticRoots.length === 0) {
        return { extraArts: arts, skins };
    }

    const extraArts = arts.filter((art) => {
        if (!art.url.startsWith('/')) return true;
        const relPath = decodeURIComponent(art.url.split('?')[0]).replace(/^\/+/, '');
        return staticRoots.some((root) => fs.existsSync(path.join(root, relPath)));
    });

    return { extraArts, skins };
};
