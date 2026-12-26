import { Color } from 'cc';
import theme from '../../config/presentation/theme.json';
import { templateLayout, type cardTemplate } from '../core/content/Professions';

export const pigment = theme.layers;
export const cardLayout = theme.layout;
export const layoutForTemplate = (template: ReturnType<typeof cardTemplate>) =>
    theme[templateLayout(template)];
export const cardStyle = theme.card;
export const curtainStyle = theme.curtains;
export const hudStyle = theme.hud;
export function rgba(value: string): [number, number, number, number] {
    const channel = (offset: number) => parseInt(value.slice(offset, offset + 2), 16);
    return [channel(1), channel(3), channel(5), value.length === 9 ? channel(7) : 255];
}
export function inkColor(value: string): Color {
    const [r, g, b, a] = rgba(value);
    return new Color(r, g, b, a);
}
