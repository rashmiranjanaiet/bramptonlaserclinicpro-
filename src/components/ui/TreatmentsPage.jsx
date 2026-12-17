import { mediaUrl } from '../../config/media';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import catalog from '../../config/galleryTreatments.json';
import { overviewAudience } from '../../config/overviewAudience';
import { anatomy } from '../../config/skinAnatomy';
import ClinicFooter from './ClinicFooter';
import TreatmentGuide from './TreatmentGuide';
import Facials from './Facials';
import '../../styles/TreatmentsPage.scss';
import '../../styles/GuideDetails.scss';

const services = catalog.services.map((item, i) => ({ ...item, photo: '/treatments/web/0' + (i + 1) + '.webp' }));
const menu = [
    { name: 'Overview', description: 'Explore treatment guides for women and men.', photo: '/treatments/web/overview-hero.webp' },
    ...services,
];
const areas = ['Face & body', 'Skin tone', 'Lashes', 'Natural lashes', 'Brows', 'Face', 'Consultation', 'Vessels', 'Facials'];

const rows = [0, 2, 5, 3, 1, 4, 6, 8, 7];

function PixelReveal({ onFinish }) {
    const canvas = useRef(null);
    useLayoutEffect(() => {
        const el = canvas.current;
        const ctx = el.getContext('2d');
        if (!ctx) return;
        const w = el.width = 144;
        const h = el.height = Math.round(w * innerHeight / innerWidth);
        const radius = Math.hypot(w, h) / 2;
        const noise = Float32Array.from({ length: w * h }, (_, i) =>
            Math.hypot(i % w - w / 2, Math.floor(i / w) - h / 2) / radius + Math.random() * .055);
        const start = performance.now();
        let frame;
        function paint(now) {
            const r = Math.pow(Math.max(0, now - start) / 2400, 1.6) * 1.24;
            ctx.clearRect(0, 0, w, h);
            noise.forEach((d, i) => {
                if (d < r) return;
                ctx.fillStyle = d > r + .14 ? '#560921' : d > r + .07 ? '#d31839' : '#ff9ab1';
                ctx.fillRect(i % w, Math.floor(i / w), 1, 1);
            });
            if (r < 1.1) frame = requestAnimationFrame(paint);
        }
        // Cover the title before the first browser paint, even on a repeat visit.
        paint(start);
        return () => cancelAnimationFrame(frame);
    }, []);
    return <div className="tr-intro" aria-hidden="true" onAnimationEnd={onFinish}><span>Treatments</span><canvas ref={canvas} /></div>;
}

function TreatmentGrid({ onOpen }) {
    return <section className="tr-flight" id="collection">
        <div className="tr-stage">
            <h1>Treatments</h1>
            <div className="tr-reel">
                <div className="tr-rail" aria-hidden="true">
                    <small>Our services</small>
                    {services.map(({ name }, i) => <span key={name}><b>0{i + 1}</b>{name}</span>)}
                </div>
                <div className="tr-grid">
                    {rows.map((i, pos) => <button key={i} onClick={() => onOpen(i)} aria-label={services[i].name}
                        style={{ '--slot': pos }} aria-haspopup="dialog">
                        <img src={services[i].photo} alt="" />
                        <div className="tr-shuffle" aria-hidden="true">
                            <img src={services[(i + 3) % services.length].photo} alt="" />
                            <img src={services[(i + 6) % services.length].photo} alt="" />
                        </div>
                        <span>{services[i].name} ↗</span>
                    </button>)}
                </div>
                <div className="tr-rail" aria-hidden="true">
                    <small>Focus</small>
                    {areas.map((area, i) => <span key={area}>{area}<b>0{i + 1}</b></span>)}
                </div>
            </div>
            <a className="tr-scroll" href="#guides">Explore treatments <span>↓</span></a>
        </div>
    </section>;
}

