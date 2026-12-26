import directories from '../../../config/catalogs/media-directories.json';
import sound from '../../../config/presentation/sound.json';
import { assetManager, resources } from 'cc';

/** Decode the bundled fireplace recording into the same Web Audio mix as the game. */
export async function loadCampfireLoop(context: AudioContext): Promise<AudioBuffer> {
    const [name, extension] = sound.campfire.file.split('.');
    const clip = resources.getInfoWithPath(directories.sound + '/' + name);
    if (!clip) throw new Error('Missing campfire recording');
    const url = assetManager.utils.getUrlWithUuid(clip.uuid, { isNative: true, nativeExt: '.' + extension });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Campfire recording returned ${response.status}`);
    return context.decodeAudioData(await response.arrayBuffer());
}
