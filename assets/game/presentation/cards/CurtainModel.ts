import type artwork from '../../../config/presentation/artwork.json';
import type theme from '../../../config/presentation/theme.json';
import type { CardFrameType } from './CardViewModel';
import type { CardRarity } from '../../core/content/CardTypes';

type CurtainArt = Pick<typeof artwork, 'curtainAtlas' | 'curtainShapes'>;
type CurtainStyles = typeof theme.curtains;

/** Geometry of a shared, padded curtain tile. The logical cloth still uses the card layout. */
export function curtainModel(
    art: CurtainArt,
    styles: CurtainStyles,
    type: CardFrameType,
    rarity: CardRarity
) {
    const atlas = art.curtainAtlas;
    const shape = art.curtainShapes[type] as keyof typeof atlas.rows;
    const row = atlas.rows[shape];
    const column = atlas.columns[rarity];
    const [width, height] = [atlas.tileWidth, atlas.tileHeight];
    const y = row * height;
    const tune = styles[type];
    return {
        shape,
        fabric: [column * width, y, width, height] as [number, number, number, number],
        shadow: [atlas.columns.shadow * width, y, width, height] as [number, number, number, number],
        widthScale: width / atlas.clothWidth,
        heightScale: height / atlas.clothHeight,
        ...tune,
    };
}
