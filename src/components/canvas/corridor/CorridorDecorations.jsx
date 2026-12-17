import CorridorDetail from './CorridorDetail';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCursor, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useScene } from '../../../context/SceneContext';
import { ConsoleTable, SpaCabinet } from './SpaFurniture';
import { isTouchDevice } from '../../../utils/deviceDetect';
import { SPA } from './spaFinishes';
import { lampPositions, mapLamp } from './corridorFinishes';
import { ClinicVent, FacialsPortrait, MaskPortrait, PhotoPortrait } from './ClinicArtwork';
import CherryBlossomTree from './CherryBlossomTree';

const portraits = [
    { offset: 10, side: 1, width: 1.55, height: 1.55, mask: true },
    { offset: 25, side: -1, width: 2.25, height: 1.56, facials: true },
    { offset: 40, side: 1, width: 2.35, height: 1.42, src: '/images/clinic/07-skin-rejuvenation.webp' },
    { offset: 55, side: -1, width: 2.45, height: 1.32, src: '/images/clinic/05-laser-hair-removal.webp' },
];

// The sconces repeat every seven metres in world coordinates. Slide each print
// into the plaster between them, even as the 80 m corridor repeats.
function printPosition(z) {
    const nearestLight = Math.round(z / 7) * 7;
    const distance = z - nearestLight;
    if (Math.abs(distance) >= 2) return z;
    return nearestLight + (distance > 0 ? 2 : -2);
}

const look = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const tiltRotation = new THREE.Quaternion();
const tilt = new THREE.Euler();

// Keep the desktop click-to-inspect motion on the three ordinary pictures.
function InspectablePrint({ frame, setCameraOverride }) {
    const ref = useRef(null);
    const [hover, setHover] = useState(false);
    const [examining, setExamining] = useState(false);
    const { hasEntered, isInRoom, isTeleporting, overlayContent } = useScene();
    const enabled = hasEntered && !isInRoom && !isTeleporting && !overlayContent && !isTouchDevice();
    const { width, height, mask, src } = frame;
    useCursor(enabled && hover);

    useEffect(() => {
        if (!examining) return;
        const escape = (event) => {
            if (event.key === 'Escape') setExamining(false);
        };
        const inspect = (detail) => {
            setCameraOverride(detail);
            window.dispatchEvent(new CustomEvent('inspectChange', { detail }));
        };
        inspect(true);
        window.addEventListener('keydown', escape);
        return () => {
            window.removeEventListener('keydown', escape);
            inspect(false);
        };
    }, [examining, setCameraOverride]);

    useFrame(({ camera, pointer }, delta) => {
        const group = ref.current;
        if (!examining && group.position.lengthSq() < 1e-8 && group.scale.x === 1) return;
        if (examining) {
            camera.getWorldDirection(look).multiplyScalar(2.25).add(camera.position);
            group.parent.worldToLocal(look);
            group.parent.getWorldQuaternion(rotation).invert().multiply(camera.quaternion);
            tilt.set(-pointer.y * 0.18, pointer.x * 0.2, 0);
            rotation.multiply(tiltRotation.setFromEuler(tilt));
        } else {
            look.set(0, 0, 0);
            rotation.identity();
        }
        const t = 1 - Math.exp(-7 * delta);
        group.position.lerp(look, t);
        group.quaternion.slerp(rotation, t);
        const target = examining ? Math.min(1.25, 2.08 * camera.aspect / width) : 1;
        const scale = THREE.MathUtils.lerp(group.scale.x, target, t);
        group.scale.setScalar(Math.abs(target - scale) < 1e-5 ? target : scale);
    });

    return (
        <group ref={ref}>
            {mask ? <MaskPortrait width={width} height={height} /> :
                <PhotoPortrait width={width} height={height} src={src} />}
            {enabled && (
                <mesh visible={false} position={[0, 0, 0.08]}
                    onPointerOver={e => { e.stopPropagation(); setHover(true); }}
                    onPointerOut={() => setHover(false)}
                    onClick={e => {
                        e.stopPropagation();
                        if (e.delta <= 6) setExamining(value => !value);
                    }}>
                    <planeGeometry args={[width, height]} />
                </mesh>
            )}
        </group>
    );
}

function WallArt({ frame, wallX, zOffset, ceilingY, setCameraOverride }) {
    const { hasEntered, openOverlay, isInRoom, isTeleporting } = useScene();
    const { side, width, height, offset, facials } = frame;
    const z = printPosition(zOffset - offset);
    const x = side * wallX;
    const angle = -side * Math.PI / 2;

    function browse(event) {
        if (hasEntered && !isInRoom && !isTeleporting && event.delta <= 6) {
            openOverlay({ layout: 'facials' });
        }
    }

    return (
        <>
            <group position={[x, 0.16, z]} rotation={[0, angle, 0]}>
                {facials ? <FacialsPortrait width={width} height={height} onClick={browse} /> :
                    <InspectablePrint frame={frame} setCameraOverride={setCameraOverride} />}
            </group>
            <group position={[-x, ceilingY - 0.48, z]} rotation={[0, -angle, 0]}>
                <ClinicVent />
            </group>
        </>
    );
}

const CorridorDecorations = ({ segmentLength, zOffset, corridorWidth = 4, corridorHeight = 3.5, zClip = 100000, setCameraOverride }) => {

    const wallX = corridorWidth / 2 - 0.01;
    const floorY = -corridorHeight / 2;
    const ceilingY = corridorHeight / 2;

    const lampTexture = useTexture(SPA.lamp);
    const lights = useMemo(() => lampPositions(zOffset, segmentLength, zClip), [zOffset, segmentLength, zClip]);

    return (
        <group>
            {lights.map(z => (
                <mesh key={z} position={[0, ceilingY - 0.03, z]}>
                    <boxGeometry args={[2, 0.06, 0.5]} onUpdate={mapLamp} />
                    <meshBasicMaterial map={lampTexture} toneMapped={false} />
                </mesh>
            ))}

            <ConsoleTable position={[-wallX + .39, floorY, zOffset - 35]} />

            {portraits.map(frame => (
                <CorridorDetail key={frame.offset}>
                    <WallArt frame={frame} zOffset={zOffset} wallX={wallX}
                        ceilingY={ceilingY} setCameraOverride={setCameraOverride} />
                </CorridorDetail>
            ))}

            <CorridorDetail>
                <SpaCabinet position={[wallX - .315, floorY, zOffset - 51]} />
            </CorridorDetail>

            <group position={[-wallX + 0.95, floorY, zOffset - 52]} rotation={[0, Math.PI / 4, 0]}>
                <CherryBlossomTree />
            </group>
        </group>
    );
};

export default CorridorDecorations;
