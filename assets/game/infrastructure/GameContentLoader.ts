import tables from '../../config/loading/bundled-tables.json';
import { JsonAsset, resources } from 'cc';

function fromBundle(name: keyof typeof tables): Promise<unknown> {
    return new Promise((resolve, reject) =>
        resources.load(tables[name], JsonAsset, (error, asset) =>
            error ? reject(error) : resolve(asset.json)
        )
    );
}

async function fromWorkshop(name: string): Promise<unknown> {
    // The local editor can pin all tables to one in-memory playtest, including unsaved changes.
    const run = new URLSearchParams(location.search).get('workshop');
    const url = '/api/' + name + (run ? '?workshop=' + encodeURIComponent(run) : '');
    const response = await fetch(url, { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? '本地工坊无法读取 ' + name);
    return data.catalog;
}

/** I/O stays at the edge. Packaged and live data use the same schema and atomic installation. */
export async function loadGameContent(
    live: boolean
): Promise<{ cards: unknown; enemies: unknown }> {
    const read = live ? fromWorkshop : fromBundle;
    const [cards, enemies] = await Promise.all([read('cards'), read('enemies')]);
    return { cards, enemies };
}
