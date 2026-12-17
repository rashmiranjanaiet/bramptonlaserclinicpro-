import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { useFrame, useThree } from '@react-three/fiber';
import { PositionalAudio } from '@react-three/drei';
import { MathUtils, Vector3 } from 'three';
import { useScene } from '../../../../context/SceneContext';
import { useAudio } from '../../../../context/AudioManager';
import { useAchievements } from '../../../../context/AchievementsContext';
import catalog from '../../../../config/galleryTreatments.json';
import Terrace from './Terrace';
import { Basket, Lanterns } from './Lanterns';
import useLanternScroll from './useLanternScroll';
import './rooftop.scss';

preload('/textures/gallery/rooftop/services.webp', { as: 'image' });

export default function GalleryRoom({ showRoom, onReady, isExiting, isWarmup }) {
    const { currentRoom, isTeleporting, overlayContent, openOverlay } = useScene();
    const { showTutorial, unlockAchievement, hidePopup } = useAchievements();
    const { play, globalVolume, isMuted } = useAudio();
    const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const active = showRoom && !isWarmup && !isExiting && !isTeleporting && currentRoom === 'gallery';
    const selected = active && overlayContent?.layout === 'treatment' ? overlayContent.index : null;
    const enabled = active && !overlayContent;
    const scroll = useLanternScroll(enabled, still);
    const aspect = useThree((s) => s.size.width / s.size.height);
    const unit = useThree((s) => 2 * Math.tan(MathUtils.degToRad(s.camera.fov / 2)));
    const room = useRef(),
        view = useRef(),
        audio = useRef(),
        frames = useRef(0);
    const [eye] = useState(() => new Vector3());

    useEffect(() => {
        if (audio.current) audio.current.setVolume(isMuted ? 0 : 0.36 * globalVolume);
    }, [globalVolume, isMuted]);
    useEffect(() => {
        if (!active) {
            if (isExiting || isTeleporting) hidePopup();
            return;
        }
        const timer = setTimeout(() => showTutorial('gallery_inspect'), 650);
        return () => clearTimeout(timer);
    }, [active, showTutorial, hidePopup, isExiting, isTeleporting]);

    useFrame(({ pointer, camera }, dt) => {
        if (++frames.current === 5 && !isWarmup) onReady?.();
        if (!active) return;
        // Keep the physical door fly-through. Once inside, allow for the
        // corridor's moving hinge, parallax height and non-uniform wall scale.
        room.current.worldToLocal(camera.getWorldPosition(eye));
        const pan = still || selected !== null ? 0 : 1;
        const pos = view.current.position;
        pos.x = MathUtils.damp(pos.x, eye.x - pointer.x * 0.052 * pan, 5, dt);
        pos.y = MathUtils.damp(pos.y, eye.y - pointer.y * 0.022 * pan, 5, dt);
        pos.z = MathUtils.damp(pos.z, eye.z, 5, dt);
    });

    function choose(index) {
        unlockAchievement('gallery_inspect');
        play('papersound', { volume: 0.46 });
        openOverlay({ layout: 'treatment', index });
    }

    const width = aspect * unit;
    const size = Math.min(1, aspect / 0.98);
    return (
        <group ref={room}>
            {!isWarmup && (
                <PositionalAudio
                    ref={audio}
                    url="/sounds/szummiasta.mp3"
                    distance={2}
                    rolloffFactor={1.5}
                    loop
                    autoplay
                />
            )}
            <group ref={view} position={[0.035, 1.249, -1.93]} scale={[0.953, 1, 1]}>
                <Terrace aspect={aspect} unit={unit} still={still} />
                <Basket position={[width * 3.79 * 0.482, -1.95, -3.79]} scale={0.97 * size} still={still} />
                <Basket position={[width * 3.46 * 0.473, -1.95, -3.46]} scale={0.73 * size} still={still} />
                <Lanterns
                    aspect={aspect}
                    unit={unit}
                    services={catalog.services}
                    selected={selected}
                    enabled={enabled}
                    onChoose={choose}
                    scroll={scroll}
                    still={still}
                />
            </group>
        </group>
    );
}
