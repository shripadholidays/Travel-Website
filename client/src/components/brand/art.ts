/**
 * The Plan Your Tours brand art, as plain SVG strings: one source for the logo in the header,
 * the balloon mascot, the home page loader (injected into index.html by vite.config.ts) and the
 * app icons. No DOM or React here, so the Vite config can import it too.
 *
 * Logo: "plany" + a hot air balloon as the o + "urtours", with a dotted flight route that hops
 * from the top of the l to a plane coming down above the last s. Letters are Schibsted Grotesk 800
 * (loaded in index.html, only these letters). Letters, dot, plane, ropes and basket use
 * currentColor, so the parent's text colour sets them for light, dark and photo backgrounds.
 */

// ---------- Logo layout, in font units (font-size 100, letter-spacing -3.5) ----------
// Text widths measured with the loaded font. If the font or spacing changes, measure again.
const W_PLANY = 264.69, W_URTOURS = 351.58, W_P = 60.91, W_L = 27.75;
const O_X = W_PLANY + 3;                  // where the balloon o starts
const O_SIZE = 60;                         // the o's box: 100 balloon units drawn 60 font units wide
const X_URTOURS = O_X + O_SIZE + 3;
const WIDTH = X_URTOURS + W_URTOURS;
const DOT_X = W_P + W_L / 2;               // the route starts on top of the l
const END_X = WIDTH - 16;                  // the plane lands just above the last s
export const ROUTE = `M${DOT_X.toFixed(2)} -92Q${((DOT_X + END_X) / 2).toFixed(2)} -168 ${END_X.toFixed(2)} -86`;
const END_ANGLE = (Math.atan2(82, END_X - (DOT_X + END_X) / 2) * 180 / Math.PI).toFixed(1);
export const LOGO_VIEWBOX = '-10 -134 718 160'; // tight around the drawing: route top to letter tails
const PLANE = 'M14 0C14 -1.6 12 -2 10 -2H3L-4 -11H-7L-3 -2H-9L-12 -6H-14L-12.5 0L-14 6H-12L-9 2H-3L-7 11H-4L3 2H10C12 2 14 1.6 14 0Z';
const FONT = `font-family="'Schibsted Grotesk', 'Helvetica Neue', Arial, sans-serif" font-weight="800"`;

// ---------- The balloon, in balloon units: envelope top -24, widest at y 22, neck 76, basket bottom 100 ----------
const ENV = 'M4 22A46 46 0 0 1 96 22C96 50.52 67.28 57.6 59 76L41 76C32.72 57.6 4 50.52 4 22Z';
// Our sun lines: solid round top, three gaps low down that get wider going down
const BANDS = [[-60, 44], [46.6, 54], [57.6, 63.5], [68.1, 120]]
    .map(([a, b]) => `<rect x="-10" y="${a}" width="120" height="${(b - a).toFixed(1)}"/>`).join('');
const seam = (f: number) => `M50 -24C${50 + f * 60} -12 ${50 + f * 58} 46 ${50 + f * 9} 76`;
const SEAMS = [0, -0.45, 0.45, -0.82, 0.82].map(seam).join('');
const LABEL = (fill: string, extra = '') => `<text x="50" y="35" text-anchor="middle" ${FONT} font-size="34" letter-spacing="-1" fill="${fill}"${extra}>PYT</text>`;

/**
 * Balloon parts. The panel seams and the sun lines are real gaps (masked), so the balloon sits on
 * any background, photos included. With label, PYT is written across it in white and the seams
 * stop just short of the letters. navy: a navy balloon, for the orange app icon. mono: all in the
 * text colour, for use inside coloured buttons.
 */
export function balloonParts(id: string, label = false, navy = false, mono = false) {
    const [a, b, c] = mono ? ['currentColor', 'currentColor', 'currentColor'] : navy ? ['#0F172A', '#0F172A', '#0F172A'] : label ? ['#FB923C', '#F97316', '#EA580C'] : ['#FDBA74', '#F97316', '#EA580C'];
    const defs = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="-24" x2="0" y2="76"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
        + `<clipPath id="${id}e"><path d="${ENV}"/></clipPath>`
        + `<mask id="${id}m" maskUnits="userSpaceOnUse" x="-10" y="-40" width="120" height="150"><rect x="-10" y="-40" width="120" height="150" fill="#fff"/>`
        + `<path d="${SEAMS}" fill="none" stroke="#000" stroke-width="1.6"/>${label ? LABEL('#fff', ' stroke="#fff" stroke-width="7" stroke-linejoin="round"') : ''}</mask>`;
    const body = `<g mask="url(#${id}m)"><g clip-path="url(#${id}e)" fill="url(#${id}g)">${BANDS}</g></g>`
        + (label ? LABEL('#FFFFFF') : '')
        + `<path d="M41 76H59L56.5 82H43.5Z" fill="${mono ? 'currentColor' : '#C2410C'}"/>`
        + '<rect x="46.5" y="81.5" width="7" height="3.2" rx="1" fill="currentColor"/>'
        + '<path d="M43 82L40.5 88M47 82L46.5 88M53 82L53.5 88M57 82L59.5 88" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
        + '<rect x="37.5" y="87.4" width="25" height="3" rx="1.4" fill="currentColor"/>'
        + '<path d="M39 90H61L59.5 100H40.5Z" fill="currentColor"/>'
        + '<path d="M45.5 91.5V98.5M54.5 91.5V98.5M41 95H59" stroke="#000" stroke-opacity=".28" stroke-width="1.1"/>';
    return { defs, body };
}

