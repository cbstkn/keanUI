// Each print is a self-contained SVG so a downloaded illustration matches its preview.
const shape = (fill, path) => `<path fill="${fill}" d="${path}"/>`;
const circle = (fill, x, y, r) => `<circle fill="${fill}" cx="${x}" cy="${y}" r="${r}"/>`;
const sequence = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const gradient = (id, [a, b]) => `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const pine = (x, y, height, ink) => `<g transform="translate(${x} ${y}) scale(${height / 100})">` +
  shape(ink, 'M0-100 -12-63 -7-65 -17-39 -10-41 -23-9 -3-12 -3 0H3V-12L22-9 10-42 17-39 6-67 12-64Z') + '</g>';
const birds = (x, y) => `<path fill="none" stroke="#26294d" stroke-width="2.4" d="M${x} ${y}q8-2 12 4q2-9 10-10m16 18q6-2 9 2q2-6 7-7m-28 15q5-1 7 3q1-5 5-6"/>`;
const sun = (x, y, r, color = '#fff6c1') => circle(color, x, y, r);
function scene(id, group, sky, ground, layers) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="960" viewBox="0 0 500 300">
    <defs>${gradient('sky', sky)}${gradient('land', ground)}</defs>
    <path fill="url(#sky)" d="M0 0H500V300H0Z"/>${layers}</svg>`;
  return { id, group, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
}

const mountains = (palette) => {
  const [back, front, dark] = palette;
  return shape(back, 'M0 176 85 105 111 122 210 37 255 83 283 64 379 142 462 115 500 146V205H0Z') +
    shape('#fff6de', 'M149 89 210 37 255 83 283 64 338 109 284 81 266 99 223 73 216 85 193 68 188 85 178 78Z') +
    shape(front, 'M0 105 30 134 54 135 134 163 226 183 378 146 426 157 500 127V212H0Z') +
    shape('url(#land)', 'M0 185H500V300H0Z') +
    shape(back, 'M125 185 215 214 245 206 268 222 365 185Z') +
    sequence(15, (i) => shape('#ffffff66', `M${(i * 97) % 387} ${190 + i * 6}h${22 + (i * 17) % 60}l-9 1.6h-46Z`)) +
    shape(dark, 'M0 200Q107 239 223 255L295 300H0ZM500 156Q414 195 312 195L500 209Z') +
    sequence(10, (i) => pine(i * 19, 225 + i * 3.2, 42 + (i * 47) % 85 - i * 4, dark)) +
    pine(22, 234, 151, dark) + pine(484, 200, 96, dark) + pine(443, 196, 60, dark);
};
const sea = (far, near, highlight) =>
  shape('url(#land)', 'M0 147H500V300H0Z') +
  sequence(22, (i) => shape(highlight, `M${(i * 187) % 482} ${150 + (i * 29) % 122}l${29 + i * 1.5} -1 -9 2Z`)) +
  shape(far, 'M0 128 66 138 169 145 185 155H0ZM500 121 439 136 372 140 330 157H500Z') +
  shape(near, 'M0 144 32 148 79 168 126 176 138 199 180 215H0ZM500 161 435 176 407 200 369 211 328 250 500 231Z');
const boat = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})"><path fill="#fffbed" d="M-23-4H-2V-68ZM2-49V-4H16Z"/><path fill="#182747" d="M-27 0H23L14 7H-17Z"/></g>`;
const dunes = (ridge, crest, front) =>
  shape(ridge, 'M0 190Q62 192 155 140T371 127L500 152V300H0Z') +
  shape('url(#land)', 'M0 125C194 138 173 267 500 147V300H0Z') +
  shape(crest, 'M500 132C350 156 367 235 123 280L500 300Z') +
  shape(front, 'M0 189C224 181 295 314 500 230V300H0Z');
const stars = sequence(64, (i) => circle('#fffbdf', (i * 53) % 499, (i * i * 7) % 142, i % 4 === 0 ? 1.4 : 0.65));

