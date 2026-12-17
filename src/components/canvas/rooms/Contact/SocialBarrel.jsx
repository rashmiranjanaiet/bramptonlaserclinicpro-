import { useRef, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture, Text } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import '../../shaders/RevealMaterial';
import { isTouchDevice } from '../../../../utils/deviceDetect';

// Reusable Vector3 to avoid allocations in useFrame
const _tempScale = new THREE.Vector3();

const revealDirection = new THREE.Vector3(1, 0, -0.1).normalize();

// Tint the original ink drawing by height. Keep the plank golden, the metal
// hoops neutral and the barrel a softer driftwood colour.
function signGeometry(width, height) {
    const geometry = new THREE.PlaneGeometry(width, height, 1, 24);
    const colors = [];
    const color = new THREE.Color();
    for (let row = 0; row <= 24; row++) {
        const y = row / 24;
        color.set(y < 0.14 ? '#ffda9a' : y < 0.40 ? '#ffd18d' : y < 0.55 ? '#edb776' : '#dfc9b9');
        colors.push(...color, ...color);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
}

const SocialBarrel = ({ position, rotation = [0, 0, 0], texturePath, label, onClick, scale = [2.12, 2.3], paintOnBeforeCompile, paintUniforms }) => {
    const [width, height] = scale;
    const geometry = useMemo(() => signGeometry(width, height), [width, height]);
    const meshRef = useRef();
    const materialRef = useRef();
    const paintedRef = useRef();
    const hideDelayRef = useRef();

    // Load texture based on prop. 
    // Note: If you change the texture on the fly, this might suspend. 
    // Ideally textures are preloaded or consistent.
    const texture = useTexture(texturePath);
    // Determine the painted texture path from the base texture path
    const isTouch = isTouchDevice();
    const paintedTexturePath = isTouch ? texturePath : texturePath.replace('.png', '_painted.png').replace('.webp', '_painted.webp');
    const texturePainted = useTexture(paintedTexturePath);
    const textRef = useRef();

    const [hovered, setHovered] = useState(false);

    useFrame((state) => {
        if (meshRef.current) {
            const time = state.clock.getElapsedTime();

            // Synced with sea waves (speed ~0.8, amp ~0.15)
            // Added random phase offset based on x position to prevent them continuously bobbing in perfect unison
            const phaseOffset = position[0] * 0.5;
            meshRef.current.position.y = position[1] + Math.sin(time * 0.8 + phaseOffset) * 0.15;

            // Horizontal drift (gentle left/right)
            meshRef.current.position.x = position[0] + Math.sin(time * 0.4 + phaseOffset) * 0.2;

            // Gentle rotation drift
            meshRef.current.rotation.z = rotation[2] + Math.sin(time * 0.6 + phaseOffset) * 0.05;

            // Hover scale
            const targetScale = hovered ? 1.1 : 1;
            // Apply base scale * hover factor
            meshRef.current.scale.lerp(_tempScale.set(targetScale, targetScale, 1), 0.1);

            // Paint Transition for Text
            if (paintUniforms && textRef.current) {
                const localPos = meshRef.current.position;
                const pStartDist = -5.0;
                const pEndDist = 55.0;
                const pTargetDist = THREE.MathUtils.lerp(pStartDist, pEndDist, paintUniforms.uPaintProgress.value);
                const pDistFromPlane = pTargetDist - localPos.dot(revealDirection);
                
                const opacity = THREE.MathUtils.clamp(pDistFromPlane, 0, 1);
                textRef.current.fillOpacity = opacity;
                textRef.current.outlineOpacity = opacity;
            }
        }
    });

    const handlePointerOver = () => {
        if (isTouch) return;
        document.body.style.cursor = 'pointer';
        setHovered(true);

        if (materialRef.current) {
            gsap.to(materialRef.current, {
                uProgress: 1.0,
                duration: 0.8,
                ease: 'power2.out',
                overwrite: true
            });
        }

        if (hideDelayRef.current) hideDelayRef.current.kill();
        if (paintedRef.current) paintedRef.current.visible = true;
    };

    const handlePointerOut = () => {
        if (isTouch) return;
        document.body.style.cursor = 'auto';
        setHovered(false);

        if (materialRef.current) {
            gsap.to(materialRef.current, {
                uProgress: 0.0,
                duration: 0.5,
                ease: 'power2.out',
                overwrite: true
            });
        }

        hideDelayRef.current = gsap.delayedCall(0.55, () => {
            if (paintedRef.current) paintedRef.current.visible = false;
        });
    };

    return (
        <group
            ref={meshRef}
            position={position}
            rotation={rotation}
            onClick={(e) => {
                e.stopPropagation();
                onClick && onClick();
            }}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
        >
            {/* Painted Layer (Behind) */}
            <mesh ref={paintedRef} position={[0, 0, -0.001]} visible={false}>
                <planeGeometry args={scale} />
                <meshBasicMaterial toneMapped={false}
                    map={texturePainted}
                    transparent={true}
                    alphaTest={0.5}
                    side={THREE.DoubleSide}
                    onBeforeCompile={paintOnBeforeCompile}
                    needsUpdate={!!paintOnBeforeCompile}
                />
            </mesh>

            {/* Sketch overlay (Front) - brush-stroke discard reveals painted beneath */}
            <mesh geometry={geometry}>
                <revealMaterial toneMapped={false} vertexColors
                    ref={materialRef}
                    map={texture}
                    transparent={true}
                    alphaTest={0.1}
                    uProgress={0.0}
                    paintUniforms={paintUniforms}
                    paintConfig={{dirX: 1.0, dirY: 0.0, dirZ: -0.1, startDist: -5.0, endDist: 55.0, noiseAxes: 'yz'}}
                />
            </mesh>

            {label && (
                <Text
                    ref={textRef}
                    position={[0, height * 0.26, 0.05]} // Adjust Y position to hit the wooden board on top of the barrel
                    rotation={[0, 0, 0.03]} // Slight tilt to match a drawn wooden board
                    fontSize={width * (label.length > 10 ? 0.098 : 0.122)}
                    whiteSpace="nowrap"
                    outlineWidth="1.5%"
                    outlineColor="#29160c"
                    strokeWidth="3%"
                    strokeColor="#29160c"
                    material-toneMapped={false}
                    font="/fonts/CabinSketch-Bold.ttf"
                    color="#29160c"
                    fillOpacity={paintUniforms ? 0 : 1}
                    anchorX="center"
                    anchorY="middle"
                >
                    {label}
                </Text>
            )
            }
        </group >
    );
};

export default SocialBarrel;
