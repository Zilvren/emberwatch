// Replay all six exported encounters and build an inline detail view without compositing any new effects.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const cwd = path.join(__dirname, 'current');
const sceneKeys = ['single', 'split', 'fast', 'area', 'guard', 'partial'];
const encode = [
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '15',
    '-threads',
    '5',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-v', 'error', '-nostdin', '-filter_complex_threads', '4', ...args],
        { cwd, windowsHide: true }
    );
const stats = { fps: 60, frames: 0, scenes: {} };
const clips = sceneKeys.map((key, i) => {
    const clip = key + '-official';
    const r = JSON.parse(fs.readFileSync(path.join(cwd, clip + '.json'), 'utf8'));
    const { log, profile, end, spawned, before, after, start } = r;
    assert.equal(profile.fps, stats.fps);
    assert(spawned.every((k) => k === 'FloatingText'));
    assert.equal(end.text.length, 0);
    stats.scenes[key] = {
        firstFrame: stats.frames,
        frames: profile.frames,
        spawns: spawned,
        display: log.map((e) => e.caption),
        damageTargets: log.map((e) => e.hit?.slot),
        from: start.shown,
        to: end.shown,
        heroBefore: start.hero,
        heroAfter: end.hero,
        before,
        after,
    };
    stats.frames += profile.frames;
    return '[' + i + ':v]scale=1440:900:flags=lanczos,setsar=1,settb=1/60,setpts=N[s' + i + ']';
});
clips.push(
    sceneKeys.map((_, i) => '[s' + i + ']').join('') +
        'concat=n=' +
        sceneKeys.length +
        ':v=1:a=0,fps=60[film]'
);
ff(
    ...sceneKeys.flatMap((k) => ['-i', k + '-official.mp4']),
    '-filter_complex',
    clips.join(';'),
    '-map',
    '[film]',
    ...encode,
    'approved.mp4'
);
ff(
    '-i',
    'split-official.mp4',
    '-vf',
    "select='eq(n,55)',crop=720:666:1000:294",
    '-frames:v',
    '1',
    'native.png'
);
ff(
    '-i',
    'split-official.mp4',
    '-i',
    'fast-official.mp4',
    '-filter_complex',
    '[0:v]trim=start_frame=20:end_frame=112,setpts=2*(PTS-STARTPTS),crop=768:666:948:294[left];' +
        '[1:v]trim=start_frame=20:end_frame=112,setpts=2*(PTS-STARTPTS),crop=768:666:948:294[right];' +
        '[left][right]concat=n=2:v=1:a=0,fps=20,scale=644:-2:flags=lanczos,split[raw][stats];[stats]palettegen=max_colors=192:stats_mode=diff[pal];[raw][pal]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
    '-loop',
    '0',
    'numbers.gif'
);
fs.writeFileSync(path.join(cwd, 'approved.json'), JSON.stringify(stats, null, 2));
console.log('B ·', stats.frames, 'frames in', Object.keys(stats.scenes).length, 'scenes');
