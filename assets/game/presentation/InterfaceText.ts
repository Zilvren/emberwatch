import texts from '../../config/text/texts.json';
import motion from '../../config/presentation/motion.json';
import { gameValues, renderText, ruleValues, type TextSources } from '../core/content/RuleText';

type Groups = typeof texts.groups;
type InterfaceSources = TextSources & { motion: typeof motion };

export function interfaceValues(data?: InterfaceSources) {
    const { tooltipDelay, tooltipCount } = (data?.motion ?? motion).cards;
    return { ...(data ? ruleValues(data) : gameValues), tooltipDelay, tooltipCount };
}
export const interfaceTextValues = interfaceValues();

export function phrases<G extends keyof Groups>(group: G) {
    return (id: keyof Groups[G], ...args: unknown[]): string =>
        renderText(texts.groups[group][id] as string, interfaceTextValues, args);
}

/** Native node paths are only interpreted by the renderer. */
export function fixedLabels(group: string): Readonly<Record<string, string>> | undefined {
    const source = (texts.labels as Record<string, Record<string, string>>)[group];
    if (!source) return undefined;
    const labels: Record<string, string> = {};
    for (const key of Object.keys(source)) labels[key] = renderText(source[key], interfaceTextValues);
    return labels;
}
