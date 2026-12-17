import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = 2 * Math.PI;
const point = (x, y, z) => new THREE.Vector3(x, y, z);

// Bake highlights into the ceramic flutes, brass lip and soil. The corridor
// uses unlit materials so the tree does not need its own scene lights.
function makePlanter() {
    const profile = [
        [0.16, 0, '#855634'], [0.16, 0.025, '#f4ce8f'],
        [0.15, 0.03, '#b08453'], [0.19, 0.065, '#d6b99f'],
        [0.25, 0.23, '#fff0df'], [0.26, 0.41, '#fff8ed'],
        [0.225, 0.54, '#efd6bf'], [0.219, 0.555, '#a16837'],
        [0.22, 0.57, '#ffe8af'], [0.2, 0.57, '#ce9853'],
        [0.197, 0.54, '#7d5337'], [0, 0.54, '#422c23'],
    ];
    const pot = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96);
    const { position } = pot.attributes;
    const colors = [];
    for (let i = 0; i < position.count; i++) {
        const row = i % profile.length;
        const angle = Math.floor(i / profile.length) * TAU / 96;
        const flute = row > 2 && row < 7 ? Math.cos(angle * 24) : 0;
        position.setX(i, position.getX(i) * (1 + flute * 0.015));
        position.setZ(i, position.getZ(i) * (1 + flute * 0.015));
        const light = 0.74 + 0.24 * Math.cos(angle + 0.45) + flute * 0.075;
        new THREE.Color(profile[row][2]).multiplyScalar(light).toArray(colors, i * 3);
    }
    pot.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return pot;
}

// A cupped petal with a cleft tip and a deeper rose throat.
function makePetal() {
    const petal = new THREE.BufferGeometry();
    const points = [
        0, 0, 0, -0.52, 0.56, 0.17, -0.36, 1, 0.34,
        0, 0.88, 0.23, 0.36, 1, 0.34, 0.52, 0.56, 0.17, 0, 0.54, 0.04,
    ];
    const colors = ['#ffb46a', '#ffbace', '#fff6ef', '#ffdee7', '#fff6ef', '#ffb9cd', '#ec6289'];
    petal.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    petal.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap(c => new THREE.Color(c).toArray()), 3));
    petal.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]);
    return petal;
}

// Build one deterministic silhouette for all copies of the infinite hall.
function growTree() {
    let seed = 387;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const stems = [];
    const flowers = [];

    function branch(points, radius, steps) {
        const curve = points.length === 2
            ? new THREE.LineCurve3(...points)
            : new THREE.CatmullRomCurve3(points);
        const tube = new THREE.TubeGeometry(curve, steps, radius, 6);
        const { position, normal } = tube.attributes;
        const colors = [];
        for (let i = 0; i < position.count; i++) {
            const t = Math.floor(i / 7) / steps;
            const n = new THREE.Vector3().fromBufferAttribute(normal, i);
            const v = new THREE.Vector3().fromBufferAttribute(position, i).addScaledVector(n, -0.9 * t * radius);
            position.setXYZ(i, v.x, v.y, v.z);
            const light = 0.72 + n.y * 0.4 + n.z * 0.22 - n.x * 0.25;
            new THREE.Color('#825041').multiplyScalar(light).toArray(colors, i * 3);
        }
        tube.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        stems.push(tube);
        return curve;
    }

    const trunk = branch([
        point(0, 0.53, 0), point(-0.085, 0.92, 0.03), point(0.07, 1.39, -0.04),
        point(-0.055, 1.82, 0.04), point(-0.2, 2.19, 0.01), point(-0.12, 2.65, 0),
    ], 0.068, 22);

    // Fork the leader into irregular tiers, with shorter shoots near the crown.
    for (let i = 0; i < 12; i++) {
        const angle = i * 2.4;
        const start = trunk.getPoint(0.27 + i * 0.05);
        const reach = 0.7 - 0.034 * i;
        const end = point(Math.cos(angle) * reach, 1.62 + i * 0.092, Math.sin(angle) * reach * 0.76);
        const limb = branch([
            start, start.clone().lerp(end, 0.35).add(point(0.06, -0.08, 0.04)),
            start.clone().lerp(end, 0.74).add(point(-0.03, 0.04, -0.05)), end,
        ], 0.026 - i * 0.001, 9);

        for (let j = 0; j < 8; j++) {
            const fork = limb.getPoint(0.34 + 0.09 * j);
            const a = angle + j * 2.4;
            const tip = fork.clone().add(point(0.126 * Math.cos(a), random() * 0.2, 0.12 * Math.sin(a)));
            const twig = branch([fork, tip], 0.006, 2);
            for (let k = 0; k < 7; k++) {
                const flower = new THREE.Object3D();
                flower.position.copy(twig.getPoint(0.25 + k / 8));
                flower.position.add(point(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.086));
                flower.scale.setScalar(0.027 + random() * 0.028);
                flower.rotation.set(random() * 2.4 - 1.2, random() * 2.7 - 1.35, random() * TAU);
                flower.updateMatrix();
                const tint = new THREE.Color('#ed7397').lerp(new THREE.Color('#ffffff'), random());
                flowers.push({ matrix: flower.matrix, tint });
            }
        }
    }
    return { wood: mergeGeometries(stems), flowers };
}

