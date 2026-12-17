import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ClinicJourney from './components/ClinicJourney';

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <ClinicJourney />
    </StrictMode>,
);
