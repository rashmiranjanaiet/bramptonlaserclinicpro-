import { useMemo } from 'react';
import * as THREE from 'three';

export default function VideoBackdrop({ texture, aspect }) {
    // A concave wall behind the moving tower. Map the clip by arc length,
    // centred on the view with equal scale for both axes at the centre.
    const geometry = useMemo(() => {
        const radius = 21;
        const halfArc = Math.max(1.02, Math.atan(aspect * 0.6) + 0.075);
        // Fit nearly the entire source height at the 60-degree room camera.
        // The screen recedes at the centre, so compensate at its edges.
        const halfHeight = Math.max(0.603, halfArc / (16 / 9));
        const wall = new THREE.PlaneGeometry(2, 2, 128, 16);
        const { position, uv } = wall.attributes;
        for (let i = 0; i < position.count; i++) {
            const angle = position.getX(i) * halfArc;
            const y = position.getY(i);
            position.setXYZ(
                i,
                radius * Math.sin(angle),
                y * radius * halfHeight * (0.88 * Math.cos(angle) + 0.12),
                -radius * Math.cos(angle),
            );
            uv.setX(i, 0.5 + angle / ((2 * halfHeight * 16) / 9));
        }
        return wall;
    }, [aspect]);
    return (
        <mesh geometry={geometry} position={[0, 2.45, -1.93]}>
            <meshBasicMaterial
                key={texture.uuid}
                map={texture}
                color="#b5accc"
                fog={false}
                toneMapped={false}
            />
        </mesh>
    );
}
