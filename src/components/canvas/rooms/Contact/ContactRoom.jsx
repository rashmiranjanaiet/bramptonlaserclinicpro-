import { Lighthouse, PaperSky, PastelCloud } from './SeasideArtwork';
import { useRef, useEffect, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PositionalAudio, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import MessagePaper from './MessagePaper';
import SocialBarrel from './SocialBarrel';
import { useScene } from '../../../../context/SceneContext';
import GalleryClouds from '../Gallery/GalleryClouds';
import { useAchievements } from '../../../../context/AchievementsContext';
import { useAudio } from '../../../../context/AudioManager';
import { usePaintMaterial } from '../Gallery/usePaintMaterial';
import { CLINIC_SIGNS } from '../../../../config/contactLinks';

['faletopdown', 'molo', 'statek'].forEach(name => useTexture.preload('/textures/contact/' + name + '.webp'));

const WAVE_LAYERS = 4;

// ============================================
// ⚙️ AUDIO SETTINGS - TWEAK HERE
// Edytuj te wartości, aby zmienić głośność i zasięg słyszalności szumu morza
// ============================================
const AUDIO_SETTINGS = {
    volume: 2,
    distance: 2,           // Dystans, od którego dźwięk zaczyna cichnąć (refDistance)
    rolloff: 1.2           // Szybkość cichnięcia (rolloffFactor)
};

// ============================================
// ⚙️ STATEK SETTINGS - TWEAK HERE
// Edytuj te wartości, aby zmienić pozycję, obrót i wielkość statku
// ============================================
const STATEK_SETTINGS = {
    // Pozycja: [lewo/prawo (X), góra/dół (Y), tył/przód (Z)]
    position: [0, 1.6, -15],

    // Rotacja: [przechył w przód/tył (X), obrót w lewo/prawo (Y), obrót na boki (Z)]
    rotation: [0, -0.2, 0],

    // Wielkość: [szerokość, wysokość]
    scale: [3.35, 1.3] // Legacy ratio 2525/978
};

// ============================================
// ⚙️ CAMERA SETTINGS - TWEAK HERE
// ============================================
const CAMERA_SETTINGS = {
    // Rotation X: How much to look down (radians)
    // -1.5 is straight down (-90 deg), -1.2 is ~70 deg
    lookDownAngle: -1.2,

    // Rotation Y: Left/Right turn
    // Set to 0 to force center, or null to keep current direction
    forceCenterY: -1.05, // FORCE CENTER to align paper straight

    // Rotation Z: Tilt/Roll
    // Set to 0 to straighten the camera
    forceStraightZ: 0,

    // Animation speed
    lerpSpeed: 2.5
};

function configureSea(map) {
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.repeat.set(6, 4);
    map.anisotropy = 4;
    map.needsUpdate = true;
}

function configureDock(map) {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.center.set(0.5, 0.5);
    map.rotation = Math.PI / 2;
    map.anisotropy = 4;
    map.needsUpdate = true;
}

const ContactRoom = ({ showRoom, onReady, isExiting, isWarmup }) => {
    const { camera } = useThree();
    const { isTeleporting } = useScene();
    const { showTutorial, unlockAchievement, hidePopup } = useAchievements();
    const { globalVolume, isMuted } = useAudio();
    const effectiveVolume = isMuted ? 0 : AUDIO_SETTINGS.volume * globalVolume;

    const audioRef = useRef();
    useEffect(() => {
        if (audioRef.current && audioRef.current.setVolume) {
            audioRef.current.setVolume(effectiveVolume);
        }
    }, [effectiveVolume]);

    useEffect(() => {
        if (isExiting || isTeleporting) {
            hidePopup();
        }
    }, [isExiting, isTeleporting, hidePopup]);

    const seaTexture = useTexture('/textures/contact/faletopdown.webp', configureSea);
    const moloTexture = useTexture('/textures/contact/molo.webp', configureDock);
    const statekTexture = useTexture('/textures/contact/statek.webp');

    useEffect(() => {
        // Change to YXZ smoothly on mount for proper head nodding, 
        // avoiding mathematical snapping of the Euler angles.
        camera.rotation.reorder('YXZ');

        return () => {
            // Restore default XYZ on unmount so other rooms/corridors don't break
            camera.rotation.reorder('XYZ');
        };
    }, [camera]);

    // ===== PAINT TRANSITION =====
    // Contact is on the RIGHT side of the corridor, so reveal goes from right (+X) into the room
    const groupRef = useRef();
    const { onBeforeCompile, animatePaint, setPaintProgress, uniformsData, updateRoomOrigin } = usePaintMaterial({
        dirX: 1.0,    // Opposite to Gallery (right side door)
        dirY: 0.0,
        dirZ: -0.1,   // Slight angle matching mirrored direction
        startDist: -5.0,
        endDist: 55.0,
        noiseAxes: 'yz'
    });

    const wasTeleportedRef = useRef(false);
    useLayoutEffect(() => {
        if (isTeleporting) wasTeleportedRef.current = true;
        if (wasTeleportedRef.current || !showRoom || isWarmup) {
            setPaintProgress(1);
            return;
        }
        setPaintProgress(0);
        const tween = animatePaint(0.2, 2.5);
        return () => { tween.kill(); };
    }, [showRoom, isWarmup, isTeleporting, animatePaint, setPaintProgress]);

    // Track if we've signaled ready
    const hasSignaledReady = useRef(false);
    const frameCount = useRef(0);
    const FRAMES_TO_WAIT = 5;

    const hasAnimatedDown = useRef(false);
    // Latch exit state to prevent glitch
    const hasExitTriggered = useRef(false);
    useLayoutEffect(() => {
        // DoorSection takes over camera rotation until the exit has finished.
        if (isExiting) hasExitTriggered.current = true;
    }, [isExiting]);

    // Refs for animations
    const waveRefs = useRef([]);
    const statekRef = useRef(); // Ref for ship animation

    // Target rotation values
    const targetRotX = useRef(0);
    const targetRotY = useRef(0);
    const targetRotZ = useRef(0);

    // Reset camera rotation when teleporting starts
    useEffect(() => {
        if (isTeleporting) {
            hasAnimatedDown.current = false;
            hasExitTriggered.current = false;
            targetRotX.current = 0;
            targetRotY.current = 0;
            targetRotZ.current = 0;
        }
    }, [isTeleporting]);

    // This effect now initializes the room but DOES NOT trigger look down
    useEffect(() => {
        // EXIT ANIMATION CLEANUP
        if (!showRoom) {
            hasExitTriggered.current = false;
            if (hasAnimatedDown.current) {
                hasAnimatedDown.current = false;
                targetRotX.current = 0;
                targetRotZ.current = 0;
            }
        }
    }, [showRoom]);

    // Frame Loop
    useFrame(({ camera, clock }, delta) => {
        // Update room origin for paint shader
        updateRoomOrigin(groupRef);

        if (!hasSignaledReady.current) {
            frameCount.current++;
            if (frameCount.current >= FRAMES_TO_WAIT) {
                hasSignaledReady.current = true;
                onReady?.();
                if (!isWarmup) setTimeout(() => showTutorial('contact_submit'), 2000);
            }
        }

        // 1. Camera Animation (Simple Lerp)
        if (hasAnimatedDown.current && !isExiting && !hasExitTriggered.current) {
            // Only animate if we started the 'look down' sequence AND we are NOT exiting.
            // When exiting, DoorSection.jsx takes full control of the camera with GSAP.

            // Clamp delta to prevent massive jumps when React re-renders lag the frame rate
            const safeDelta = Math.min(delta, 0.033);
            const lerpSpeed = safeDelta * CAMERA_SETTINGS.lerpSpeed;

            // NORMAL MODE (Look Down)
            camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, targetRotX.current, lerpSpeed);
            camera.rotation.y = THREE.MathUtils.lerp(camera.rotation.y, targetRotY.current, lerpSpeed);
            camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, targetRotZ.current, lerpSpeed);
        }

        // 2. Wave Animation
        const time = clock.getElapsedTime();
        waveRefs.current.forEach((ref, i) => {
            if (ref) {
                const speed = 0.8 + i * 0.15;
                const amplitude = 0.15 - i * 0.02;
                const offset = i * 0.5;
                ref.position.y = Math.sin(time * speed + offset) * amplitude;
            }
        });

        // 2.5 Ship Animation (bobbing with waves and sailing)
        if (statekRef.current) {
            // 🌊 Bobbing up and down (Y axis)
            const bobSpeed = 0.8;
            const bobAmplitude = 0.3;
            statekRef.current.position.y = STATEK_SETTINGS.position[1] + Math.sin(time * bobSpeed) * bobAmplitude;

            // ⛵ Sailing left and right (X axis)
            const sailSpeed = 0.04; // znacznie wolniejsze pływanie (było 0.15)
            const sailAmplitude = 12; // mniejszy obszar pływania, by nie wyjeżdżał za ekran (było 25)
            statekRef.current.position.x = STATEK_SETTINGS.position[0] + Math.sin(time * sailSpeed) * sailAmplitude;

            // 🔄 Add a slight tilt on the Z axis (roll)
            const rollAmplitude = 0.05;
            statekRef.current.rotation.z = Math.sin(time * bobSpeed * 1.2) * rollAmplitude;
        }

    });

    const aspect = useThree(({ size }) => size.width / size.height);
    // Keep each row's boards clear of the row behind it, including on phones.
    const narrow = Math.min(1, aspect / 0.66);
    const spread = Math.min(1.16, Math.max(0.84, aspect));
    const rearOffset = Math.max(1.47, 1.42 * spread);
    const layout = [
        // x, y, z, width, yaw
        [-rearOffset, 0.66, -10, 2.34, 0.10],
        [ rearOffset, 0.66, -10, 2.34, -0.10],
        [-2.03 * spread, -0.24, -8, 2.56, 0.12],
        [ 2.03 * spread, -0.24, -8, 2.56, -0.12],
        [0, -0.73, -6.5, 2.45, 0],
    ];

    return (
        <group ref={groupRef} position={[0, -0.7, -5]}>
            {!isWarmup && (
                <PositionalAudio
                    ref={audioRef}
                    url="/sounds/szummorza.mp3"
                    distanceModel="exponential"
                    refDistance={AUDIO_SETTINGS.distance}
                    rolloffFactor={AUDIO_SETTINGS.rolloff}
                    loop
                    autoplay
                    volume={effectiveVolume}
                />
            )}

            {/* ☁️ CLOUDS */}
            <PaperSky paint={onBeforeCompile} />
            <GalleryClouds count={45} seed={88} rotationOffset={[0, 1, 0]} artwork={PastelCloud} />

            {/* 🌊 OCEAN WAVE LAYERS */}
            <group position={[0, -1, -8]}>
                {Array.from({ length: WAVE_LAYERS }).map((_, i) => (
                    <mesh
                        key={i}
                        ref={el => waveRefs.current[i] = el}
                        position={[0, -i * 0.1, -i * 8]}
                        rotation={[-Math.PI / 2.5, 0, 0]}
                    >
                        <planeGeometry args={[80, 30]} />
                        <meshBasicMaterial
                            map={seaTexture}
                            color="#b4edf2"
                            fog={false}
                            transparent={true}
                            opacity={1 - i * 0.1}
                            side={THREE.DoubleSide}
                            toneMapped={false}
                            onBeforeCompile={onBeforeCompile}
                        />
                    </mesh>
                ))}
            </group>

            {CLINIC_SIGNS.map(({ label, href }, index) => {
                const [x, y, z, width, yaw] = layout[index];
                return (
                    <SocialBarrel
                        key={label}
                        position={[x * narrow, y, z]}
                        rotation={[0, yaw, 0]}
                        scale={[width * narrow, width * 0.94 * narrow]}
                        texturePath="/textures/contact/beczka.webp"
                        label={label.toUpperCase()}
                        onClick={() => {
                            if (href.startsWith('tel:')) window.location.href = href;
                            else window.open(href, '_blank', 'noopener,noreferrer');
                        }}
                        paintOnBeforeCompile={onBeforeCompile}
                        paintUniforms={uniformsData}
                    />
                );
            })}

            {/* 🏖️ DOCK / MOLO */}
            <mesh
                position={[0, 0.05, 1.8]}
                rotation={[-Math.PI / 2, 0, 0]}
            >
                <planeGeometry args={[2.5, 7]} />
                <meshBasicMaterial
                    map={moloTexture}
                    color="#ffcf88"
                    toneMapped={false}
                    side={THREE.DoubleSide}
                    transparent
                    onBeforeCompile={onBeforeCompile}
                />
            </mesh>

            <Lighthouse
                position={[-Math.min(15, 8.9 * aspect), 2.42 + 2.7 * narrow, -20]}
                rotation={[0, 0.1, 0]}
                scale={[4 * narrow, 5.4 * narrow, 1]}
                paint={onBeforeCompile}
            />

            {/* 🚢 STATEK (SHIP) */}
            <mesh
                ref={statekRef}
                position={STATEK_SETTINGS.position}
                rotation={STATEK_SETTINGS.rotation}
            >
                <planeGeometry args={STATEK_SETTINGS.scale} />
                <meshBasicMaterial color="#fff4eb" toneMapped={false} fog={false}
                    map={statekTexture}
                    transparent
                    alphaTest={0.5}
                    side={THREE.DoubleSide}
                    onBeforeCompile={onBeforeCompile}
                />
            </mesh>

            {/* Keep the original paper hidden while the contact signs are shown. */}
            <group visible={false}>
                <MessagePaper
                    position={[0, 0.07, 2]}
                    onSend={() => unlockAchievement('contact_submit')}
                />
            </group>


        </group>
    );
};

export default ContactRoom;
