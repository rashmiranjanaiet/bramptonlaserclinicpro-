import { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { AudioContext } from './AudioManager';
import { createEffects } from '../utils/audioManager';

const clamp = value => Math.max(0, Math.min(1, value));

export function AudioProvider({ children }) {
    const [effects] = useState(createEffects);
    const [globalVolume, setVolume] = useState(() => {
        const saved = parseFloat(localStorage.getItem('audio_volume'));
        return Number.isFinite(saved) ? clamp(saved) : .5;
    });
    const [isMuted, setIsMuted] = useState(() => globalVolume === 0 || localStorage.getItem('audio_muted') === 'true');
    const [audioEnabled, setAudioEnabled] = useState(false);
    const enableAudio = useCallback(() => setAudioEnabled(true), []);

    useEffect(() => {
        function sync({ key, newValue }) {
            if (newValue === null) return;
            if (key === 'audio_muted') setIsMuted(newValue === 'true');
            if (key === 'audio_volume' && Number.isFinite(+newValue)) setVolume(clamp(+newValue));
        }
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener('storage', sync);
            effects.stop();
        };
    }, [effects]);

    useLayoutEffect(() => {
        effects.setLevel(isMuted ? 0 : globalVolume);
        localStorage.setItem('audio_muted', isMuted);
        localStorage.setItem('audio_volume', globalVolume);
    }, [effects, isMuted, globalVolume]);

    function toggleMute() {
        if (isMuted && !globalVolume) setVolume(.5);
        setIsMuted(prev => !prev);
    }

    function setGlobalVolume(value) {
        setVolume(clamp(value));
        setIsMuted(value === 0);
    }

    return <AudioContext.Provider value={{
        isMuted, toggleMute, globalVolume, setGlobalVolume,
        play: effects.play, enableAudio, audioEnabled,
    }}>{children}</AudioContext.Provider>;
}
