import fs from 'node:fs';
import path from 'node:path';
import type { PageServerLoad } from './$types';
import { getCharacterExtraArts } from '$lib/utils/imageUtils';

function getStaticRoots(): string[] {
    return ['static', 'build/client']
        .map((dir) => path.resolve(dir))
        .filter((dir) => fs.existsSync(dir));
}

export const load: PageServerLoad = ({ params }) => {
    const arts = getCharacterExtraArts(params.id);
    const staticRoots = getStaticRoots();

    if (staticRoots.length === 0) {
        return { extraArts: arts };
    }

    const extraArts = arts.filter((art) => {
        if (!art.url.startsWith('/')) return true;
        const relPath = decodeURIComponent(art.url.split('?')[0]).replace(/^\/+/, '');
        return staticRoots.some((root) => fs.existsSync(path.join(root, relPath)));
    });

    return { extraArts };
};

