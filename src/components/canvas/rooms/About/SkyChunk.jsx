import { pricePhoto } from '../../../../config/media';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

/**
 * SkyChunk Component
 * 
 * A single repeatable segment of sky with clouds.
 * Hard world-space clipping - no camera-relative fade.
 */
const CHUNK_LENGTH = 40;
const CHUNK_WIDTH = 20;
const CHUNK_HEIGHT = 12;

// === TWARDA LINIA ZANIKANIA (WORLD SPACE) ===
// Pokój About jest na Z = -25 (group position w AboutRoom.jsx)
// Wszystko z world Z > CORRIDOR_CLIP_Z jest NATYCHMIAST niewidoczne
const CORRIDOR_CLIP_Z = -8.0;

// Pozycja pokoju w world space (hardcoded, bo AboutRoom ma position=[0,0,-25])
const ROOM_Z = -25;

// Each entry replaces one old sketch with a bank of clouds sampled from
// the supplied sunset. Keep the eight indices and original width/height ratios
// so that the seeded stream, size, drift and order stay exactly the same.
const CLOUD_TEXTURES = [
    [0.002, 0.008, 0.275, 0.275, 1.894],
    [0.058, 0.034, 0.265, 0.221, 2.459],
    [0.102, 0.302, 0.284, 0.117, 3.577],
    [0.016, 0.037, 0.186, 0.191, 1.794],
    [0.791, 0.155, 0.208, 0.158, 1.997],
    [0.875, 0.164, 0.124, 0.137, 1.905],
    [0.739, 0.168, 0.255, 0.147, 3],
    [0.205, 0.309, 0.165, 0.099, 1.875],
];

const vertex = `
    varying vec2 vUv;
    void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`;
const fragment = `
    varying vec2 vUv;
    uniform sampler2D atlas;
    uniform vec4 crop;
    uniform float opacity;
    void main(){
        vec2 p = crop.xy + vec2(vUv.x, 1.-vUv.y) * crop.zw;
        vec3 rgb = texture2D(atlas, vec2(p.x, 1.-p.y)).rgb;
        vec2 edge = abs(vUv - 0.5) * 2.;
        float mask = (1.-smoothstep(.52,1.,edge.x)) * (1.-smoothstep(.58,1.,edge.y));
        float cloud = smoothstep(-.12,.08,rgb.r - .83 * rgb.b);
        gl_FragColor = vec4(rgb, mask * opacity * cloud);
        #include <colorspace_fragment>
    }`;

const cloudAngle = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 3, 0));

const SkyChunk = ({ chunkIndex = 0, seed = 0, scrollProgressRef }) => {
    const zOffset = -(chunkIndex * CHUNK_LENGTH) - 15;

    const clouds = useMemo(() => {
        const items = [];
        const random = seededRandom(seed + chunkIndex * 1000);
        const cloudCount = 15 + Math.floor(random() * 8); // Significantly more clouds

        for (let i = 0; i < cloudCount; i++) {
            const x = (random() - 0.5) * CHUNK_WIDTH;
            const y = (random() - 0.5) * CHUNK_HEIGHT;
            const z = zOffset - (random() * CHUNK_LENGTH);

            items.push({
                id: `${chunkIndex}-${i}`,
                position: [x, y, z],
                scale: 0.8 + random() * 1.5,
                baseOpacity: 0.5 + random() * 0.4,
                textureIndex: Math.floor(random() * CLOUD_TEXTURES.length),
                // Animation properties - unique per cloud
                driftSpeed: 0.3 + random() * 0.4,  // How fast it sways
                driftAmount: 0.5 + random() * 1.0, // How far it sways (X)
                bobAmount: 0.1 + random() * 0.2,   // Vertical bob amount
                timeOffset: random() * Math.PI * 2, // Phase offset so clouds don't sync
            });
        }

        return items;
    }, [chunkIndex, seed, zOffset]);

    return (
        <group>
            {clouds.map((cloud) => (
                <Cloud
                    key={cloud.id}
                    position={cloud.position}
                    scale={cloud.scale}
                    baseOpacity={cloud.baseOpacity}
                    textureIndex={cloud.textureIndex}
                    driftSpeed={cloud.driftSpeed}
                    driftAmount={cloud.driftAmount}
                    bobAmount={cloud.bobAmount}
                    timeOffset={cloud.timeOffset}
                    scrollProgressRef={scrollProgressRef}
                />
            ))}
        </group>
    );
};

