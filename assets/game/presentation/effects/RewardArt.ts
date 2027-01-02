/** Dimensions in the 224 x 340 card coordinate system, independent of atlas density. */
export const rewardClips = {
    pack: {
        name: '旅行背包-仰倒', width: 1600, height: 1280, frames: 24, columns: 4, duration: 0.75,
        // Each cell omits the same transparent margins around the full-size pose.
        raster: { width: 1000, height: 800, cellWidth: 904, cellHeight: 672 },
    },
    rare: {
        name: '月潮', width: 288, height: 404, frames: 72, columns: 9, duration: 3,
        halo: '月潮-底光', haloWidth: 288, offset: .68, density: 1, detailHeight: 404,
    },
    scarce: {
        name: '碎金隐纹', width: 408, height: 464, frames: 120, columns: 12, duration: 4.8,
        halo: '碎金隐纹-底光', haloWidth: 336, offset: .1, density: 2, detailHeight: 456,
    },
    red: {
        name: '绯光开幕', width: 408, height: 456, frames: 144, columns: 12, duration: 6,
        halo: '绯光开幕-底光', haloWidth: 408, offset: 0, density: 2, detailHeight: 456,
    },
};
export const rewardImages = {
    meadow: '漫山遍野', flowers: '漫山遍野-近景', petal: '花瓣', glint: '星芒',
    closed: '旅行背包-闭合', opened: '旅行背包-打开',
    panel: '奖励清单', row: '奖励条', proceed: '继续',
};
export type ClipId = keyof typeof rewardClips;
export type LightGrade = Exclude<ClipId, 'pack'>;

export function clipIndex(id: ClipId, age: number) {
    const { duration, frames } = rewardClips[id];
    const t = Math.max(0, age) / duration;
    return id === 'pack' ? Math.round(Math.min(1, t) * (frames - 1)) : Math.floor((t % 1) * frames);
}
