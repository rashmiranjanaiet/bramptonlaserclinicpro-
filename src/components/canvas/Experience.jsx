import { useCallback, useRef, Suspense, lazy } from 'react';
import { useFrame } from '@react-three/fiber';

import InfiniteCorridorManager from './corridor/InfiniteCorridorManager';
import EntranceDoors from './entrance/EntranceDoors';
import TeleportRoom from './corridor/TeleportRoom';
import useInfiniteCamera from '../../hooks/useInfiniteCamera';
import { useScene } from '../../context/SceneContext';

// Positioning:
// - Segment -1's SegmentDoors are at Z=15
// - Entrance doors at Z=22 (in front of segment doors)
// - Camera starts at Z=28 and reaches the clinic welcome at Z=11
const ENTRANCE_DOORS_Z = 22;
const Inspection = lazy(() => import('./inspection/Inspection'));

/**
 * Experience Component
 * 
 * Flow:
 * 1. Preloader fades out -> user sees 3D entrance doors
 * 2. Click doors -> they open + camera flies through
 * 3. Behind doors: clinic welcome, services and corridor rooms
 */
const Experience = ({ web, view, openWeb, isLoaded, onSceneReady, tourControls, onTourStep }) => {
    // Use SceneContext for room state
    const { initialRoom, hasEntered, markEntered, enterRoom, isTeleporting, isInRoom, overlayContent } = useScene();

    const canMove = !web && isLoaded && hasEntered && !isTeleporting && !isInRoom && !overlayContent;

    // Camera control - both scroll and parallax only work after entering
    // Disable during teleporting to prevent scroll interference
    const { setCameraOverride, cameraOverride } = useInfiniteCamera({
        tourControls, onTourStep, web, view, openWeb,
        segmentLength: 80,
        scrollSpeed: 0.025,
        parallaxIntensity: 0.4,
        smoothing: 0.06,
        scrollEnabled: canMove,
        parallaxEnabled: canMove
    });

    // Handle entrance complete
    const handleEntranceComplete = useCallback(() => {
        markEntered();
    }, [markEntered]);

    // Handle door enter from inside corridor
    const handleDoorEnter = useCallback((doorId) => {
        enterRoom(doorId);
        // console.log('Entering:', doorId);
    }, [enterRoom]);

    // This frame runs only once the entrance and corridor have left Suspense.
    const started = useRef(false);
    useFrame(() => {
        if (started.current) return;
        started.current = true;
        onSceneReady();
    });

    return (
        <>
            {/* === ENTRANCE DOORS (visible until entered) === */}
            {!hasEntered && (
                <EntranceDoors
                    position={[0, 0, ENTRANCE_DOORS_Z]}
                    ready={isLoaded}
                    onComplete={handleEntranceComplete}
                />
            )}

            {/* === INFINITE CORRIDOR (segment -1 SegmentDoors hidden during entrance) === */}
            <InfiniteCorridorManager
                onDoorEnter={handleDoorEnter}
                hideDoorsForSegments={hasEntered ? [] : [-1]} // Hide segment -1's doors until entered
                clipSegmentNeg1={!hasEntered} // Clip segment -1 visualization until entered
                setCameraOverride={setCameraOverride}
            />

            {hasEntered && !initialRoom && (
                <Suspense fallback={null}>
                    <Inspection active={canMove} cameraOverride={cameraOverride} />
                </Suspense>
            )}

            {/* === TELEPORT ROOM (renders room directly during teleportation) === */}
            <TeleportRoom />
        </>
    );
};

export default Experience;
