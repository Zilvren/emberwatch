/** Only plain authored data belongs here. Runtime state and engine objects are never frozen. */
export function freezeData<T>(value: T): T {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        for (const key of Object.keys(value) as Array<keyof T>) freezeData(value[key]);
        Object.freeze(value);
    }
    return value;
}

/** Own the entire JSON tree so editing the source draft cannot mutate a live content snapshot. */
export function snapshotData<T>(source: T): T {
    return freezeData(JSON.parse(JSON.stringify(source)) as T);
}
