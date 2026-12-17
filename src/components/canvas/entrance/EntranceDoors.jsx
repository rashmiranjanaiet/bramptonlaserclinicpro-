import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { MathUtils, Object3D } from 'three';
import gsap from 'gsap';
import { useScene } from '../../../context/SceneContext';
import { prepareRoom } from '../rooms/roomModules';
import { useAudio } from '../../../context/AudioManager';
import { useAchievements } from '../../../context/AchievementsContext';
import { preload } from 'react-dom';
import { entrancePhoto } from '../../../config/media';
import { clinicScenes, ENTRY_Z } from '../../../config/clinicTour';
import { UNIT, DISTANCE, origin, buildEntrance } from './clinicFacade';
import { entranceLighting } from './entranceLighting';

const NEUTRAL_HEIGHT = DISTANCE * 2 * Math.tan(Math.PI/6);

function setZoom(camera, zoom) {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
}

function Door({ hinge, left, part, pane, material, glass }) {
    const sign = left ? 1 : -1;
    const width = left ? 289 : 288;
    // Brass edging and the pull bars travel with the glass around each hinge.
    return <group ref={hinge} position={part.position}>
        <mesh geometry={part.geometry} material={material} />
        <mesh geometry={pane.geometry} material={glass} renderOrder={10} />
        <group position={[sign*(width-24),-18,12]}>
            <mesh>
                <capsuleGeometry args={[5,135,6,16]} />
                <meshStandardMaterial color="#ffba53" metalness={.18} roughness={.38} />
            </mesh>
            <mesh position={[-1.8,0,4.7]}>
                <capsuleGeometry args={[.85,135,3,8]} />
                <meshBasicMaterial color="#ffefac" />
            </mesh>
            {[-57,57].map(y => <mesh position={[0,y,-6]} rotation={[Math.PI/2,0,0]} key={y}>
                <cylinderGeometry args={[5,5,16,16]} />
                <meshBasicMaterial color="#c28a42" />
            </mesh>)}
        </group>
    </group>;
}

function Petals({ motion }) {
    const mesh = useRef();
    const dummy = useMemo(() => new Object3D(), []);
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        mesh.current.visible = motion.current;
        if (!motion.current) return;
        for (let i = 0; i < mesh.current.count; i++) {
            const time = clock.elapsedTime;
            const f = (time / (9+i%5) + i*.618034) % 1;
            const angle = time*1.7 + i*7;
            const x = 39 + i*137%411 + 99*f + Math.sin(angle*.65)*25;
            const y = 160 + (i%3)*62 + f*630;
            const r = Math.min(1,f*9,(1-f)*8)*(2.2+i%3);
            dummy.position.set(...origin(x,y,170+55*Math.sin(i*21)));
            dummy.rotation.set(angle*.91,angle*.57,angle);
            dummy.scale.set(r,r*.54,r*.21);
            dummy.updateMatrix();
            mesh.current.setMatrixAt(i,dummy.matrix);
        }
        mesh.current.instanceMatrix.needsUpdate = true;
    });
    return <instancedMesh ref={mesh} args={[null,null,11]} frustumCulled={false}>
        <sphereGeometry args={[1,7,5]} /><meshBasicMaterial color="#ffbcc4" />
    </instancedMesh>;
}

