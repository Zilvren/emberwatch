import texts from './texts.json';
import { gameValues, renderText } from './RuleText';

type Groups = typeof texts.groups;

/** Positional tokens can move, but replacements are literal strings, never executable expressions. */
export function phrases<G extends keyof Groups>(group: G) {
    return (id: keyof Groups[G], ...values: unknown[]): string => {
        const line = texts.groups[group][id] as string;
        return renderText(line, gameValues, values);
    };
}

/** The renderer looks up labels by their existing prefab path. No node names or event IDs are changed. */
export function fixedLabels(group: string): Readonly<Record<string, string>> | undefined {
    const source = (texts.labels as Record<string, Record<string, string>>)[group];
    if (!source) return undefined;
    const labels: Record<string, string> = {};
    for (const key of Object.keys(source)) labels[key] = renderText(source[key]);
    return labels;
}
