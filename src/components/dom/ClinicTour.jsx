import { useScene } from '../../context/SceneContext';
import { useAudio } from '../../context/AudioManager';
import { clinicScenes, LAST_SERVICE } from '../../config/clinicTour';
import '../../styles/ClinicTour.scss';

function Arrow({ back = false }) {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={back ? 'M4 12h16M11 5l-7 7 7 7' : 'M4 12h16M13 5l7 7-7 7'} />
        </svg>
    );
}

function Presenter({ scene, index }) {
    return (
        <div className="clinic-presenter" aria-hidden="true"
            style={{ '--anchor': `${scene.anchor}%` }}>
            <div className="clinic-presenter__shadow" />
            {scene.feet.map(([x, y]) => (
                <span key={x} style={{ left: `${x}%`, top: `${y}%` }} />
            ))}
            <img className="clinic-presenter__pose" src={`/images/clinic/pose-${scene.pose ?? index}.webp`}
                alt="" draggable="false" decoding="async" />
        </div>
    );
}

function Welcome() {
    return (
        <header className="clinic-welcome">
            <div className="clinic-emblem"><img src="/clinic-icon.png" alt="" /></div>
            <h2><span>Brampton</span>{' '}<em>Laser Clinic</em></h2>
        </header>
    );
}

function Service({ scene }) {
    return (
        <>
            <img className="clinic-photo" src={`/images/clinic/${scene.photo}.webp`}
                style={{ objectPosition: scene.focus }} alt="" draggable="false" decoding="async" />
            <article className="clinic-copy">
                <div className="clinic-brand">
                    <img src="/clinic-icon.png" alt="" />
                    Brampton Laser Clinic
                </div>
                <h2>
                    {scene.title && <span>{scene.title}{' '}</span>}
                    <em>{scene.accent}</em>
                </h2>
                <p>{scene.description}</p>
            </article>
        </>
    );
}

function TourControls({ step, controls }) {
    return (
        <>
            {step === 0 ? (
                <button className="clinic-explore" type="button" onClick={() => controls.current?.next()}>
                    <Arrow /> Scroll to explore our services
                </button>
            ) : (
                <nav className="clinic-pages" aria-label="Service navigation">
                    <button type="button" aria-label={step === 1 ? 'Back to welcome' : 'Previous service'}
                        onClick={() => controls.current?.previous()}><Arrow back /></button>
                    <span>0{step} <i /> 0{LAST_SERVICE}</span>
                    <button type="button" aria-label={step === LAST_SERVICE ? 'Continue into the hallway' : 'Next service'}
                        onClick={() => controls.current?.next()}><Arrow /></button>
                </nav>
            )}
            {step < LAST_SERVICE && (
                <button className="clinic-skip" type="button" onClick={() => controls.current?.skip()}>
                    Skip to rooms <Arrow />
                </button>
            )}
        </>
    );
}

export default function ClinicTour({ step, controls }) {
    const { hasEntered, isInRoom, isTeleporting } = useScene();
    const { play, isMuted, audioEnabled } = useAudio();
    if (!hasEntered || isInRoom || isTeleporting) return null;

    function onReveal(event) {
        if (event.animationName === 'clinic-write' && event.target.tagName === 'EM'
            && step && audioEnabled && !isMuted) {
            play('papersound', { volume: 0.12 });
        }
    }

    return (
        <section className="clinic-tour" aria-label="Brampton Laser Clinic services"
            onAnimationStart={onReveal} inert={step === null}>
            <div aria-live="polite" aria-atomic="true" className="sr-only">
                {step !== null && (step === 0 ? 'Scroll to explore our services.' :
                    `${step} of ${LAST_SERVICE}. ${clinicScenes[step].title || ''} ${clinicScenes[step].accent}. ${clinicScenes[step].description}`)}
            </div>
            {clinicScenes.map((scene, index) => step !== null && Math.abs(step - index) <= 1 && (
                <div key={scene.photo || 'welcome'} className="clinic-scene" data-index={index}
                    data-photo={scene.side} data-active={step === index} inert={step !== index}>
                    {index === 0 ? <Welcome /> : <Service scene={scene} />}
                    <Presenter scene={scene} index={index} />
                </div>
            ))}
            {step !== null && <TourControls step={step} controls={controls} />}
        </section>
    );
}