function Overview({ close }) {
    const ref = useRef(null);
    const [group, setGroup] = useState('women');
    const [preview, setPreview] = useState(null);
    const portrait = preview || group;
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return <dialog className="tr-overview" ref={ref} aria-label="Treatment overview" onCancel={close}>
        <div className="tr-portrait" aria-hidden="true" data-portrait={portrait}>
            <div className="tr-portrait-frame">
                <img src={mediaUrl('/treatments/web/overview-woman.webp')} alt="" data-active={portrait === 'women'} />
                <img src={mediaUrl('/treatments/web/overview-man.webp')} alt="" data-active={portrait === 'men'} />
            </div>
            <span>Brampton Laser Clinic</span>
        </div>
        <div className="tr-options">
            <header><h2>Overview</h2><button onClick={close} aria-label="Close overview">×</button></header>
            <nav aria-label="Treatment audience" data-group={group}>
                {['women', 'men'].map(key => <button key={key} aria-pressed={key === group}
                    onMouseEnter={() => setPreview(key)} onMouseLeave={() => setPreview(null)}
                    onFocus={() => setPreview(key)} onBlur={() => setPreview(null)}
                    onClick={() => setGroup(key)}>For {key}</button>)}
            </nav>
            <div key={group} className="tr-choices">
                {overviewAudience[group].map(([title, text], index) => (
                    <details key={title} name="overview-guide" style={{ '--order': index }}
                        onToggle={event => {
                            const row = event.currentTarget;
                            if (row.open) row.scrollIntoView({ block: row.offsetHeight > row.parentElement.clientHeight ? 'start' : 'nearest' });
                        }}>
                        <summary><span aria-hidden="true">{number(index + 1)}</span>{title}</summary>
                        <p>{text}</p>
                    </details>
                ))}
            </div>
            <a className="tr-cta" href={catalog.phone}>Book consultation ↗</a>
        </div>
    </dialog>;
}

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function VoiceSearch({ onMatch }) {
    const active = useRef(null);
    const [status, setStatus] = useState('');
    useEffect(() => () => active.current?.abort(), []);
    if (!Recognition) return null;
    function start() {
        if (active.current) {
            active.current.abort();
            active.current = null;
            setStatus('');
            return;
        }
        const mic = new Recognition();
        active.current = mic;
        mic.lang = 'en-CA';
        mic.onresult = event => {
            const words = event.results[0][0].transcript.toLowerCase();
            const index = services.findIndex(item => words.includes(item.name.toLowerCase()));
            if (index >= 0 || words.includes('overview')) {
                setStatus('');
                onMatch(index);
            } else setStatus('Try the full treatment name, such as “Lash Lift”.');
        };
        mic.onerror = event => {
            if (event.error !== 'aborted') setStatus('Voice search unavailable. Choose a treatment from the list.');
        };
        mic.onend = () => {
            if (active.current === mic) active.current = null;
            setStatus(value => value === 'Listening…' ? '' : value);
        };
        setStatus('Listening…');
        try { mic.start(); } catch {
            active.current = null;
            setStatus('Voice search unavailable. Choose a treatment from the list.');
        }
    }
    return <div className="tr-voice" role="status">
        {status || 'Say a treatment name to open its guide.'}
        <button onClick={start}>{status === 'Listening…' ? 'Stop' : 'Voice search'}</button>
    </div>;
}

const number = value => String(value).padStart(2, '0');