// Cloud with hard world-space clipping + drift animation
const Cloud = ({
    position,
    scale,
    baseOpacity,
    textureIndex,
    driftSpeed = 0.5,
    driftAmount = 0.8,
    bobAmount = 0.15,
    timeOffset = 0,
    scrollProgressRef
}) => {
    const meshRef = useRef();
    const materialRef = useRef();
    const { camera } = useThree();

    // Store base position for animation
    const basePosition = useRef(position);

    const texture = useTexture(pricePhoto('sunset.webp'));
    const [x, y, w, h, aspectRatio] = CLOUD_TEXTURES[textureIndex];
    const uniforms = useMemo(() => ({
        atlas: { value: texture },
        crop: { value: new THREE.Vector4(x, y, w, h) },
        opacity: { value: baseOpacity },
    }), [texture, x, y, w, h, baseOpacity]);

    const width = 3 * scale;
    const height = width / aspectRatio;

    useFrame((state) => {
        if (!meshRef.current) return;

        const time = state.clock.elapsedTime;

        // === TWARDA LINIA CLIP (RĘCZNE OBLICZENIE WORLD Z) ===
        // worldZ = pokój(-25) + scrollProgress + lokalna pozycja chmury
        // NIE używamy getWorldPosition() bo useFrame dzieci odpala się PRZED rodzicem!
        const scrollProgress = scrollProgressRef?.current || 0;
        const cloudLocalZ = basePosition.current[2];
        const worldZ = ROOM_Z + scrollProgress + cloudLocalZ;

        // === CLOUD EVASION EFFECT ===
        // As clouds get closer to the camera, they move aside to keep the center clear
        const evasionStart = -60;
        const evasionEnd = -10;
        let evasionFactor = 0;

        if (worldZ > evasionStart && worldZ < evasionEnd) {
            evasionFactor = (worldZ - evasionStart) / (evasionEnd - evasionStart);
            // Smoothstep for natural ease in and out
            evasionFactor = evasionFactor * evasionFactor * (3 - 2 * evasionFactor);
        } else if (worldZ >= evasionEnd) {
            evasionFactor = 1;
        }

        // Push left/right based on initial X position to open up the middle
        const dirX = basePosition.current[0] >= 0 ? 1 : -1;
        const maxEvasion = 15;
        const evasionX = evasionFactor * maxEvasion * dirX;

        // === DRIFT ANIMATION ===
        const driftX = Math.sin(time * driftSpeed + timeOffset) * driftAmount;
        const driftY = Math.sin(time * driftSpeed * 0.7 + timeOffset + 1.5) * bobAmount;

        // Apply drift and evasion to position
        meshRef.current.position.x = basePosition.current[0] + driftX + evasionX;
        meshRef.current.position.y = basePosition.current[1] + driftY;
        meshRef.current.position.z = basePosition.current[2];

        // Jeśli chmura jest za linią clipu → natychmiast niewidoczna
        if (materialRef.current) {
            materialRef.current.uniforms.opacity.value = worldZ > CORRIDOR_CLIP_Z ? 0 : baseOpacity;
        }

        // Billboard effect - always face camera, turned 90° left
        meshRef.current.quaternion.copy(camera.quaternion).multiply(cloudAngle);
    });

    return (
        <mesh ref={meshRef} position={position}>
            <planeGeometry args={[width, height]} />
            <shaderMaterial
                vertexShader={vertex}
                fragmentShader={fragment}
                uniforms={uniforms}
                ref={materialRef}
                transparent
                depthWrite={false}
                side={THREE.DoubleSide}
            />
        </mesh>
    );
};

function seededRandom(seed) {
    let s = seed;
    return function () {
        s = Math.sin(s * 9999) * 10000;
        return s - Math.floor(s);
    };
}

export { CHUNK_LENGTH, CORRIDOR_CLIP_Z, ROOM_Z };
export default SkyChunk;
