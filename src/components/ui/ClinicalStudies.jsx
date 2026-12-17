import { useEffect, useRef, useState } from 'react';
import { useScene } from '../../context/SceneContext';
import { useAchievements } from '../../context/AchievementsContext';
import topics from '../../config/clinicalStudies.json';
import '../../styles/ClinicalStudies.scss';

const number = (n) => String(n).padStart(2, '0');

function Arrow({ rotation = 0 }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ transform: 'rotate(' + rotation + 'deg)' }}
        >
            <path d="M4 12h16m-7-7 7 7-7 7" />
        </svg>
    );
}

function Publications({ items }) {
    return (
        <ol className="study-papers">
            {items.map(({ file, title, subject, description }, index) => (
                <li key={file}>
                    <a
                        href={'/clinical-studies/pdf/' + encodeURIComponent(file)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={title}
                    >
                        <small>{number(index + 1)}</small>
                        <img src="/clinical-studies/pdf.webp" alt="PDF" width="32" height="32" />
                        <span>
                            {subject || title}
                            {description && <span className="study-summary">{description}</span>}
                        </span>
                        <Arrow rotation={-45} />
                    </a>
                </li>
            ))}
        </ol>
    );
}

function PhotoArchive({ groups }) {
    const [group, setGroup] = useState(0);
    const [photo, setPhoto] = useState(null);
    const { name, files } = groups[group];
    const scroll = (step) => setPhoto((i) => (i + step + files.length) % files.length);
    const imagePath = '/clinical-studies/photos/';
    return (
        <>
            <p className="study-note">
                Some examples are credited to outside practitioners and are not documented Brampton Laser Clinic
                results.
            </p>
            <select
                aria-label="Photo category"
                value={group}
                onChange={(e) => setGroup(Number(e.target.value))}
            >
                {groups.map((item, i) => (
                    <option key={item.name} value={i}>
                        {item.name} ({item.files.length})
                    </option>
                ))}
            </select>
            <div className="study-grid">
                {files.map((file, i) => (
                    <button key={file} onClick={() => setPhoto(i)}>
                        <img src={imagePath + file} alt={name + ' image ' + (i + 1)} loading="lazy" />
                    </button>
                ))}
            </div>
            {photo !== null && (
                <Modal className="study-viewer" label={name} onClose={() => setPhoto(null)}>
                    <img src={imagePath + files[photo]} alt={name + ' image ' + (photo + 1)} />
                    <div className="study-arrows">
                        <button aria-label="Previous image" onClick={() => scroll(-1)}>
                            <Arrow rotation={180} />
                        </button>
                        <span aria-live="polite">
                            {name} · {photo + 1} / {files.length}
                        </span>
                        <button aria-label="Next image" onClick={() => scroll(1)}>
                            <Arrow />
                        </button>
                    </div>
                </Modal>
            )}
        </>
    );
}

function Modal({ className, label, onClose, children }) {
    const dialog = useRef(null);
    useEffect(() => {
        const el = dialog.current;
        el.showModal();
        return () => el.close();
    }, []);
    return (
        <dialog
            ref={dialog}
            className={'study-modal ' + className}
            aria-label={label}
            onCancel={(e) => {
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                if (e.target !== dialog.current) return;
                const { top, bottom, left, right } = e.target.getBoundingClientRect();
                if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) onClose();
            }}
        >
            <button className="study-close" aria-label={'Close ' + label} onClick={onClose}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="1.6" />
                </svg>
            </button>
            {children}
        </dialog>
    );
}

function StudyImage({ topic }) {
    if (topic.slug !== 'before-after') {
        return <img className={'study-image study-' + topic.slug} src={topic.image} alt={topic.name} />;
    }

    // The source contains two equal portraits. Keep their reading order when
    // the narrow image column needs to stack them.
    return (
        <div className="study-image study-comparison" role="img" aria-label={topic.name}>
            <span><img src={topic.image} alt="" /></span>
            <span><img src={topic.image} alt="" /></span>
        </div>
    );
}

export function StudySheet({ initial, onClose, onIndex = onClose }) {
    const [index, setIndex] = useState(() => topics.findIndex((topic) => topic.slug === initial.slug));
    const topic = topics[index];
    const move = (step) => setIndex((i) => (i + step + topics.length) % topics.length);
    return (
        <Modal label="Clinical Studies" className="study-sheet" onClose={onClose}>
            <header>
                <button onClick={onIndex}>
                    <Arrow rotation={180} />
                    All Clinical Studies
                </button>
                <span>Brampton Laser Clinic</span>
            </header>
            <section key={topic.slug} className="study-layout">
                <StudyImage topic={topic} />
                <div className="study-index">
                    <p className="study-kicker">Clinical Studies &nbsp; / &nbsp; {number(index + 1)}</p>
                    <h2 aria-live="polite">
                        {topic.slug === 'photorejuvenation' ? (
                            <>
                                Photo
                                <wbr />
                                rejuvenation
                            </>
                        ) : (
                            topic.name
                        )}
                    </h2>
                    <p className="study-note">
                        {topic.groups
                            ? topic.groups.reduce((sum, group) => sum + group.files.length, 0) +
                              ' images across ' +
                              topic.groups.length +
                              ' topics'
                            : topic.items.length +
                              ' publications. These studies do not predict individual results.'}
                    </p>
                    <div className="study-arrows">
                        <button onClick={() => move(-1)} aria-label="Previous topic">
                            <Arrow rotation={180} />
                        </button>
                        <button onClick={() => move(1)} aria-label="Next topic">
                            <Arrow />
                        </button>
                    </div>
                </div>
                <div
                    className="study-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label={topic.name + (topic.groups ? ' photos' : ' publications')}
                >
                    {topic.groups ? (
                        <PhotoArchive groups={topic.groups} />
                    ) : (
                        <Publications items={topic.items} />
                    )}
                </div>
            </section>
        </Modal>
    );
}

export default function ClinicalStudies() {
    const { openOverlay, overlayContent, closeOverlay, isTeleporting, exitRequested } = useScene();
    const { unlockAchievement } = useAchievements();
    if (isTeleporting || exitRequested) return null;
    if (overlayContent?.layout === 'clinical')
        return <StudySheet initial={overlayContent.topic} onClose={closeOverlay} />;
    return (
        <div className="studio-library">
            <h1>
                Clinical <em>Studies</em>
            </h1>
            <nav aria-label="Clinical study topics">
                {topics.map((topic) => (
                    <button
                        key={topic.slug}
                        onClick={() => {
                            unlockAchievement('studio_interact');
                            openOverlay({ layout: 'clinical', topic });
                        }}
                    >
                        <img src={topic.screen} alt="" />
                        {topic.name}
                    </button>
                ))}
            </nav>
        </div>
    );
}
