import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import catalog from '../../config/galleryTreatments.json';
import '../../styles/Facials.scss';

const { facials } = catalog.guides['dermaloca-facials'];

const last = facials.length - 1;
const number = (n) => String(n).padStart(2, '0');

function StepButton({ previous = false, disabled, onClick }) {
    return (
        <button aria-label={previous ? 'Previous facial' : 'Next facial'} aria-disabled={disabled} onClick={onClick}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v18m-7-7 7 7 7-7" transform={previous ? 'rotate(180 12 12)' : undefined} />
            </svg>
        </button>
    );
}

export default function Facials({ onClose }) {
    const dialog = useRef(null);
    const article = useRef(null);
    const wheel = useRef({ time: -Infinity, delta: 0, sum: 0, step: -Infinity, spent: false });
    const touch = useRef(null);
    const [index, setIndex] = useState(0);
    const facial = facials[index];

    useEffect(() => {
        const el = dialog.current;
        el.showModal();
        return () => el.close();
    }, []);

    function goTo(next) {
        if (next < 0 || next > last || next === index) return;
        article.current.scrollTop = 0;
        setIndex(next);
    }

    // Leave room to read the entire treatment on short screens or at high zoom.
    function scrollRoom() {
        const el = article.current;
        return { up: el.scrollTop > 1, down: el.scrollTop + el.clientHeight < el.scrollHeight - 1 };
    }

    const handleWheel = useEffectEvent(e => {
        if (e.ctrlKey || !e.deltaY) return;
        e.stopPropagation();
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? article.current.clientHeight : 1);
        const gesture = wheel.current;
        const gap = e.timeStamp - gesture.time;
        const speed = Math.abs(delta);
        // A mouse notch or a fresh push on a trackpad can arrive before
        // the previous swipe's momentum has completely stopped.
        const notch = e.deltaMode !== 0 || (speed >= 40 && (gap > 32 || delta === gesture.delta));
        const fresh = notch || gap > 90 || delta * gesture.delta < 0 ||
            (speed >= 8 && speed > Math.abs(gesture.delta) * 1.6 && e.timeStamp - gesture.step > 85);
        gesture.time = e.timeStamp;
        gesture.delta = delta;
        if (fresh) {
            gesture.sum = 0;
            gesture.spent = false;
        }

        const room = scrollRoom();
        if (delta > 0 ? room.down : room.up) {
            // Retain native scrolling for long copy, including at high zoom.
            if (!article.current.contains(e.target)) {
                e.preventDefault();
                article.current.scrollBy(0, delta);
            }
            gesture.spent = true;
            return;
        }
        e.preventDefault();
        if (gesture.spent) return;
        gesture.sum += delta;
        if (Math.abs(gesture.sum) >= 18 || notch) {
            gesture.step = e.timeStamp;
            gesture.spent = true;
            goTo(index + Math.sign(delta));
        }
    });

    useEffect(() => {
        const el = dialog.current;
        const wheel = e => handleWheel(e);
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, []);

    function handleTouchStart(e) {
        const point = e.touches[0];
        touch.current = e.touches.length === 1 ? { x: point.clientX, y: point.clientY, ...scrollRoom() } : null;
    }

    function handleTouchEnd(e) {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const dx = start.x - e.changedTouches[0].clientX;
        const dy = start.y - e.changedTouches[0].clientY;
        const vertical = Math.abs(dy) > Math.abs(dx);
        if (vertical && (dy > 0 ? start.down : start.up)) return;
        const delta = vertical ? dy : dx;
        if (Math.abs(delta) >= 36) goTo(index + Math.sign(delta));
    }

    function handleKey(e) {
        e.stopPropagation();
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const steps = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1 };
        if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            goTo(e.key === 'Home' ? 0 : last);
        } else if (steps[e.key]) {
            e.preventDefault();
            const step = steps[e.key];
            const room = scrollRoom();
            if (!['ArrowLeft', 'ArrowRight'].includes(e.key) && (step > 0 ? room.down : room.up)) {
                article.current.scrollBy(0, step * article.current.clientHeight * .8);
            } else if (!e.repeat) {
                goTo(index + step);
            }
        }
    }

    return createPortal(
        <dialog
            ref={dialog}
            className="facials"
            aria-labelledby="facials-title"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onKeyDown={handleKey}
            onCancel={(e) => {
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (e.target === dialog.current) onClose();
            }}
        >
            <header>
                <h1 id="facials-title">Dermaloca Facials</h1>
                <button aria-label="Close Dermaloca Facials" onClick={onClose}>
                    <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M5 5l14 14M19 5 5 19" />
                    </svg>
                </button>
            </header>
            <article ref={article}>
                <div className="facials-photos">
                    {facials.map(({ image }, i) => (
                        <img
                            key={image}
                            src={image}
                            alt=""
                            draggable="false"
                            data-active={i === index}
                        />
                    ))}
                </div>
                <div className="facials-copy">
                    <div aria-live="polite" aria-atomic="true">
                        <div key={facial.name} className="facials-details">
                            <div className="facials-count">{number(index + 1)} / {number(facials.length)}</div>
                            <h2>{facial.name.replace(/ Facial$/, '')} <em>Facial</em></h2>
                            <p>{facial.description}</p>
                            <dl>
                                <div><dt>Duration</dt><dd>{facial.minutes} minutes</dd></div>
                                <div><dt>Published price</dt><dd>${facial.price}</dd></div>
                            </dl>
                        </div>
                    </div>
                    <a href={catalog.phone} aria-label="Call Brampton Laser Clinic to book a consultation">
                        Book Consultation
                        <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 2.08 4.18 2 2 0 0 1 4.07 2h3a2 2 0 0 1 2 1.72c.13.96.37 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.05 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.33 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" />
                        </svg>
                    </a>
                </div>
            </article>
            <nav aria-label="Browse facials">
                <StepButton previous disabled={index === 0} onClick={() => goTo(index - 1)} />
                <span>Scroll to explore</span>
                <StepButton disabled={index === last} onClick={() => goTo(index + 1)} />
            </nav>
        </dialog>,
        document.body,
    );
}
