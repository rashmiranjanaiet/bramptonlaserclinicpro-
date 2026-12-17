import prices from './priceList.json';

// Use the eight-column balloon arrangement and pop animation.
// Distinguish the two Full Face rates before the user bursts a balloon.
const services = prices.flatMap(group => group.rows.map(([name, single, pack]) => ({
    symbol: group.facial ? 'Photo Facial ' + name : name === 'Full Face' ? 'Hair Removal Full Face' : name,
    label: '$' + single + ' / 1\n$' + pack + ' / ' + (group.facial ? 4 : 6),
})));

// Warm pearl, citrus, lilac, rose and sea glass. Each family keeps the
// same hue in the floating and hovered textures.
const colors = [
    ['#ffe7cd', '#ff976d', '#bc4436'],
    ['#d9fffa', '#79d6cf', '#217a89'],
    ['#fff4b9', '#ffcc60', '#bd7029'],
    ['#f7e6ff', '#c6a7fa', '#8052ad'],
    ['#ffe0eb', '#ff95b0', '#bc315c'],
    ['#d9efff', '#83bcff', '#5162ae'],
];

const createBalloonTexture = (symbol, index, hovered) => {
    const [light, mid, edge] = colors[index % colors.length];
    const lines = [];
    for (const word of symbol.split(' ')) {
        const i = lines.length - 1;
        if (i >= 0 && lines[i].length + word.length < 10) lines[i] += ' ' + word;
        else lines.push(word);
    }
    const fontSize = Math.min(44, 284 / Math.max(...lines.map(line => line.length)));
    const safeSymbol = lines.map((line, i) => {
        const y = 170 + (i - (lines.length - 1) / 2) * fontSize;
        return '<tspan x="140" y="' + y + '">' + line.replaceAll('&', '&amp;') + '</tspan>';
    }).join('');
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="280" height="420" viewBox="0 0 280 420">
            <defs>
                <radialGradient id="shell" cx="47%" cy="42%" r="57%" fx="38%" fy="25%">
                    <stop stop-color="${light}"/>
                    <stop offset=".53" stop-color="${mid}"/>
                    <stop offset=".86" stop-color="${edge}"/>
                    <stop offset=".98" stop-color="${mid}"/>
                    <stop offset="1" stop-color="${light}"/>
                </radialGradient>
                <linearGradient id="sheen" x2=".24" y2="1">
                    <stop stop-color="#fff" stop-opacity="${hovered ? .95 : .74}"/>
                    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
                </linearGradient>
            </defs>
            <path d="M140 312 C119 340 164 353 141 377 Q125 392 137 412" fill="none" stroke="#795543" stroke-width="3"/>
            <path d="M136 309 L126 332 Q141 338 154 332 L144 309Z" fill="url(#shell)" stroke="${edge}"/>
            <path d="M140 9 C217 9 263 69 263 147 C263 223 209 288 147 313 Q140 317 133 313 C71 288 17 223 17 147 C17 69 63 9 140 9Z"
                fill="url(#shell)" stroke="${edge}" stroke-width="1.6"/>
            <ellipse cx="134" cy="108" rx="100" ry="86" fill="url(#sheen)"/>
            <ellipse cx="${hovered ? 102 : 77}" cy="58" rx="32" ry="12" transform="rotate(-36 77 58)" fill="white" opacity=".84"/>
            <path d="M46 94Q30 128 40 173" stroke="url(#sheen)" stroke-width="7" fill="none" stroke-linecap="round"/>
            <path d="M238 102Q272 219 161 280Q258 197 238 102" fill="#fff" opacity=".36"/>
            <text x="140" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-1"
                fill="#321c2d" stroke="${light}" stroke-width="2" paint-order="stroke">${safeSymbol}</text>
        </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

export const SKILL_BALLOONS = services.map(({ label, symbol }, index) => {
    const column = index % 8;
    const row = Math.floor(index / 8);
    const x = (column - 3.5) * 2.15;
    const y = 4.3 - row * 1.65;

    return {
        texture: createBalloonTexture(symbol, index, false),
        paintedTexture: createBalloonTexture(symbol, index, true),
        label,
        size: 'small',
        aspect: 2 / 3,
        x,
        y,
        z: -0.85 + (column % 3) * 0.25,
        phase: index * 0.37,
    };
});