export default function EntranceDoors({ position, onComplete, ready }) {
    const { camera, size } = useThree();
    const { play } = useAudio();
    const { initialRoom, beginEntrance } = useScene();
    const { unlockAchievement } = useAchievements();
    const photo = useTexture(entrancePhoto);
    const parts = useMemo(() => buildEntrance(), []);
    const material = useMemo(() => entranceLighting(photo), [photo]);
    const glass = useMemo(() => entranceLighting(photo, material.uniforms), [photo, material]);
    const left = useRef(), right = useRef(), crown = useRef(), spray = useRef(), lantern = useRef();
    const motion = useRef(true);
    const flight = useRef(null);
    const hovered = useRef(false);
    const pointer = useRef(0);
    const ratio = size.width / size.height;
    const height = Math.max(970, Math.min(1002,1830/ratio), 785/ratio);
    const stretch = MathUtils.clamp(ratio*height/1532, Math.min(.99,ratio*height/1060), 1.21);
    const lanternOffset = Math.max(0, 573 - ratio*height/(2*stretch));

    useLayoutEffect(() => {
        if (flight.current) return;
        setZoom(camera, NEUTRAL_HEIGHT / height);
    }, [camera,height]);

    useEffect(() => {
        const preference = matchMedia('(prefers-reduced-motion: reduce)');
        const setMotion = () => { motion.current = !preference.matches; };
        setMotion();
        preference.addEventListener('change', setMotion);
        return () => {
            preference.removeEventListener('change', setMotion);
            flight.current?.kill();
            document.body.style.cursor = '';
            setZoom(camera, 1);
        };
    }, [camera]);

    useEffect(() => () => {
        for (const part of Object.values(parts)) part.geometry.dispose();
        material.dispose();
        glass.dispose();
    }, [material,glass,parts]);

    const enter = useCallback(event => {
        if (event?.stopPropagation) event.stopPropagation();
        if (!ready || flight.current) return;
        beginEntrance();
        if (initialRoom) prepareRoom(initialRoom);
        // Fetch the first slides during the walk through the front door.
        preload('/clinic-icon.png', { as: 'image' });
        preload('/images/clinic/pose-0.webp', { as: 'image' });
        preload('/images/clinic/pose-1.webp', { as: 'image' });
        preload('/images/clinic/' + clinicScenes[1].photo + '.webp', { as: 'image' });
        document.body.style.cursor = '';
        hovered.current = false;
        unlockAchievement('corridor_enter');
        play('otwarciedrzwi', { volume: .45 });
        const timeline = gsap.timeline({ onComplete });
        flight.current = timeline;
        timeline.to(left.current.rotation, {y: -Math.PI*.55, duration:.9, ease:'power2.out'}, .1)
            .to(right.current.rotation, {y: Math.PI*.55, duration:.9, ease:'power2.out'}, .1)
            .to(camera.rotation, {y:0, duration:.8, ease:'power2.inOut'}, .3)
            .to(camera.position, {z: ENTRY_Z, y:.2, x:0, duration:1.8, ease:'power2.inOut'}, .3)
            .to(camera, {zoom:1, duration:1.3, ease:'power2.inOut', onUpdate:() => camera.updateProjectionMatrix()}, .3);
    }, [camera,onComplete,ready,unlockAchievement,play,initialRoom,beginEntrance]);

    useEffect(() => {
        const key = e => {
            if (e.key === 'Enter' && !e.repeat && e.target === document.body) enter(e);
        };
        window.addEventListener('keydown',key);
        return () => window.removeEventListener('keydown',key);
    }, [enter]);

    useFrame(({ clock, pointer: cursor }, dt) => {
        const time = motion.current ? clock.elapsedTime : 0;
        const wind = Math.sin(time*.7) + .45*Math.sin(time*1.21);
        crown.current.rotation.z = wind*.008;
        spray.current.rotation.z = Math.sin(time*.76)*.012;
        lantern.current.rotation.z = Math.sin(time*.92)*.024;
        const uniforms = crown.current.material.uniforms;
        uniforms.clock.value = time;
        uniforms.hover.value = MathUtils.damp(uniforms.hover.value,hovered.current ? 1 : 0,7,dt);
        if (flight.current) return;
        pointer.current = MathUtils.damp(pointer.current,motion.current ? cursor.x : 0,4,dt);
        uniforms.view.value = pointer.current;
        camera.position.setX(pointer.current*.055);
        camera.lookAt(0,.2,position[2]);
        const hint = motion.current ? uniforms.hover.value*.08 : 0;
        left.current.rotation.y = -hint;
        right.current.rotation.y = hint;
    });

    function highlight(event, value) {
        event.stopPropagation();
        if (flight.current || event.pointerType === 'touch') return;
        hovered.current = value;
        document.body.style.cursor = value ? 'pointer' : '';
    }

    return <group position={[position[0],.2,position[2]]} scale={[UNIT*stretch,UNIT,UNIT]}>
        <mesh {...parts.wall} material={material} />
        <mesh {...parts.path} material={material} />
        <mesh {...parts.garden} material={material} />
        <mesh {...parts.trunk} material={material} />
        <mesh {...parts.crown} ref={crown} material={material} />
        <mesh {...parts.spray} ref={spray} material={material} />
        <group position={[lanternOffset,0,0]}>
            <mesh {...parts.lantern} ref={lantern} material={material} />
        </group>
        <Petals motion={motion} />
        <group>
            <hemisphereLight intensity={1.1} color="#fff3cc" groundColor="#d69455" />
            <directionalLight position={[-320,340,500]} intensity={2.2} color="#ffdda0" />
            <Door hinge={left} left part={parts.left} pane={parts.leftPane} material={material} glass={glass} />
            <Door hinge={right} part={parts.right} pane={parts.rightPane} material={material} glass={glass} />
        </group>
        {/* A single hit surface keeps both halves usable while they tilt. */}
        <mesh position={[0,-47,34]} onClick={enter} onPointerOver={e => highlight(e,true)} onPointerOut={e => highlight(e,false)}>
            <planeGeometry args={[563,477]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
    </group>;
}
