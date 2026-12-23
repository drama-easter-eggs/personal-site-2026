/* 會進化的書：n＝填答人數。書用一片一片的面組成，每片自帶透視，照由遠到近的順序疊，不用 preserve-3d */
const W = 351, H = 506;
const STAGES = [
  { id: 'zine', name: '手工小誌', from: 1, to: 99, t: [5, 13], size: .93 },
  { id: 'pocket', name: '口袋書', from: 100, to: 199, t: [24, 34], size: .86 },
  { id: 'paper', name: '平裝書', from: 200, to: 299, t: [44, 56], size: .93 },
  { id: 'hard', name: '精裝書', from: 300, to: 399, t: [62, 74], size: .97 },
  { id: 'deluxe', name: '典藏特刊', from: 400, to: 499, t: [78, 90], size: .95 },
  { id: 'ency', name: '百科全書', from: 500, to: 501, t: [146, 146], size: .97 }
];
const stageOf = n => STAGES.findLast(s => n >= s.from) || STAGES[0];
/* 離下一階段還有幾人。500 人是最終型態，next 會是 undefined */
function upNext(n) {
  const s = stageOf(n), next = STAGES[STAGES.indexOf(s) + 1], from = s.from - (s.from === 1);
  return { stage: s, next, left: next && next.from - n, at: next ? (n - from) / (next.from - from) : 1 };
}
const thick = (n, s = stageOf(n)) => s.t[0] + (s.t[1] - s.t[0]) * Math.min(1, Math.max(0, (n - s.from) / (s.to - s.from)));

/* ---- 材質：開頁時畫一次 ---- */
function tex(w, h, draw, type) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  return `url(${c.toDataURL(type || 'image/png')})`;
}
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(4217);
const pages = (a, b, dark) => tex(256, 4, (g, w, h) => {
  for (let x = 0; x < w; x++) { const v = rnd(); g.fillStyle = v < .3 ? dark : v < .62 ? a : b; g.fillRect(x, 0, 1, h); }
});
const weave = tex(120, 120, (g, w, h) => {
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
    const over = (x + y) / 3 % 2, v = rnd() * .13;
    g.fillStyle = over ? `rgba(255,214,190,${.10 + v})` : `rgba(70,8,0,${.16 + v})`; g.fillRect(x, y, 3, 3);
    g.fillStyle = `rgba(60,5,0,.22)`; over ? g.fillRect(x, y + 2, 3, 1) : g.fillRect(x + 2, y, 1, 3);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,225,200,${rnd() * .05})`; i % 2 ? g.fillRect(0, (rnd() * 40 | 0) * 3, w, 2) : g.fillRect((rnd() * 40 | 0) * 3, 0, 2, h); }
});
const leather = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency=".34" numOctaves="2" seed="8" stitchTiles="stitch"/><feDiffuseLighting surfaceScale="1.15" lighting-color="#fff"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting></filter><rect width="260" height="260" filter="url(#f)"/></svg>`)}")`;
/* 燙金：寬幅反光，之後書轉動時只要平移背景 */
const gold = tex(1200, 700, (g, w, h) => {
  const l = g.createLinearGradient(0, 0, w, h * .9);
  [[0, '#a8742a'], [.09, '#e9c06a'], [.16, '#fff1bd'], [.22, '#e2b256'], [.33, '#b98232'], [.44, '#f1cf80'], [.5, '#fffbe0'], [.55, '#edc66f'], [.68, '#b57e2f'], [.78, '#e6ba60'], [.86, '#fff0ba'], [1, '#b17a2c']].forEach(s => l.addColorStop(...s));
  g.fillStyle = l; g.fillRect(0, 0, w, h);
  const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const v = (rnd() - .5) * 22; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v; } g.putImageData(d, 0, 0);
}, 'image/jpeg');
{
  const r = document.documentElement.style;
  r.setProperty('--grain', makeGrain()); r.setProperty('--weave', weave); r.setProperty('--leather', leather); r.setProperty('--gold', gold);
  r.setProperty('--pages', pages('#fbf6ea', '#efe6d4', '#c9bca6')); r.setProperty('--gilt', pages('#f0cb78', '#e0b253', '#b07a2c'));
}

