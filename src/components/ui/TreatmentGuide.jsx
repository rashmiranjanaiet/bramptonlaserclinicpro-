import { mediaUrl } from '../../config/media';
import { createElement, useEffect, useRef, useState } from 'react';
import catalog from '../../config/galleryTreatments.json';
import studies from '../../config/clinicalStudies.json';
import '../../styles/TreatmentGuide.scss';

const skinTyping = studies.find((topic) => topic.slug === 'skin-typing');
const number = (index) => String(index + 1).padStart(2, '0');

function Dialog({ title, onClose, children, enlarged = false }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return (
        <dialog
            ref={ref}
            aria-label={title}
            className={enlarged ? 'treatment-panel treatment-zoom' : 'treatment-panel'}
            onKeyDown={(e) => {
                if (e.key === 'Escape') e.stopPropagation();
            }}
            onCancel={(e) => {
                e.preventDefault();
                onClose();
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget) onClose();
            }}
        >
            {children}
        </dialog>
    );
}

function Publications({ items }) {
    return (
        <div className="treatment-publications">
            {items.map(({ file, subject, title, description }) => (
                <a
                    key={file}
                    href={'/clinical-studies/pdf/' + encodeURIComponent(file)}
                    title={title}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <span>PDF</span>
                    <div>
                        <strong>{subject || title}</strong>
                        <p>{description}</p>
                    </div>
                    <span aria-hidden="true">↗</span>
                </a>
            ))}
        </div>
    );
}

function Comparison({ item }) {
    const [split, setSplit] = useState(50);
    const [zoom, setZoom] = useState(false);
    const frame = item.ratio ? (
        <div
            className="treatment-compare"
            style={{ aspectRatio: item.ratio, backgroundImage: 'url(' + item.photo + ')' }}
        >
            <div style={{ clipPath: 'inset(0 0 0 ' + split + '%)' }} />
            <span style={{ left: split + '%' }} aria-hidden="true">
                ↔
            </span>
            <input
                type="range"
                min="0"
                max="100"
                value={split}
                aria-label={'Before and after for ' + item.title}
                onChange={(event) => setSplit(event.target.valueAsNumber)}
            />
        </div>
    ) : (
        <img src={item.photo} alt={item.title + ' before and after'} loading="lazy" />
    );
    return (
        <figure>
            <div onDoubleClick={() => setZoom(true)}>{frame}</div>
            <figcaption>
                <strong>{item.title}</strong>
                <span>Courtesy of {item.credit}</span>
                <button onClick={() => setZoom(true)} aria-label={'Enlarge ' + item.title}>
                    Enlarge ↗
                </button>
            </figcaption>
            {zoom && (
                <Dialog enlarged title={item.title} onClose={() => setZoom(false)}>
                    <header>
                        <strong>{item.title}</strong>
                        <button onClick={() => setZoom(false)}>Close ×</button>
                    </header>
                    <section>{frame}</section>
                </Dialog>
            )}
        </figure>
    );
}

function GuideContent({ guide }) {
    return (
        <div className="treatment-article">
            {guide.blocks.map(({ type, text, items }, i) =>
                createElement(type, { key: i, 'data-block': i }, items ? items.map((item) => <li key={item}>{item}</li>) : text),
            )}
            {[...(guide.diagrams || []), ...(guide.illustration ? [guide.illustration] : [])].map(
                ({ photo, caption }) => (
                    <figure key={photo}>
                        <img src={photo} loading="lazy" alt={caption} />
                        <figcaption>{caption}</figcaption>
                    </figure>
                ),
            )}
            {guide.diagrams && (
                <a
                    href="/clinical-studies/pdf/maxgwhitepaper2_final.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    View the comparison study ↗
                </a>
            )}
        </div>
    );
}

function TreatmentMedia({ guide, name }) {
    if (!guide.hero) return null;
    return (
        <div className="treatment-media">
            <div className="treatment-sequence">
                {guide.hero.map((src, index) => (
                    <img
                        key={src}
                        src={mediaUrl(src)}
                        alt={name + (guide.hero.length > 1 ? ' photo ' + (index + 1) : '')}
                        loading="lazy"
                    />
                ))}
            </div>
            {guide.detail && <img src={guide.detail} alt={name} loading="lazy" />}
        </div>
    );
}

