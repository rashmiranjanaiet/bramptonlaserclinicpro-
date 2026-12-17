import { useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { AdditiveBlending, SRGBColorSpace } from 'three';
import { useTexture } from '@react-three/drei';
import topics from '../../../../config/clinicalStudies.json';
import { DEVICE_FACES } from '../../../../config/studioFaces';

import { glassUniforms, glassVertex, glassFragment, glowVertex, glowFragment } from './glassDisplay';

Object.values(DEVICE_FACES).forEach(group => useTexture.preload(group));
topics.forEach(topic => useTexture.preload(topic.screen));

const corners = new Float32Array([
    -1, -1, -1, -1, -1, 1, -1, 1, -1, -1, 1, 1, 1, -1, -1, 1, -1, 1, 1, 1, -1, 1, 1, 1,
]);
const ignoreGlow = () => {};

function setPhotoColor(texture) {
    if (texture.colorSpace === SRGBColorSpace) return;
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
}

export default function StudyDevice({ item, backdrop, enabled, onSelect, selected, meshRef }) {
    const pixelHeight = useThree((state) => state.size.height * state.viewport.dpr);
    const [hover, setHover] = useState(false);
    const faces = DEVICE_FACES[item.device];
    const maps = useTexture(faces);
    const photo = useTexture(item.topic.screen, setPhotoColor);
    const lit = selected || (enabled && hover);
    const facesData = useMemo(
        () => glassUniforms(item, maps, photo, backdrop, lit),
        [item, maps, photo, backdrop, lit],
    );

    const glow = useMemo(() => {
        const { halfSize, bevelRadius, intensity } = facesData[0];
        return { halfSize, bevelRadius, intensity, pixelHeight: { value: pixelHeight } };
    }, [facesData, pixelHeight]);
    return (
        <group
            ref={meshRef}
            position={[item.x, item.baseY, item.z]}
            rotation={[0, item.rot, 0]}
            onPointerOver={(e) => {
                if (!enabled) return;
                e.stopPropagation();
                setHover(true);
                document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
                setHover(false);
                document.body.style.cursor = 'auto';
            }}
            onClick={(e) => {
                if (enabled) {
                    e.stopPropagation();
                    onSelect(item);
                }
            }}
        >
            <mesh geometry={item.shell}>
                {facesData.map((uniforms, i) => (
                    <shaderMaterial
                        key={i}
                        attach={'material-' + i}
                        uniforms={uniforms}
                        vertexShader={glassVertex}
                        fragmentShader={glassFragment}
                        toneMapped={false}
                    />
                ))}
            </mesh>
            <points raycast={ignoreGlow}>
                <bufferGeometry>
                    <bufferAttribute attach="attributes-position" args={[corners, 3]} />
                </bufferGeometry>
                <shaderMaterial
                    transparent
                    blending={AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                    vertexShader={glowVertex}
                    fragmentShader={glowFragment}
                    uniforms={glow}
                />
            </points>
        </group>
    );
}
