// Anchor the hips over the centre tile and the contact shadows at the soles
// (% of the pose image). Two services share the same upper-left gesture.
const pointingUpperLeft = {
    pose: 7, side: 'left', anchor: 50, feet: [[38, 99], [66, 99]],
};

export const clinicScenes = [
    { anchor: 45, feet: [[31, 96], [58, 99]] },
    {
        photo: '01-portrait', title: 'Laser Hair', accent: 'Removal',
        description: 'Precision laser hair removal for your face in a private, relaxing space in Brampton.',
        side: 'left', focus: '55% 42%', anchor: 51, feet: [[35, 99], [69, 99]],
    },
    {
        photo: '02-lash-extensions', title: 'Lash', accent: 'Extensions',
        description: 'Explore lash extensions with a style suited to you.',
        side: 'right', focus: '74% 48%', anchor: 42, feet: [[39, 99]],
    },
    {
        photo: '03-microblading', accent: 'Microblading',
        description: 'Explore eyebrow shaping and fine, hair-like strokes.',
        ...pointingUpperLeft, focus: '39% 36%',
    },
    {
        photo: '04-lash-lift', title: 'Lash', accent: 'Lift',
        description: 'Discover a lift for your natural lashes.',
        side: 'left', focus: '42% 46%', anchor: 65, feet: [[45, 99], [82, 99]],
    },
    {
        photo: '05-laser-hair-removal', title: 'Laser Hair', accent: 'Removal',
        description: 'Explore laser hair removal options for your legs and body.',
        side: 'right', focus: '67% 50%', anchor: 40, feet: [[40, 99]],
    },
    {
        photo: '06-skin-typing', title: 'Skin', accent: 'Typing',
        description: 'Ask how your skin type informs treatment choices.',
        side: 'right', focus: '51% 50%', anchor: 40, feet: [[24, 99], [63, 99]],
    },
    {
        photo: '07-skin-rejuvenation', title: 'Skin', accent: 'Rejuvenation',
        description: 'Discuss visible skin tone and pigmentation concerns.',
        ...pointingUpperLeft, focus: '60% 46%',
    },
    {
        photo: '08-facial-vessels', title: 'Facial', accent: 'Vessels',
        description: 'Explore options for visible facial vessels.',
        side: 'right', focus: '50% 43%', anchor: 50, feet: [],
    },
];

export const LAST_SERVICE = clinicScenes.length - 1;
export const ENTRY_Z = 11;
const STEP_DISTANCE = 0.4;
export const TOUR_END_Z = ENTRY_Z - LAST_SERVICE * STEP_DISTANCE;

export function stepAt(z) {
    if (z < TOUR_END_Z) return null;
    return Math.max(0, Math.round((ENTRY_Z - z) / STEP_DISTANCE));
}

export function moveInCorridor(z, distance) {
    const step = stepAt(z);
    // Returning from the rooms always lands on the last pose, even after a big swipe.
    if (step === null) return Math.min(z - distance, TOUR_END_Z);
    const next = Math.max(0, step + Math.sign(distance));
    return next > LAST_SERVICE ? TOUR_END_Z - 3 : ENTRY_Z - next * STEP_DISTANCE;
}

export const EXIT_OPEN_DISTANCE = 7.5;
export const SECOND_DOOR_URL = '/#second-door';


// The entrance at z=15 belongs to the prologue. The first exit is 80 units later.
export function exitDoorAhead(z, segmentLength = 80) {
    return 15 - Math.max(1, Math.ceil((15 - z) / segmentLength)) * segmentLength;
}

// Park in front of the first corridor exit, clear of the auto-open threshold.
export const SECOND_DOOR_Z = exitDoorAhead(0) + EXIT_OPEN_DISTANCE + 2;
