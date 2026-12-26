import texts from '../../../config/text/texts.json';
import { gameValues, renderText } from './RuleText';

type Groups = typeof texts.groups;

/** Positional tokens can move, but replacements are literal strings, never executable expressions. */
export function phrases<G extends keyof Groups>(group: G) {
    return (id: keyof Groups[G], ...values: unknown[]): string => {
        const line = texts.groups[group][id] as string;
        return renderText(line, gameValues, values);
    };
}