/* ---- 封面：六個階段共用同一個構圖，材質交給 css ---- */
const art = `<div class="hero"><i class="rays"></i>${cut('books', '100%')}${cut('eye', '62%')}</div>`;
/* 標籤跟著人數換字：不滿百人是「持續增刊中」，之後每滿一百人換一次紀念版，到五百人為止 */
const badge = n => n < 100 ? '持續增刊中' : ['', '兩', '三', '四', '五'][Math.min(5, Math.floor(n / 100)) - 1] + '百人紀念版';
const front = (s, n) => `<div class="ink"><p class="lead">沈伯洋推書潮・讀者觀察</p>
  <h1><span>集體</span><span>販讀誌</span></h1><p class="sub">這是一本<br>會進化的<br>讀者圖鑑</p>${art}</div>
  ${s.id === 'deluxe' || s.id === 'paper' ? '' : label(s, n)}`;
const label = (s, n) => `<p class="status">${s.id === 'hard' ? '<canvas width="640" height="96"></canvas>' : ''}<span>${badge(n)}</span></p>`;
const spine = () => `<b>集體販讀誌</b><i>${svg(24, 24, star(12, 13, 11, 'currentColor', 8))}</i><em>讀者圖鑑</em>`;

/* 一本書：回傳由遠到近排好的面 */
const LENS = 1900, POSE = { rx: -33, ry: -17 }, BULGE = { hard: 15, deluxe: 18, ency: 30 };
function makeBook(n) {
  const s = stageOf(n), T = thick(n, s), root = document.createElement('div'); root.className = `evo ${s.id}`;
  const faces = [];
  const w = W, h = H, hw = w / 2, hh = h / 2, f = T / 2;
  const face = (cls, fw, fh, at, html = '', css = '') => {
    const e = document.createElement('div'); e.className = 'f ' + cls; e.innerHTML = html;
    e.style.cssText = `width:${fw}px;height:${fh}px;${css}`; root.append(e); faces.push([e, at, /front/.test(cls) ? 0 : /case|rim|gap|obi/.test(cls) ? 2 : 1]); return e;
  };
  const F = (cls, x, y, z, fw, fh, html, css) => face(cls, fw, fh, `translate3d(${x}px,${y}px,${z}px)`, html, css);          // 朝前
  const U = (cls, x, y, z, fw, d, html, css) => face(cls, fw, d, `translate3d(${x}px,${y}px,${z}px) rotateX(90deg)`, html, css); // 朝上，z 是後緣
  const R = (cls, x, y, z, d, fh, html, css) => face(cls, d, fh, `translate3d(${x}px,${y}px,${z}px) rotateY(90deg)`, html, css);  // 朝右，z 是前緣
  /* 圓背書脊：一條一條繞過去，內容切片 */
  const arc = (cls, x, aw, top, z0, z1, bulge, html, N = 22) => {
    const zm = (z0 + z1) / 2, r = (z1 - z0) / 2, pt = i => { const a = Math.PI * (1 - i / N); return [zm + r * Math.cos(a), top - bulge * Math.sin(a)]; };
    let run = 0; const segs = []; for (let i = 0; i < N; i++) { const [a, b] = pt(i), [c, d] = pt(i + 1), len = Math.hypot(c - a, d - b); segs.push([a, b, Math.atan2(c - a, d - b), len, run]); run += len; }
    segs.forEach(([z, y, ang, len, off]) => {
      const lit = Math.cos(ang - 1.95);
      face('arc ' + cls, aw, len + .7, `translate3d(${x}px,${y}px,${z}px) rotateX(${ang}rad)`, `<div class="wrap" style="height:${run}px;top:${-off}px">${html}</div><u style="background:${lit > .8 ? `rgba(255,235,215,${(lit - .8) * 1.1})` : `rgba(40,4,0,${Math.min(.62, (.8 - lit) * .6)})`}"></u>`);
    });
  };
  F('shadow', -hw, -hh, -f, w, h);
  if (s.id === 'zine') {
    const k = 5 + Math.round(T / 2.2);
    for (let i = 0; i < k; i++) {
      const j = q => ((i * q) % 7 - 3) / 3, z = -f + T * i / k;
      face('leafs' + (i % 3 === 1 ? ' tint' : ''), w + j(4) * 1.5, h + j(2) * 2, `translate3d(${-hw + j(3) * 2.4}px,${-hh + j(5) * .8}px,${z}px) rotateZ(${j(6) * .32}deg)`);
    }
    F('front', -hw, -hh, f, w, h, front(s, n) + `<svg class="thread" viewBox="0 0 351 40">${thread()}</svg>`);
  } else if (s.id === 'pocket' || s.id === 'paper') {
    R('pages', hw, -hh, f, T, h); U('spine', -hw, -hh, -f, w, T, spine());
    F('front', -hw, -hh, f, w, h, front(s, n));
    if (s.id === 'paper') { const oh = 92; R('obi side', hw + .6, hh - oh, f + .6, T, oh); F('obi', -hw - .6, hh - oh, f + 1, w + 1.2, oh, label(s, n)); }
  } else {
    const B = s.id === 'ency' ? 9 : 6, lip = s.id === 'ency' ? 8 : 6, bulge = BULGE[s.id];
    /* 後硬殼 */
    R('edge', hw, -hh, -f + B, B, h); F('inside', -hw, -hh, -f + B, w, h);
    /* 內頁與堵頭布 */
    if (s.id === 'ency') tabs(R, F, hw, hh, f, T);
    R('pages', hw - lip, -hh + 1, f - B, T - 2 * B, h - lip, '<i class="band"></i>');
    if (s.id === 'deluxe') F('ribbon', hw - lip - 1, -hh + 96, 6, 60, 250, svg(60, 250, `<path d="M0 6C22 2 34 14 33 44C32 84 22 100 25 150L24 214l9-9 9 11L43 150C40 104 52 84 52 40C52 0 26-6 0-4z" fill="#2b8745"/><path d="M0 6C22 2 34 14 33 44C32 84 22 100 25 150" fill="none" stroke="#0d4a20" stroke-opacity=".5" stroke-width="3"/><path d="M42 10C49 30 42 70 37 100L36 204" fill="none" stroke="#9fe0ae" stroke-opacity=".5" stroke-width="3"/>`));
    /* 書脊側面的弧形封口 */
    R('cap', hw - 1, -hh - bulge, f, T, bulge + 1, `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%"><path d="M0 100C4 -32 96 -32 100 100z" fill="var(--cap)"/></svg>`);
    arc('spine', -hw, w, -hh, -f, f, bulge, s.id === 'ency' ? encySpine() : spine());
    if (s.id === 'ency') RIBS.forEach(x => arc('rib', -hw + x, 9, -hh, -f - 1, f + 1, bulge + 5, ''));
    R('edge', hw, -hh, f, B, h);
    F('front', -hw, -hh, f, w, h, front(s, n) + (s.id === 'ency' ? '<i class="hide"></i><i class="corner c"></i><i class="corner d"></i>' : ''));
    if (s.id === 'deluxe') {
      const g = 5, th = 5, ch = 150, y = hh - ch + 10, X = hw + g + th, Z = f + g + th;
      F('gap', -hw, y - 26, f + .5, w, 40);
      R('case side', X, y, Z, T + 2 * (g + th), ch);
      U('rim', hw + g, y, -Z, th, 2 * Z); U('rim', -X, y, Z - th, X - 44, th); U('rim', 44, y, Z - th, X - 44, th);
      F('case', -X, y, Z, 2 * X, ch, `<i class="notch"></i>` + label(s, n));
    }
  }
  const silver = root.querySelector('.status canvas');
  root.foil = silver ? foil(silver) : () => {}; root.foil(.1, .1);
  /* 轉到某個角度。away（0–1）是翻開前的準備：轉正、書盒或書腰往下滑走、封面以外的面淡出 */
  root.pose = (rx = POSE.rx, ry = POSE.ry, away = 0, squash = 1) => {
    const base = `perspective(${LENS}px) scaleY(${squash}) rotateX(${rx}deg) rotateY(${ry}deg) `, gone = away * away * 190, dim = Math.min(1, (1 - away) * 2.5);
    for (const [e, at, kind] of faces) { e.style.transform = base + (kind === 2 && gone ? `translateY(${gone}px) ` : '') + at; if (kind) e.style.opacity = e.className === 'f shadow' ? .4 * dim : kind === 2 ? Math.min(1, (1 - away) * 1.6) : dim; }
    root.style.setProperty('--gx', (ry - POSE.ry) / 24); root.style.setProperty('--gy', (rx - POSE.rx) / 20);
  };
  /* 平放時投影在畫面上的範圍，用來決定放多大 */
  const X = hw + ({ deluxe: 40, ency: 40 }[s.id] || 0), top = -hh - (BULGE[s.id] || 0), a = POSE.rx * Math.PI / 180, b = POSE.ry * Math.PI / 180, box = [1e9, 1e9, -1e9, -1e9];
  for (const x of [-hw, X]) for (const y of [top, hh]) for (const z of [-f, f]) {
    const u = x * Math.cos(b) + z * Math.sin(b), q = z * Math.cos(b) - x * Math.sin(b), v = y * Math.cos(a) - q * Math.sin(a), d = LENS / (LENS - y * Math.sin(a) - q * Math.cos(a));
    box[0] = Math.min(box[0], u * d); box[1] = Math.min(box[1], v * d); box[2] = Math.max(box[2], u * d); box[3] = Math.max(box[3], v * d);
  }
  root.box = box; root.stage = s; root.T = T; root.pose(); return root;
}
/* 百科全書的書脊：竹節把它分成幾格，中間是書名，兩側是燙金的星星 */
const RIBS = [20, 71, 271, 322];
const encySpine = () => RIBS.map(x => `<s style="left:${x - 5}px"></s><s style="left:${x + 13}px"></s>`).join('') + `<b>集體販讀誌</b>${[50, 301].map(x => `<i style="left:${x - 14}px">${svg(24, 24, star(12, 13, 11, 'currentColor', 8))}</i>`).join('')}`;
/* 手縫線：四個孔，線繞過上緣 */
function thread() {
  const xs = [34, 128, 223, 317], y = 19, one = d => `<path d="${d}" stroke="#5a1208" stroke-opacity=".45" stroke-width="4.4" transform="translate(1 2)"/><path d="${d}" stroke="#f7efdc" stroke-width="3.6"/><path d="${d}" stroke="#a99b80" stroke-width="3.6" stroke-dasharray="1 3.4" stroke-opacity=".75"/>`;
  return `<g fill="none" stroke-linecap="round">${xs.map(x => `<circle cx="${x}" cy="${y}" r="4.6" fill="#3a0d05"/>`).join('')}${one(`M2 ${y - .4}Q80 ${y + 1.4} 128 ${y}T349 ${y}`)}${xs.map((x, i) => one(`M${x} ${y}L${x + [1, -1, 1.4, 0][i]} 0`)).join('')}${one(`M317 ${y}c-9 6-17 9-15 17`)}${one(`M317 ${y}c4 8 10 10 9 19`)}</g>`;
}
/* 百科全書的索引標籤：對應書裡的章節 */
function tabs(R, F, hw, hh, f, T) {
  const names = ['推薦', '原因', '初識', '加購', '花費', '興趣', '通路', '紙條'], m = names.length - 1;
  names.forEach((t, i) => F('tab', hw - 10 + (T - 50) * i / m * .36, -hh + 40 + i * 49, -f + 22 + (T - 50) * i / m, 39, 40, `<span>${t}</span>`));
}
