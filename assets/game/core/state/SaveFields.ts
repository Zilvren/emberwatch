/** Small structural checks shared by the save readers. Never log the value being validated. */
export function requireValue(valid: boolean, name: string): void {
    if (!valid) throw new Error(`存档字段无效：${name}。原存档已保留。`);
}
export function integer(value: unknown, min: number, max: number, name: string): void {
    requireValue(
        typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max,
        name
    );
}
export function object(value: unknown, name: string): void {
    requireValue(!!value && typeof value === 'object' && !Array.isArray(value), name);
}
export function flag(value: unknown, name: string): void {
    requireValue(typeof value === 'boolean', name);
}
export function text(value: unknown, name: string, max = 5000): void {
    requireValue(typeof value === 'string' && value.length <= max, name);
}
export function list(value: unknown, max: number, name: string): void {
    requireValue(Array.isArray(value) && value.length <= max, name);
}