/** The balloon on its own (the mascot). viewBox leaves room above and below for floating. */
export function balloonSvg(id: string, opts: { label?: boolean; mono?: boolean; className?: string } = {}) {
    const { defs, body } = balloonParts(id, opts.label, false, opts.mono);
    return `<svg viewBox="-2 -28 104 132" class="${opts.className ?? ''}" aria-hidden="true" focusable="false"><defs>${defs}</defs><g class="mascot-body">${body}</g></svg>`;
}

/**
 * The full logo, or one layer of it for the loader: 'base' (letters and the start dot), 'route'
 * (the dotted line) or 'balloon'. Layers share the viewBox, so stacked they form the logo.
 */
export function logoSvg(id: string, opts: { className?: string; title?: string; layer?: 'all' | 'base' | 'route' | 'balloon' } = {}) {
    const layer = opts.layer ?? 'all';
    const has = (l: string) => layer === 'all' || layer === l;
    const { defs, body } = balloonParts(id + 'b');
    const words = (fill: string, extra = '') => `<text x="0" y="0" ${FONT} font-size="100" letter-spacing="-3.5" fill="${fill}"${extra}>plany</text>`
        + `<text x="${X_URTOURS.toFixed(2)}" y="0" ${FONT} font-size="100" letter-spacing="-3.5" fill="${fill}"${extra}>urtours</text>`;
    // The route stays clear of the letters (a gap around them, like ink skipping)
    const letterGap = `<mask id="${id}k" maskUnits="userSpaceOnUse" x="-40" y="-220" width="800" height="300"><rect x="-40" y="-220" width="800" height="300" fill="#fff"/>${words('#000', ' stroke="#000" stroke-width="13" stroke-linejoin="round"')}</mask>`;
    const line = `<g mask="url(#${id}k)"><path d="${ROUTE}" fill="none" stroke="#F97316" stroke-width="6" stroke-linecap="round" stroke-dasharray="0.1 17"/></g>`;
    const plane = `<path d="${PLANE}" fill="currentColor" transform="translate(${END_X.toFixed(2)} -86) rotate(${END_ANGLE}) scale(1.1)"/>`;
    const a11y = layer === 'all' ? `role="img" aria-label="${opts.title ?? 'Plan Your Tours'}"` : 'aria-hidden="true"';
    return `<svg viewBox="${LOGO_VIEWBOX}" class="${opts.className ?? ''}" ${a11y}>`
        + `<defs>${has('balloon') ? defs : ''}${has('route') ? letterGap : ''}</defs>`
        + (has('route') ? line : '')
        + (has('base') ? `<circle cx="${DOT_X.toFixed(2)}" cy="-92" r="7" fill="currentColor"/>` + words('currentColor') : '')
        + (layer === 'all' ? plane : '')
        + (has('balloon') ? `<g transform="translate(${O_X.toFixed(2)} -61) scale(${O_SIZE / 100}) translate(0 24)"><g class="bl-balloon">${body}</g></g>` : '')
        + '</svg>';
}

