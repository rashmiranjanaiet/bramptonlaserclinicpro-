import { Suspense } from 'react';
import { useScene } from '../../../context/SceneContext';

// Load distant artwork, closed rooms and their sounds while the front doors
// open. Each group can finish independently without hiding the WebGL scene.
export default function CorridorDetail({ children }) {
    const { entranceStarted } = useScene();
    return entranceStarted ? <Suspense fallback={null}>{children}</Suspense> : null;
}