const planter = makePlanter();
const petal = makePetal();
const blossom = mergeGeometries(Array.from({ length: 5 }, (_, i) => petal.clone().rotateZ(i * TAU / 5)));
const { wood, flowers } = growTree();

function fillCanopy(mesh) {
    flowers.forEach(({ matrix, tint }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
}

function makeFalloff() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
}

const falloff = makeFalloff();

function FallingPetals() {
    const petals = useRef();
    const transform = useMemo(() => new THREE.Object3D(), []);
    useFrame(({ clock }) => {
        const mesh = petals.current;
        const time = clock.elapsedTime;
        for (let i = 0; i < mesh.count; i++) {
            const t = (time * (0.11 + i * 0.003) + i * 0.618) % 1;
            const origin = flowers[(i * 113) % flowers.length].matrix.elements;
            transform.position.set(
                origin[12] + Math.sin(time * 1.6 + i) * 0.11,
                origin[13] * (1 - t) + 0.04,
                origin[14] + Math.cos(time + i) * 0.12,
            );
            transform.rotation.set(i + time * 1.9, time + i, 3 * Math.sin(time + i));
            transform.scale.setScalar(0.04 * Math.min(1, t * 8, (1 - t) * 8));
            transform.updateMatrix();
            mesh.setMatrixAt(i, transform.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh ref={petals} args={[petal, undefined, 14]}>
            <meshBasicMaterial vertexColors side={THREE.DoubleSide} toneMapped={false} />
        </instancedMesh>
    );
}

export default function CherryBlossomTree(props) {
    const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return (
        <group {...props}>
            <mesh geometry={planter}>
                <meshBasicMaterial vertexColors toneMapped={false} />
            </mesh>
            <mesh geometry={wood}>
                <meshBasicMaterial vertexColors toneMapped={false} />
            </mesh>
            <instancedMesh args={[blossom, undefined, flowers.length]} onUpdate={fillCanopy}>
                <meshBasicMaterial vertexColors side={THREE.DoubleSide} toneMapped={false} />
            </instancedMesh>
            <mesh position={[0, 2.08, -0.38]}>
                <planeGeometry args={[2.05, 2.1]} />
                <meshBasicMaterial map={falloff} color="#ffc291" transparent opacity={0.39}
                    blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.04, 0.87]} />
                <meshBasicMaterial map={falloff} color="#4a2414" transparent opacity={0.58}
                    depthWrite={false} toneMapped={false} />
            </mesh>
            {!still && <FallingPetals />}
        </group>
    );
}