// ---------- Loader motion, worked out here so the browser only has to move layers ----------
const [VB_X, VB_Y, VB_W, VB_H] = LOGO_VIEWBOX.split(' ').map(Number);
const ROUTE_P0 = [DOT_X, -92], ROUTE_C = [(DOT_X + END_X) / 2, -168], ROUTE_P1 = [END_X, -86];
const quad = (t: number) => [0, 1].map((k) => (1 - t) ** 2 * ROUTE_P0[k] + 2 * (1 - t) * t * ROUTE_C[k] + t * t * ROUTE_P1[k]);
const quadAngle = (t: number) => {
    const d = [0, 1].map((k) => 2 * (1 - t) * (ROUTE_C[k] - ROUTE_P0[k]) + 2 * t * (ROUTE_P1[k] - ROUTE_C[k]));
    return Math.atan2(d[1], d[0]) * 180 / Math.PI;
};
// Even speed along the curve: a table from distance travelled to curve position
const LEN_TABLE = (() => {
    const out: [number, number][] = [[0, 0]];
    let len = 0, prev = quad(0);
    for (let i = 1; i <= 400; i++) { const t = i / 400, pt = quad(t); len += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]); out.push([len, t]); prev = pt; }
    return out.map(([l, t]) => [l / len, t] as [number, number]);
})();
const tAtDistance = (f: number) => { const k = LEN_TABLE.findIndex(([l]) => l >= f); if (k <= 0) return 0; const [l0, t0] = LEN_TABLE[k - 1], [l1, t1] = LEN_TABLE[k]; return t0 + (t1 - t0) * ((f - l0) / (l1 - l0 || 1)); };
// The flight's ease (slow take-off, smooth landing), applied while working out the frames
const easeInOut = (x: number) => { const cb = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
    let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (cb(.45, .2, m) < x) lo = m; else hi = m; } return cb(0, 1, (lo + hi) / 2); };
function flightKeyframes() {
    const plane: string[] = [], reveal: string[] = [], inner: string[] = [];
    const N = 48;
    for (let i = 0; i <= N; i++) {
        const t = tAtDistance(easeInOut(i / N)), [x, y] = quad(t), a = quadAngle(t), at = ((i / N) * 100).toFixed(2);
        plane.push(`${at}%{transform:translate(${((x - VB_X) / VB_W * 100).toFixed(3)}%,${((y - VB_Y) / VB_H * 100).toFixed(3)}%) rotate(${a.toFixed(1)}deg)${i === 0 ? ';opacity:0' : i === 2 || i === N ? ';opacity:1' : ''}}`);
        // The dotted line is shown up to just behind the plane (fully at the end)
        const edge = i === N ? VB_X + VB_W : x - 12, f = Math.min(1, Math.max(0, (edge - VB_X) / VB_W));
        reveal.push(`${at}%{transform:translateX(${(-(1 - f) * 100).toFixed(2)}%)}`);
        inner.push(`${at}%{transform:translateX(${((1 - f) * 100).toFixed(2)}%)}`);
    }
    return `@keyframes bl-fly{${plane.join('')}}@keyframes bl-wipe{${reveal.join('')}}@keyframes bl-wipe-in{${inner.join('')}}`;
}

/**
 * The home page loader, injected into index.html at build time. Hidden unless the page is the
 * home page; the inline script shows it, starts it once the logo font is in (or after 2.5 s),
 * and main.tsx fades it out when the animation is done and the app is on screen.
 *
 * Built from stacked layers (letters, dotted route, balloon, plane) that only ever move or fade,
 * so the browser runs the animation off the main thread and it stays smooth while the site starts
 * up underneath. Timeline: the balloon rises 0.1-1.7 s; at its halfway point (0.9 s) the plane takes
 * off, drawing the route behind it, and lands at 2.8 s. It holds a moment, then the logo fades with a
 * slight lift and the background dissolves just after it, revealing the page.
 */
