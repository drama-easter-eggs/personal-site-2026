{
const $ = id => document.getElementById(id);
const stage = $('stage'), book = $('book'), bar = $('bar'), intro = $('intro');
const cfg = window.BOOK_CONFIG;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const smooth = t => t * t * (3 - 2 * t);
const spring = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const bare = s => s.replace(/[《》]/g, '').replace(/。－(.*)－$/, '。$1');

/* 書封圖檔在 covers/，由 tools/covers.py 產生。沒有對應圖檔的書會改用文字封面 */
const plain = s => s.replace(/[^\p{L}\p{N}]/gu, '');
const COVERS = {
  '自由的窄廊': ['01'], '民主國家如何死亡': ['02'], '地關於地球的運動': ['03'], '害群之人': ['04'],
  '維尼跳虎與台灣民主': ['05'], '去投票吧': ['06'], '什麼是民主': ['07'], '這就是獨裁': ['08'],
  '如果我是市長': ['09'], '人你有權利': ['10'], '火山怪獸大黑系列': ['11b', '11a']
};

const PAGES = [
  { id: 'cover', name: '封面' }, { id: 'books', name: '推薦書' }, { id: 'reasons', name: '原因' }, { id: 'unknown', name: '初識' },
  { id: 'extra', name: '加購' },
  { id: 'who', name: '讀者輪廓' }, { id: 'reads', name: '多常看書' }, { id: 'spend', name: '買書花費' }, { id: 'genres', name: '讀者興趣' }, { id: 'shops', name: '通路' }, { id: 'notes', name: '紙條' },
  { id: 'insight', name: '整體洞察' }, { id: 'colophon', name: '版權頁' }
];
const NOTES = PAGES.findIndex(p => p.id === 'notes'), INSIGHT = PAGES.findIndex(p => p.id === 'insight');
/* 整體洞察：滿 300 人才解鎖。內文寫在 insight.txt，還沒寫就顯示「撰寫中」 */
const UNLOCK = 300, sealed = () => data.respondents < UNLOCK;
let insight = [], cards = [], cardAt = 0, askedInsight = false;
let TILT = 55, LEAN = 30, F, T; // 下頁躺平與上頁後仰的角度（依螢幕算）、紙的長度、書的厚度
let data = window.BOOK_SNAPSHOT, W, H, P, S;
let source = 'snapshot';      // 目前資料的來源：snapshot、saved（上次看到的）、live
let pos = 0;                  // 0 = 封面，1.5 = 第一跨頁正翻到一半
let noteAt = 0, order = [], spreads = [];   // order：這次打開時洗過的紙條順序
const note = () => data.notes[order[noteAt]];
function shuffle() {
  order = data.notes.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
}
shuffle();
let tome = null, sit = { k: 1, x: 0, y: 0 };   // 封面那本立體的書，與它的大小和位置
let shut = 1, top0 = 0;        // 闔上時整本書的縮放與上緣位置

/* ---------- 每一頁要說的話 ---------- */
const pct = (n, all = data.buyers) => { const x = all ? n / all * 100 : 0; return x > 0 && x < .5 ? '<1' : Math.round(x); };
/* 人數寫法：1,234 人；上萬寫成 1.2 萬人 */
const fmt = n => n < 10000 ? n.toLocaleString('en-US') : (n / 10000).toFixed(1).replace('.0', '') + ' 萬';
/* 把占比說成「每幾人有幾人」：找分母最小、誤差 3% 以內的說法 */
function outOf(n) {
  const x = data.buyers ? n / data.buyers : 0;
  let best = [1, 1, 9];
  for (let d = 2; d <= 5; d++) for (let k = 1; k < d; k++) {
    const gap = Math.abs(x - k / d);
    if (gap < best[2] && best[2] > .03) best = [k, d, gap];
  }
  return best;
}
/* 主角是百分比，旁邊小字是人數 */
/* 書上的圖都照比例畫，物件數量固定，不會隨填答人數增加 */
const share = (n, max, slots) => n > 0 ? Math.max(1, Math.round(n / max * slots)) : 0;
/* 讀者輪廓。後端還沒更新時沒有這份資料，先用快照的，百分比也用快照的人數算 */
const who = () => data.who ? { ...data.who, all: data.buyers } : { ...window.BOOK_SNAPSHOT.who, all: SNAP_BUYERS };
const SNAP_BUYERS = window.BOOK_SNAPSHOT.buyers;
const top = list => list.reduce((a, b) => b.count > (a?.count || 0) ? b : a, null);
const stat = (n, all) => `${pct(n, all)}%<small>${fmt(n)} 人</small>`;
const newToAll = () => data.before[0].count;
/* 每月花超過 1,000 元的級距，圖上用黃色標出來 */
const OVER = ['1,001–2,000 元', '2,001–5,000 元', '5,001 元以上'];
const sum = list => list.reduce((t, q) => t + q.count, 0);
/* 版權頁。出版日期就是最後一份回覆的日期；資料只有月日，年份取「不會落在未來」的那一年 */
const RESEARCHER = 'Mei';
const THREADS = 'mei.thinking';
function issued() {
  const [, m, d] = String(data.updatedAt).match(/(\d+)\/(\d+)\s/) || [];
  if (!m) return esc(data.updatedAt);
  const now = new Date(), y = now.getFullYear() - (new Date(now.getFullYear(), m - 1, d) > now ? 1 : 0);
  return `${y} 年 ${+m} 月 ${+d} 日`;
}
const colophon = () => `<div class="imprint"><h3>集體販讀誌</h3><dl>${[
  ['研究者', RESEARCHER],
  ['Threads', `<a href="https://www.threads.com/@${THREADS}" target="_blank" rel="noopener">@${THREADS}</a>`],
  ['出版日期', issued()],
  ['調查對象', `${fmt(data.respondents)} 人填答，<br>其中 ${fmt(data.buyers)} 人買了書`], ['定價', '免費'], ['ISBN', '沒有，這是一個網頁']
].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><p>書封圖片的權利屬於各出版社。<br>本書如有缺頁或破損，請重新整理。</p></div>`;
const COPY = {
  books() {
    const [a] = data.books, { a: p, b: q, count } = data.pair;
    if (!a.count) return ['還沒有人買書', ''];
    const mate = p === a.name ? q : q === a.name ? p : '';
    return [`最多人買的是<br>《${esc(bare(a.name))}》`, `${pct(a.count)}% 的買書人買了它。書疊越高，買的人越多。`
      + (count ? `<br><b>${mate ? `最常見的搭配是${esc(mate)}，${pct(count)}% 兩本都買` : `最常見的搭配：${esc(p)}<br>和${esc(q)}，${pct(count)}%`}</b>` : '')];
  },
  reasons() {
    const [a, b] = data.reasons;
    return [`${esc(a.name)}，<br>也${esc(b.name)}`, ''];
  },
  unknown: () => [`${pct(newToAll())}% 的人<br>買了從沒聽過的書`, '在這次推書之前，<br>他們完全不知道自己買的這本書。'],
  extra: () => [`${pct(data.extra.people)}% 的人<br>還多買了別的書`, '他們買的不只推薦書單。<br>前排是他們多買了什麼，可複選。'],
  who() {
    const w = who(), g = top(w.gender), a = top(w.age), [p, q] = w.place.filter(x => x.name !== '其他地方');
    if (!g) return ['還沒有人買書', ''];
    const live = p && q ? [p.name + '和' + q.name, p.count + q.count] : p && [p.name, p.count];
    return [`${pct(g.count, w.all)}% ${g.name === '其他或不透露' ? '沒透露性別' : `是${esc(g.name)}`}${a ? `，<br>${esc(a.name)}最多` : ''}`, '這裡只算填問卷的買書人，不代表所有讀者。'
      + (live ? `<br><b>${pct(live[1], w.all)}% 住在${esc(live[0])}</b>` : '')];
  },
  reads: () => [`${pct(data.reads[0].count)}% 的人<br>幾乎每天看書`, `日曆底下疊得越高，這樣回答的人越多。<br><b>每週都看書的人，加起來有 ${pct(sum(data.reads.slice(0, 3)))}%</b>`],
  spend() {
    const over = sum(data.spend.filter(q => OVER.includes(q.name))), d = data.daily, rest = data.buyers - d.people;
    return [`${pct(over)}% 的人每個月<br>花超過 1,000 元買書`, '收據越長，人越多。黃色是超過 1,000 元。'
      + (d.people && rest > 0 ? `<br><b>幾乎每天看書的人裡，${Math.round(d.over / d.people * 100)}% 超過 1,000 元，<br>其他人是 ${Math.round((over - d.over) / rest * 100)}%</b>` : '')];
  },
  genres() {
    const top = data.genres[0], pol = data.genres.find(g => g.name.startsWith('政治')), c = data.civic;
    const rank = data.genres.filter(g => g.count > pol.count).length + 1;
    if (!top.count) return ['還沒有人回答<br>平常愛讀什麼', ''];
    return [rank === 1 ? '他們本來就愛讀政治' : `他們原本最愛讀${esc(top.name.split('、')[0])}，<br>政治只排第 ${rank}`, c.bought ? `<b>原本沒把政治當興趣的人裡，<br>${Math.round(c.bought / c.people * 100)}% 這次買了政治或民主的書</b>` : ''];
  },
  shops() {
    const top = data.shops.filter(s => s.name !== '其他')[0];
    return [`最多人走進的書店<br>是${esc(top.name)}`, ''];
  },
  notes: () => ['讀者留下的紙條', ''],
  insight: () => sealed() ? [`滿 ${UNLOCK} 人，<br>解鎖整體洞察`, `<b>再 ${UNLOCK - data.respondents} 人就能打開</b>`] : ['整體洞察', ''],
  colophon: () => ['版權頁', '']
};
const copy = i => COPY[PAGES[i].id]();
/* ---------- 紙雕物件：x 是左右位置，d 是在下半頁上的深度（0 線圈，1 靠近你） ---------- */
/* 較長的選項名稱在牌子和標籤上怎麼斷行 */
const BREAK = {
  '信任他的知識與判斷': '信任他的<br>知識與判斷',
  '介紹後被內容吸引': '介紹後<br>被內容吸引', '本來就對這類書有興趣': '本來就對<br>這類書有興趣', '想懂但不知從哪讀起': '想懂但不知<br>從哪讀起',
  '想了解台灣與國際': '想了解台灣<br>與國際', '想支持出版與書店': '想支持<br>出版與書店', '本來就想買這本': '本來就<br>想買這本',
  '順便買的書': '順便<br>買的書', '沈伯洋寫的書': '沈伯洋<br>寫的書', '自己找的同主題書': '自己找的<br>同主題書', '別人推薦的延伸書': '別人推薦<br>的延伸書'
};
const wrap = s => BREAK[s] || esc(s);
/* 拉頁上的位子比較大，用問卷選項的原句。| 是可以換行的地方 */
const FULL = {
  '信任他的知識與判斷': '信任沈伯洋對|知識及書籍的判斷', '認同他的理念': '認同沈伯洋的|政治理念與價值觀',
  '介紹後被內容吸引': '經過介紹後，發現|書籍內容很吸引我', '本來就對這類書有興趣': '原本就對這類書籍|或知識領域有興趣',
  '想懂但不知從哪讀起': '一直想了解，但不|知道從哪一本開始讀', '想了解台灣與國際': '想更了解台灣|或國際社會的現況',
  '想一起參與': '想參與這波共同|購書、閱讀或討論', '想支持出版與書店': '想支持出版產業|或書店', '本來就想買這本': '原本就想買，這次|推薦讓我下定決心'
};

function pieces(i) {
  const id = PAGES[i].id;
  if (id === 'reasons') {
    const list = data.reasons.slice(0, 4), max = list[0].count || 1;
    const signs = list.map((q, k) => {
      const row = k >> 1, side = k % 2 ? 1 : -1, size = Math.sqrt(q.count / max), w = 150 * size;
      return {
        x: side * [79, 72][row], d: [.08, .48][row], w, wait: row * .05 + (k % 2) * .03,
        label: `${q.name}，${pct(q.count)}%，${fmt(q.count)} 人`, say: `${esc(q.name)}<br>${pct(q.count)}% 選了，共 ${fmt(q.count)} 人`,
        html: `<span class="placard${row ? '' : ' top'}" style="width:${w}px;height:${w * .64}px;transform:rotate(${[-2, 2, 1.5, -1.5][k]}deg)"><b>${stat(q.count)}</b>${wrap(q.name)}</span><i class="stick" style="height:${row ? 10 : 16}px"></i>`
      };
    });
    return signs.concat({
      x: 0, d: .93, w: 250, wait: .12, pull: true, label: `拉開拉頁，看全部 ${data.reasons.length} 個原因`,
      html: `<span class="folded"><b class="grip">往上拉開${ARROW}</b><span>全部 ${data.reasons.length} 個原因</span></span>`
    });
  }
  if (id === 'unknown') {
    const yes = newToAll(), no = Math.max(0, data.buyers - yes);
    // 25 本小書代表全部的人，依比例分到兩邊；某一邊只要有人就至少留一本
    const all = 25, left = yes && no ? clamp(Math.round(all * yes / data.buyers), 1, all - 1) : yes ? all : 0;
    const most = Math.max(left, all - left), cols = 5, rows = Math.ceil(most / cols);
    const detail = data.before.slice(1).map(b => `${esc(b.name)} ${fmt(b.count)} 人`);
    const rest = no - data.before.slice(1).reduce((t, b) => t + b.count, 0);
    if (rest > 0) detail.push(`其他 ${fmt(rest)} 人`);
    const side = (count, fresh) => {
      const mine = fresh ? left : data.buyers ? all - left : 0, base = {
        x: fresh ? -83 : 83, w: 140, big: true, label: `${fresh ? '完全沒聽過' : '至少聽過'}，${pct(count)}%，${fmt(count)} 人`,
        say: fresh ? `買之前完全沒聽過這本書<br>${pct(count)}%，${fmt(count)} 人` : `${detail.slice(0, 2).join('、')}、<br>${detail.slice(2).join('、')}`
      };
      const list = Array.from({ length: Math.max(1, Math.ceil(mine / cols)) }, (_, r) => ({
        ...base, d: rows > 1 ? mix(rows > 4 ? .06 : .12, .8, r / (rows - 1)) : .4, wait: r * .04 + (fresh ? 0 : .05),
        html: `${r ? '' : `<span class="num">${stat(count)}</span>`}${bookRow(clamp(mine - r * cols, 0, cols), cols, fresh)}`
      }));
      return [...list, { ...base, w: 100, d: .98, wait: .2, html: `<span class="tag">${fresh ? '完全沒聽過' : '至少聽過'}</span>` }];
    };
    return [...side(yes, true), ...side(no, false)];
  }
  if (id === 'extra') {
    const [k, d] = outOf(data.extra.people), max = data.extra.kinds[0].count || 1;
    const people = Array.from({ length: d }, (_, j) => ({
      x: (j - (d - 1) / 2) * (300 / Math.max(d, 4)), d: .1, w: 58, deco: true, wait: j * .04,
      html: buyer(j < k, j)
    }));
    return people.concat(data.extra.kinds.map((q, j) => ({
      x: (j - 1.5) * 82, d: .9, w: 66, big: true, wait: .1 + j * .03,
      label: `${q.name}，${pct(q.count)}%，${fmt(q.count)} 人`, say: `${esc(q.name)}<br>${pct(q.count)}% 多買了，共 ${fmt(q.count)} 人`,
      html: `<span class="num">${stat(q.count)}</span>${bag(82 * q.count / max)}<span class="leaf">${wrap(q.name)}</span>`
    })));
  }
  if (id === 'who') {
    const w = who(), rows = [
      [w.gender, .04, 108, (q, m) => reader(84 * Math.sqrt(q / m)), '是'],
      [w.age, .56, 330, (q, m, k) => candle(48 * q / m, k), ''],
      [w.place, .97, 330, (q, m, k) => pin(58 * Math.sqrt(q / m), k), '住在']];
    return rows.flatMap(([list, d, room, draw, verb], row) => {
      const max = top(list)?.count || 1, gap = row ? Math.min(104, room / list.length) : room;
      return list.map((q, k) => ({
        x: (k - (list.length - 1) / 2) * gap, d, w: Math.min(74, gap - 4), wait: row * .05 + k * .03,
        label: `${q.name}，${pct(q.count, w.all)}%，${fmt(q.count)} 人`, say: `${q.name === '其他或不透露' ? '' : verb}${esc(q.name)}<br>${pct(q.count, w.all)}%，共 ${fmt(q.count)} 人`,
        html: `<span class="num">${stat(q.count, w.all)}</span>${draw(q.count, max, k)}<span class="leaf${list.length > 4 ? ' slim' : ''}">${esc(q.name)}</span>`
      }));
    });
  }
  if (id === 'reads') {
    const max = Math.max(...data.reads.map(q => q.count)) || 1, days = [28, 16, 6, 2, 1, 0];   // 日曆上圈起來的天數
    return data.reads.map((q, k) => ({
      x: (k % 3 - 1) * 108, d: k < 3 ? .05 : .9, w: 84, big: true, wait: k * .035,
      label: `${q.name}，${pct(q.count)}%，${fmt(q.count)} 人`, say: `過去一年，${esc(q.name)}<br>${pct(q.count)}%，共 ${fmt(q.count)} 人`,
      html: `<span class="num">${stat(q.count)}</span>${calendar(days[k], k)}${pile(share(q.count, max, 24), 80, 2)}<span class="leaf">${esc(q.name)}</span>`
    }));
  }
  if (id === 'spend') {
    const max = Math.max(...data.spend.map(q => q.count)) || 1;
    return data.spend.map((q, k) => ({
      x: (k % 4 - 1.5) * 82, d: k < 4 ? .05 : .92, w: 66, big: true, wait: k * .03,
      label: `${q.name}，${pct(q.count)}%，${fmt(q.count)} 人`, say: `每個月買書花 ${esc(q.name)}<br>${pct(q.count)}%，共 ${fmt(q.count)} 人`,
      html: `<span class="num">${stat(q.count)}</span>${receipt(86 * q.count / max, OVER.includes(q.name) ? SUN : PAPER)}<span class="leaf">${esc(q.name).replace('–', '–<br>').replace('元以上', '<br>元以上')}</span>`
    }));
  }
  if (id === 'books') {
    const rows = [[0, 4, 82, .06], [4, 4, 82, .5], [8, 3, 92, .93]], top = data.books[0].count, layers = k => share(data.books[k]?.count || 0, top, 30);
    const unit = Math.min(1.9, 27 / Math.max(1, layers(4)), 30 / Math.max(1, layers(8)));   // 後段的書也賣得好時，所有書疊一起變薄，不蓋到前一排
    return data.books.map((b, k) => {
      const row = Math.max(0, rows.findIndex(r => k >= r[0] && k < r[0] + r[1])), [from, n, gap, d] = rows[row];
      const big = !row, w = big ? 62 : 56, files = COVERS[plain(b.name)];
      const jacket = files
        ? `<span class="jackets">${files.map(f => `<img class="jacket" src="covers/${f}.jpg" alt="" draggable="false" style="width:${files.length > 1 ? w * .72 : w}px">`).join('')}</span>`
        : `<span class="title" style="width:${w}px;height:${big ? 90 : 74}px;font-size:14px;background-color:${INK};color:${PAPER}">${esc(bare(b.name))}</span>`;
      return {
        x: (k - from - (n - 1) / 2) * gap, d, w: w + 10, big, wait: row * .05 + (k - from) * .03,
        label: `${b.name}，${pct(b.count)}%，${fmt(b.count)} 人`, say: `${esc(b.name)}<br>${pct(b.count)}% 買了，共 ${fmt(b.count)} 人`,
        html: `<span class="num">${pct(b.count)}%</span>${jacket}${pile(layers(k), w + 8, unit)}`
      };
    });
  }
  if (id === 'genres') {
    const max = data.genres[0].count || 1, greens = ['#cfe58f', '#f8dc83', '#a9d8b0'];
    const rows = [[0, 4, 84, .05], [4, 4, 82, .52], [8, 5, 66, .98]];
    return data.genres.map((g, k) => {
      const row = rows.findIndex(r => k >= r[0] && k < r[0] + r[1]), [from, n, gap, d] = rows[row];
      return {
        x: (k - from - (n - 1) / 2) * gap, d, w: 60, wait: row * .05 + (k - from) * .02,
        label: `${g.name}，${pct(g.count)}%，${fmt(g.count)} 人`, say: `${esc(g.name)}<br>${pct(g.count)}% 原本就愛讀，共 ${fmt(g.count)} 人`,
        html: `<span class="num"><small>${fmt(g.count)} 人</small>${36 * Math.sqrt(g.count / max) < 15 ? `<b class="mini">${pct(g.count)}%</b>` : ''}</span>${tree(g.count, max, g.name.startsWith('政治') ? HOT : greens[k % 3], k % 3, pct(g.count) + '%')}<span class="leaf">${(row < 2 ? g.name.replace(/、(?=.*、)/, '') : g.name).split('、').map(esc).join('<br>')}</span>`
      };
    });
  }
  if (id === 'shops') {
    const list = data.shops.map((s, k) => ({
      x: (k % 3 - 1) * 110, d: k < 3 ? .03 : .86, w: 104, big: true, wait: k * .035,
      label: `${s.name}，${pct(s.count)}%，${fmt(s.count)} 人`,
      say: `${esc(s.name)}<br>${pct(s.count)}% 在這裡買，共 ${fmt(s.count)} 人`,
      html: `<span class="num">${stat(s.count)}</span>${shop(s, share(s.count, Math.max(...data.shops.map(q => q.count)), 20))}`
    }));
    return list.concat({ x: 0, d: .3, w: 84, deco: true, wait: .16, html: cut('books', '84px') });
  }
  if (id === 'colophon') return [
    { x: 0, d: .4, w: 300, deco: true, wait: 0, html: colophon() },
    { x: 0, d: .95, w: 96, deco: true, wait: .12, html: cut('books', '96px') }];
  if (id === 'insight') {
    if (sealed()) return [
      { x: 0, d: .5, w: 250, wait: 0, label: `整體洞察還沒解鎖，再 ${UNLOCK - data.respondents} 人就能打開`, html: envelope() },
      { x: 0, d: .86, w: 250, deco: true, wait: .1, html: `<span class="meter" style="--at:${data.respondents / UNLOCK}"></span>` }];
    if (!insight.length) return [{ x: 0, d: .72, w: 270, deco: true, wait: 0, html: draft() }];
    const card = { x: 0, d: .74, w: 312, deco: true, card: true, wait: 0, html: '<div class="essay"></div>' };
    return [card, ...[[-1, '上一段'], [1, '下一段']].map(([turn, name]) => ({ x: turn * 92, d: .97, w: 84, turn, wait: .1, label: name, html: `<span class="tag">${name}</span>` })),
      { x: 0, d: .97, w: 60, deco: true, wait: .1, html: '<span class="folio"></span>' }];
  }
  if (id === 'notes') {
    const many = data.notes.length > 1;
    const card = { x: 0, d: .2, w: 300, deco: true, note: true, wait: 0, html: `<div class="note">${data.notes.length ? esc(note()) : '還沒有公開的紙條。之後會慢慢出現在這裡。'}</div>` };
    return many ? [card,
      { x: -82, d: .86, w: 90, wait: .1, label: '上一張紙條', draw: -1, html: `${mailbox(-5, SUN)}<span class="tag">上一張</span>` },
      { x: 82, d: .86, w: 90, wait: .14, label: '再抽一張紙條', draw: 1, html: `${mailbox(7, HOT)}<span class="tag">再抽一張</span>` },
      { x: 0, d: .8, w: 74, deco: true, wait: .18, html: cut('eye', '74px') }] : [card];
  }
  return [];
}

/* ---------- 建立頁面 ---------- */
function el(tag, cls, html = '') { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; }

function buildSpread(i) {
  document.body.classList.toggle('crowd', data.buyers >= 100);   // 人數變長時，移到百分比下面一排
  spreads[i]?.nodes.forEach(n => n.remove());
  const page = PAGES[i], s = { items: [], nodes: [] };
  const add = n => { book.append(n); s.nodes.push(n); return n; };
  if (i === 0) {
    // 闔著的時候是立體的 tome；轉正之後換成這一張平的封面往上翻
    const n = data.respondents, st = stageOf(n);
    tome?.remove(); tome = makeBook(n); stage.insertBefore(tome, intro);
    tome.onclick = () => settle(1, 1900);
    tome.oncontextmenu = e => e.preventDefault();   // 手機長按時不要跳出選單
    s.floor = add(el('div', 'sheet cover', `<div class="evo ${st.id} flat"><div class="f front" style="width:351px;height:506px">${front(st, n)}</div></div>`));
    s.floor.querySelector('canvas') && foil(s.floor.querySelector('canvas'))(.1, .1);
    body.rings.innerHTML = st.id === 'zine' ? `<svg viewBox="0 0 351 40">${thread()}</svg>` : '';   // 手工小誌內頁看得到縫線
  } else {
    const dark = i === INSIGHT && sealed() ? ' sealed' : '';
    s.wall = add(el('section', 'sheet wall ' + page.id + dark, `${WALLS[page.id]}${torn}<div class="head"><h2></h2><p></p></div>`));
    s.floor = add(el('div', 'sheet floor ' + page.id + dark, '<i class="torn low"></i>'));
    // 點書角翻頁：下面兩角翻到下一頁，上面兩角往回翻。圖案疊在書角上面，重疊的地方以圖案為準。
    // 鍵盤和報讀軟體用底下的「上一頁」「下一頁」
    for (const [sheet, step, edge] of [[s.wall, -1, 'back'], [s.floor, 1, 'on']]) for (const side of ['l', 'r']) {
      if (i + step >= PAGES.length) continue;
      const c = el('button', `corner ${edge} ${side}`, '<i></i>');
      c.type = 'button'; c.tabIndex = -1; c.setAttribute('aria-hidden', 'true');
      c.onclick = () => settle(i + step);
      sheet.append(c);
    }
    setCopy(s, i);
    for (const it of pieces(i)) {
      it.shade = el('i', 'shade'); s.floor.append(it.shade);   // 影子印在紙上，不另開 3D 圖層
      it.shade.style.width = it.w * 1.25 + 'px';
      it.node = add(el('div', 'piece' + (it.big ? ' big ' : ' ') + page.id));
      it.inner = el(it.deco ? 'div' : 'button', 'in', it.html);
      if (!it.deco) { it.inner.type = 'button'; it.inner.setAttribute('aria-label', it.label); it.inner.onclick = () => tap(i, it);
        for (const [on, off] of [['pointerenter', false], ['pointerleave', true]]) it.inner.addEventListener(on, e => { if (e.pointerType === 'mouse') kin(i, it).forEach(x => x.node.classList.toggle('over', !off)); });
      }
      it.node.append(it.inner);
      s.items.push(it);
    }
  }
  spreads[i] = s;
}
function setCopy(s, i, say) {
  s.items.forEach(it => it.node?.classList.remove('lit'));
  const [t, sub] = copy(i);
  s.wall.querySelector('h2').innerHTML = t;
  s.wall.querySelector('p').innerHTML = say || sub;
  fitHead(s);
}
/* 書名、數字變長時把標題縮小，每一行都不要折斷 */
function fitHead(s) {
  if (!S) return;
  for (const [n, big, small] of [[s.wall.querySelector('h2'), 28, 19], [s.wall.querySelector('p'), 15, 11.5]]) {
    const room = n.parentNode.clientWidth - 24 * S;
    n.style.cssText = 'white-space:nowrap;width:max-content;margin-inline:auto';
    let fs = big; do n.style.fontSize = fs * S + 'px'; while (n.offsetWidth > room && (fs -= .5) >= small);
    if (n.offsetWidth > room) n.style.whiteSpace = n.style.width = '';
    n.style.marginLeft = n.style.marginRight = n.style.width ? `calc(50% - ${n.offsetWidth / 2}px)` : '';
  }
}
function fitNote() {
  const it = spreads[NOTES].items.find(x => x.note), n = it.inner.firstChild;
  // 紙條上緣不能碰到標題，所以可用高度由目前的螢幕算出來
  n.style.setProperty('--noteMax', Math.max(150, (screenY(it.d) - H * .022 - 86 * S) / S) + 'px');
  const over = () => n.scrollHeight > n.clientHeight + 1, text = data.notes.length ? Array.from(note()) : null;
  if (text) n.textContent = text.join('');
  let fs = 27;
  do n.style.fontSize = fs + 'px'; while (over() && --fs > 12);
  if (!text || !over()) return;
  // 縮到最小還是放不下的長留言：留得下多少就放多少，最後加「…」
  n.style.fontSize = '13px';
  let lo = 0, hi = text.length;
  while (lo < hi) { const m = lo + hi + 1 >> 1; n.textContent = text.slice(0, m).join('').trimEnd() + '…'; if (over()) hi = m - 1; else lo = m; }
  n.textContent = text.slice(0, lo).join('').trimEnd() + '…';
}
/* 讀 insight.txt：空一行分段，「# 」開頭是小標，「//」開頭的行是給自己看的說明，不會出現在書裡 */
async function loadInsight() {
  if (askedInsight || sealed()) return;
  askedInsight = true;
  try {
    const r = await fetch('insight.txt', { cache: 'no-cache' });
    if (!r.ok) return;
    const text = (await r.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    if (/^\s*</.test(text)) return;   // 有些主機找不到檔案時會回一個網頁
    insight = text.replace(/^[ \t]*#+[ \t]*(.+)$/gm, '\n\n# $1\n\n').split(/\n[ \t]*\n/).map(t => t.trim()).filter(Boolean)
      .map(t => t.startsWith('# ') ? { head: true, text: t.slice(2).trim() } : { text: t });
  } catch { return; }   // 讀不到就維持「撰寫中」
  if (insight.length) freshInsight();
}
function freshInsight() {
  if (drag || pos !== current) return void setTimeout(freshInsight, 400);
  buildSpread(INSIGHT); measure();
}
const block = b => b.head ? `<h3>${esc(b.text)}</h3>` : `<p>${esc(b.text).replace(/\n/g, '<br>')}</p>`;
/* 洞察的紙卡：短文放大，長文分成好幾張，用下面的按鈕換 */
function fitInsight() {
  const it = spreads[INSIGHT].items.find(x => x.card);
  if (!it) return;
  const n = it.inner.firstChild, room = (screenY(it.d) - H * .022 - 62 * S) / S - 4;
  const fits = list => { n.innerHTML = list.map(block).join(''); return n.offsetHeight <= room; };
  let fs = 21;
  do n.style.fontSize = fs + 'px'; while (!fits(insight) && --fs > 16);
  cards = [];
  if (fits(insight)) cards = [insight];
  else {
    let page = [];
    const flush = () => { const last = page.at(-1)?.head ? page.pop() : null; if (page.length) cards.push(page); page = last ? [last] : []; };   // 小標不要孤零零留在最後
    for (let b of insight) while (b) {
      if (fits([...page, b])) { page.push(b); b = null; continue; }
      const c = Array.from(b.text); let lo = 0, hi = c.length;
      while (lo < hi) { const m = lo + hi + 1 >> 1; if (fits([...page, { ...b, text: c.slice(0, m).join('') }])) lo = m; else hi = m - 1; }
      let cut = lo; while (cut > lo * .5 && !/[。！？；\n]/.test(c[cut - 1])) cut--;   // 盡量在句子結尾分頁
      if (cut <= lo * .5) { cut = lo; while (cut > 1 && /[，。、！？；：」』）]/.test(c[cut] || '')) cut--; }
      const only = page.every(x => x.head);
      if (b.head || lo < 40 && !only) { if (only) { page.push(b); b = null; } flush(); continue; }
      cut = Math.max(1, cut);
      page.push({ ...b, text: c.slice(0, cut).join('').trimEnd() });
      const rest = c.slice(cut).join('').trimStart(); b = rest ? { ...b, text: rest } : null; flush();
    }
    if (page.length) cards.push(page);
  }
  cardAt = clamp(cardAt, 0, cards.length - 1);
  n.style.minHeight = cards.length > 1 ? room + 'px' : '';
  showCard();
}
function showCard() {
  const s = spreads[INSIGHT], many = cards.length > 1;
  s.items.find(x => x.card).inner.firstChild.innerHTML = cards[cardAt].map(block).join('');
  for (const it of s.items) {
    if (it.turn) { it.inner.style.display = many ? '' : 'none'; it.inner.disabled = !cards[cardAt + it.turn]; }
    const f = it.inner.querySelector('.folio'); if (f) f.textContent = many ? `${cardAt + 1} / ${cards.length}` : '';
  }
}
/* 版權頁的紙卡：字級由大往小試，直到放得進標題和下半頁之間 */
function fitColophon() {
  const it = spreads[PAGES.length - 1].items[0], n = it.inner.firstChild;
  const room = (screenY(it.d) - H * .022 - 74 * S) / S;
  let fs = 16;
  do n.style.fontSize = fs + 'px'; while (n.offsetHeight > room && (fs -= .5) > 9);
}
/* 同一組的紙雕（初識頁一邊有好幾排小書）一起露出人數 */
const kin = (i, it) => spreads[i].items.filter(x => x.label === it.label);
function tap(i, it) {
  if (it.draw) return drawNote(it.draw, it);
  if (it.pull) return pullTo(1);
  if (it.turn) { cardAt = clamp(cardAt + it.turn, 0, cards.length - 1); showCard(); $('live').textContent = cards[cardAt].map(b => b.text).join(' '); return; }
  setCopy(spreads[i], i, it.say);
  kin(i, it).forEach(x => x.node.classList.add('lit'));   // 點到的才露出人數
  $('live').textContent = it.label;
  wobble(it.inner);
}
function wobble(n) {
  if (!calm.matches) n.animate([0, -7, 5, -3, 0].map(r => ({ transform: `translateX(-50%) rotate(${r}deg)`, transformOrigin: '50% 100%' })), { duration: 520, easing: 'ease-out' });
}
function showNote() {
  const it = spreads[NOTES].items.find(x => x.note);
  if (data.notes.length) it.inner.firstChild.textContent = note();
  fitNote();
  return it;
}
function drawNote(step, box) {
  noteAt = (noteAt + step + data.notes.length) % data.notes.length;
  const it = showNote();
  $('live').textContent = note();
  wobble(box.inner);
  if (!calm.matches) it.inner.animate([
    { transform: `translateX(-50%) translate(${step * 82}px,150px) scale(.12) rotate(${step * 14}deg)` },
    { transform: 'translateX(-50%) translateY(-10px) scale(1.02)', offset: .7 },
    { transform: 'translateX(-50%)' }], { duration: 560, easing: 'cubic-bezier(.2,.8,.3,1)' });
}

/* ---------- 版面尺寸 ---------- */
const eye = () => H * .35;
function screenY(d) {
  const r = TILT * Math.PI / 180, y = H * .52 + d * F * Math.cos(r), z = d * F * Math.sin(r);
  return eye() + (y - eye()) * P / (P - z);
}
function measure() {
  H = stage.clientHeight; const sw = stage.clientWidth;
  W = Math.min(sw * .87, H * .535); F = Math.min(W * 1.35, H * .62); P = H * 4;   // 封面和每一張紙一樣大
  S = Math.min(W / 351, H / 640); T = (9 + 34 * tome.T / 146) * S;   // 內頁的厚度跟著填答人數
  // 下頁往前躺、上頁往後仰，直到整本書剛好留在畫面裡
  for (TILT = 40; TILT < 74 && screenY(1) + T > H * .965; TILT += .5);
  const topY = a => { const r = a * Math.PI / 180; return eye() + (H * .52 - F * Math.cos(r) - eye()) * P / (P + F * Math.sin(r)); };
  for (LEAN = 0; LEAN < 60 && topY(LEAN) < H * .022; LEAN += .5);
  const st = document.documentElement.style;
  const side = sw > H * 1.3 && H < 480;   // 手機橫放：書在左、進度在右
  stage.classList.toggle('side', side);
  const room = side ? H * .97 : H - intro.offsetHeight - H * .025, [x0, y0, x1, y1] = tome.box, big = tome.stage.size;
  sit.k = Math.min(((side ? sw * .46 : sw) - 22) / (x1 - x0), (room - H * .045) / (y1 - y0), 1.35) * (big + (1 - big) * .35);
  sit.x = sw * (side ? .27 : .5) - (x0 + x1) / 2 * sit.k; sit.y = H * .02 + room / 2 - (y0 + y1) / 2 * sit.k;
  shut = Math.min(1, room * .94 / F); top0 = (room - F * shut) * .5 + H * .02;
  st.setProperty('--w', W + 'px'); st.setProperty('--f', F + 'px'); st.setProperty('--t', T + 'px'); st.setProperty('--l', F + 'px');
  st.setProperty('--upright', 1 / Math.cos(LEAN * Math.PI / 180));                   // 上頁後仰時字會變扁，先拉長抵銷
  st.setProperty('--s', S); spreads[0].floor.firstChild.style.transform = `scale(${W / 351},${F / 506})`;
  spreads.forEach(s => s.wall && fitHead(s));
  fitNote(); fitInsight(); fitColophon(); render(); sizePull();
}

/* ---------- 立體書的機構 ----------
   像素描本：線圈在上緣，紙往上翻。翻過去的那張紙，背面就是下一頁的上半部。
   翻一頁分三段：紙雕收平、整張紙繞著線圈往上翻、下一頁的紙雕站起來。 */
const body = {};
for (const n of ['boardW', 'stackW', 'board', 'edge', 'block', 'rings']) book.append(body[n] = el('div', 'sheet ' + n));
/* 按住封面時，整本書跟著手指或滑鼠轉。x、y 是目前角度，tx、ty 是目標角度 */
const spin = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
function spinTo(tx, ty) {
  spin.tx = tx; spin.ty = ty;
  if (spin.raf) return;
  const step = () => {
    spin.x += (spin.tx - spin.x) * .16; spin.y += (spin.ty - spin.y) * .16;
    const still = Math.abs(spin.tx - spin.x) + Math.abs(spin.ty - spin.y) < .05;
    if (still) { spin.x = spin.tx; spin.y = spin.ty; }
    spin.raf = still ? 0 : requestAnimationFrame(step);
    render();
  };
  spin.raf = requestAnimationFrame(step);
}
/* 燙箔反光。沒有人碰的時候，光也會很慢地飄 */
let shone = 0;
function shine(now) {
  if (now - shone < 30) return;
  shone = now;
  tome.foil(spin.y / 24 + (calm.matches ? 0 : Math.sin(now / 2600) * .16), spin.x / 20);
}
function idle(now) { if (pos < .5 && !document.hidden) shine(now); requestAnimationFrame(idle); }
/* 翻開封面的前三成時間：書先轉正、書盒滑走，再接到平的封面往上翻 */
const READY = .3;
function drawTome() {
  const q = smooth(clamp(pos / READY)), on = pos < READY;
  tome.style.visibility = on ? 'visible' : 'hidden'; book.style.opacity = +!on;
  if (!on) return;
  const flat = 1 - tome.T / 2 / LENS, kx = W * shut / 351 * flat, ky = F * shut / 506 * flat;
  tome.style.transform = `translate(${mix(sit.x, stage.clientWidth / 2, q)}px,${mix(sit.y, top0 + F * shut / 2, q)}px) scale(${mix(sit.k, kx, q)})`;
  tome.pose((POSE.rx + spin.x * .7) * (1 - q), clamp(POSE.ry + spin.y * .7, -34, -2) * (1 - q), q, mix(1, ky / kx, q));
  if (spin.raf) shine(performance.now());
}
function render() {
  const k = Math.min(Math.floor(pos), PAGES.length - 2), p = k ? pos - k : clamp((pos - READY) / (1 - READY));
  drawTome();
  const open = k ? 1 : smooth(clamp(p / .9)), tilt = TILT * open, spine = mix(top0, H * .52, open);
  const fold = k ? smooth(clamp(p / .28)) : 0;
  const go = smooth(clamp(k ? (p - .18) / .56 : p / .74)), turn = mix(tilt, 180 + LEAN, go);
  book.style.transform = `translateY(${spine}px) scale(${mix(shut, 1, open)})`;
  // 每個零件各自套用同一個透視，前後順序用 z-index 指定。
  // 交給瀏覽器的 3D 排序（preserve-3d）時，Chrome 會讓部分紙雕消失。
  const ey = eye() - spine, lens = `translateY(${ey}px) perspective(${P}px) translateY(${-ey}px) `;
  const flat = lens + `rotateX(${tilt}deg) `, leaf = lens + `rotateX(${turn}deg) `;       // 躺平的書面、正在翻的那張紙
  const past = turn > 90 - Math.atan2(ey, P) * 180 / Math.PI;                              // 紙已越過視線，看到的是背面
  const put = (n, z, t, show = true) => { n.style.zIndex = z; n.style.transform = t; n.style.visibility = show ? 'visible' : 'hidden'; };

  // 書體：還沒看的紙疊在下面，翻過去的疊在後面，兩邊厚度跟著變
  const done = clamp((k + go - 1) / (PAGES.length - 2)), thick = mix(1, .3, done);
  const upper = lens + `rotateX(${k ? LEAN : turn - 180}deg) `;
  put(body.boardW, 1, upper + `translateZ(${-8 - T * done}px)`, k > 0 || past);
  put(body.stackW, 2, upper + 'translateZ(-2px)', k > 0);
  body.stackW.style.setProperty('--n', mix(.25, 1, done) * T / S / 30);
  put(body.board, 1, flat + `translateZ(${-T * thick}px)`);
  put(body.edge, 3, flat + `translateY(${F}px) rotateX(-90deg) scaleY(${thick})`, open > .02);
  body.block.style.setProperty('--fan', T / S / 30); body.board.style.opacity = k ? 1 : clamp(p * 7);
  put(body.block, 4, flat);
  put(body.rings, past ? 25 : 510, lens + 'translateZ(2px)');

  spreads.forEach((s, i) => {
    const old = i === k && p < 1, next = i === k + 1 && go > 0;
    s.nodes.forEach(n => { n.style.visibility = old || next ? 'visible' : 'hidden'; });
    if (!old && !next) return;
    const page = old ? leaf : flat, base = old ? 500 : 10, shade = Math.sin(clamp((turn - tilt) / (180 + LEAN - tilt)) * Math.PI);
    put(s.floor, base, page, !(old && past));
    s.floor.style.setProperty('--dim', old ? shade * .35 : (1 - go) * .45);
    if (s.wall) {
      put(s.wall, next ? 12 : 5, lens + `rotateX(${next ? turn - 180 : LEAN}deg)`, !next || past);
      s.wall.style.setProperty('--dim', next ? shade * .35 : go * .3);
    }
    s.items.forEach(it => {
      const up = old ? 1 - fold : calm.matches ? 1 : spring(clamp((p - .56 - it.wait * .5) / .34));
      const r = TILT * Math.PI / 180, size = S * (P - it.d * F * Math.sin(r)) / P;     // 抵銷透視，前後排才能公平比較
      // 後排往前倒，前排往後躺在紙面上
      const lie = (1 - up) * (it.d < .4 ? tilt - 178 : tilt);
      put(it.node, base + 20 + Math.round(it.d * 50), page + `translate3d(${it.x * size}px,${it.d * F}px,1px) rotateX(${lie - tilt}deg) scale(${size})`, !(old && past));
      it.shade.style.transform = `translate(-50%, -50%) translate(${it.x * size}px,${it.d * F}px) scale(${size})`;
      it.shade.style.opacity = clamp(up);
    });
  });
  intro.style.opacity = clamp(1 - pos * 4); intro.style.visibility = pos > .25 ? 'hidden' : 'visible';
}

/* ---------- 原因頁的拉頁 ----------
   一長條風琴摺的紙：平常摺在頁面最前面，往上拉就一摺一摺站起來，書也跟著往上疊。
   每摺 3 本書，最多人選的在最下面；書的長度照比例，最上面一摺是標題。 */
const PER = 3, pull = { q: 0, raf: 0, to: 0, panels: [], h: 0 };
const long = el('div', '');
long.id = 'pull'; long.setAttribute('role', 'dialog'); long.setAttribute('aria-label', '全部的購買原因');
const dim = el('div', ''); dim.id = 'dim'; dim.onclick = () => pullTo(0);
stage.append(dim, long);
function buildPull() {
  const list = data.reasons, max = list[0].count || 1, colors = [[SUN, INK], [INK, PAPER], [HOT, PAPER], [GREEN, PAPER], ['#f2a65a', INK]];
  const book = (q, k) => {
    const w = 316 * q.count / max, inside = w >= 195, tight = w < 54, [bg, ink] = colors[k % 5];
    const num = `<b>${pct(q.count)}%<small>${fmt(q.count)} 人</small></b>`, name = `<span>${esc(FULL[q.name] || q.name).replace(/\|/g, '<wbr>')}</span>`;
    return `<li tabindex="0"${w > 150 && w < 245 ? ' class="mid"' : ''}><i style="width:${w.toFixed(1)}px;--bg:${bg};--on:${ink}">${tight ? '' : num}${inside ? name : ''}</i>${tight ? num : ''}${inside ? '' : name}</li>`;
  };
  const folds = [];
  for (let k = 0; k < list.length; k += PER) folds.push(`<ul>${list.slice(k, k + PER).map((q, j) => book(q, k + j)).reverse().join('')}</ul>`);
  folds.push(`<div class="top"><h2>為什麼買？</h2>${cut('eye', 'auto')}</div>`);
  long.innerHTML = folds.map(f => `<div class="fold"><div class="print">${f}</div></div>`).join('')
    + `<button type="button" class="grip"><span></span>${ARROW}</button>`;
  pull.panels = [...long.querySelectorAll('.fold')]; pull.grip = long.lastElementChild;
  pull.grip.onclick = () => pullTo(0);
  long.querySelectorAll('li').forEach(li => { li.onclick = () => { const on = li.classList.contains('lit'); long.querySelectorAll('.lit').forEach(x => x.classList.remove('lit')); li.classList.toggle('lit', !on); }; });
}
function sizePull() {
  if (!pull.panels.length) return;
  const n = pull.panels.length, tab = 38;
  pull.h = Math.min((H - tab - 10) / n, 200);
  const w = Math.min(stage.clientWidth * .95, pull.h / 138 * 344 * 1.12), k = Math.min(w / 344, pull.h / 138);
  const st = long.style;
  st.setProperty('--pw', w + 'px'); st.setProperty('--ph', pull.h + 'px'); st.setProperty('--k', k);
  st.setProperty('--iw', w / k + 'px'); st.setProperty('--ih', pull.h / k + 'px');
  drawPull();
}
function drawPull() {
  const q = pull.q, on = q > .001, n = pull.panels.length;
  long.style.visibility = dim.style.visibility = on ? 'visible' : 'hidden';
  dim.style.opacity = q * .62;
  if (on) stage.setAttribute('data-pull', ''); else stage.removeAttribute('data-pull');
  if (!on) return;
  // 從摺好的那張卡片的位置長出來，拉到底時剛好站滿畫面
  const from = screenY(.93), grow = smooth(clamp(q / .55)), base = mix(from, H - 5, grow), wide = mix(250 * S / parseFloat(long.style.getPropertyValue('--pw')), 1, grow);
  long.style.transform = `translate(-50%, ${base}px) scale(${wide})`;
  let y = 0, z = 0;
  pull.panels.forEach((f, i) => {
    const t = clamp(q * 1.3 - .3 * i / (n - 1)), a = mix(87, 5, t) * (i % 2 ? -1 : 1), r = a * Math.PI / 180;
    f.style.transform = `perspective(1500px) translate3d(0,${y}px,${z}px) rotateX(${a}deg)`;
    f.style.setProperty('--fold', (i % 2 ? .07 : .0) + (1 - t) * (i % 2 ? .5 : .2));
    y -= pull.h * Math.cos(r); z -= pull.h * Math.sin(r);
  });
  const say = q > .6 ? '收回去' : '往上拉開', word = pull.grip.firstChild;
  if (word.textContent !== say) word.textContent = say;
  pull.grip.classList.toggle('down', q > .6);
  pull.grip.style.transform = `perspective(1500px) translate3d(-50%,${y + 1}px,${z}px)`;
}
function pullTo(to, ms = 1150) {
  cancelAnimationFrame(pull.raf);
  const from = pull.q, t0 = performance.now(), time = Math.max(260, ms * Math.abs(to - from) * (to ? 1 : .7));
  if (pull.to !== to) {
    pull.to = to;
    $('live').textContent = to ? data.reasons.map(q => `${(FULL[q.name] || q.name).replace(/\|/g, '')}，${pct(q.count)}%`).join('；') : '';
  }
  const end = () => { if (to) pull.grip.focus({ preventScroll: true }); else if (long.contains(document.activeElement)) document.activeElement.blur(); };
  if (calm.matches) { pull.q = to; drawPull(); return end(); }
  const step = now => {
    const t = clamp((now - t0) / time);
    pull.q = t === 1 ? to : mix(from, to, 1 - (1 - t) ** 3);
    drawPull();
    if (t < 1) pull.raf = requestAnimationFrame(step); else end();
  };
  pull.raf = requestAnimationFrame(step);
}
addEventListener('keydown', e => { if (e.key === 'Escape' && pull.to) pullTo(0); });

/* ---------- 翻頁 ---------- */
let raf = 0, current = 0;
function settle(target, ms = 1350) {
  cancelAnimationFrame(raf);
  target = clamp(target, 0, PAGES.length - 1);
  const from = pos, dist = Math.abs(target - from), t0 = performance.now();
  if (pull.q) pullTo(0, 500);
  announce(target);
  if (calm.matches || !dist) { pos = target; render(); return; }
  const time = Math.min(ms * dist, 2400) + 80;
  const step = now => {
    const t = clamp((now - t0) / time);
    pos = mix(from, target, t); if (t === 1) pos = target;
    render();
    if (t < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
function announce(i) {
  const pg = PAGES[i];
  $('where').innerHTML = `<b>${pg.name}</b><small>目錄 ${i + 1} / ${PAGES.length}</small>`;
  $('prev').disabled = !i; $('next').disabled = i === PAGES.length - 1;
  bar.style.setProperty('--at', (i + 1) / PAGES.length);
  toc.querySelectorAll('li button').forEach((b, k) => k === i ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (i !== current) {
    if (i === NOTES && data.notes.length) { noteAt = (noteAt + 1) % data.notes.length; showNote(); }   // 每次翻到都換一張
    if (i) { setCopy(spreads[i], i); $('live').textContent = spreads[i].wall.innerText; }
    try { history.replaceState(null, '', '#' + pg.id); } catch { /* 內嵌預覽不允許改網址 */ }
  }
  current = i;
}

let drag = null;
stage.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return;
  drag = { y: e.clientY, x: e.clientX, from: pos, t: e.timeStamp, on: false, spin: pos === 0 && !!e.target.closest('.evo') };
  if (drag.spin) turnCover(e);
  // 拉頁打開時，整個畫面的上下拖曳都是在拉它；沒打開時，要抓住那張摺紙才算
  drag.pull = pull.q > 0 || !!e.target.closest('.piece .folded');
  drag.q = pull.q;
});
/* 按哪裡，哪裡就往下沉 */
function turnCover(e) {
  const r = stage.getBoundingClientRect(), nx = clamp((e.clientX - r.left - sit.x) / (sit.k * 175), -1.2, 1.2), ny = clamp((e.clientY - r.top - sit.y) / (sit.k * 230), -1.2, 1.2);
  spinTo(-ny * 20, nx * 24);
}
stage.addEventListener('pointermove', e => {
  if (!drag || !e.isPrimary) return;
  if (drag.spin) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9 && !drag.on) { drag.on = true; stage.setPointerCapture(e.pointerId); }
    return turnCover(e);
  }
  if (drag.pull) {
    const up = drag.y - e.clientY;
    if (!drag.on && Math.abs(up) > 9) { drag.on = true; cancelAnimationFrame(pull.raf); drag.q = pull.q; stage.setPointerCapture(e.pointerId); }
    if (drag.on) { drag.by = up; pull.q = clamp(drag.q + up / (H * .62)); drawPull(); }
    return;
  }
  const dy = drag.y - e.clientY, dx = drag.x - e.clientX, by = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  if (!drag.on && Math.abs(by) > 9) { drag.on = true; drag.sideways = Math.abs(dx) > Math.abs(dy); cancelAnimationFrame(raf); drag.from = pos; stage.setPointerCapture(e.pointerId); }
  if (!drag.on) return;
  drag.by = drag.sideways ? dx : dy;
  const base = Math.round(drag.from);
  pos = clamp(drag.from + drag.by / (F * .95), Math.max(0, base - 1), Math.min(PAGES.length - 1, base + 1));
  render();
});
function swallowClick() {
  addEventListener('click', c => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
  setTimeout(() => dispatchEvent(new Event('click')), 0);
}
const drop = e => {
  if (!drag) return;
  if (drag.spin) {
    spinTo(0, 0);
    // 快速往上滑還是翻開；點一下也是翻開；按住轉動後放開就回正
    const ms = e.timeStamp - drag.t, dy = drag.y - e.clientY;
    if (e.type === 'pointerup' && dy > 50 && dy / ms > .45) settle(1, 1900);
    if (drag.on || ms > 350) swallowClick();
  } else if (drag.pull) {
    if (drag.on) {
      const fast = Math.abs(drag.by) / (e.timeStamp - drag.t) > .35;
      pullTo(fast ? +(drag.by > 0) : +(pull.q > (drag.q > .5 ? .8 : .22)), 800);
      swallowClick();
    }
  } else if (drag.on) {
    const fast = Math.abs(drag.by) / (e.timeStamp - drag.t) > .35, base = Math.round(drag.from);
    settle(Math.abs(drag.by) > F * .2 || fast && Math.abs(drag.by) > 24 ? base + Math.sign(drag.by) : base, 1250);
    swallowClick();
  }
  drag = null;
};
stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
let wheelLock = 0;
stage.addEventListener('wheel', e => {
  if (Math.abs(e.deltaY) < 12 || e.timeStamp < wheelLock) return;
  wheelLock = e.timeStamp + 1100;
  if (pull.q) return pullTo(0);
  settle(current + Math.sign(e.deltaY));
}, { passive: true });
addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (d) { e.preventDefault(); settle(current + d); }
});

/* ---------- 即時資料 ---------- */
const valid = d => d && Number.isFinite(d.respondents) && Number.isFinite(d.buyers) && d.buyers >= 0 && Array.isArray(d.notes) && d.pair && d.civic && d.daily && d.extra && Array.isArray(d.extra.kinds)
  && ['books', 'genres', 'shops', 'before', 'reasons', 'reads', 'spend'].every(k => Array.isArray(d[k]) && d[k].length);
/* 還沒解鎖的書只給剪影 */
const shot = (id, locked) => locked
  ? `<i class="shot locked"><img src="art/tease-${id}.webp" alt="" draggable="false"><img class="glimpse" src="art/glimpse-${id}.webp" alt="" draggable="false"></i>`
  : `<i class="shot"><img src="art/stage-${id}.webp" alt="" draggable="false"></i>`;
const CHEV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2.5 11 8l-6 5.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$('open').innerHTML = `翻開這本書${ARROW}`;
/* 首頁的集體進度，與進化路線圖 */
function fillIntro() {
  const n = data.respondents, { stage: s, next, left, at } = upNext(n);
  $('count').innerHTML = `已有 <b>${fmt(n)}</b> 人共同書寫`;
  $('form').innerHTML = `<b>${s.name}</b><i>看路線圖${CHEV}</i>`;
  $('grow').style.setProperty('--at', at); road.style.setProperty('--at', at);   // 離下一階段越近，暗處的書越清楚
  $('grow').classList.toggle('last', !next);
  $('hint').innerHTML = failed && source === 'snapshot' ? `暫時連不上，先顯示 ${esc(data.updatedAt.split(' ')[0])} 的統計` : next ? `再 <b>${left}</b> 人，就能進化成${next.name}！` : '已經進化到最終型態！';
  $('ahead').innerHTML = next ? `${shot(next.id, true)}<span>下一階段</span>` : '';
  const now = STAGES.indexOf(s);
  road.querySelector('ol').innerHTML = STAGES.map((q, i) => `<li class="${i < now ? 'past' : i > now ? i === now + 1 ? 'todo soon' : 'todo' : 'now'}">${shot(q.id, i > now)}<span><b>${i > now ? '？？？' : q.name}</b><small>${i < STAGES.length - 1 ? `${q.from}–${q.to} 人` : `${q.from} 人以上`}</small></span><em>${i < now ? '已走過' : i > now ? `還差 ${q.from - n} 人` : '現在'}</em></li>`).join('');
  road.querySelector('p').textContent = `資料蒐集至 ${data.updatedAt}，總共 ${fmt(data.buyers)} 人真的買了書`;
}
/* 讀最新資料。先用上次看到的那份開場；第一次來的人稍等一下，免得先看到舊的那本書又突然換掉 */
const KEEP = 'book-data-1', HOLD = 5000;
let busy = false, asked = 0, same = 0, failed = 0;
try { const saved = JSON.parse(localStorage.getItem(KEEP)); if (cfg.endpoint && valid(saved)) { data = saved; source = 'saved'; shuffle(); } } catch { /* 沒有或讀不到就算了 */ }
const reveal = () => document.body.classList.remove('wait');
async function refresh() {
  if (!cfg.endpoint || document.hidden || busy) return;
  busy = true; asked = Date.now();
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
  try {
    const next = await (await fetch(cfg.endpoint, { signal: stop.signal })).json();
    if (!valid(next)) throw new Error('資料不完整');
    failed = 0;
    try { localStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* 無痕模式 */ }
    apply(next);
  } catch { failed++; reveal(); if (source === 'snapshot') fillIntro(); }   // 連不上就繼續用手上的資料
  clearTimeout(timer); busy = false;
}
function apply(next) {
  if (source === 'live' && JSON.stringify(next) === JSON.stringify(data)) { same++; return; }
  if (drag || pull.q || pos !== current) return void setTimeout(apply, 1500, next);   // 翻頁途中不換資料
  const reading = note(), change = JSON.stringify(next) !== JSON.stringify(data);
  source = 'live'; same = 0;
  if (change) {
    data = next; shuffle(); noteAt = Math.max(0, order.indexOf(data.notes.indexOf(reading)));
    for (let i = 0; i < PAGES.length; i++) buildSpread(i);
    buildPull();
  }
  fillIntro(); announce(current); measure(); reveal(); loadInsight();
}
/* 平常每分鐘問一次；一直沒變化或連不上時慢慢拉長，每個人的時間也錯開，不要同一秒湧進去 */
const wave = .85 + Math.random() * .3;
function tick() {
  const gap = cfg.refreshSeconds * 1000 * wave * Math.min(5, 1 + Math.floor(same / 5) + failed);
  if (Date.now() - asked >= gap) refresh();
}

/* ---------- 開書 ---------- */
document.documentElement.style.setProperty('--grain', makeGrain());
/* 底部導覽：目錄、上一頁、下一頁、填寫問卷。都在拇指構得到的地方，每顆至少 44px */
const chevron = d => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
bar.innerHTML = `<button type="button" id="menu" aria-haspopup="dialog" aria-expanded="false">${chevron('M4 7h16M4 12h16M4 17h10')}<span id="where"></span></button>
  <button type="button" id="prev" class="step" aria-label="上一頁">${chevron('M15 5l-7 7 7 7')}</button>
  <button type="button" id="next" class="step" aria-label="下一頁">${chevron('M9 5l7 7-7 7')}</button>
  <a id="survey" href="${cfg.survey}" target="_blank" rel="noopener"><span>填問卷，</span><span>讓書進化！</span></a>`;
$('prev').onclick = () => settle(current - 1); $('next').onclick = () => settle(current + 1);

/* 目錄：從底部滑上來，點選就翻過去；點外面、往下拖或按 Esc 會關掉 */
const toc = $('toc'), tocList = toc.querySelector('ol');
tocList.innerHTML = PAGES.map((p, i) => `<li><button type="button"><i>${i + 1}</i>${p.name}</button></li>`).join('');
tocList.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { showToc(false); settle(i, i ? 1350 : 1100); }; });
/* 從底部滑上來的紙：目錄與進化路線圖共用 */
function makeSheet(box, opener, first) {
  const card = box.querySelector('.sheetlet');
  const show = on => {
    if (on === box.classList.contains('on')) return;
    box.classList.toggle('on', on); box.inert = !on;
    stage.inert = bar.inert = on;
    opener.setAttribute('aria-expanded', on);
    card.style.transform = '';
    (on ? box.querySelector(first) : opener).focus({ preventScroll: true });
  };
  opener.onclick = () => show(true);
  box.querySelector('.scrim').onclick = box.querySelector('.shut').onclick = () => show(false);
  addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
  let y0 = null, dy = 0;
  card.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; });
  card.addEventListener('pointermove', e => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 8) { card.setPointerCapture(e.pointerId); card.style.transition = 'none'; card.style.transform = `translate(-50%, ${dy}px)`; }
  });
  const up = () => {
    if (y0 === null) return;
    y0 = null; card.style.transition = '';
    if (dy > 8) swallowClick();
    if (dy > 70) show(false); else card.style.transform = '';
  };
  card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
  return show;
}
const road = $('road'), showToc = makeSheet(toc, $('menu'), '[aria-current]');
makeSheet(road, $('grow'), '.shut');
$('open').onclick = () => settle(1, 1900);
PAGES.forEach((_, i) => buildSpread(i));
buildPull();
fillIntro();
const fromHash = () => Math.max(0, PAGES.findIndex(p => '#' + p.id === location.hash));
announce(0); measure();
if (calm.matches) shine(1e3); else requestAnimationFrame(idle);
if (fromHash()) { pos = fromHash() - 1; settle(fromHash(), 1300); }
addEventListener('hashchange', () => settle(fromHash()));
new ResizeObserver(measure).observe(stage);
document.fonts?.ready.then(measure);
if (cfg.demo) {   // 只給預覽頁用：拉一拉就能看不同人數的樣子
  const box = el('label', 'demo', `<span></span><input type="range" min="1" max="520" value="${data.respondents}">`), bar = box.lastChild;
  document.body.append(box); document.body.classList.add('trial');
  const say = () => { box.firstChild.textContent = `試看 ${bar.value} 人`; }; say();
  bar.oninput = () => { say(); data.respondents = +bar.value; buildSpread(INSIGHT); if (!current) buildSpread(0); fillIntro(); measure(); loadInsight(); };
}
if (cfg.endpoint && source === 'snapshot' && !fromHash()) { document.body.classList.add('wait'); setTimeout(reveal, HOLD); }
loadInsight(); refresh(); setInterval(tick, 5000);
document.addEventListener('visibilitychange', tick);
}