function GuideSections({ guide, scroll }) {
    function navigate(e) {
        const target = scroll.current.querySelector(e.target.value);
        e.target.value = '';
        if (!target) return;
        const section = target.closest('details');
        if (section) section.open = true;
        target.scrollIntoView({ block: 'start' });
    }
    return <select className="guide-sections" aria-label="Jump to section" defaultValue="" onChange={navigate}>
        <option value="" disabled>Jump to section</option>
        <option value=".treatment-intro">Introduction</option>
        {guide.blocks && <option value="[data-guide]">Treatment guide</option>}
        {guide.blocks?.map((block, i) => block.type === 'h2' &&
            <option key={i} value={'[data-block="' + i + '"]'}>{block.text}</option>)}
        {guide.examples && <option value="[data-examples]">Before &amp; after</option>}
        {guide.studies && <option value="[data-papers]">Clinical studies</option>}
    </select>;
}

export default function TreatmentGuide({ index, onClose, website = false }) {
    const scroll = useRef(null);
    const service = catalog.services[index];
    const guide =
        service.slug === 'skin-typing'
            ? { studies: skinTyping.items }
            : catalog.guides[service.guide || service.slug];
    const parts = service.name.split(' ');
    const lastWord = parts.pop();
    return (
        <Dialog title={service.name} onClose={onClose}>
            <header>
                <button onClick={onClose}>← All treatments</button>
                <span>
                    {number(index)} / {catalog.services.length.toString().padStart(2, '0')}
                </span>
                {website && <GuideSections guide={guide} scroll={scroll} />}
                <button className="treatment-close" onClick={onClose} aria-label="Close treatment">
                    ×
                </button>
            </header>
            <div
                ref={scroll}
                onScroll={website ? event => {
                    const el = event.currentTarget;
                    el.parentElement.style.setProperty('--read', el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight));
                } : undefined}
                className="treatment-scroll"
                tabIndex={0}
                role="region"
                aria-label={service.name + ' details'}
            >
                <section className="treatment-intro">
                    <img className="treatment-photo" src={mediaUrl(service.photo)} alt={service.name} />
                    <div>
                        <span className="treatment-kicker">Brampton Laser Clinic</span>
                        <h1>
                            {parts.join(' ')} <em>{lastWord}</em>
                        </h1>
                        <p>{service.description}</p>
                        <a className="treatment-book" href={catalog.phone}>
                            Book a consultation ↗
                        </a>
                    </div>
                </section>
                {guide.detail ? (
                    <section data-guide>
                        <p>{guide.blocks[0].text}</p>
                        <TreatmentMedia guide={guide} name={service.name} />
                    </section>
                ) : (
                    guide.blocks && (
                        <details data-guide open>
                            <summary>{service.guide ? 'Facial Vessels guide' : 'Treatment guide'}</summary>
                            <TreatmentMedia guide={guide} name={service.name} />
                            <GuideContent guide={guide} />
                        </details>
                    )
                )}
                {guide.facials && (
                    <section>
                        <h2>Facial treatments</h2>
                        {guide.facials.map((facial) => (
                            <article className="treatment-facial" key={facial.name}>
                                <img src={facial.image} loading="lazy" alt={facial.name} />
                                <div>
                                    <h3>{facial.name}</h3>
                                    <strong>
                                        {facial.minutes} minutes · ${facial.price}
                                    </strong>
                                    <p>{facial.description}</p>
                                </div>
                            </article>
                        ))}
                        <TreatmentMedia guide={guide} name={service.name} />
                    </section>
                )}
                {guide.examples && (
                    <details data-examples>
                        <summary>
                            Before &amp; after <small>{guide.examples.length}</small>
                        </summary>
                        <p>Examples from outside physicians. Individual results vary.</p>
                        {guide.examples[0].ratio && <p>Drag the handle to compare before and after.</p>}
                        <div className="treatment-examples">
                            {guide.examples.map((item) => (
                                <Comparison item={item} key={item.photo} />
                            ))}
                        </div>
                    </details>
                )}
                {guide.studies && (
                    <details data-papers open={!guide.blocks}>
                        <summary>
                            Clinical studies <small>{guide.studies.length}</small>
                        </summary>
                        <p>These studies do not predict individual results.</p>
                        <Publications items={guide.studies} />
                    </details>
                )}
            </div>
        </Dialog>
    );
}
