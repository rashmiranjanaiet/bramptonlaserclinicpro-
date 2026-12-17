import { useRef, useEffect, useCallback, useLayoutEffect, useImperativeHandle } from 'react';
import gsap from 'gsap';
import { Observer } from 'gsap/all';

gsap.registerPlugin(Observer);
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { EXIT_OPEN_DISTANCE, exitDoorAhead, moveInCorridor, stepAt, ENTRY_Z, SECOND_DOOR_Z, TOUR_END_Z } from '../config/clinicTour';
import { useScene } from '../context/SceneContext';
import { useAchievements } from '../context/AchievementsContext';

// Door positions for auto-glance
const DOOR_POSITIONS = [
    { z: -18, side: 'left' },
    { z: -32, side: 'right' },
    { z: -48, side: 'left' },
    { z: -62, side: 'right' },
];

/**
 * useInfiniteCamera Hook
 * 
 * When disabled: does NOT touch camera at all (GSAP can control it)
 * When enabled: takes over camera control with scroll/parallax
 * Supports: desktop (mouse/wheel) + mobile (touch/gyroscope)
 */
const useInfiniteCamera = ({
    tourControls, onTourStep, web, view, openWeb,
    segmentLength = 80,
    scrollSpeed = 0.02,
    parallaxIntensity = 0.3,
    smoothing = 0.035, // Lower = longer deceleration, smoother feel
    glanceIntensity = 0.15,
    scrollEnabled = true,
    parallaxEnabled = true
} = {}) => {
    const { camera } = useThree();
    const { atExit, setAtExit, approachExit } = useScene();
    const wasWeb = useRef(web);
    const leaving = useRef(false);
    // Camera tracking
    const targetZ = useRef(camera.position.z);
    const currentZ = useRef(camera.position.z);
    const parallax = useRef({ x: 0, y: 0 });
    const targetParallax = useRef({ x: 0, y: 0 });
    const glanceOffset = useRef(0);
    const targetGlance = useRef(0); // For door hover glance
    const currentSegment = useRef(0);
    const scrollEnabledRef = useRef(scrollEnabled);
    const parallaxEnabledRef = useRef(parallaxEnabled);
    const justEnabled = useRef(false);
    const { unlockAchievement } = useAchievements();

    // Mobile touch tracking
    const touchStart = useRef({ x: 0, y: 0 });
    const swipeGlance = useRef(0); // Horizontal swipe-based camera rotation
    const targetSwipeGlance = useRef(0);
    const useGyroscope = useRef(false);

    // Camera override - when true, external code (like DoorSection) controls camera
    const cameraOverride = useRef(false);
    // Skip first frame after re-enabling to prevent camera jump
    const skipFrameAfterEnable = useRef(false);
    // Smooth blend-in counter (frames remaining to blend from saved rotation)
    const blendInFrames = useRef(0);
    const savedRotation = useRef({ x: 0, y: 0, z: 0 });

    // Limits for swipe glance (in radians, ~15 degrees each way)
    const MAX_SWIPE_GLANCE = 0.26;

    // Store last known mouse position (normalized -1 to 1)
    const lastMousePos = useRef({ x: 0, y: 0 });

    // Helper to calculate glance based on Z position
    const calculateGlance = useCallback((z, segment) => {
        const zOffset = 10 - (segment * segmentLength);
        let bestStrength = 0;
        let bestDir = 0;

        const START_DIST = 15;
        const PEAK_DIST = 8;
        const END_DIST = -2;

        for (const door of DOOR_POSITIONS) {
            const doorGlobalZ = zOffset + door.z;
            const dist = z - doorGlobalZ;

            let strength = 0;
            if (dist > PEAK_DIST && dist < START_DIST) {
                strength = (START_DIST - dist) / (START_DIST - PEAK_DIST);
            } else if (dist <= PEAK_DIST && dist > END_DIST) {
                strength = (dist - END_DIST) / (PEAK_DIST - END_DIST);
            }

            if (strength > 0) {
                const easedStrength = strength * (2 - strength);
                const dir = door.side === 'left' ? -1 : 1;
                if (easedStrength > bestStrength) {
                    bestStrength = easedStrength;
                    bestDir = dir;
                }
            }
        }

        return bestDir * bestStrength * glanceIntensity * 3.5;
    }, [segmentLength, glanceIntensity]);

    const displayedStep = useRef(0);
    const wheel = useRef({ time: 0, sum: 0, lastStep: -Infinity });
    const swipe = useRef({ sum: 0, consumed: false });

    // Reuse the same camera for every lap. A reverse gesture returns to the
    // door, while a forward lap resumes just inside the entrance.
    useLayoutEffect(() => {
        if (wasWeb.current && !web) {
            const door = view === 'door';
            const z = door ? SECOND_DOOR_Z : ENTRY_Z;
            camera.position.set(0, .2, z);
            camera.lookAt(0, .13, z - 10);
            targetZ.current = currentZ.current = z;
            currentSegment.current = 0;
            cameraOverride.current = leaving.current = false;
            wheel.current = { time: 0, sum: 0, lastStep: performance.now() - 260 };
            swipe.current = { sum: 0, consumed: false };
            displayedStep.current = stepAt(z);
            onTourStep(displayedStep.current);
            setAtExit(door);
        }
        wasWeb.current = web;
    }, [web, view, camera, onTourStep, setAtExit]);

    // Update enabled refs
    useLayoutEffect(() => {
        const wasScrollEnabled = scrollEnabledRef.current;
        scrollEnabledRef.current = scrollEnabled;
        parallaxEnabledRef.current = parallaxEnabled;

        // When scroll becomes enabled, sync with current camera position
        if (scrollEnabled && !wasScrollEnabled) {
            // KILL GSAP TWEENS: Ensure no lingering entrance animations interfere
            gsap.killTweensOf(camera.position);
            gsap.killTweensOf(camera.rotation);
            gsap.killTweensOf(camera.savedState); // Just in case

            justEnabled.current = true;

            // SAVE current camera rotation for smooth blend-in
            // This prevents the instant lookAt() from snapping the camera
            savedRotation.current = {
                x: camera.rotation.x,
                y: camera.rotation.y,
                z: camera.rotation.z
            };

            // Start blend-in phase (30 frames ≈ 0.5 sec at 60fps)
            blendInFrames.current = 30;

            targetZ.current = camera.position.z;
            currentZ.current = camera.position.z;

            // Sync parallax with CURRENT camera position ONLY if we just enabled
            // To prevent snapping when achievements update the component
            if (!wasScrollEnabled) {
                parallax.current = { x: camera.position.x, y: camera.position.y - 0.2 };
                targetParallax.current = { x: camera.position.x, y: camera.position.y - 0.2 };
            }

            // Initialize glanceOffset with the CORRECT value for current position
            // This makes camera immediately look at the door (if near one) instead of looking forward first
            const initialGlance = calculateGlance(currentZ.current, Math.floor((10 - currentZ.current) / segmentLength));
            glanceOffset.current = initialGlance;
            targetGlance.current = initialGlance;

            // Reset swipe glance (mobile)
            swipeGlance.current = 0;
            targetSwipeGlance.current = 0;

            // Recalculate segment
            currentSegment.current = Math.floor((10 - currentZ.current) / segmentLength);
        }
    }, [scrollEnabled, parallaxEnabled, camera, segmentLength, calculateGlance]);

    const move = useCallback((distance) => {
        if (!scrollEnabledRef.current || cameraOverride.current || !distance) return;
        targetZ.current = moveInCorridor(targetZ.current, distance);
        unlockAchievement('corridor_explore');
    }, [unlockAchievement]);

    // A click takes the same animated path as a forward scroll.
    useImperativeHandle(approachExit, () => () => {
        if (scrollEnabledRef.current && !cameraOverride.current) {
            targetZ.current = exitDoorAhead(currentZ.current, segmentLength) + .4;
        }
    }, [segmentLength]);

    useImperativeHandle(tourControls, () => ({
        next: () => move(1),
        previous: () => move(-1),
        skip() {
            if (!scrollEnabledRef.current || cameraOverride.current) return;
            targetZ.current = TOUR_END_Z - 3;
            unlockAchievement('corridor_explore');
        },
    }), [move, unlockAchievement]);

    // A trackpad produces many events per gesture. Let each pose settle before
    // accepting another step, and ignore the momentum after the final one.
    const handleWheel = useCallback((e) => {
        if (!scrollEnabledRef.current) return;

        if (e.ctrlKey || !e.deltaY) return;
        const now = performance.now();
        const gesture = wheel.current;
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
        if (now - gesture.time > 150 || gesture.sum * delta < 0) gesture.sum = 0;
        gesture.time = now;
        if (now - gesture.lastStep < 940) return;
        if (targetZ.current < TOUR_END_Z && targetZ.current - delta * scrollSpeed < TOUR_END_Z) {
            move(delta * scrollSpeed);
            return;
        }
        gesture.sum += delta;
        if (Math.abs(gesture.sum) < 28) return;
        move(gesture.sum * scrollSpeed);
        gesture.sum = 0;
        gesture.lastStep = now;
    }, [scrollSpeed, move]);

    // Handle keyboard navigation (A1 accessibility)
    const handleKeyDown = useCallback((e) => {
        if (!scrollEnabledRef.current) return;

        // Don't interfere when user is typing in inputs or textareas
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'BUTTON' && e.key === ' ')) return;

        const keyScrollMap = {
            'ArrowDown': 100,
            'ArrowUp': -100,
            'PageDown': 400,
            'PageUp': -400,
            ' ': 200,           // Spacebar
        };

        const delta = keyScrollMap[e.key];
        if (delta !== undefined) {
            e.preventDefault();
            if (!e.repeat || targetZ.current < TOUR_END_Z) move(delta * scrollSpeed);
        }

        // Arrow Left/Right → subtle camera glance
        if (parallaxEnabledRef.current) {
            if (e.key === 'ArrowLeft') {
                targetSwipeGlance.current = Math.max(-MAX_SWIPE_GLANCE, targetSwipeGlance.current - 0.08);
                e.preventDefault();
            } else if (e.key === 'ArrowRight') {
                targetSwipeGlance.current = Math.min(MAX_SWIPE_GLANCE, targetSwipeGlance.current + 0.08);
                e.preventDefault();
            }
        }
    }, [scrollSpeed, MAX_SWIPE_GLANCE, move]);

    // Handle mouse parallax (desktop) - ALWAYS tracks mouse position
    // but only applies to targetParallax when enabled
    const handleMouseMove = useCallback((e) => {
        // Always track mouse position for smooth transition when enabled
        const normalizedX = (e.clientX / window.innerWidth) * 2 - 1;
        const normalizedY = (e.clientY / window.innerHeight) * 2 - 1;
        lastMousePos.current = { x: normalizedX, y: normalizedY };

        // Only apply parallax when enabled
        if (!parallaxEnabledRef.current) return;

        targetParallax.current.x = normalizedX * parallaxIntensity;
        targetParallax.current.y = -normalizedY * parallaxIntensity * 0.5;
    }, [parallaxIntensity]);

    // Handle touch start (mobile)
    const handleTouchStart = useCallback((e) => {
        swipe.current = { sum: 0, consumed: false };
        touchStart.current.x = e.touches[0].clientX;
        touchStart.current.y = e.touches[0].clientY;
    }, []);

    // Handle touch move (mobile scroll + horizontal glance)
    const handleTouchMove = useCallback((e) => {
        const currentX = e.touches[0].clientX;
        const currentY = e.touches[0].clientY;

        // Vertical scroll - only when scroll enabled
        if (scrollEnabledRef.current && !swipe.current.consumed) {
            const dy = touchStart.current.y - currentY;
            if (targetZ.current >= TOUR_END_Z) {
                swipe.current.sum += dy;
                if (Math.abs(swipe.current.sum) >= 32) {
                    move(swipe.current.sum);
                    swipe.current.consumed = true;
                }
            } else {
                move(dy * scrollSpeed * 1.5);
                swipe.current.consumed = targetZ.current >= TOUR_END_Z;
            }
        }

        // Horizontal swipe -> camera glance (works with parallax enabled)
        if (parallaxEnabledRef.current && targetZ.current < TOUR_END_Z) {
            const deltaX = (touchStart.current.x - currentX) * 0.003; // Subtle multiplier
            targetSwipeGlance.current += deltaX;

            // Clamp to limits (±15 degrees)
            targetSwipeGlance.current = Math.max(-MAX_SWIPE_GLANCE, Math.min(MAX_SWIPE_GLANCE, targetSwipeGlance.current));
        }

        touchStart.current.x = currentX;
        touchStart.current.y = currentY;
    }, [scrollSpeed, MAX_SWIPE_GLANCE, move]);

    // Handle device orientation (gyroscope for mobile parallax)
    const handleDeviceOrientation = useCallback((e) => {
        if (!parallaxEnabledRef.current || !useGyroscope.current) return;

        // Desktop browsers sometimes fire this event with null values immediately when attached
        if (e.gamma === null && e.beta === null) return;

        // gamma: left-to-right tilt (-90 to 90)
        // beta: front-to-back tilt (-180 to 180), 45 is roughly "holding phone naturally"
        const gamma = e.gamma || 0;
        const beta = e.beta || 0;

        // Clamp values and convert to parallax
        const clampedGamma = Math.max(-45, Math.min(45, gamma));
        const clampedBeta = Math.max(0, Math.min(90, beta)) - 45; // Center around 45 degrees

        targetParallax.current.x = (clampedGamma / 45) * parallaxIntensity;
        targetParallax.current.y = -(clampedBeta / 45) * parallaxIntensity * 0.5;
    }, [parallaxIntensity]);

    // Request gyroscope permission (iOS 13+)
    const requestGyroscopePermission = useCallback(async () => {
        if (typeof DeviceOrientationEvent !== 'undefined' &&
            typeof DeviceOrientationEvent.requestPermission === 'function') {
            try {
                const permission = await DeviceOrientationEvent.requestPermission();
                if (permission === 'granted') {
                    useGyroscope.current = true;
                    window.addEventListener('deviceorientation', handleDeviceOrientation);
                }
            } catch {
                // console.log('Gyroscope permission denied');
            }
        } else {
            // Non-iOS or older browsers - just add listener
            useGyroscope.current = true;
            window.addEventListener('deviceorientation', handleDeviceOrientation);
        }
    }, [handleDeviceOrientation]);

    // (Removed manual doorHover listener - replaced with auto-glance in useFrame)

    useEffect(() => {
        // Desktop non-scroll events
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('keydown', handleKeyDown);

        // GSAP Observer for unified scroll/touch handling
        const scrollObserver = Observer.create({
            target: window,
            type: "wheel,touch,pointer",
            onWheel: (e) => {
                handleWheel(e.event);
            },
            onPress: (e) => {
                if (e.event.touches && e.event.touches.length > 0) {
                    handleTouchStart(e.event);
                }
            },
            onDrag: (e) => {
                if (e.event.touches && e.event.touches.length > 0) {
                    handleTouchMove(e.event);
                }
            }
        });

        // Try to enable gyroscope (will work on Android, need permission on iOS)
        requestGyroscopePermission();

        return () => {
            scrollObserver.kill();
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('deviceorientation', handleDeviceOrientation);
        };
    }, [handleWheel, handleMouseMove, handleKeyDown, handleTouchStart, handleTouchMove, handleDeviceOrientation, requestGyroscopePermission]);

    // Main camera update loop
    useFrame((_, delta) => {
        // Publish a single DOM update per stop, including on return from a room.
        if (scrollEnabledRef.current) {
            const step = cameraOverride.current ? null : stepAt(targetZ.current);
            if (displayedStep.current !== step) {
                displayedStep.current = step;
                onTourStep(step);
            }
        }
        // If camera override is active, let external code control the camera
        if (cameraOverride.current) {
            return;
        }

        // Skip first frame after re-enabling to prevent camera jump
        // This allows the camera to stay exactly where exit animation left it
        if (skipFrameAfterEnable.current) {
            skipFrameAfterEnable.current = false;
            return;
        }

        const scrollActive = scrollEnabledRef.current;
        const parallaxActive = parallaxEnabledRef.current;

        // If nothing is enabled, do nothing
        if (!scrollActive && !parallaxActive) {
            return;
        }

        const door = exitDoorAhead(currentZ.current, segmentLength);
        const remaining = currentZ.current - door;
        const nearExit = remaining < 12;
        if (nearExit !== atExit) setAtExit(nearExit);
        const center = THREE.MathUtils.smoothstep(remaining, EXIT_OPEN_DISTANCE, 12);
        // Smooth parallax - always update when parallax is enabled
        if (parallaxActive) {
            // Keep the presenter aligned with the centre grout lines during the tour.
            const travel = THREE.MathUtils.smoothstep(TOUR_END_Z - currentZ.current, 0, 3);
            const strength = (0.15 + 0.85 * travel) * center;
            const parallaxSmoothing = justEnabled.current ? 0.02 : smoothing * 0.8;
            parallax.current.x = THREE.MathUtils.lerp(parallax.current.x, targetParallax.current.x * strength, parallaxSmoothing);
            parallax.current.y = THREE.MathUtils.lerp(parallax.current.y, targetParallax.current.y * strength, parallaxSmoothing);

            // Smooth swipe glance (mobile horizontal swipe)
            swipeGlance.current = THREE.MathUtils.lerp(swipeGlance.current, targetSwipeGlance.current * travel * center, 0.08);
        }

        if (blendInFrames.current === 0) justEnabled.current = false;

        // Z movement and door glance - only when scroll is enabled
        if (scrollActive) {
            // Once the doors start opening, complete the forward movement without
            // waiting for another wheel tick.
            const forward = targetZ.current < currentZ.current;
            if (forward) {
                targetZ.current = remaining <= EXIT_OPEN_DISTANCE
                    ? door + .4 : Math.max(door + .4, targetZ.current);
            }
            const travel = (targetZ.current - currentZ.current) * smoothing;
            const limit = remaining < 12
                ? Math.min(.65, delta * (3.25 + center * 4)) : Infinity;
            currentZ.current += Math.max(-limit, travel);

            // Auto-glance proximity check
            targetGlance.current = calculateGlance(currentZ.current, currentSegment.current);

            // Dynamic smoothing: slow to look (0.03), fast to release (0.08)
            // This stops the camera from "dragging" after passing the door
            const isReleasing = Math.abs(targetGlance.current) < Math.abs(glanceOffset.current);
            const lerpSpeed = isReleasing ? 0.08 : 0.03;

            glanceOffset.current = THREE.MathUtils.lerp(glanceOffset.current, targetGlance.current, lerpSpeed);

            // Apply Z position to camera (only when scroll enabled)
            camera.position.set(parallax.current.x, 0.2 + parallax.current.y, currentZ.current);

            // Look direction with glance + swipe glance
            const lookX = parallax.current.x * 0.3 + (glanceOffset.current * 3 + swipeGlance.current * 4) * center;

            // BLEND-IN PHASE: Smoothly transition from saved rotation to lookAt
            if (blendInFrames.current > 0) {
                // Calculate what lookAt WOULD set the rotation to
                camera.lookAt(lookX, 0.13 + parallax.current.y, currentZ.current - 10);
                const targetRotation = {
                    x: camera.rotation.x,
                    y: camera.rotation.y,
                    z: camera.rotation.z
                };

                // Calculate blend factor (0 = saved, 1 = target)
                const blendFactor = 1 - (blendInFrames.current / 30);

                // Lerp from saved rotation to target
                camera.rotation.set(
                    THREE.MathUtils.lerp(savedRotation.current.x, targetRotation.x, blendFactor),
                    THREE.MathUtils.lerp(savedRotation.current.y, targetRotation.y, blendFactor),
                    THREE.MathUtils.lerp(savedRotation.current.z, targetRotation.z, blendFactor)
                );

                blendInFrames.current--;
            } else {
                // Normal mode - apply lookAt directly
                camera.lookAt(lookX, 0.13 + parallax.current.y, currentZ.current - 10);
            }

            if (forward && !leaving.current && currentZ.current - door < 2.4) {
                leaving.current = true;
                openWeb();
            }

            // Update segment tracking
            const segment = Math.floor((10 - currentZ.current) / segmentLength);
            if (segment !== currentSegment.current) {
                currentSegment.current = segment;
            }
        } else if (parallaxActive) {
            // Parallax-only mode (during GSAP animation)
            // Apply parallax as offset to current camera position, and adjust lookAt
            // Don't override camera.position.z - GSAP controls it
            camera.position.set(parallax.current.x, 0.2 + parallax.current.y, camera.position.z);

            // Look direction with parallax offset
            const lookX = parallax.current.x * 0.3 + swipeGlance.current * 4;
            camera.lookAt(lookX, 0.13 + parallax.current.y, camera.position.z - 10);
        }
    });

    // Function to enable/disable camera override
    const setCameraOverride = useCallback((active) => {
        cameraOverride.current = active;
        if (!active) {
            // When releasing override, sync our state with current camera position
            const z = camera.position.z;
            targetZ.current = z;
            currentZ.current = z;

            // Recalculate current segment immediately
            const initSegment = Math.floor((10 - z) / segmentLength);
            currentSegment.current = initSegment;

            // Sync parallax
            parallax.current = { x: camera.position.x, y: camera.position.y - 0.2 };
            targetParallax.current = { x: camera.position.x, y: camera.position.y - 0.2 };

            // Calculate "Ideal" glance for this position
            const initialGlance = calculateGlance(z, initSegment);

            // SOFT RESUME LOGIC:
            // Check if our current physical rotation matches the "ideal" glance.
            // If we just exited a room via teleport, we might be looking STRAIGHT (0),
            // but the "ideal" glance wants us to look at the door (nonzero).
            // Mismatch causes a SNAP.
            // Fix: If there's a mismatch, initialize glanceOffset to match REALITY, not IDEAL.

            // 1. Get current physical "glance" equivalent from rotation
            // rotation.y ≈ parallax + glance * 3 + swipe * 4
            // We assume parallax is synced above, swipe is 0.
            // So: currentRotationY ≈ (parallax.x * 0.3) + (glance * 3)
            // glance ≈ (currentRotationY - parallax.x * 0.3) / 3

            // Note: We use the camera's actual rotation.
            // We also need to account for the lookAt logic which isn't a pure rotation addition,
            // but for small angles, this approximation is sufficient to prevent the snap.
            const currentRotationY = camera.rotation.y;
            const parallaxContribution = parallax.current.x * 0.3;
            const derivedGlance = (currentRotationY - parallaxContribution) / 3;

            // 2. Check difference
            const diff = Math.abs(derivedGlance - initialGlance);

            // 3. If difference is significant (e.g. > 0.05 rads approx 3 deg), use DERIVED
            // This happens when we exit looking straight (0) but should be looking at door
            if (diff > 0.02) {
                // Initialize with current PHYSICAL state so we start from where we ARE
                glanceOffset.current = derivedGlance;
                // Target is still the IDEAL state, so we will smooth to it
                targetGlance.current = initialGlance;
            } else {
                // We are close enough, just snap to ideal to be precise
                glanceOffset.current = initialGlance;
                targetGlance.current = initialGlance;
            }

            // Skip the first frame to prevent camera jump
            // This ensures useFrame doesn't immediately override exit animation position
            skipFrameAfterEnable.current = true;

            // Reset swipe glance
            swipeGlance.current = 0;
            targetSwipeGlance.current = 0;
        }
    }, [camera, calculateGlance, segmentLength]);

    return {
        getCurrentSegment: () => currentSegment.current,
        getCameraZ: () => currentZ.current,
        cameraOverride,
        setCameraOverride, // Allow external code to take over camera
        requestGyroscopePermission // Expose for UI button (iOS needs user interaction)
    };
};

export default useInfiniteCamera;

