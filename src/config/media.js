import { preferCompact } from '../utils/network';

// Vite resolves these to URLs at build time. No alternate bytes are fetched
// unless the browser actually uses one of the URLs.
const variants = import.meta.glob('../media-lite/**/*.{webp,mp4}', {
    eager: true,
    query: '?url',
    import: 'default',
});

// Make a single decision per page so the preloader, CSS and WebGL reuse
// exactly the same file even if the network changes during the tour.
const entry = performance.getEntriesByType('resource').find(
    item => item.initiatorType === 'script' && item.name.startsWith(location.origin + '/assets/index-')
);
const compact = preferCompact(navigator.connection, entry);

export function mediaUrl(path) {
    return compact ? variants['../media-lite' + path] ?? path : path;
}

export const welcomeArt = mediaUrl('/images/clinic/welcome.webp');
export const entrancePhoto = mediaUrl('/textures/entrance/champagne-clinic.webp');
export const pricePhoto = file => mediaUrl('/images/prices/' + file);
