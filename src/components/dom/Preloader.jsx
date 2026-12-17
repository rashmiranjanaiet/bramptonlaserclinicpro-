import { useEffect, useEffectEvent, useRef } from 'react';
import { DefaultLoadingManager as manager } from 'three';
import gsap from 'gsap';
import { useAudio } from '../../context/AudioManager';

export default function Preloader({ onComplete, ready }) {
    const panel = useRef(null);
    const label = useRef(null);
    const meter = useRef(null);
    const finishLoading = useRef(null);
    const { play } = useAudio();
    const finish = useEffectEvent(onComplete);
    const sound = useEffectEvent((name, options) => play(name, options));

    useEffect(() => {
        const root = panel.current;
        const progress = { value: 0 };
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let target = 0;
        let exit;
        const original = {
            onProgress: manager.onProgress,
        };

        function reveal() {
            sound('papersound', { volume: .35 });
            exit = gsap.timeline({ onComplete: finish });
            exit.to(meter.current, { opacity: 0, duration: .2 }, .1);
            if (!reduced) {
                const [left, right] = root.querySelectorAll('.preloader__half');
                const slide = { duration: 1.2, ease: 'power3.inOut' };
                exit.to(left, { ...slide, xPercent: -100 }, .1)
                    .to(right, { ...slide, xPercent: 100 }, .1);
            }
            exit.to(root, { opacity: 0, duration: reduced ? .15 : .35 }, reduced ? .15 : .95);
        }

        function advance(next) {
            if (exit || next <= target) return;
            target = next;
            gsap.to(progress, {
                value: next,
                duration: reduced ? .08 : next === 100 ? .18 : .32,
                ease: 'power2.out',
                overwrite: true,
                onUpdate() {
                    const percent = Math.round(progress.value);
                    label.current.textContent = percent + '%';
                    meter.current.setAttribute('aria-valuenow', percent);
                    meter.current.style.setProperty('--loaded', progress.value / 100);
                },
                onComplete() {
                    if (next === 100 && !exit) reveal();
                },
            });
        }

        // Track progress, but only the first visible frame gates the reveal.
        manager.onProgress = (url, loaded, total) => {
            if (total) advance(85 * loaded / total);
            original.onProgress?.(url, loaded, total);
        };
        finishLoading.current = () => advance(100);
        return () => {
            Object.assign(manager, original);
            gsap.killTweensOf(progress);
            exit?.kill();
            finishLoading.current = null;
        };
    }, []);

    useEffect(() => {
        if (ready) finishLoading.current?.();
    }, [ready]);

    return <div className="preloader" ref={panel}>
        <div className="preloader__half" aria-hidden="true" />
        <div className="preloader__half" aria-hidden="true" />
        <div className="preloader__progress" role="progressbar" ref={meter}
            aria-label="Welcome to Brampton Laser Clinic. Loading the 3D entrance"
            aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <span ref={label}>0%</span>
        </div>
    </div>;
}
