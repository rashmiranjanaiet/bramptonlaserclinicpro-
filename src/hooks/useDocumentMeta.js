import { useEffect, useRef } from 'react';
import { SECOND_DOOR_URL } from '../config/clinicTour';
import { useScene } from '../context/SceneContext';

/**
 * useDocumentMeta — Dynamic Meta Tags & Virtual Routing (History API)
 * 
 * Updates the browser URL, page title, and meta description
 * whenever the user enters/exits a 3D room. Also handles the
 * browser back/forward buttons for seamless navigation.
 */

const ROOM_META = {
    null: {
        path: '/',
        title: 'Brampton Laser Clinic',
        description: 'Explore treatments, Dermaloca facials, clinical studies and prices at Brampton Laser Clinic.',
    },
    about: {
        path: '/about',
        title: 'Price List — Brampton Laser Clinic',
        description: 'Fly through the clinic’s published single treatment and package prices.',
    },
    gallery: {
        path: '/gallery',
        title: 'Treatments — Brampton Laser Clinic',
        description: "Explore nine treatments in the Brampton Laser Clinic rooftop gallery.",
    },
    studio: {
        path: '/studio',
        title: 'Clinical Studies — Brampton Laser Clinic',
        description: "Browse publications and before-and-after photos at Brampton Laser Clinic.",
    },
    contact: {
        path: '/contact',
        title: 'Online — Brampton Laser Clinic',
        description: "Find Brampton Laser Clinic on the map, call the clinic or visit its social pages.",
    },
};

// Map URL paths back to room IDs for deep linking
const PATH_TO_ROOM = {
    '/': null,
    '/about': 'about',
    '/gallery': 'gallery',
    '/studio': 'studio',
    '/contact': 'contact',
};

/**
 * Returns the room ID that the initial URL points to (for deep linking).
 * Call this once at app startup to determine if we need to auto-teleport.
 */
export function getInitialRoomFromUrl() {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    return PATH_TO_ROOM[path] !== undefined ? PATH_TO_ROOM[path] : null;
}

export function useDocumentMeta(web) {
    const { currentRoom, teleportTo, hasEntered } = useScene();
    const isHandlingPopState = useRef(false);
    const lastPushedRoom = useRef(undefined); // Track what we last pushed to avoid duplicates

    // Update document meta and URL when room changes
    useEffect(() => {
        if (web) return;
        const roomKey = currentRoom === null ? 'null' : currentRoom;
        const meta = ROOM_META[roomKey] || ROOM_META['null'];

        // Update the page title
        document.title = meta.title;

        // Update meta description
        const descTag = document.querySelector('meta[name="description"]');
        if (descTag) {
            descTag.setAttribute('content', meta.description);
        }

        // Update OG meta tags
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', meta.title);

        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', meta.description);

        // Push to browser history (only if not handling a popstate event and room actually changed)
        if (!isHandlingPopState.current && lastPushedRoom.current !== currentRoom) {
            // Use replaceState for the very first load, pushState for subsequent navigations
            if (lastPushedRoom.current === undefined) {
                const entry = location.pathname + location.hash === SECOND_DOOR_URL ? SECOND_DOOR_URL : meta.path;
                window.history.replaceState({ room: currentRoom }, '', entry);
            } else {
                window.history.pushState({ room: currentRoom }, '', meta.path);
            }
            lastPushedRoom.current = currentRoom;
        }

        isHandlingPopState.current = false;
    }, [currentRoom, web]);

    // Handle browser back/forward buttons
    useEffect(() => {
        const handlePopState = (event) => {
            if (web || event.state?.view) return;
            isHandlingPopState.current = true;
            const targetRoom = event.state?.room ?? null;
            lastPushedRoom.current = targetRoom;

            if (targetRoom === null) {
                // Going back to corridor — we don't teleport, just need to trigger exit
                // The SceneContext requestExit will handle the animation
                // For now, we update meta immediately
                const meta = ROOM_META['null'];
                document.title = meta.title;
            } else if (hasEntered) {
                // Teleport to the target room
                teleportTo(targetRoom);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [teleportTo, hasEntered, web]);
}
