import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The corridor is lit by its textures. Bake the cove lighting into the solids
// here too, and share one mesh per piece across all copies of the corridor.
const tau = Math.PI * 2;
const brass = '#e9b365';
const stone = '#f8e2c9';
const cream = '#fff1d8';

function studio() {
    const parts = [];
    function add(geometry, color, finish) {
        const { position, normal } = geometry.attributes;
        const colors = new Float32Array(position.count * 3);
        const base = new THREE.Color(color);
        const tint = new THREE.Color();
        const n = new THREE.Vector3(), p = new THREE.Vector3();
        for (let i = 0; i < position.count; i++) {
            n.fromBufferAttribute(normal, i);
            p.fromBufferAttribute(position, i);
            const light = .67 + .35 * n.y + .14 * n.z - .21 * n.x;
            tint.copy(base).multiplyScalar(light);
            if (color === brass) {
                const line = Math.cos(5 * Math.atan2(n.x, n.z) + 2);
                tint.multiplyScalar(.88 + .33 * line)
                    .addScalar(.52 * Math.pow(Math.max(0, line), 12));
            }
            finish?.(tint, p, n, i);
            tint.toArray(colors, i * 3);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.deleteAttribute('uv');
        geometry.deleteAttribute('normal');
        parts.push(geometry.index ? geometry.toNonIndexed() : geometry);
    }
    function box(x, y, z, w, h, d, radius, color, angle = 0) {
        add(new RoundedBoxGeometry(w, h, d, 2, radius).rotateY(angle).translate(x, y, z), color);
    }
    function turned(x, z, profile, color, finish, sides = 64) {
        const contour = profile.map(([r, y]) => new THREE.Vector2(r, y));
        add(new THREE.LatheGeometry(contour, sides).translate(x, 0, z), color, finish);
    }
    function band(x, z, y, r, h, color = brass) {
        turned(x, z, [[0,y],[r,y],[r,y+h],[0,y+h]], color);
    }
    function slab(width, depth, radius, bottom, thickness, color) {
        const w = width / 2, d = depth / 2;
        const edge = new THREE.Shape();
        for (let j = 0; j < 4; j++) {
            edge.absarc((j === 0 || j === 1 ? 1 : -1) * (w - radius),
                (j === 0 || j === 3 ? -1 : 1) * (d - radius), radius, (j - 1) * Math.PI / 2, j * Math.PI / 2);
        }
        const bevel = Math.min(.012, thickness / 3);
        const g = new THREE.ExtrudeGeometry(edge, {
            depth: thickness - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3,
        }).rotateX(-Math.PI / 2).translate(0, bottom + bevel, 0);
        add(g, color, (t, p, n) => {
            if (color === stone) {
                t.multiplyScalar(.96 + .035 * Math.sin(p.x * 15 + 8 * p.z));
                if (n.y > .1 && n.y < .95) t.addScalar(.19);
            }
        });
    }
    return { add, box, turned, band, slab, merge: () => mergeGeometries(parts) };
}

// Fold each leaf along its midrib and arch it out from the centre of the pot.
function foliage({ add, turned, band }, x, y) {
    turned(x, 0, [[.106, y], [.14, y+.04], [.166, y+.13], [.153, y+.228], [.135, y+.26]], cream,
        (t, p, n) => {
            const a = 12 * Math.atan2(n.x, n.z);
            t.multiplyScalar(.89 + .11 * Math.cos(a + (p.y-y)*34));
        });
    band(x, 0, y, .11, .018);
    band(x, 0, y+.246, .142, .028);
    band(x, 0, y+.274, .13, .003, '#574122');
    for (let j = 0; j < 25; j++) {
        const angle = j * 2.4;
        const leaf = new THREE.PlaneGeometry(1, 1, 4, 14);
        const { position, uv } = leaf.attributes;
        const height = .16 + .012 * j + .065 * Math.sin(3 * j);
        const reach = .391 - j * .009;
        for (let i = 0; i < position.count; i++) {
            const u = uv.getX(i) * 2 - 1, v = uv.getY(i);
            const width = .067 * Math.sin(Math.PI * v) ** 1.25;
            const lift = height * Math.sin(v * 2.36) + width * Math.abs(u) * .32;
            position.setXYZ(i, width * u, lift, .036 + reach * v ** 1.48);
        }
        leaf.rotateY(angle).translate(x, y+.252, 0);
        leaf.computeVertexNormals();
        add(leaf, ['#879735', '#5c731c', '#a5bb44', '#69882b'][j % 4], (t, p, n, i) => {
            t.multiplyScalar(.38 + uv.getY(i) * .94 + j / 56);
            if (uv.getX(i) === .5) t.addScalar(.032);
        });
    }
}

function makeConsole() {
    const model = studio();
    const { slab, band, turned, box } = model;
    for (const x of [-.786, .786]) {
        band(x, 0, .002, .281, .046);
        // Vary the radius around the actual columns for a scalloped silhouette.
        const profile = [[.27,.044],[.27,.075],[.27,.72],[.27,.875],[.27,.916]];
        const sides = 40 * 6;
        const g = new THREE.LatheGeometry(profile.map(([r,h]) => new THREE.Vector2(r,h)), sides);
        const { position } = g.attributes;
        for (let i = 0; i < position.count; i++) {
            const radius = 1 + .036 * Math.cos(tau * Math.floor(i / profile.length) / 6);
            position.setX(i, x + radius * position.getX(i));
            position.setZ(i, radius * position.getZ(i));
        }
        g.computeVertexNormals();
        model.add(g, '#dfb078', (c, p, n, i) => {
            const flute = tau * Math.floor(i / profile.length) / 6;
            c.multiplyScalar(.88 + .23 * Math.cos(flute) + .16 * Math.sin(flute) + .14 * p.y);
            const light = Math.exp((p.y - .916) * 16);
            c.r += .85 * light;
            c.g += .45 * light;
            c.b += .14 * light;
        });
        turned(x, 0, [[.27,.916],[.28,.918],[.28,.94]], cream, c => c.set('#fff5b4'));
        band(x, 0, .94, .28, .019);
    }
    slab(2.34, .69, .29, .958, .029, brass);
    slab(2.36, .71, .3, .987, .065, stone);
    foliage(model, -.49, 1.052);

    for (let i = 0; i < 2; i++) {
        const w = .48 - i * .06, d = .318 - i * .018, angle = i ? -.115 : .03;
        const y = 1.052 + i * .055;
        const cover = i ? '#b6793b' : '#976649';
        box(.46,y+.028,0, w-.006,.049,d-.012,.003,cream,angle);
        for (const dy of [.004,.051]) box(.46,y+dy,0,w,.008,d,.003,cover,angle);
    }
    band(.46, 0, 1.162, .092, .025);
    band(.46, 0, 1.388, .091, .014);
    return model.merge();
}

function makeCabinet() {
    const model = studio();
    const { box, slab, add } = model;
    slab(.83, .45, .1, .003, .065, brass);
    slab(.9, .52, .09, .068, .89, '#b57b59');
    for (let j = 0; j < 3; j++) {
        const y = .218 + j * .291;
        box(0,y,.266, .752,.277,.043,.016,'#e2b18b');
        box(0,y,.294, .182,.018,.038,.009,brass);
    }
    for (const side of [-1, 1]) {
        for (let i = -7; i <= 7; i++) {
            const rod = new THREE.CylinderGeometry(.013,.013,.88,9);
            add(rod.translate(.455 * side, .514, i * .026), '#d79f76');
        }
    }
    slab(.94, .56, .108, .958,.023,brass);
    slab(.96, .58, .12, .981,.054,stone);
    // Freestanding gilded frame with a small clinic portrait.
    box(0,1.055,0, .31,.039,.16,.012,brass);
    box(0,1.253,0, .282,.364,.026,.012,brass);
    box(0,1.253,.014, .262,.344,.006,.003,cream);
    return model.merge();
}

const consoleMesh = makeConsole();
const cabinetMesh = makeCabinet();

function Solid({ geometry }) {
    return <mesh geometry={geometry}>
        <meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} />
    </mesh>;
}

