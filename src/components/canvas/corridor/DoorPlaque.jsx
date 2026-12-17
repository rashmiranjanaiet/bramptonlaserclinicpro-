import { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const WIDTH = 1.6;
const HEIGHT = 0.55;

// Like the rest of the corridor, the plaques need to work without scene lights.
// Project the artwork across the bevel and shade its edges from above.
function makePlaque() {
    const box = new RoundedBoxGeometry(WIDTH, HEIGHT, 0.076, 4, 0.032);
    const { position, normal, uv } = box.attributes;
    const colors = [];
    for (let i = 0; i < position.count; i++) {
        uv.setXY(i, 0.5 + position.getX(i) / WIDTH, 0.5 + position.getY(i) / HEIGHT);
        const light = 0.48 + 0.52 * normal.getZ(i) + 0.41 * normal.getY(i);
        colors.push(light, light, light);
    }
    box.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return box;
}

function paint(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function inscription(title) {
    return paint(1024, 352, (ctx, w, h) => {
        const gold = ctx.createLinearGradient(0, h, w, 0);
        ['#986637', '#f9d39c', '#fff3d7', '#aa7944', '#ebbb82', '#fff1c7', '#ac7741']
            .forEach((color, i) => gold.addColorStop(i / 6, color));
        ctx.fillStyle = gold;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y++) {
            ctx.fillStyle = y % 3 ? 'rgba(255,255,255,.09)' : 'rgba(74,33,8,.12)';
            ctx.fillRect(0, y, w, 1);
        }

        const plaster = ctx.createLinearGradient(0, 0, 0, h);
        plaster.addColorStop(0, '#e8c9a0');
        plaster.addColorStop(0.21, '#fffbef');
        plaster.addColorStop(1, '#f4dfc5');
        ctx.fillStyle = plaster;
        ctx.fillRect(22, 22, w - 44, h - 44);
        ctx.strokeStyle = '#875426';
        ctx.lineWidth = 3;
        ctx.strokeRect(22, 22, w - 44, h - 44);
        ctx.strokeStyle = gold;
        ctx.lineWidth = 4;
        ctx.strokeRect(35, 35, w - 70, h - 70);

        // Keep long titles on one line, with optical centering across serif fonts.
        ctx.font = 'bold 170px Georgia, "Times New Roman", serif';
        const size = Math.min(170, 170 * (w - 140) / ctx.measureText(title).width);
        ctx.font = `bold ${size}px Georgia, "Times New Roman", serif`;
        const { actualBoundingBoxAscent, actualBoundingBoxDescent } = ctx.measureText(title);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#41271f';
        ctx.shadowColor = '#fff';
        ctx.shadowOffsetY = 2;
        ctx.fillText(title, w / 2, (h + actualBoundingBoxAscent - actualBoundingBoxDescent) / 2);
    });
}

// Reuse the same four inscriptions, geometry and halo on every repeating segment.
const plaque = makePlaque();
const titles = new Map();
const halo = paint(512, 256, ctx => {
    ctx.shadowColor = '#ffb34d';
    ctx.fillStyle = '#fff9dc';
    for (const blur of [43, 22, 10]) {
        ctx.shadowBlur = blur;
        ctx.fillRect(61, 61, 390, 134);
    }
});

export default function DoorPlaque({ title, position, onClick, onPointerEnter, onPointerLeave }) {
    const face = useMemo(() => {
        if (!titles.has(title)) titles.set(title, inscription(title));
        return titles.get(title);
    }, [title]);

    return (
        <group position={position}>
            <mesh geometry={plaque} onClick={onClick} onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
                <meshBasicMaterial map={face} vertexColors toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, -0.044]}>
                <planeGeometry args={[2.1, 1.05]} />
                <meshBasicMaterial map={halo} transparent depthWrite={false} toneMapped={false} />
            </mesh>
        </group>
    );
}
