import { lazy } from 'react';

// Each module starts its own texture requests. Hover, touch, and the map
// share the same imports as React, so the door animation can cover loading.
const rooms = {
    gallery: () => import('./Gallery/GalleryRoom'),
    studio: () => import('./Studio/StudioRoom'),
    about: () => import('./About/AboutRoom'),
    contact: () => import('./Contact/ContactRoom'),
};

export const GalleryRoom = lazy(rooms.gallery);
export const StudioRoom = lazy(rooms.studio);
export const AboutRoom = lazy(rooms.about);
export const ContactRoom = lazy(rooms.contact);

export function prepareRoom(id) {
    // A speculative network failure should still allow React to try on entry.
    rooms[id]?.().catch(() => {});
}