function GuideList({ open, active }) {
    const [turn, setTurn] = useState(0);
    const [grid, setGrid] = useState(false);
    const [reading, setReading] = useState(false);
    const touch = useRef(null);
    const controls = useRef(null);
    const selection = (turn % menu.length + menu.length) % menu.length;
    const current = menu[selection];
    useEffect(() => () => window.speechSynthesis?.cancel(), [selection, active]);

    function change(steps) {
        setReading(false);
        setTurn(old => old + steps);
    }
    function focusSlide(index) {
        const delta = index - selection;
        change(Math.abs(delta) > menu.length / 2 ? delta - Math.sign(delta) * menu.length : delta);
        if (grid) {
            setGrid(false);
            controls.current.scrollIntoView({ block: 'start' });
        }
    }
    function listen() {
        if (reading) {
            window.speechSynthesis.cancel();
            setReading(false);
            return;
        }
        const voice = new SpeechSynthesisUtterance(current.name + '. ' + current.description);
        voice.lang = 'en-CA';
        voice.onend = voice.onerror = () => setReading(false);
        setReading(true);
        window.speechSynthesis.speak(voice);
    }
    function swipe(event) {
        const start = touch.current;
        touch.current = null;
        if (!start || grid) return;
        const end = event.changedTouches[0];
        const dx = start.clientX - end.clientX;
        if (Math.abs(dx) > Math.max(36, Math.abs(start.clientY - end.clientY))) change(Math.sign(dx));
    }

    return <section id="guides" className="tr-guides" ref={controls} aria-label="Treatment guides"
        data-grid={grid} onKeyDown={event => {
            if (grid || event.altKey || event.metaKey || event.ctrlKey) return;
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                event.preventDefault();
                change(event.key === 'ArrowRight' ? 1 : -1);
            }
        }}>
        <header className="tr-tools">
            <span>Treatment guides</span>
            <div role="group" aria-label="Guide layout">
                <button onClick={() => setGrid(false)} aria-pressed={!grid}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4" width="10" height="16" rx="2"/><path d="M4 6H2v12h2m16-12h2v12h-2"/></svg>
                    Carousel
                </button>
                <button onClick={() => setGrid(true)} aria-pressed={grid}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>
                    Grid
                </button>
            </div>
            <span>{number(selection + 1)} <i /> {number(menu.length)}</span>
        </header>
        {grid ? <div className="tr-catalog">
            {menu.map((item, i) => <button key={item.name} onClick={() => focusSlide(i)}
                style={{ '--order': i }} aria-label={'Show ' + item.name}>
                <img src={item.photo} alt="" /><span>{item.name}</span>
            </button>)}
        </div> : <>
            <div className="tr-orbit" role="group" aria-roledescription="carousel" aria-label="Treatment photos"
                onTouchStart={e => { touch.current = e.touches.length === 1 ? e.touches[0] : null; }}
                onTouchEnd={swipe}>
                <div className="tr-ring" style={{ '--rotation': -turn * 360 / menu.length + 'deg' }}>
                    {menu.map(({ name, photo }, i) => {
                        const delta = Math.abs(i - selection);
                        const depth = Math.min(delta, menu.length - delta);
                        return <button type="button" key={name} aria-hidden={depth > 1} tabIndex={depth ? -1 : 0}
                            className="tr-preview" data-depth={depth} aria-label={(depth ? 'Show ' : 'Explore ') + name}
                            style={{ '--angle': i * 360 / menu.length + 'deg' }}
                            onClick={() => depth ? focusSlide(i) : open(i - 1)}>
                            <img src={photo} draggable="false" alt="" />
                            <span>{depth ? name : 'View details ↗'}</span>
                        </button>;
                    })}
                </div>
            </div>
            <nav className="tr-switch" aria-label="Browse treatment guides">
                <button aria-label="Previous guide" onClick={() => change(-1)}>←</button>
                <div className="tr-stops">
                    {menu.map(({ name }, i) => <button key={name} aria-label={name} title={name}
                        aria-pressed={i === selection} onClick={() => focusSlide(i)} />)}
                </div>
                <button aria-label="Next guide" onClick={() => change(1)}>→</button>
            </nav>
            <article>
                <div key={current.name} className="tr-caption" aria-live="polite">
                    <h2>{current.name}</h2><p>{current.description}</p>
                </div>
                <div className="tr-actions">
                    <button className="tr-cta" onClick={() => open(selection - 1)}>View details <span>↗</span></button>
                    {'speechSynthesis' in window && <button aria-pressed={reading} onClick={listen}>{reading ? '■ Stop' : '▷ Listen'}</button>}
                    <a href={catalog.phone}>Book consultation ↗</a>
                </div>
            </article>
        </>}
        {active && <VoiceSearch onMatch={open} />}
    </section>;
}

function Story() {
    return <>
        <section className="tr-split">
            <img src={services[0].photo} alt="" loading="lazy" />
            <img src={services[1].photo} alt="" loading="lazy" />
            <h2>Find your <em>next step.</em></h2>
        </section>
        <section className="tr-pair">
            <div>
                {services.slice(0,2).map((item,i) => <article key={item.name}>
                    <h2>{i ? 'Skin' : 'Laser'}</h2><p>{item.description}</p>
                </article>)}
                <i aria-hidden="true" />
            </div>
        </section>
        <section className="tr-science">
            <div><small>Skin typing</small><h2>How skin <em>rejuvenation</em> works</h2></div>
            <div>{anatomy.map(part => <details name="anatomy" key={part.name}><summary>{part.name}</summary><p>{part.detail}</p></details>)}</div>
        </section>
    </>;
}

