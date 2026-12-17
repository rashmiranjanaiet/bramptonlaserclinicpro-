import { useCallback, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';

export default function useLanternScroll(enabled, still) {
    const [first, setFirst] = useState(0);
    const cursor = useRef(0);
    const motion = useRef(null);
    const swiped = useRef(false);

    const move = useCallback(
        (direction) => {
            if (!enabled || motion.current) return;
            const next = cursor.current + direction;
            if (still) cursor.current = next;
            else motion.current = { next, direction, start: performance.now() };
            setFirst(next);
        },
        [enabled, still],
    );

    // Advance the cable before the lanterns read its position. The cursor
    // stays continuous across the last service, even when a frame is skipped.
    useFrame(() => {
        if (!motion.current) return;
        const { next, direction, start } = motion.current;
        const progress = MathUtils.smoothstep(performance.now() - start, 0, 380);
        cursor.current = next - direction * (1 - progress);
        if (progress === 1) motion.current = null;
    }, -2);

    useEffect(() => {
        if (!enabled) return;
        let start,
            distance = 0,
            last = -Infinity;
        const wheel = (event) => {
            if (event.ctrlKey || event.target.closest?.('dialog,[role="dialog"]')) return;
            const { deltaX, deltaY, deltaMode, timeStamp } = event;
            const delta = Math.abs(deltaY) > Math.abs(deltaX) ? deltaY : deltaX;
            // Accumulate precision trackpad deltas, ignoring momentum during a step.
            if (timeStamp - last > 160 || Math.sign(distance) !== Math.sign(delta)) distance = 0;
            last = timeStamp;
            if (motion.current) return;
            distance += delta * (deltaMode === 1 ? 16 : deltaMode === 2 ? innerHeight : 1);
            if (Math.abs(distance) >= 28) {
                move(Math.sign(distance));
                distance = 0;
            }
        };
        const down = (e) => {
            if (!e.isPrimary || e.button !== 0) return;
            swiped.current = false;
            start = e;
        };
        const up = (e) => {
            if (start?.pointerId !== e.pointerId) return;
            const dx = start.clientX - e.clientX,
                dy = start.clientY - e.clientY;
            start = null;
            const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
            swiped.current = Math.abs(delta) > 30;
            if (swiped.current) move(Math.sign(delta));
        };
        const key = (e) => {
            if (e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return;
            if (e.key === 'ArrowLeft') move(-1);
            if (e.key === 'ArrowRight') move(1);
        };
        window.addEventListener('wheel', wheel, { passive: true });
        window.addEventListener('pointerdown', down);
        window.addEventListener('pointerup', up);
        window.addEventListener('keydown', key);
        return () => {
            window.removeEventListener('wheel', wheel);
            window.removeEventListener('pointerdown', down);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('keydown', key);
        };
    }, [enabled, move]);

    const canClick = (event) => enabled && !motion.current && (!event.detail || !swiped.current);
    return { first, cursor, move, canClick };
}
