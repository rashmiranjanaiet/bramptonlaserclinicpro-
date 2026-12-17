// BoxGeometry material order: right, left, top, bottom, front, back.
// The monitor and TV front are covered by the clinic photo.
function faces(device, sides) {
    return sides.map(side => '/textures/studio/' + device + '_' + side + '.webp');
}
export const DEVICE_FACES = {
    monitor: faces('monitor', ['right', 'left', 'top', 'bottom', 'back', 'back']),
    tv: faces('tv', ['side', 'side', 'top', 'bottom', 'back', 'back']),
    phone: faces('phone', ['side', 'side', 'side', 'side', 'front', 'back']),
};
