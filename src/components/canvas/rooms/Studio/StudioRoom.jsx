import { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import topics from '../../../../config/clinicalStudies.json';
import useStudioVideo from './useStudioVideo';
import VideoBackdrop from './VideoBackdrop';
import { useScene } from '../../../../context/SceneContext';
import { useAchievements } from '../../../../context/AchievementsContext';
import FloatingCodeParticles from './FloatingCodeParticles';
import { PositionalAudio } from '@react-three/drei';
import { useAudio } from '../../../../context/AudioManager';

import { makeShell } from './glassDisplay';
import StudyDevice from './StudyDevice';

const DEVICE_ORDER = ['monitor', 'tv', 'monitor', 'phone', 'tv', 'monitor', 'phone'];
const DIMENSIONS = { phone: [0.66, 1.18, 0.1], tv: [1.62, 1.19, 0.94], monitor: [1.66, 1.06, 0.15] };
const RINGS = 10;
const PER_RING = 4;
const SPACING = 2.5;
const TOWER_HEIGHT = SPACING * RINGS;
const AUDIO_SETTINGS = {
    volume: 1,
    distance: 2,
    rolloff: 1.0,
};

// ============================================
// CONFIG - Adjust these values as needed
// ============================================
const FALL_SPEED = 0.3;
const TOWER_Z_START = -10;
const EYE_HEIGHT = 2.45;
const TOWER_Y_START = -5;
const StudioRoom = ({ showRoom, onReady, isExiting, isWarmup }) => {
    const backdrop = useStudioVideo(showRoom && !isWarmup);
    const towerRef = useRef();
    const { size } = useThree();
    const aspect = size.width / size.height;
    const radius = aspect < 0.9 ? 1.55 : 2.2;
    const scroll = useRef(0);
    // State
    const isDraggingRef = useRef(false);
    const lastXRef = useRef(0);
    const dragDistance = useRef(0); // Changed to ref to prevent 100x/sec re-renders on drag

    // Physics
    const rotationVelocity = useRef(0);
    const autoRotationSpeed = useRef(0.12); // Now a ref to support changing direction
    const DRAG_SENSITIVITY = 0.008; // Increased from 0.005
    const FRICTION = 0.98; // Increased from 0.95 (longer spin)

    // Vertical Fall Physics
    const fallSpeed = useRef(FALL_SPEED); // Start with default
    const BASE_FALL_SPEED = FALL_SPEED;
    const SCROLL_SENSITIVITY = 0.006; // Tripled from 0.002
    const SWIPE_SENSITIVITY = 0.005; // Adjusted
    const SPEED_DECAY = 0.985; // Slower return to normal (was 0.96)

    const { openOverlay, overlayContent, isTeleporting, currentRoom } = useScene();
    const { showTutorial, unlockAchievement, hidePopup } = useAchievements();
    const { globalVolume, isMuted } = useAudio();
    const effectiveVolume = isMuted ? 0 : AUDIO_SETTINGS.volume * globalVolume;
    const active = showRoom && !isWarmup && !isExiting && !isTeleporting && currentRoom === 'studio';
    const enabled = active && !overlayContent;
    const [selectedMonitor, setSelectedMonitor] = useState(null);
    const isAnimating = !!selectedMonitor;
    const animation = useRef();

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

    useEffect(() => {
        if (!active) return;
        const timer = setTimeout(() => showTutorial('studio_interact'), 1800);
        return () => clearTimeout(timer);
    }, [active, showTutorial]);

    const monitorRefs = useRef([]);

    // Track tower state for floating particles parallax (REFS not state!)
    const particleTowerRotation = useRef(0);
    const particleFallOffset = useRef(0);

    // Track if we've signaled ready
    const hasSignaledReady = useRef(false);
    const frameCount = useRef(0);
    const FRAMES_TO_WAIT = 5; // Wait for 5 actual render frames

    // Real render-based ready detection - count actual rendered frames
    useFrame(() => {
        if (hasSignaledReady.current) return;

        frameCount.current++;

        // After N frames have been rendered, we know GPU has drawn the content
        if (frameCount.current >= FRAMES_TO_WAIT) {
            hasSignaledReady.current = true;
            onReady?.();
        }
    });

    const shells = useMemo(
        () => Object.fromEntries(Object.entries(DIMENSIONS).map(([type, size]) => [type, makeShell(size)])),
        [],
    );
    useEffect(() => () => Object.values(shells).forEach((shell) => shell.dispose()), [shells]);

    // The original alternating four-box rings. The extra half step offsets
    // successive rows as the whole tower turns and falls.
    const monitors = useMemo(
        () =>
            Array.from({ length: RINGS * PER_RING }, (_, index) => {
                const ring = Math.floor(index / PER_RING);
                const angle = ((index + (ring % 2) * 0.5) * 2 * Math.PI) / PER_RING;
                const device = DEVICE_ORDER[index % DEVICE_ORDER.length];
                return {
                    index,
                    topic: topics[index % topics.length],
                    device,
                    size: DIMENSIONS[device],
                    shell: shells[device],
                    x: Math.cos(angle) * radius,
                    z: Math.sin(angle) * radius,
                    rot: Math.PI / 2 - angle,
                    baseY: ring * SPACING + Math.sin(index * 1.7) * 0.34,
                };
            }),
        [radius, shells],
    );
    // Need a ref for lastY too
    const lastYRef = useRef(0);

    // --- INTERACTION ---
    const handlePointerDown = (e) => {
        if (!enabled || isAnimating) return;
        // e.preventDefault(); // Might block scroll, good for custom drag
        e.stopPropagation(); // Stop bubbling

        isDraggingRef.current = true;
        lastXRef.current = e.clientX;
        lastYRef.current = e.clientY; // Store init Y
        dragDistance.current = 0;
        rotationVelocity.current = 0;

        // Disable auto-rotate immediately
        document.body.style.cursor = 'grabbing';
    };

    const handlePointerUp = useCallback(() => {
        isDraggingRef.current = false;
        document.body.style.cursor = 'auto';
    }, []);

    const handlePointerMove = useCallback(
        (e) => {
            if (!enabled || !isDraggingRef.current || !towerRef.current || isAnimating) return;

            const clientX = e.clientX || (e.touches && e.touches[0]?.clientX);
            const clientY = e.clientY || (e.touches && e.touches[0]?.clientY);

            if (!clientX || !clientY) return;

            const deltaX = clientX - lastXRef.current;
            const deltaY = clientY - lastYRef.current;

            lastXRef.current = clientX;
            lastYRef.current = clientY;

            dragDistance.current += Math.abs(deltaX) + Math.abs(deltaY);

            // HORIZONTAL -> Rotation
            if (Math.abs(deltaX) > 1) {
                autoRotationSpeed.current = Math.sign(deltaX) * 0.12;
            }
            rotationVelocity.current = deltaX * DRAG_SENSITIVITY;
            towerRef.current.rotation.y += rotationVelocity.current;

            // VERTICAL -> Fall Speed
            fallSpeed.current += deltaY * SWIPE_SENSITIVITY;

            unlockAchievement('studio_interact');
        },
        [enabled, isAnimating, unlockAchievement],
    );

    // Wheel Listener for Desktop
    useEffect(() => {
        if (!enabled || isAnimating) return;
        const handleWheel = (e) => {
            // e.deltaY > 0 means scroll DOWN.
            // Scroll DOWN -> Monitors go DOWN (Speed +).
            // Scroll UP -> Monitors go UP (Speed -).
            fallSpeed.current += e.deltaY * SCROLL_SENSITIVITY;
            unlockAchievement('studio_interact');
        };

        window.addEventListener('wheel', handleWheel);
        return () => window.removeEventListener('wheel', handleWheel);
    }, [enabled, isAnimating, unlockAchievement]);

    // Global Event Listeners for seamless drag
    useEffect(() => {
        if (!enabled) return;
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointermove', handlePointerMove);
        // Also touch events for mobile if pointer events fail (though React usually patches)
        window.addEventListener('touchend', handlePointerUp);
        window.addEventListener('touchmove', handlePointerMove); // Native touchmove

        return () => {
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('touchend', handlePointerUp);
            window.removeEventListener('touchmove', handlePointerMove);
        };
    }, [enabled, handlePointerUp, handlePointerMove]);

    // Bring the chosen device forward without moving the camera or the corridor.
    const handleMonitorClick = useCallback(
        (item) => {
            if (!enabled || dragDistance.current > 6 || animation.current || !towerRef.current) return;
            rotationVelocity.current = 0;
            isDraggingRef.current = false;
            document.body.style.cursor = 'auto';
            unlockAchievement('studio_interact');
            const tower = towerRef.current;
            const facing = -item.rot - tower.rotation.y;
            const turn = Math.atan2(Math.sin(facing), Math.cos(facing));
            const y = monitorRefs.current[item.index].position.y;
            setSelectedMonitor(item);
            animation.current = gsap
                .timeline({
                    onComplete: () => openOverlay({ layout: 'clinical', topic: item.topic }),
                    onReverseComplete: () => {
                        animation.current = null;
                        setSelectedMonitor(null);
                    },
                })
                .to(tower.rotation, { y: tower.rotation.y + turn, duration: 0.56, ease: 'power2.inOut' })
                .to(
                    tower.position,
                    { y: EYE_HEIGHT - y, z: TOWER_Z_START + 2.45, duration: 0.58, ease: 'power2.inOut' },
                    0.12,
                );
        },
        [enabled, openOverlay, unlockAchievement],
    );

    useEffect(() => {
        const motion = animation.current;
        if (!motion) return;
        if (overlayContent && motion.progress() < 1) motion.pause();
        if (!overlayContent) motion.reverse();
    }, [overlayContent]);

    useEffect(
        () => () => {
            animation.current?.kill();
        },
        [],
    );

    useFrame((state, delta) => {
        if (!towerRef.current) return;

        // Auto-rotate and Physics when idle
        if (!isDraggingRef.current && !isAnimating && !overlayContent) {
            towerRef.current.rotation.y += autoRotationSpeed.current * delta + rotationVelocity.current;
            rotationVelocity.current *= FRICTION;

            // Decay fall speed back to base speed (but keep direction!)
            // If going down (>0), drift to positive base. If going up (<0), drift to negative base.
            const targetDrift = fallSpeed.current > 0 ? BASE_FALL_SPEED : -BASE_FALL_SPEED;
            fallSpeed.current = THREE.MathUtils.lerp(fallSpeed.current, targetDrift, 1.0 - SPEED_DECAY);

            scroll.current += fallSpeed.current * delta;
            // Update particle refs directly (no setState = no re-render = smooth!)
            particleTowerRotation.current = towerRef.current.rotation.y;
            particleFallOffset.current = fallSpeed.current;
        }
        for (const { index, baseY } of monitors) {
            const box = monitorRefs.current[index];
            if (box)
                box.position.y =
                    THREE.MathUtils.euclideanModulo(baseY - scroll.current + 10, TOWER_HEIGHT) - 10;
        }
    });

    return (
        <group position={[0, -1.2, 0]}>
            {!isWarmup && (
                <PositionalAudio
                    ref={audioRef}
                    url="/sounds/szummonitorow.mp3"
                    distanceModel="exponential"
                    refDistance={AUDIO_SETTINGS.distance}
                    rolloffFactor={AUDIO_SETTINGS.rolloff}
                    loop
                    autoplay
                    volume={effectiveVolume}
                />
            )}

            <VideoBackdrop aspect={aspect} texture={backdrop} />

            {/* THE INFINITE TOWER */}
            <group
                ref={towerRef}
                position={[0, TOWER_Y_START, TOWER_Z_START]}
                onPointerDown={handlePointerDown}
            >
                {/* Invisible Hit Cylinder for easier drag interaction */}
                <mesh visible={false}>
                    <cylinderGeometry args={[radius + 0.5, radius + 0.5, 18, 16]} />
                    <meshBasicMaterial color="#e0e0e0" />
                </mesh>

                {monitors.map((item) => (
                    <StudyDevice
                        key={item.index}
                        item={item}
                        backdrop={backdrop}
                        meshRef={(el) => {
                            monitorRefs.current[item.index] = el;
                        }}
                        selected={selectedMonitor === item}
                        enabled={enabled && !isAnimating}
                        onSelect={handleMonitorClick}
                    />
                ))}
            </group>

            {/* Floating code symbols parallax background */}
            <FloatingCodeParticles
                towerRotationRef={particleTowerRotation}
                fallOffsetRef={particleFallOffset}
            />
        </group>
    );
};

export default StudioRoom;
