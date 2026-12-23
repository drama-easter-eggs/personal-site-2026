/* 剪貼畫：半色調黑白圖、剪紙白邊、星星。照片素材在 art/，由 tools/cutouts.py 從問卷 banner 去背 */
const INK = '#171412', PAPER = '#fbf6ea', GREEN = '#2b8745', HOT = '#ff2e4c', SUN = '#ffd42e';

/* 印刷顆粒：開頁時用 canvas 畫一小塊，重複貼在每張紙上 */
function makeGrain() {
  const c = document.createElement('canvas'), n = 200; c.width = c.height = n;
  const g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random(), light = v > .5;
    d.data[i] = light ? 255 : 90; d.data[i + 1] = light ? 225 : 10; d.data[i + 2] = light ? 200 : 20;
    d.data[i + 3] = Math.abs(v - .5) * 88;
  }
  g.putImageData(d, 0, 0);
  return `url(${c.toDataURL()})`;
}

/* 半色調網點：dark(u, v) 回傳 0（紙）到 1（黑） */
function halftone(w, h, step, dark) {
  const k = 3, c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
  const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = PAPER; g.fillRect(0, 0, w, h); g.fillStyle = INK;
  for (let r = 0, y = 0; y < h + step; y += step / 2, r++)
    for (let x = r % 2 ? step / 2 : 0; x < w + step; x += step) {
      g.beginPath(); g.arc(x, y, step * .52 * Math.sqrt(Math.min(1, Math.max(0, dark(x / w, y / h)))), 0, 7); g.fill();
    }
  return c.toDataURL();
}
const FACADE = halftone(98, 150, 3.2, (u, v) => .84 - .55 * v + (u > .8 ? .2 : 0));

