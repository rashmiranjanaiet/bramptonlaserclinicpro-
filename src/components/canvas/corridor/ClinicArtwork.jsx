import { useEffect, useMemo, useState } from 'react';
import { useCursor } from '@react-three/drei';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { mediaUrl } from '../../../config/media';

const MASK_SHEET = mediaUrl('/textures/corridor/spa/chocolate-mask.webp');
const FACIAL_PHOTO = '/clinical-studies/photos/16-5.avif';

// Inset, relief and reflected light across a rail. The corridor has no real-time lights.
const moulding = [
    [0, 0, '#624024'], [0, 0.69, '#a47647'], [0.055, 0.85, '#eac58f'],
    [0.105, 0.9, '#fff1c5'], [0.17, 0.9, '#edcd91'], [0.26, 0.8, '#af8250'],
    [0.64, 0.56, '#dfbb82'], [0.71, 0.54, '#88572e'], [0.76, 0.56, '#a47043'],
    [0.83, 0.66, '#fff1c9'], [0.91, 0.64, '#e3bc81'], [1, 0.50, '#997046'],
    [1, 0.2, '#684421'],
];

function brassGeometry(width, height, rim, vent) {
    const positions = [], colors = [], indices = [];
    function strip(rows, brightness) {
        const start = positions.length / 3;
        rows.forEach(([x1, y1, x2, y2, z, tint], i) => {
            const color = new THREE.Color(tint).multiplyScalar(brightness);
            positions.push(x1, y1, z, x2, y2, z);
            colors.push(...color.toArray(), ...color.multiplyScalar(0.72).toArray());
            if (i) {
                const j = start + 2 * i;
                indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
            }
        });
    }

    // Each successive rectangle is inset by the same distance on both axes,
    // so adjacent bevels meet at 45 degrees, even on landscape prints.
    [0.82, 0.98, 1.24, 1.12].forEach((light, side) => {
        strip(moulding.map(([inset, depth, tint]) => {
            const x = width / 2 - rim * inset, y = height / 2 - rim * inset;
            const corners = [[-x, -y], [x, -y], [x, y], [-x, y]];
            return [...corners[side], ...corners[(side + 1) % 4], depth * rim, tint];
        }), light);
    });

    if (vent) {
        const x = width / 2 - rim;
        const pitch = (height - 2 * rim) / 9;
        for (let i = 0; i < 9; i++) {
            const y = height / 2 - rim - i * pitch;
            strip([
                [-x, y - pitch * 0.77, x, y - pitch * 0.77, rim * 0.63, '#8b603a'],
                [-x, y - pitch * 0.64, x, y - pitch * 0.64, rim * 0.64, '#efd6a0'],
                [-x, y - pitch * 0.54, x, y - pitch * 0.54, rim * 0.61, '#ffe7b6'],
                [-x, y, x, y, rim * 0.33, '#88603a'],
            ], 1);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    return geometry;
}

function canvasOfSize(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

function Mount({ width, height, rim, vent = false }) {
    const geometry = useMemo(() => brassGeometry(width, height, rim, vent), [width, height, rim, vent]);
    useEffect(() => () => geometry.dispose(), [geometry]);
    const shadow = useMemo(() => {
        const canvas = canvasOfSize(192, 192);
        const ctx = canvas.getContext('2d');
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 8;
        ctx.fillRect(16, 16, 160, 160);
        return canvas;
    }, []);
    return (
        <>
            <mesh position={[0, -rim * 0.39, 0]}>
                <planeGeometry args={[width * 1.2, height * 1.2]} />
                <meshBasicMaterial transparent depthWrite={false} color="#492409" opacity={0.47}>
                    <canvasTexture attach="map" args={[shadow]} />
                </meshBasicMaterial>
            </mesh>
            <mesh geometry={geometry}>
                <meshBasicMaterial vertexColors toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, rim * 0.24]}>
                <planeGeometry args={[width - rim, height - rim]} />
                <meshBasicMaterial color={vent ? '#452e1c' : '#fff5e3'} toneMapped={false} />
            </mesh>
        </>
    );
}

export function ClinicVent({ width = 0.84, height = 0.4 }) {
    return <Mount width={width} height={height} rim={Math.min(width, height) * 0.092} vent />;
}

// The source GIF has 16 frames of 309 × 307 pixels, each lasting 230 ms.
// Copy a single lossless tile before rendering so mipmaps never mix adjacent frames.
function maskAnimation(sheet) {
    const w = sheet.width / 4, h = sheet.height / 4;
    const canvas = canvasOfSize(w, h);
    const ctx = canvas.getContext('2d');
    let previous = -1;
    function update(_renderer, _scene, _camera, _geometry, material) {
        const frame = Math.floor(performance.now() / 230) % 16;
        if (previous === frame) return;
        ctx.drawImage(sheet, frame % 4 * w, Math.floor(frame / 4) * h, w, h, 0, 0, w, h);
        previous = frame;
        material.map.needsUpdate = true;
    }
    return { canvas, update };
}

function Print({ width, height, canvas, update }) {
    return (
        <mesh onBeforeRender={update}>
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial toneMapped={false}>
                <canvasTexture attach="map" args={[canvas]} colorSpace={THREE.SRGBColorSpace} anisotropy={8} />
            </meshBasicMaterial>
        </mesh>
    );
}

export function MaskPortrait({ width = 1.42, height = 1.42 }) {
    const image = useLoader(THREE.ImageLoader, MASK_SHEET);
    const animation = useMemo(() => maskAnimation(image), [image]);
    const rim = Math.min(width, height) * 0.046;
    const ratio = image.width / image.height;
    const h = Math.min(height - rim * 3.4, (width - rim * 3.4) / ratio);
    return (
        <group>
            <Mount width={width} height={height} rim={rim} />
            <group position={[0, 0, rim * 0.31]}>
                <Print width={h * ratio} height={h} {...animation} />
            </group>
        </group>
    );
}

// Retain the full bleed image behind a shaded caption, keeping the water and face clear.
function photoPrint(image, ratio, facials) {
    const canvas = canvasOfSize(1024, Math.round(1024 / ratio));
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d');
    const scale = Math.max(width / image.width, height / image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) * (facials ? 0.15 : 0.5), w, h);
    if (!facials) return canvas;

    const shade = ctx.createLinearGradient(0, height * 0.57, 0, height);
    shade.addColorStop(0, 'rgba(58, 31, 13, 0)');
    shade.addColorStop(0.67, 'rgba(58, 31, 13, 0.83)');
    shade.addColorStop(1, '#321d12');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fffaed';
    ctx.font = '94px Georgia, "Times New Roman", serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('Dermaloca Facials', 54, height * 0.87, 780);

    ctx.translate(914, height * 0.87);
    ctx.strokeStyle = '#ffe4ac';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 49, 0, Math.PI * 2);
    ctx.moveTo(-23, 0);
    ctx.lineTo(23, 0);
    ctx.moveTo(3, -20);
    ctx.lineTo(23, 0);
    ctx.lineTo(3, 20);
    ctx.stroke();
    return canvas;
}

