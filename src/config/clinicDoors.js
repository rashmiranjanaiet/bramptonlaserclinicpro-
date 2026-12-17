// Shared by the corridor, the physical hinges and the guided visit.
export const WALL_X_OUTER = 3.5;
export const WALL_X_INNER = 1.7;
export const DOOR_Z_SPAN = 4;
export const WALL_ANGLE = Math.atan2(WALL_X_OUTER - WALL_X_INNER, DOOR_Z_SPAN);
export const DOOR_TILT = WALL_ANGLE + 0.1;
export const FIRST_SEGMENT_Z = 10;

export const clinicDoors = [
    {
        id: 'gallery',
        roomId: 'gallery',
        relativeZ: -18,
        side: 'left',
        label: 'THE GALLERY',
        icon: '◈',
        color: '#f5efe6'
    },
    {
        id: 'studio',
        roomId: 'studio',
        relativeZ: -32,
        side: 'right',
        label: 'THE STUDIO',
        icon: '▶',
        color: '#e6f5ef'
    },
    {
        id: 'about',
        roomId: 'about',
        relativeZ: -48,
        side: 'left',
        label: 'THE ABOUT',
        icon: '★',
        color: '#efe6f5',
        enterDistance: 25 // Enter deep into the room (clouds are far back)
    },
    {
        id: 'connect',
        roomId: 'contact',
        relativeZ: -62,
        side: 'right',
        label: "LET'S CONNECT",
        icon: '✉',
        color: '#f5e6e6'
    },
];