const svg = (w, h, body, box = `0 0 ${w} ${h}`) => `<svg viewBox="${box}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
let uid = 0;

/* banner 上那種手剪的五角星 */
function star(x, y, r, color, turn = 0) {
  const p = [1, .3, .95, .34, 1.1, .3, .9, .32, 1.05, .3].map((m, i) => {
    const t = (i * 36 + turn - 90) * Math.PI / 180;
    return `${(x + r * m * Math.cos(t)).toFixed(1)} ${(y + r * m * Math.sin(t)).toFixed(1)}`;
  });
  return `<path d="M${p.join('L')}z" fill="${color}"/>`;
}

/* 書疊：層數依比例，最多人買的那本固定 30 層 */
function pile(count, w, unit) {
  const h = count * unit;
  let s = '';
  for (let i = 0; i < count; i++) {
    const j = ((i * 37) % 7) - 3;
    s += `<rect x="${3 + j}" y="${(h - (i + 1) * unit).toFixed(1)}" width="${w - 6}" height="${unit}" fill="${i % 2 ? INK : PAPER}"/>`;
  }
  return svg(w, h, s);
}

/* 樹冠面積＝人數。三種剪法，面積相同 */
function tree(count, max, color, shape, text) {
  const r = 36 * Math.sqrt(count / max), c = 48, w = 96, h = r * 2 + 8;
  let d = '';
  const bumps = [0, 9, 6][shape], amp = [0, .06, .09][shape], base = r / Math.sqrt(1 + amp * amp / 2);
  for (let i = 0; i <= 72; i++) {
    const t = i / 72 * Math.PI * 2, q = base * (1 + amp * Math.cos(bumps * t));
    d += `${i ? 'L' : 'M'}${(c + q * Math.sin(t)).toFixed(1)} ${(r + 1 - q * Math.cos(t)).toFixed(1)}`;
  }
  return svg(w, h, `<path d="M48 ${r}V${h}" stroke="${INK}" stroke-width="6"/>
    <path d="${d}z" fill="#7a1a08" opacity=".4" transform="translate(3 3)"/>
    <path d="${d}z" fill="${color}" stroke="${PAPER}" stroke-width="2.5"/>
    ${r < 15 ? '' : `<text x="48" y="${r + 1}" dy=".36em" text-anchor="middle" font-weight="900" font-size="${Math.max(15, r * .62).toFixed(1)}" fill="${color === HOT ? PAPER : INK}">${text}</text>`}`);
}

/* 亮窗數依比例，最多人去的通路固定 20 扇。屋頂依通路而異 */
function shop(item, lit) {
  const w = 106, rows = Math.max(1, Math.ceil(lit / 4)), roofH = 26, floorH = 15, doorH = 22, signH = 28;
  const h = roofH + rows * floorH + 5 + signH + doorH, id = 's' + uid++, b = roofH;
  const roof = {
    '電子書平台': `M8 ${b}V13q0-9 9-9h72q9 0 9 9v${b - 13}`,
    '博客來': `M8 ${b}L22 8h24V4h14v4h24l14 ${b - 8}`,
    '誠品': `M8 ${b}V14h16V5h58v9h16v${b - 14}`,
    '獨立書店': `M8 ${b}L53 3l45 ${b - 3}`,
    'momo 購物網': `M8 ${b}q45-44 90 0`
  }[item.name] || `M8 ${b}V12h18v6h18v-6h18v6h18v-6h18v${b - 12}`;
  const body = `${roof}V${h}H8z`;
  let win = '';
  for (let k = 0; k < lit; k++)
    win += `<rect x="${16.5 + (k % 4) * 19.5}" y="${b + 4 + Math.floor(k / 4) * floorH}" width="14.5" height="11" fill="${SUN}" stroke="${INK}" stroke-width="2"/>`;
  const sy = b + rows * floorH + 4, fs = item.name.length > 6 ? 14 : 17;
  return svg(w, h, `<path d="${body}" fill="#7a1a08" opacity=".3" transform="translate(5 2)"/>
    <path d="${body}" fill="${INK}" stroke="${PAPER}" stroke-width="7" stroke-linejoin="round"/>
    <clipPath id="${id}"><path d="${body}"/></clipPath><image href="${FACADE}" x="4" y="0" width="98" height="${h}" preserveAspectRatio="xMidYMin slice" clip-path="url(#${id})"/>${win}
    <path d="M42 ${h}V${sy + signH + 2}h22V${h}z" fill="${INK}" stroke="${PAPER}" stroke-width="2.5"/>
    <rect x="0" y="${sy}" width="106" height="${signH - 2}" rx="9" fill="${GREEN}"/>
    <text x="53" y="${sy + 13}" dy=".35em" text-anchor="middle" font-weight="700" font-size="${fs}" fill="${PAPER}">${item.name.replace(/[&<>"']/g, '')}</text>`);
}

/* 歪腰郵筒 */
function mailbox(lean, color) {
  const id = 'm' + uid++, body = 'M16 96V32Q16 6 48 6t32 26v64z';
  return svg(96, 116, `<g transform="rotate(${lean} 48 116)">
    <path d="M32 92v24M64 92v24" stroke="${INK}" stroke-width="8"/>
    <path d="${body}" fill="${INK}" stroke="${PAPER}" stroke-width="8" stroke-linejoin="round"/>
    <clipPath id="${id}"><path d="${body}"/></clipPath><image href="${FACADE}" x="0" y="0" width="98" height="150" clip-path="url(#${id})"/>
    <rect x="27" y="40" width="42" height="9" rx="4.5" fill="${INK}"/><path d="M34 45l3-19h24l3 19z" fill="${PAPER}"/>
    ${star(48, 73, 17, color, lean * 2)}</g>`);
}

/* 一排小書，全部 25 本依比例分配。fresh＝第一次聽說的書 */
function bookRow(n, cols, fresh) {
  const step = 140 / cols, k = step / 28, h = 34 * k;
  let s = '';
  for (let i = 0; i < n; i++) s += `<g transform="translate(${(i * step + step * .07).toFixed(1)} 0) scale(${k.toFixed(3)})">
    <rect x="1.5" y="1.5" width="21" height="31" fill="${fresh ? SUN : INK}" stroke="${PAPER}" stroke-width="3"/><path d="M5.5 3v28" stroke="${fresh ? INK : PAPER}" stroke-width="1.4" opacity=".55"/>
    ${fresh ? `<text x="14" y="17.5" dy=".36em" text-anchor="middle" font-weight="900" font-size="18" fill="${INK}">?</text>` : `<path d="M10 11h8M10 16h8M10 21h5" stroke="${PAPER}" stroke-width="2"/>`}</g>`;
  return svg(140, h, s);
}

/* 買書的人：有多買的抱著一疊書 */
function buyer(more, k) {
  const id = 'b' + uid++, coat = 'M12 88l4-38q14-11 28 0l4 38z', hair = [
    'M14 28a16 16 0 0 1 32 0v12h-6V27H20v13h-6z', 'M15 26a15 15 0 0 1 30 0l-8-5-8 4-7-3zM24 9a6 6 0 1 1 12 0 6 6 0 0 1-12 0',
    'M13 28C11 8 49 6 47 28l-12-8z', 'M15 25q1-14 15-14t15 14l-15-6z'][k % 4];
  const books = more
    ? [[14, 74, SUN], [16, 66, PAPER], [13, 58, HOT]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="32" height="8" fill="${c}" stroke="${INK}" stroke-width="1.6"/>`).join('')
    : `<rect x="19" y="62" width="22" height="15" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/><path d="M30 62v15" stroke="${INK}" stroke-width="1.6"/>`;
  return svg(74, 120, `<g transform="scale(1.23)"><path d="M22 86v11M38 86v11" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="${coat}M30 13a14 14 0 1 0 .1 0z" fill="${INK}" stroke="${PAPER}" stroke-width="7" stroke-linejoin="round"/>
    <clipPath id="${id}"><path d="${coat}"/></clipPath><image href="${FACADE}" x="6" y="44" width="50" height="76" clip-path="url(#${id})"/>
    <circle cx="30" cy="27" r="14" fill="${PAPER}"/><path d="${hair}" fill="${INK}"/><circle cx="25" cy="30" r="1.7" fill="${INK}"/><circle cx="35" cy="30" r="1.7" fill="${INK}"/>${books}</g>`);
}

/* 讀者輪廓頁：從書後面露出眼睛的讀者。每個人長得一樣，只有大小跟著人數變（面積＝人數） */
function reader(h) {
  const id = 'q' + uid++, coat = 'M9 92l5-32q20-12 40 0l5 32z', out = `stroke="${PAPER}" stroke-width="7" stroke-linejoin="round"`;
  return svg(h * .74, h, `<path d="${coat}" fill="${INK}" ${out}/><circle cx="34" cy="27" r="20" fill="${INK}" ${out}/>
    <clipPath id="${id}"><path d="${coat}"/></clipPath><image href="${FACADE}" x="2" y="50" width="66" height="100" preserveAspectRatio="none" clip-path="url(#${id})"/>
    <circle cx="34" cy="28" r="18.5" fill="${PAPER}"/><path d="M15 27C14 2 54 2 53 27q-6-7-11-9-5 5-13 5-9 0-14 4z" fill="${INK}"/><circle cx="27" cy="31" r="2.5" fill="${INK}"/><circle cx="41" cy="31" r="2.5" fill="${INK}"/>
    <path d="M34 45q-11-7-23-3v29q12-3 23 3 11-6 23-3V42q-12-4-23 3z" fill="${SUN}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 45v29" stroke="${INK}" stroke-width="2.4"/>${star(22.5, 56, 7, HOT, -8)}`, '0 0 68 92');
}

/* 生日蠟燭，長度＝人數 */
function candle(h, k) {
  h = Math.max(h, 6);
  let s = '';
  for (let y = -14; y < h; y += 15) s += `<path d="M9 ${y + 36}l22-12v7l-22 12z" fill="${[HOT, INK, GREEN][k % 3]}"/>`;
  const id = 'c' + uid++;
  return svg(40, h + 24, `<path d="M20 1q9 9 5 15a6 6 0 0 1-10 0q-4-6 5-15z" fill="${SUN}" stroke="${INK}" stroke-width="2"/><path d="M20 15v9" stroke="${INK}" stroke-width="2.4"/>
    <clipPath id="${id}"><rect x="10" y="23" width="20" height="${h}"/></clipPath><rect x="10" y="23" width="20" height="${h}" fill="${PAPER}"/><g clip-path="url(#${id})">${s}</g><rect x="10" y="23" width="20" height="${h}" fill="none" stroke="${PAPER}" stroke-width="3"/>`);
}

/* 地圖上的大頭針，面積＝人數 */
function pin(h, k) {
  return svg(h * .76, h, `<path d="M24 60C18 46 4 38 4 23a20 20 0 0 1 40 0C44 38 30 46 24 60z" fill="${[HOT, SUN, '#a9d8b0', PAPER][k % 4]}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="24" cy="23" r="8" fill="${INK}"/>`, '0 0 48 63');
}

/* 購物紙袋，袋高＝人數 */
function bag(h) {
  const w = 62, id = 'g' + uid++;
  return svg(w, h + 16, `<path d="M20 18V11q0-8 11-8t11 8v7" fill="none" stroke="${PAPER}" stroke-width="7"/><path d="M20 18V11q0-8 11-8t11 8v7" fill="none" stroke="${INK}" stroke-width="3"/>
    <rect x="4" y="16" width="54" height="${h}" fill="${INK}" stroke="${PAPER}" stroke-width="5"/>
    <clipPath id="${id}"><rect x="4" y="16" width="54" height="${h}"/></clipPath><image href="${FACADE}" x="-10" y="16" width="98" height="150" clip-path="url(#${id})"/>${star(31, 16 + h / 2, Math.min(15, h * .32), SUN, 8)}`);
}

/* 日曆：圈起來的格子是看書的日子 */
function calendar(on, k) {
  const pick = on >= 28 ? () => true : on >= 16 ? i => [1, 2, 4, 6].includes(i % 7) : on >= 6 ? i => [6, 10, 13, 20, 24, 27].includes(i) : i => (on === 2 ? [9, 20] : on === 1 ? [17] : []).includes(i);
  let s = '';
  for (let i = 0; i < 28; i++) {
    const x = 8.5 + (i % 7) * 9.3, y = 24 + Math.floor(i / 7) * 9.6;
    s += pick(i) ? `<rect x="${x}" y="${y}" width="7.6" height="7.6" fill="${HOT}"/>` : `<rect x="${x + .5}" y="${y + .5}" width="6.6" height="6.6" fill="none" stroke="${INK}" opacity=".35"/>`;
  }
  return svg(80, 66, `<g transform="rotate(${[-2, 1.5, -1, 2, -1.5, 1][k % 6]} 40 66)"><rect x="5" y="6" width="72" height="59" fill="#7a1a08" opacity=".35"/>
    <rect x="3" y="4" width="73" height="60" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/><rect x="3" y="4" width="73" height="14" fill="${INK}"/>
    <path d="M22 0v9M57 0v9" stroke="${PAPER}" stroke-width="4" stroke-linecap="round"/>${s}</g>`);
}

/* 收據：長度＝人數，下緣是撕下來的鋸齒 */
function receipt(h, color) {
  const w = 62, id = 'r' + uid++; h = Math.max(h, 5);
  let edge = `M3 0H59V${h}`, rows = '';
  for (let i = 0; i < 8; i++) edge += `L${55.5 - i * 7} ${(h + 4).toFixed(1)}L${52 - i * 7} ${h.toFixed(1)}`;
  for (let y = 9, i = 0; y < h - 22; y += 8, i++) rows += `<path d="M10 ${y}h${[22, 16, 26, 19][i % 4]}M43 ${y}h9" stroke="${INK}" stroke-width="2.4"/>`;
  if (h > 24) rows += `<path d="M10 ${h - 9}h42" stroke="${INK}" stroke-width="12" stroke-dasharray="2 1.6 3.4 1.4 1.2 2.2"/>`;
  return svg(w, h + 7, `<path d="${edge}z" fill="#7a1a08" opacity=".35" transform="translate(3 3)"/><path d="${edge}z" fill="${color}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>${rows}`);
}

/* 還沒解鎖的整體洞察：封著的信封，封蠟是那顆星星，光從縫裡透出來 */
function envelope() {
  const id = 'e' + uid++;
  return svg(250, 172, `<defs><linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2b1512"/><stop offset=".6" stop-color="#4a1b13"/><stop offset="1" stop-color="#8a2d18"/></linearGradient></defs>
    <rect x="3" y="6" width="244" height="163" rx="5" fill="url(#${id})" stroke="#ffb98a" stroke-width="1.6"/>
    <path d="M4 168 100 84M246 168 150 84" stroke="#ff9a62" stroke-opacity=".35" stroke-width="1.6"/>
    <path class="leak" d="M4 8 125 106 246 8" fill="none" stroke="#ffcf8f" stroke-width="7" stroke-linejoin="round"/>
    <path d="M4 7 125 101 246 7z" fill="#5a2015" stroke="#ffc79a" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M125 74c12-3 17 2 25 9s7 14 4 24-8 18-20 20-20 1-28-6-10-16-6-27 13-17 25-20z" fill="#a8160f"/><circle cx="126" cy="101" r="21" fill="#d5321a"/><circle cx="126" cy="101" r="21" fill="none" stroke="#7d1a0b" stroke-width="2"/>${star(126, 102, 14, SUN, 6)}`);
}
/* 解鎖了但還沒寫好：直書的稿紙，寫到一半 */
function draft() {
  const cell = 46, x0 = 32, y0 = 26, cols = ['', '撰寫中', '一生懸命', '研究者'];   // 從右往左讀
  let s = '';
  for (let c = 0; c < 4; c++) for (let r = 0; r < 5; r++) {
    const x = x0 + c * (cell + 7), y = y0 + r * cell, t = cols[c][r];
    s += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="none" stroke="#d5321a" stroke-opacity=".55" stroke-width="1.4"/>`;
    if (t) s += `<text x="${x + cell / 2}" y="${y + cell / 2}" dy=".36em" text-anchor="middle" font-family="'LXGW WenKai TC','BiauKai','DFKai-SB',serif" font-weight="700" font-size="37" fill="${INK}">${t}</text>`;
  }
  return `<div class="draft" role="img" aria-label="研究者一生懸命撰寫中">${svg(270, 282, `<path d="M5 5 266 2l2 276-264 2z" fill="#5a1208" opacity=".4" transform="translate(5 6)"/><path d="M4 4 266 3l2 275-265 2z" fill="#f6efe2"/>${s}
    <g class="pen"><g transform="translate(11 -14) rotate(106 89 198)"><path d="M98 170l-9 28 25-15z" fill="${PAPER}" stroke="${INK}" stroke-width="2"/><path d="M89 198l3-10 6 5z" fill="${INK}"/><path d="M98 170 170 58l19 12-75 113z" fill="${SUN}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M170 58l8-12q6-5 13 0t6 12l-8 12z" fill="${HOT}" stroke="${INK}" stroke-width="2.4"/></g></g>`)}</div>`;
}

/* 照片剪貼 */
const cut = (name, w, style = '') => `<img class="cut" src="art/${name}.webp" alt="" draggable="false" style="width:${w};${style}">`;
/* 拉頁把手上的箭頭 */
const ARROW = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 14V3M3 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const torn = '<i class="torn"></i>';

/* 燙箔：每個像素有自己的法線（紙紋＋壓印時的微微起伏），再去反射兩盞柔光。
   回傳 paint(gx, gy)：書往哪邊轉，反光就往哪邊走 */
function foil(canvas) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d'), img = g.createImageData(w, h), px = img.data;
  const noise = cell => {
    const n = Math.ceil(w / cell) + 2, m = Math.ceil(h / cell) + 2, v = Float32Array.from({ length: n * m }, () => Math.random() * 2 - 1), e = t => t * t * (3 - 2 * t);
    return (x, y) => {
      const a = Math.floor(x / cell), b = Math.floor(y / cell), s = e(x / cell - a), t = e(y / cell - b), i = b * n + a;
      return (v[i] * (1 - s) + v[i + 1] * s) * (1 - t) + (v[i + n] * (1 - s) + v[i + n + 1] * s) * t;
    };
  };
  const wave = noise(150), ripple = noise(34), fibre = noise(3.2), at = new Float32Array(w * h), grit = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    at[i] = (x / w * 2 - 1) * .8 + (y / h * 2 - 1) * .13 + wave(x, y) * .17 + ripple(x, y) * .03 + fibre(x, y) * .011;
    grit[i] = fibre(x, y) * .02 + (Math.random() - .5) * .028;
  }
  // 明暗對應的箔色：冷灰到亮銀
  const stops = [[0, 104, 104, 112], [.16, 136, 136, 144], [.3, 182, 182, 189], [.55, 224, 224, 229], [.75, 247, 247, 250], [1, 255, 255, 255]], ramp = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255, k = Math.max(1, stops.findIndex(s => s[0] >= t)), a = stops[k - 1], b = stops[k], q = (t - a[0]) / (b[0] - a[0]);
    for (let c = 0; c < 3; c++) ramp[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * q;
  }
  const lamp = (r, c, s) => Math.exp(-((r - c) * (r - c)) / (2 * s * s));
  // 每個反射角度的亮度與紙紋強度先算好，轉動時只查表
  const N = 4096, light = new Float32Array(N), rough = new Float32Array(N), tint = new Float32Array(N * 3);
  const hues = [[1, .84, .92], [.9, .84, 1], [.95, .97, 1], [1, .97, .97]];   // 雷射反光：淡粉、淡紫，其餘接近中性銀
  for (let i = 0; i < N; i++) {
    const r = i / N * 8 - 4;
    light[i] = .27 + .5 * lamp(r, -.52, .2) + .2 * lamp(r, -.46, .05) + .3 * lamp(r, .62, .3) + .55 * lamp(r, 1.35, .16) + .5 * lamp(r, -1.5, .22) - .2 * lamp(r, .1, .16);
    rough[i] = 1 + 1.6 * lamp(r, -.52, .3);
    const t = ((r * 2.1) % 4 + 4) % 4, a = hues[t | 0], b = hues[((t | 0) + 1) % 4], f = t % 1, e = f * f * (3 - 2 * f), much = .72 - .5 * lamp(r, -.5, .09);
    for (let c = 0; c < 3; c++) tint[i * 3 + c] = 1 - much * (1 - a[c] - (b[c] - a[c]) * e);
  }
  return (gx, gy) => {
    const shift = gx * 1.15 + gy * .5 + 4;
    for (let i = 0, j = 0; i < at.length; i++, j += 4) {
      const q = (at[i] + shift) * (N / 8) | 0, l = light[q] + grit[i] * rough[q];
      const k = (l < 0 ? 0 : l > 1 ? 255 : l * 255 | 0) * 3;
      px[j] = ramp[k] * tint[q * 3]; px[j + 1] = ramp[k + 1] * tint[q * 3 + 1]; px[j + 2] = ramp[k + 2] * tint[q * 3 + 2]; px[j + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  };
}

/* 每個跨頁印在紙上的星星 */
const scene = body => `<svg viewBox="0 0 340 340" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
const WALLS = {
  books: scene(star(326, 40, 11, SUN, 10) + star(16, 166, 9, PAPER, -12)),
  reasons: scene(star(20, 128, 12, SUN, 14) + star(322, 146, 10, PAPER, 6)),
  unknown: scene(star(18, 70, 10, SUN, -8) + star(320, 160, 12, PAPER, 12)),
  extra: scene(star(22, 150, 11, PAPER, 8) + star(322, 128, 14, SUN, -10)),
  who: scene(star(18, 150, 11, SUN, 10) + star(322, 160, 12, PAPER, -8)),
  reads: scene(star(20, 150, 11, SUN, 12) + star(322, 160, 10, PAPER, -8)),
  spend: scene(star(16, 60, 10, PAPER, -10) + star(20, 158, 12, SUN, 8)),
  genres: scene(star(18, 186, 10, SUN, 20) + star(326, 176, 11, PAPER, -6)),
  shops: scene(star(20, 104, 10, SUN, 8) + star(320, 92, 13, PAPER, 14)),
  notes: scene(star(306, 116, 22, SUN, 10) + star(28, 128, 12, PAPER, -14) + star(262, 92, 8, PAPER, 0)),
  insight: scene(star(20, 74, 10, SUN, -10) + star(322, 60, 11, PAPER, 12)),
  colophon: scene(star(22, 60, 10, SUN, -10) + star(320, 48, 9, PAPER, 12))
};
