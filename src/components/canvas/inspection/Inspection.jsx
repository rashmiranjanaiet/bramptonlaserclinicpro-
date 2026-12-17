import { Component, useEffect, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useScene } from '../../../context/SceneContext';
import Avatar from './Avatar';
import { sampleInspection } from './route';

const models = ['/avatars/NavyAvatar.glb', '/avatars/AnimeAvatar.glb'];

export function Cast({ active, cameraOverride }) {
    const [navy, anime] = useGLTF(models, false);
    const { inspection } = useScene();
    const cast = useRef();

    useEffect(() => () => inspection.publish(null, inspection.elapsed), [inspection]);

    // Animate only the people and their door. The visitor always owns the
    // camera, scrolling, room navigation, audio and the transition to the site.
    useFrame(({ camera }, delta) => {
        const elapsed = inspection.elapsed + (document.hidden ? 0 : Math.min(delta, .15));
        const visible = active && !cameraOverride.current;
        const frame = visible ? sampleInspection(elapsed, camera.aspect) : null;
        inspection.publish(frame, elapsed);
        cast.current.visible = !!frame;
    }, -1);

    return <group ref={cast}>
        <hemisphereLight args={['#fff6e8', '#efcfad', 1.68]} />
        <directionalLight position={[3, 6, 4]} intensity={1.78} color="#fff7ec" />
        <directionalLight position={[-4, 3, -5]} intensity={1.54} color="#ffe7ca" />
        <Avatar model={navy} visit={inspection} role="teacher" />
        <Avatar model={anime} visit={inspection} role="guide" />
    </group>;
}

// A failed model download must leave the original clinic usable.
export default class Inspection extends Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() { return this.state.failed ? null : <Cast {...this.props} />; }
}
