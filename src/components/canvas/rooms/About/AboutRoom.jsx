import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, PositionalAudio } from '@react-three/drei';
import { MathUtils } from 'three';
import InfiniteSkyManager from './InfiniteSkyManager';
import { CHUNK_LENGTH, ROOM_Z } from './SkyChunk';
import FlightSky, { NeonGlider } from './FlightSky';
import RateTable from './PriceFlight';
import { useScene } from '../../../../context/SceneContext';
import { useAchievements } from '../../../../context/AchievementsContext';
import { useAudio } from '../../../../context/AudioManager';

export default function AboutRoom({ showRoom, onReady, isExiting, isWarmup }) {
    const { currentRoom, isTeleporting, overlayContent } = useScene();
    const { unlockAchievement, showTutorial, hidePopup } = useAchievements();
    const { globalVolume, isMuted } = useAudio();
    const [detail, setDetail] = useState(null);
    const canvas = useThree((state) => state.gl.domElement);
    const active = showRoom && currentRoom === 'about' && !isWarmup && !isTeleporting && !isExiting;
    const paused = !active || !!detail || !!overlayContent;
    const audio = useRef();
    const volume = isMuted ? 0 : 2.5 * globalVolume;
    const frames = useRef(0);
    const airplaneGroupRef = useRef();
    const scrollPosition = useRef(0);
    const scrollVelocity = useRef(0);
    const baseCameraRotation = useRef(null);
    const currentBank = useRef(0);
    const currentPitch = useRef(0);
    const earned = useRef(false);

    useEffect(() => {
        audio.current?.setVolume(volume);
    }, [volume]);

    useEffect(() => {
        if (!active) return;
        const timer = setTimeout(() => showTutorial('about_fly'), 2000);
        return () => {
            clearTimeout(timer);
            hidePopup();
        };
    }, [active, showTutorial, hidePopup]);

    useEffect(() => {
        if (paused) {
            scrollVelocity.current = 0;
            return;
        }
        // The original plane reads every wheel delta and every moving touch.
        // Nothing advances an index or seeks to a particular picture.
        let lastTouchY;
        function wheel(event) {
            if (!event.ctrlKey) scrollVelocity.current += event.deltaY * 0.002;
        }
        function start(event) {
            lastTouchY = event.touches.length === 1 ? event.touches[0].clientY : undefined;
        }
        function swipe(event) {
            if (event.touches.length !== 1 || lastTouchY === undefined) return;
            const y = event.touches[0].clientY;
            scrollVelocity.current += (lastTouchY - y) * 0.005;
            lastTouchY = y;
        }
        function key(event) {
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(event.key)) scrollVelocity.current += 0.2;
            if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) scrollVelocity.current -= 0.2;
        }
        canvas.classList.add('about-flight-active');
        window.addEventListener('wheel', wheel, { passive: true });
        window.addEventListener('touchstart', start, { passive: true });
        window.addEventListener('touchmove', swipe, { passive: true });
        window.addEventListener('keydown', key);
        return () => {
            canvas.classList.remove('about-flight-active');
            window.removeEventListener('wheel', wheel);
            window.removeEventListener('touchstart', start);
            window.removeEventListener('touchmove', swipe);
            window.removeEventListener('keydown', key);
        };
    }, [canvas, paused]);

    useFrame(({ camera }, delta) => {
        if (++frames.current === 25 && !isWarmup) onReady?.();
        // DoorSection and TeleportRoom own the camera while entering or leaving.
        if (paused) return;

        scrollPosition.current += scrollVelocity.current * delta * 60;
        scrollVelocity.current *= 0.95;
        if (Math.abs(scrollVelocity.current) < 0.001) scrollVelocity.current = 0;

        if (scrollPosition.current > 15 && !earned.current) {
            earned.current = true;
            unlockAchievement('about_fly');
        }

        if (!baseCameraRotation.current && scrollPosition.current > 0.5) {
            baseCameraRotation.current = camera.rotation.clone();
        }
        if (baseCameraRotation.current) {
            const chunkProgress = (scrollPosition.current % CHUNK_LENGTH) / CHUNK_LENGTH;
            const flightProgress = MathUtils.clamp((scrollPosition.current - 0.5) / 5, 0, 1);
            const bankAngle = Math.sin(chunkProgress * Math.PI * 2) * 0.12 * flightProgress;
            const pitchAngle = Math.sin(chunkProgress * Math.PI * 4) * 0.05 * flightProgress;
            const lerpSpeed = 1 - Math.pow(0.02, delta);
            currentBank.current = MathUtils.lerp(currentBank.current, bankAngle, lerpSpeed);
            currentPitch.current = MathUtils.lerp(currentPitch.current, pitchAngle, lerpSpeed);
            camera.rotation.x = baseCameraRotation.current.x + currentPitch.current;
            camera.rotation.z = baseCameraRotation.current.z + currentBank.current;
        }
        airplaneGroupRef.current.rotation.x = currentPitch.current * 3 + 0.1;
        airplaneGroupRef.current.rotation.z = -currentBank.current * 2;
    }, -1);

    return (
        <group position={[0, 0, ROOM_Z]}>
            {!isWarmup && (
                <PositionalAudio ref={audio} url="/sounds/szumwiatru.mp3" distanceModel="exponential"
                    refDistance={2} rolloffFactor={0.8} loop autoplay volume={volume} />
            )}
            <group ref={airplaneGroupRef} position={[0, -0.3, 1]} rotation={[0.1, 0, 0]}>
                <NeonGlider />
            </group>
            <InfiniteSkyManager scrollProgressRef={scrollPosition} onView={setDetail} />
            <FlightSky />
            {active && detail && (
                <Html center zIndexRange={[5, 4]}>
                    <RateTable group={detail} close={() => setDetail(null)} />
                </Html>
            )}
        </group>
    );
}