// Soft light pools and contact shadows stay on the surfaces they illuminate.
function Pool({ position, size, wall = false, glow = false, opacity }) {
    return <mesh position={position} rotation-x={wall ? 0 : -Math.PI / 2}>
        <planeGeometry args={size} />
        <shaderMaterial transparent depthWrite={false}
            blending={glow ? THREE.AdditiveBlending : THREE.NormalBlending}
            uniforms={{ strength: { value: opacity }, tint: { value: new THREE.Color(glow ? '#ffb24a' : '#69331d') } }}
            vertexShader="varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
            fragmentShader={`varying vec2 v;
                uniform vec3 tint;
                uniform float strength;
                void main() {
                    gl_FragColor=vec4(tint, strength*pow(max(0.,1.-dot(v,v)),3.));
                    #include <colorspace_fragment>
                }`} />
    </mesh>;
}

function Lamp() {
    return <mesh position={[.46,1.287,0]}>
        <cylinderGeometry args={[.088,.088,.207,48]} />
        <shaderMaterial
            vertexShader="varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
            fragmentShader={`varying vec2 v;
                void main(){
                    vec2 grid = v*vec2(24.,9.);
                    grid.x += .5 * mod(floor(grid.y),2.);
                    float cut = 1.-smoothstep(.2,.38,length(fract(grid)-.5));
                    float heat = 1.-smoothstep(0.,.55,abs(v.y-.52));
                    gl_FragColor = vec4(mix(vec3(.66,.34,.10),vec3(1.,.74,.28),heat)+
                        vec3(1.,.82,.56) * (cut+.34*heat*heat),1.);
                }`} />
    </mesh>;
}

