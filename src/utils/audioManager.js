// Short, non-positional effects. Three.js room sounds use the same volume
// and mute state directly through useAudio.
export function createEffects() {
    const active = new Map();
    let level = 0;

    function setLevel(value) {
        level = value;
        for (const { audio, volume } of active.values()) {
            audio.volume = Math.min(1, level * volume);
        }
    }

    function play(name, { volume = 1 } = {}) {
        if (!level) return;
        active.get(name)?.audio.pause();
        const audio = new Audio(`/sounds/${name}.mp3`);
        const release = () => {
            if (active.get(name)?.audio === audio) active.delete(name);
        };
        audio.volume = Math.min(1, volume * level);
        audio.onended = release;
        active.set(name, { audio, volume });
        // The welcome reveal can precede permission to play sound.
        audio.play().catch(release);
    }

    function stop() {
        for (const { audio } of active.values()) audio.pause();
        active.clear();
    }

    return { play, setLevel, stop };
}