export const landscapes = [
  scene(0, 'mountains', ['#2287e0', '#ffffda'], ['#70e1ec', '#0072a7'],
    sun(371, 78, 42) + mountains(['#649dc7', '#246098', '#113563']) + birds(78, 60)),
  scene(1, 'coasts', ['#fe7856', '#ffe8ad'], ['#ffb778', '#df5c68'],
    sun(199, 98, 56) + sea('#de6970', '#90395e', '#ffe795') +
    boat(229, 197, 0.91) + boat(276, 174, 0.38) + birds(306, 77) +
    shape('#50265b', 'M0 152Q91 193 137 247L256 300H0ZM500 187 421 229 401 263 309 300H500Z')),
  scene(2, 'dunes', ['#75cdf0', '#fff8c9'], ['#ff9b50', '#de4c18'],
    sun(321, 99, 62, '#fffada') + dunes('#f0b056', '#bb3926', '#76202a') + birds(104, 71) +
    shape('#ffcb72', 'M0 125Q79 130 163 177Q63 135 0 154Z')),
  scene(3, 'coasts', ['#68c4de', '#faf3c6'], ['#43bfbd', '#006f8e'],
    sea('#3993a0', '#06606c', '#ccf6d5') + boat(162, 192, 1.21) + birds(238, 70) +
    shape('#033b4b', 'M0 182 117 253 216 272 254 300H0ZM500 197 459 221 431 259 363 274 329 300H500Z') +
    shape('#faf7d9', 'M402 148 410 77 425 77 433 146Z') + shape('#e85539', 'M408 89H427L429 107H405ZM402 77H433L417 62Z')),
  scene(4, 'mountains', ['#a893de', '#ffdfbe'], ['#ffd6b5', '#d671a5'],
    sun(324, 76, 43, '#fff1d2') + '<g transform="translate(500 0) scale(-1 1)">' +
    mountains(['#dc8baf', '#9867a6', '#48366e']) + '</g>'),
  scene(5, 'dunes', ['#324e8d', '#fbba91'], ['#f8cb97', '#e97962'],
    stars + sun(110, 67, 25) + dunes('#ffab63', '#c75550', '#652c59') +
    shape('#421c46', 'M0 206C162 189 196 329 500 255V300H0Z')),
  scene(6, 'mountains', ['#241852', '#479fc0'], ['#76bfd7', '#1d336b'],
    stars + sun(407, 55, 25) + mountains(['#606eaf', '#264989', '#101f48'])),
  scene(7, 'dunes', ['#ffb590', '#ffdfaa'], ['#f7b76c', '#e58336'],
    sun(290, 109, 78) + dunes('#ffce77', '#ce6d31', '#004e54') +
    shape('#037974', 'M0 166Q155 194 176 248Q45 265 0 254Z') + birds(103, 55) +
    shape('#083747', 'M0 192Q154 188 258 300H0ZM68 213Q84 98 68 72Q99 103 85 224Z') +
    shape('#083747', 'M69 80Q83 24 156 66Q109 52 69 80Q148 56 139 126Q99 74 69 80Q79 6 13 32Q53 36 69 80Q28 52 0 107Q33 74 69 80Q16 108 35 148Q37 114 69 80Z')),
  scene(8, 'coasts', ['#87cfc0', '#fff8c9'], ['#74cdc1', '#128184'],
    sun(156, 72, 39) + sea('#5aa37d', '#216c5c', '#fdfacf') + boat(295, 182, 0.69) +
    shape('#0b4845', 'M0 115Q109 160 110 190T287 269L500 294V300H0Z') +
    sequence(7, (i) => pine(500 - i * 14, 242 + i, 143 - i * 11, '#0b4845')) +
    shape('#0b4845', 'M500 177 450 224 366 263 329 300H500Z')),
];
