import { useEffect, useRef, useState } from 'react';
import { address, CLINIC_SIGNS } from '../../config/contactLinks';
import prices from '../../config/priceList.json';
import topics from '../../config/clinicalStudies.json';
import { StudySheet } from './ClinicalStudies';
import '../../styles/ClinicFooter.scss';

const [review, facebook, maps, instagram, phone] = CLINIC_SIGNS;
const icons = {
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.4" /><circle cx="17.5" cy="6.5" r=".6" /></>,
    facebook: <path fill="currentColor" stroke="none" d="M14 22v-9h3l.5-3.6H14V7c0-1.2.4-2 2-2h1.8V2a22 22 0 0 0-3-.2c-3.3 0-5 1.9-5 5v2.6H7V13h2.8v9Z" />,
    pin: <><path d="M12 22S4 14.8 4 9a8 8 0 0 1 16 0c0 5.8-8 13-8 13Z" /><circle cx="12" cy="9" r="2.7" /></>,
    call: <path d="M6.2 3H4a2 2 0 0 0-2 2c0 9 8 17 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2c-3-1-6-4-7-7l2-2-2-5Z" />,
};

function Icon({ name }) {
    return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

function ClinicSheet({ title, close, children }) {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        el.showModal();
        return () => el.close();
    }, []);
    return <dialog className="clinic-sheet" ref={ref} aria-label={title} onCancel={close}>
        <header><h2>{title}</h2><button aria-label="Close" onClick={close}>×</button></header>
        <div>{children}</div>
    </dialog>;
}

function PriceList({ close }) {
    const [index, select] = useState(0);
    const group = prices[index];
    return <ClinicSheet title="Price List" close={close}>
        <nav>{prices.map((item, i) => <button key={item.title} aria-pressed={i === index}
            onClick={() => select(i)}>{item.title}</button>)}</nav>
        <table key={index}>
            <thead><tr><th>Service</th><th>1 treatment</th><th>{group.facial ? 4 : 6} treatments</th></tr></thead>
            <tbody>{group.rows.map(([name, single, pack]) =>
                <tr key={name}><td>{name}</td><td>${single.toLocaleString('en-CA')}</td><td>${pack.toLocaleString('en-CA')}</td></tr>)}</tbody>
        </table>
        <p>Please call <a href={phone.href}>647-709-2737</a> to confirm current rates and availability.</p>
    </ClinicSheet>;
}

export default function ClinicFooter({ open, detail, home }) {
    const close = () => open(null);
    const topic = topics.find(item => item.slug === detail);
    return <footer className="clinic-footer" id="visit">
        <div className="footer-brand">
            <button aria-label="Home" onClick={() => home()}><img src="/treatments/web/clinic.png" alt="Brampton Laser Clinic" /></button>
            <div>
                <a href={instagram.href} target="_blank" rel="noreferrer" aria-label="Instagram"><Icon name="instagram" /></a>
                <a href={facebook.href} target="_blank" rel="noreferrer" aria-label="Facebook"><Icon name="facebook" /></a>
            </div>
        </div>
        <nav aria-label="Explore">
            <h2>Explore</h2>
            <button onClick={() => home()}>Home</button>
            <button onClick={() => open('studies')}>Clinical Studies</button>
            <button onClick={() => open('prices')}>Price List</button>
            <button onClick={() => open(8)}>Dermaloca Facials</button>
            <button onClick={() => open('before-after')}>Before &amp; After</button>
            <a href="#guides">Treatments</a>
            <a href="#testimonials">Testimonials</a>
            <a href={maps.href} target="_blank" rel="noreferrer">Location</a>
        </nav>
        <figure id="testimonials" tabIndex={-1}>
            <img src="/treatments/web/client-stories.png" width="1086" height="1448" loading="lazy" alt="Client stories · Testimonials coming soon" />
        </figure>
        <div className="footer-contact">
            <h2>Visit &amp; contact</h2>
            <a href={maps.href} target="_blank" rel="noreferrer"><Icon name="pin" />{address}</a>
            <a href={phone.href}><Icon name="call" />647-709-2737</a>
            <a href={review.href} target="_blank" rel="noreferrer">Read Google reviews <span>↗</span></a>
        </div>
        <small>© Brampton Laser Clinic</small>
        {detail === 'prices' && <PriceList close={close} />}
        {detail === 'studies' && <ClinicSheet title="Clinical Studies" close={close}>
            {topics.map(item => <button className="footer-study" key={item.slug} onClick={() => open(item.slug)}>
                <img src={item.screen} alt="" />{item.name} <span>↗</span>
            </button>)}
        </ClinicSheet>}
        {topic && <StudySheet initial={topic} onIndex={() => open('studies')} onClose={close} />}
    </footer>;
}
