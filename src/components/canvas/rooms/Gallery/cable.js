// Coordinates are fractions of the visible frustum height.
export const cableHeight = (u) => 0.193 + 0.146 * u * u;
export const visibleCount = 5;
export const centre = (visibleCount - 1) / 2;
export const spacing = (aspect) => (aspect < 0.9 ? 0.188 : 0.161);
export const lanternScale = (aspect) => Math.min(0.096, aspect * 0.17);
export const focusX = (aspect) => (aspect < 0.9 ? -0.377 : -0.31);
export const focusScale = (aspect) => Math.min(0.255, aspect * 0.32);

export function lanternWindow(services, first) {
    // Keep a neighbour just outside either end so it slides in on the same
    // frame that the opposite lantern slides out, even across the wrap.
    return Array.from({ length: visibleCount + 2 }, (_, i) => {
        const position = first + i - 1;
        const index = ((position % services.length) + services.length) % services.length;
        return { position, index, service: services[index], visible: i > 0 && i <= visibleCount };
    });
}
