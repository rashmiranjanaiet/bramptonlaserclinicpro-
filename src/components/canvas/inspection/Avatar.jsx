import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { AnimationMixer, CanvasTexture, MathUtils, Quaternion, Vector3 } from 'three';

const { sin, cos, sqrt } = Math;
const { clamp, smoothstep } = MathUtils;
const v = (x, y, z) => new Vector3(x, y, z);

function contactMap() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const ink = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    ink.addColorStop(0, '#49290b');
    ink.addColorStop(.48, '#522a0e88');
    ink.addColorStop(1, '#632e0a00');
    context.fillStyle = ink;
    context.fillRect(0, 0, 128, 128);
    return new CanvasTexture(canvas);
}

// Neither illustrated rig contains a jaw joint. Add a small, local chin
// displacement on the face mesh only, leaving the source GLB untouched.
function addJaw(mesh) {
    const geometry = mesh.geometry.clone();
    const position = geometry.attributes.position;
    const shape = position.clone();
    for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        const weight = (1 - smoothstep(Math.abs(x), .016, .058)) * smoothstep(z, .055, .101)
            * smoothstep(y, 1.494, 1.549) * (1 - smoothstep(y, 1.58, 1.606));
        shape.setY(i, y - weight * .009);
    }
    geometry.morphAttributes.position = [shape];
    mesh.geometry = geometry;
    mesh.updateMorphTargets();
}

function rig(model) {
    const root = clone(model.scene);
    const bones = {};
    const materials = new Map();
    let face;
    root.traverse(child => {
        if (child.isBone) bones[child.name] = child;
        if (child.isSkinnedMesh) {
            child.frustumCulled = false;
            const original = child.material;
            if (!materials.has(original)) {
                const material = original.clone();
                material.transparent = true;
                materials.set(original, material);
            }
            child.material = materials.get(original);
            if (child.material.name === 'Art') face = child;
        }
    });
    if (face) addJaw(face);
    const mixer = new AnimationMixer(root);
    const action = name => mixer.clipAction(model.animations.find(clip => clip.name === name)).play();
    const restore = Object.values(bones).map(bone => [bone, bone.quaternion.clone()]);
    return { root, mixer, bones, face, restore, materials, idle: action('Idle'), step: action('Walk') };
}

// Solve the upper arm and forearm against a wrist target. A pole below and
// outside the shoulder keeps the elbow on the natural side of the body.
function poseArm({ root, bones }, side, target, fingers, strength, curl = .36) {
    if (!strength) return;
    const prefix = side < 0 ? 'Right' : 'Left';
    const arm = bones[prefix + 'Arm'], fore = bones[prefix + 'ForeArm'], hand = bones[prefix + 'Hand'];
    const shoulder = root.worldToLocal(arm.getWorldPosition(new Vector3()));
    const ray = target.clone().sub(shoulder);
    const a = fore.position.length(), b = hand.position.length();
    const length = clamp(ray.length(), Math.abs(a - b) + .001, a + b - .001);
    ray.normalize();
    const along = (a * a - b * b + length * length) / (2 * length);
    const pole = v(side * .36, -1, -.28);
    pole.addScaledVector(ray, -pole.dot(ray)).normalize();
    const upper = ray.clone().multiplyScalar(along).addScaledVector(pole, sqrt(Math.max(0, a * a - along * along)));
    const lower = ray.multiplyScalar(length).sub(upper);
    const axis = v(side, 0, 0);
    const orient = (joint, direction) => {
        const world = root.getWorldQuaternion(new Quaternion())
            .multiply(new Quaternion().setFromUnitVectors(axis, direction.normalize()));
        const local = joint.parent.getWorldQuaternion(new Quaternion()).invert().multiply(world);
        joint.quaternion.slerp(local, strength);
    };
    orient(arm, upper);
    orient(fore, lower);
    orient(hand, fingers);
    for (const digit of ['Index', 'Middle', 'Ring', 'Little']) {
        for (let i = 1; i <= 3; i++) {
            const joint = bones[prefix + digit + i];
            const bend = digit === 'Index' ? curl * .55 : curl;
            joint.rotateZ(-side * strength * bend);
        }
    }
}