export function ConsoleTable({ position }) {
    return <group position={position} rotation-y={Math.PI / 2}>
        <Solid geometry={consoleMesh} />
        <Lamp />
        <Pool position={[0,.58,-.386]} size={[3.75,1.55]} wall glow opacity={.54} />
        <Pool position={[.46,1.3,-.387]} size={[1.15,.98]} wall glow opacity={.4} />
        {[-.786,.786].map(x => <group key={x} position-x={x}>
            <Pool position={[0,.006,0]} size={[1.31,1.27]} opacity={.95} />
            <Pool position={[0,.003,.46]} size={[1.02,1.55]} glow opacity={.18} />
            <Pool position={[0,.921,.294]} size={[1.1,.25]} wall glow opacity={.46} />
        </group>)}
        <Pool position={[-.49,1.055,0]} size={[.82,.59]} opacity={.88} />
        <Pool position={[.46,1.055,0]} size={[.96,.73]} opacity={.75} />
        <Pool position={[.46,1.057,0]} size={[1.31,.78]} glow opacity={.34} />
    </group>;
}

export function SpaCabinet({ position }) {
    const photo = useTexture('/treatments/web/09.webp');
    return <group position={position} rotation-y={-Math.PI / 2}>
        <Solid geometry={cabinetMesh} />
        <mesh position={[0,1.253,.018]}>
            <planeGeometry args={[.236,.285]} />
            <meshBasicMaterial map={photo} toneMapped={false} />
        </mesh>
        <Pool position={[0,.004,0]} size={[1.86,1.26]} opacity={.94} />
        <Pool position={[0,1.037,0]} size={[.73,.41]} opacity={.65} />
        <Pool position={[0,.94,-.31]} size={[1.68,1.45]} wall glow opacity={.29} />
    </group>;
}