export function loaderHtml() {
    const start = (DOT_X - VB_X) / VB_W;
    const css = `#brand-loader{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9999;display:flex;align-items:center;justify-content:center;color:#0F172A}
#brand-loader .bl-bg{position:absolute;inset:0;background:#fff;will-change:opacity}
html.dark #brand-loader{color:#FFFCF8}
html.dark #brand-loader .bl-bg{background:#14110F}
#brand-loader.end{pointer-events:none}
#brand-loader.end .bl-stage{opacity:0;transform:translateY(-10px) scale(.985);transition:opacity .6s ease,transform .8s cubic-bezier(.22,1,.36,1)}
#brand-loader.end .bl-bg{opacity:0;transition:opacity .7s ease .2s}
html.bl-lock,html.bl-lock body{overflow:hidden}
#brand-loader[hidden]{display:none}
#brand-loader .bl-stage{position:relative;width:min(80vw,560px);aspect-ratio:${VB_W}/${VB_H};will-change:transform}
#brand-loader .bl-stage svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#brand-loader .bl-layer{position:absolute;inset:0;will-change:transform,opacity}
#brand-loader .bl-route{overflow:hidden;transform:translateX(${(-(1 - start) * 100).toFixed(2)}%)}
#brand-loader .bl-route>div{position:absolute;inset:0;transform:translateX(${((1 - start) * 100).toFixed(2)}%);will-change:transform}
#brand-loader .bl-rise{opacity:0;transform:translateY(22%)}
#brand-loader .bl-plane{position:absolute;inset:0;transform-origin:0 0;opacity:0;will-change:transform,opacity}
#brand-loader .bl-plane svg{position:absolute;left:-${(20 / VB_W * 100).toFixed(3)}%;top:-${(20 / VB_H * 100).toFixed(3)}%;width:${(40 / VB_W * 100).toFixed(3)}%;height:${(40 / VB_H * 100).toFixed(3)}%;right:auto;bottom:auto}
#brand-loader.go .bl-rise{animation:bl-rise 1.6s cubic-bezier(.22,1,.36,1) .1s both}
#brand-loader.go .bl-plane{animation:bl-fly 1.9s linear .9s both}
#brand-loader.go .bl-route{animation:bl-wipe 1.9s linear .9s both}
#brand-loader.go .bl-route>div{animation:bl-wipe-in 1.9s linear .9s both}
@keyframes bl-rise{from{opacity:0;transform:translateY(22%)}30%{opacity:1}to{opacity:1;transform:none}}
${flightKeyframes()}
@media (prefers-reduced-motion:reduce){#brand-loader.go .bl-rise,#brand-loader.go .bl-plane,#brand-loader.go .bl-route,#brand-loader.go .bl-route>div{animation-duration:1ms;animation-delay:0s}}`;
    const js = `(function(){var el=document.getElementById('brand-loader');if(!el)return;
var p=location.pathname;if(p!=='/'&&p!=='/index.html'){el.remove();return;}
var root=document.documentElement;el.hidden=false;root.classList.add('bl-lock');
var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var done=false,hide=function(){if(done||!el.isConnected)return;done=true;root.classList.remove('bl-lock');
el.classList.add('end');setTimeout(function(){el.remove();},1000);};
window.__hideBrandLoader=hide;
var font=document.fonts&&document.fonts.load?document.fonts.load('800 100px "Schibsted Grotesk"','planyourts').catch(function(){}):Promise.resolve();
var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
window.__brandLoader=Promise.race([font,wait(2500)]).then(function(){el.classList.add('go');return wait(still?400:3400);});
setTimeout(hide,9000);})();`;
    const planeSvg = `<svg viewBox="-20 -20 40 40"><path d="${PLANE}" fill="currentColor" transform="scale(1.1)"/></svg>`;
    const html = `<div id="brand-loader" hidden aria-hidden="true"><div class="bl-bg"></div><div class="bl-stage">`
        + `<div class="bl-layer bl-route"><div>${logoSvg('blr', { layer: 'route' })}</div></div>`
        + `<div class="bl-layer">${logoSvg('blb', { layer: 'base' })}</div>`
        + `<div class="bl-layer bl-rise">${logoSvg('blo', { layer: 'balloon' })}</div>`
        + `<div class="bl-plane">${planeSvg}</div>`
        + `</div></div>`;
    return `<style>${css}</style>${html}<script>${js}</script>`;
}

/**
 * App icon: the balloon with PYT on a rounded tile (100 x 100).
 * tile: 'navy' (white rigging), 'light' (navy rigging), 'orange' (navy balloon, navy rigging),
 * or 'auto' (light tile, navy tile when the device is in dark mode; for the favicon).
 * fullBleed: square tile for iOS and Android masks, which round the corners themselves.
 */
export function appIconSvg(opts: { tile: 'navy' | 'light' | 'orange' | 'auto'; fullBleed?: boolean; safeZone?: boolean }) {
    const { defs, body } = balloonParts('ai', true, opts.tile === 'orange');
    const rx = opts.fullBleed ? 0 : 23;
    const fill = { navy: '#0F172A', light: '#F6F4F1', orange: 'url(#aiT)', auto: '#F6F4F1' }[opts.tile];
    const rig = opts.tile === 'navy' ? '#FFFFFF' : '#0F172A';
    const style = opts.tile === 'auto'
        ? '<style>.t{fill:#F6F4F1}.r{color:#0F172A}@media (prefers-color-scheme:dark){.t{fill:#0F172A}.r{color:#FFFFFF}}</style>' : '';
    const tileGrad = opts.tile === 'orange' ? '<linearGradient id="aiT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FB923C"/><stop offset="1" stop-color="#EA580C"/></linearGradient>' : '';
    // Android masks can crop to a circle: keep the balloon inside the middle 80%
    const place = opts.safeZone ? 'translate(24 30.2) scale(.52)' : 'translate(18 25.4) scale(.64)';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${style}<defs>${tileGrad}${defs}</defs>`
        + `<rect class="t" width="100" height="100" rx="${rx}" fill="${fill}"/>`
        + `<g class="r" color="${rig}" transform="${place}">${body}</g></svg>`;
}