function pose(rig, p, time, talk) {
    const { root, bones, mixer, idle, step, restore, face } = rig;
    root.position.copy(p.pos);
    root.rotation.y = p.yaw;
    // Undo last frame's additive gestures even on constant clip tracks.
    for (const [bone, original] of restore) bone.quaternion.copy(original);
    idle.time = time % idle.getClip().duration;
    step.time = (p.stride / 1.19 % 1) * step.getClip().duration;
    idle.setEffectiveWeight(1 - p.walk);
    step.setEffectiveWeight(p.walk);
    mixer.update(0);
    for (const [bone, original] of restore) original.copy(bone.quaternion);
    const beat = sin(time * 5.35) * .6 + sin(time * 3.64) * .4;
    const thought = p.think || 0;
    bones.Spine.rotateX(.055 * thought + .13 * (p.reach || 0));
    bones.Chest.rotateY((p.glance || 0) * .25 + talk * .066 * beat);
    bones.Neck.rotateX((p.pitch || 0) * .44);
    bones.Head.rotateY((p.glance || 0) * .75 + talk * .06 * beat);
    bones.Head.rotateX((p.pitch || 0) * .56 + talk * .046 * sin(time * 7) + (p.nod || 0) * .22 * sin(time * 7.7));
    bones.Head.rotateZ(thought * .11 + talk * .048 * cos(time * 3.5));
    for (const eye of [bones.LeftEye, bones.RightEye]) eye.rotateY((p.glance || 0) * .27);
    if (face) face.morphTargetInfluences[0] = talk * (.5 + .32 * sin(time * 24) + .18 * sin(time * 35));
    if (p.grip) {
        const wrist = root.worldToLocal(p.grip.clone());
        wrist.z -= .084;
        poseArm(rig, p.side, wrist, v(-p.side * .15, -.07, 1), p.reach, .58);
    } else if (thought) {
        poseArm(rig, -1, v(-.047, 1.438, .17), v(.34, .84, -.47), thought, .36);
        poseArm(rig, 1, v(-.032, 1.137, .224), v(-.8, .28, -.29), thought * .98);
    } else if (p.point) {
        poseArm(rig, p.side, v(p.side * .34, 1.62 + beat * .045, .35), v(p.side * .23, .72, .42), p.point, .14);
    } else if (talk) {
        poseArm(rig, -1, v(-.29 + beat * .07, 1.17 + .091 * beat, .32), v(.27, .32 + beat * .28, .9), talk, .19);
    }
}

export default function Avatar({ model, visit, role }) {
    const actor = useRef();
    const shadow = useRef();
    const avatar = useMemo(() => rig(model), [model]);
    const map = useMemo(() => contactMap(), []);
    useEffect(() => () => {
        avatar.face?.geometry.dispose();
        avatar.materials.forEach(material => material.dispose());
        map.dispose();
    }, [avatar, map]);

    useFrame(({ camera }) => {
        const { frame, elapsed } = visit;
        if (!frame) return;
        // Let a visitor walk past the actors without the view filling with a mesh.
        const pos = frame[role].pos;
        const distance = Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z);
        const opacity = frame.visibility * smoothstep(distance, 1.55, 3.1);
        actor.current.visible = opacity > .001 && camera.position.z > pos.z - .4 && distance < 50;
        if (!actor.current.visible) return;
        avatar.materials.forEach(material => { material.opacity = opacity; });
        shadow.current.opacity = .43 * opacity;
        const talk = frame.cue?.[2] === role ? Math.min(smoothstep(frame.time, frame.cue[0], frame.cue[0] + .38),
            1 - smoothstep(frame.time, frame.cue[1] - .35, frame.cue[1])) : 0;
        pose(avatar, frame[role], elapsed + (role === 'teacher' ? 0 : 1.35), talk);
    });
    return (
        <primitive ref={actor} object={avatar.root} dispose={null}>
            <mesh position={[0, .009, -.04]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.27, .81]} />
                <meshBasicMaterial ref={shadow} map={map} transparent opacity={.43} depthWrite={false} toneMapped={false} />
            </mesh>
        </primitive>
    );
}