export function PhotoPortrait({ width = 2.06, height = 1.42, src, facials = false }) {
    const image = useLoader(THREE.ImageLoader, src);
    const rim = Math.min(width, height) * 0.046;
    const w = width - rim * 3.4, h = height - rim * 3.4;
    const canvas = useMemo(() => photoPrint(image, w / h, facials), [image, w, h, facials]);
    return (
        <group>
            <Mount width={width} height={height} rim={rim} />
            <group position={[0, 0, rim * 0.31]}>
                <Print width={w} height={h} canvas={canvas} />
            </group>
        </group>
    );
}

export function FacialsPortrait({ width = 2.06, height = 1.42, onClick }) {
    const [hovered, setHovered] = useState(false);
    useCursor(hovered);
    return (
        <group scale={hovered ? 1.015 : 1}>
            <PhotoPortrait width={width} height={height} src={FACIAL_PHOTO} facials />
            <mesh
                visible={false}
                position={[0, 0, Math.min(width, height) * 0.046]}
                onPointerOver={(event) => {
                    event.stopPropagation();
                    setHovered(true);
                }}
                onPointerOut={() => setHovered(false)}
                onClick={(event) => {
                    event.stopPropagation();
                    setHovered(false);
                    onClick?.(event);
                }}
            >
                <planeGeometry args={[width, height]} />
            </mesh>
        </group>
    );
}