const links = [
    ['3D clinic', '/#second-door', 'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10'],
    ['Treatments', '#guides', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
    ['Visit & contact', '#visit', 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
];

function Header({ motion, toggle, enterClinic }) {
    return <header className="tr-nav">
        <a href="/" onClick={event => { event.preventDefault(); enterClinic(); }} aria-label="3D home">
            <img src="/treatments/web/clinic.png" alt="Brampton Laser Clinic" />
        </a>
        <nav aria-label="Clinic">
            {links.map(([name, href, path], i) =>
                <a key={name} href={href} className="tr-link" style={{ '--order': i }}
                    onClick={i === 0 ? event => { event.preventDefault(); enterClinic('door'); } : undefined}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>{name}
                </a>)}
        </nav>
        <button className="tr-link tr-motion" onClick={toggle} aria-pressed={motion} style={{ '--order': 3 }}>
            <span aria-hidden="true"><i /><i /><i /><i /></span>Motion {motion ? 'on' : 'off'}
        </button>
        <a className="tr-phone" href={catalog.phone} aria-label="Call clinic" title="Call clinic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6.2 3H4a2 2 0 0 0-2 2c0 9 8 17 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2c-3-1-6-4-7-7l2-2-2-5Z" />
                <path d="M14 3a8 8 0 0 1 7 7M14 7a4 4 0 0 1 3 3" />
            </svg>
        </a>
    </header>;
}

// Only leave on a new outward gesture at a boundary. Keep native momentum
// scrolling, pinch zoom and scrolling inside treatment dialogs independent.
function useDoorReturn(root, enabled, enterClinic) {
    useEffect(() => {
        if (!enabled) return;
        const page = root.current;
        let lastWheel = performance.now();
        let distance = 0;
        let wheelEdge = 0;
        let touch;
        const edge = () => {
            if (page.scrollTop <= 1) return -1;
            return page.scrollTop + page.clientHeight >= page.scrollHeight - 2 ? 1 : 0;
        };
        const wheel = event => {
            if (event.ctrlKey || !event.deltaY) return;
            const now = performance.now();
            if (now - lastWheel > 200) {
                wheelEdge = edge();
                distance = 0;
            }
            lastWheel = now;
            if (!wheelEdge || wheelEdge * event.deltaY < 0 || wheelEdge !== edge()) {
                wheelEdge = 0;
                return;
            }
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? page.clientHeight : 1;
            distance += Math.abs(event.deltaY) * unit;
            if (distance >= 80) {
                enterClinic(wheelEdge > 0 ? 'tour' : 'door');
                wheelEdge = 0;
            }
        };
        const start = event => {
            touch = event.touches.length === 1 && { edge: edge(), y: event.touches[0].clientY };
        };
        const end = event => {
            if (touch && touch.edge === edge() && touch.edge * (touch.y - event.changedTouches[0].clientY) > 80) {
                enterClinic(touch.edge > 0 ? 'tour' : 'door');
            }
            touch = null;
        };
        const key = event => {
            if (event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (edge() === 1 && ['PageDown','ArrowDown'].includes(event.key)) enterClinic();
        };
        window.addEventListener('keydown', key);
        page.addEventListener('wheel', wheel, { passive: true });
        page.addEventListener('touchstart', start, { passive: true });
        page.addEventListener('touchend', end, { passive: true });
        return () => {
            window.removeEventListener('keydown', key);
            page.removeEventListener('wheel', wheel);
            page.removeEventListener('touchstart', start);
            page.removeEventListener('touchend', end);
        };
    }, [root, enabled, enterClinic]);
}

function useStoryMotion(root, motion) {
    useLayoutEffect(() => {
        if (!motion) return;
        const page = root.current;
        const [flight, split, pair, guides] = ['.tr-flight','.tr-split','.tr-pair','.tr-guides'].map(s => page.querySelector(s));
        const visit = page.querySelector('#visit');
        let frame;
        function render() {
            frame = 0;
            const height = page.clientHeight;
            const progress = (el, lead = 0) => Math.min(1, Math.max(0,
                (lead * height - el.getBoundingClientRect().top) / (el.offsetHeight - height + lead * height)));
            const zoom = progress(flight);
            const distance = page.scrollHeight - height;
            page.style.setProperty('--travel', distance > 0 ? page.scrollTop / distance : 0);
            page.classList.toggle('tr-scrolled', page.scrollTop > 22);
            page.classList.toggle('tr-visiting', visit.getBoundingClientRect().top < height * .82);
            const unfold = Math.min(1, Math.max(0, (guides.getBoundingClientRect().top / height - .18) / .9));
            guides.style.setProperty('--fold', unfold);
            const reveal = progress(split, 1);
            const turn = progress(pair, .35);
            flight.style.setProperty('--zoom', zoom);
            flight.classList.toggle('tr-zoomed', zoom > .47);
            split.style.setProperty('--reveal', reveal);
            pair.style.setProperty('--turn', turn);
        }
        const update = () => { if (!frame) frame = requestAnimationFrame(render); };
        render();
        page.addEventListener('scroll', update);
        window.addEventListener('resize', update);
        return () => {
            cancelAnimationFrame(frame);
            page.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
            page.classList.remove('tr-scrolled', 'tr-visiting');
            page.style.removeProperty('--travel');
        };
    }, [root, motion]);
}

export default function TreatmentsPage({ active, enterClinic }) {
    const root = useRef(null);
    const [motion, setMotion] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
    // The page stays mounted between laps. Restart the reveal on each
    // transition to the website, without resetting guide or motion preferences.
    const [wasActive, setWasActive] = useState(active);
    const [phase, setPhase] = useState(() => active && motion && !location.hash ? 'reveal' : 'idle');
    if (wasActive !== active) {
        setWasActive(active);
        setPhase(active && motion && !location.hash ? 'reveal' : 'idle');
    }
    const [detail, setDetail] = useState(null);
    if (!active && detail !== null) setDetail(null);
    useDoorReturn(root, active && detail === null, enterClinic);
    useStoryMotion(root, active && motion);

    useLayoutEffect(() => {
        if (!active) return;
        document.title = 'Treatments | Brampton Laser Clinic';
        document.querySelector('meta[name="description"]').content = 'Explore treatments at Brampton Laser Clinic, from laser hair removal and skin rejuvenation to lashes and brows.';
        const target = document.getElementById(location.hash.slice(1));
        if (target && root.current.contains(target)) target.scrollIntoView({ behavior: 'instant' });
        else root.current.scrollTo({ top: 0, behavior: 'instant' });
    }, [active]);

    useEffect(() => {
        if (phase !== 'tiles') return;
        const settle = setTimeout(() => setPhase('idle'), 4700);
        return () => clearTimeout(settle);
    }, [phase]);

    const close = () => setDetail(null);
    return <main ref={root} className={'treatments-page' + (motion ? '' : ' tr-still') + (phase !== 'idle' ? ' tr-opening' : '')}
        onScroll={event => {
            if (phase === 'tiles' && event.currentTarget.scrollTop > 100) setPhase('idle');
        }}>
        {phase === 'reveal' && <PixelReveal onFinish={() => setPhase('tiles')} />}
        <Header enterClinic={enterClinic} motion={motion} toggle={() => { setPhase('idle'); setMotion(!motion); }} />
        <TreatmentGrid onOpen={setDetail} />
        <div className="tr-collage">
            <img src="/treatments/web/radiant-beauty-collage.webp" alt="Beauty and skin treatments" />
            <h2>Our <em>services</em></h2>
        </div>
        <GuideList active={active} open={setDetail} />
        <Story />
        <ClinicFooter home={enterClinic} open={setDetail} detail={active ? detail : null} />
        {active && detail === -1 && <Overview close={close} />}
        {active && detail >= 0 && detail !== null && detail < 8 && <TreatmentGuide website index={detail} onClose={close} />}
        {active && detail === 8 && <Facials onClose={close} />}
    </main>;
}
