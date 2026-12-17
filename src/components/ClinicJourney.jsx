import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { preload } from 'react-dom';
import { entrancePhoto, welcomeArt } from '../config/media';
import { SECOND_DOOR_URL } from '../config/clinicTour';
import '../styles/ClinicJourney.scss';

const Clinic = lazy(() => import('../App'));
const Website = lazy(() => import('./ui/TreatmentsPage'));
const onWebsite = () => /^\/treatments\/?$/.test(location.pathname);
const directVisit = onWebsite();
const initialView = directVisit ? 'web' : location.hash === '#second-door' ? 'door' : 'entrance';

// Give the welcome screen and entrance a head start while WebGL loads.
if (!directVisit) {
    preload(welcomeArt, { as: 'image', fetchPriority: 'high' });
    if (initialView === 'entrance') {
        preload(entrancePhoto, { as: 'image', crossOrigin: 'anonymous', fetchPriority: 'high' });
    }
}

// Both surfaces stay mounted after their first visit. Only the visible surface
// receives input. The WebGL render loop sleeps while a visitor reads.
export default function ClinicJourney() {
    const [view, setView] = useState(initialView);
    const [visited, setVisited] = useState(directVisit);
    const [clinicRequested, setClinicRequested] = useState(!directVisit);
    const [ready, setReady] = useState(false);
    const web = view === 'web' || (directVisit && !ready);
    const onReady = useCallback(() => setReady(true), []);

    const openWeb = useCallback(() => {
        if (onWebsite()) return;
        history.replaceState({ room: null, view: 'door' }, '', SECOND_DOOR_URL);
        history.pushState({ view: 'web' }, '', '/treatments');
        setVisited(true);
        setView('web');
    }, []);

    const enterClinic = useCallback((next = 'tour') => {
        if (!onWebsite()) return;
        history.replaceState({ room: null, view: next }, '', next === 'door' ? SECOND_DOOR_URL : '/');
        setClinicRequested(true);
        setView(next);
    }, []);

    useEffect(() => {
        const restore = event => {
            if (onWebsite()) {
                setVisited(true);
                setView('web');
            } else {
                setClinicRequested(true);
                setView(event.state?.view || 'door');
            }
        };
        window.addEventListener('popstate', restore);
        return () => window.removeEventListener('popstate', restore);
    }, []);

    return <>
        <div className="journey-clinic" inert={web} style={{ '--welcome-art': 'url("' + welcomeArt + '")' }}>
            {clinicRequested && <Suspense fallback={directVisit ? null : <div className="preloader__preview" />}>
                <Clinic web={web} view={view} directVisit={directVisit} onReady={onReady} openWeb={openWeb} />
            </Suspense>}
        </div>
        {visited && <div className="journey-web" inert={!web}>
            <Suspense fallback={null}>
                <Website active={web} enterClinic={enterClinic} />
            </Suspense>
            {web && view !== 'web' && <span className="journey-wait" role="status">Opening the 3D clinic…</span>}
        </div>}
    </>;
}
