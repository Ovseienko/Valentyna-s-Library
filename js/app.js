// Дані: опублікована Google Таблиця (Полиця, Автор, Назва, Коментар).
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT6b0jXQkJnrwtY0d60ninua_ZhOZTBFfwWb_WXl-ekMU-rkcLsd3dAJ2CDxnGWAQnc5OQeCBUeHHuo/pub?output=csv";

const $ = id => document.getElementById(id);
const rail = $('rail'), row = $('row'), q = $('q');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const GAP = 9;

let BOOKS = [];      // усі книжки в порядку таблиці
let shelves = [];    // назви полиць у порядку показу
let shelf = '';      // відкрита полиця
let slots = [];      // книжки на відкритій полиці разом з їхніми елементами
let open = -1;       // номер розвернутої книжки на полиці
let lentOnly = false;
let k = 2;           // пікселів у міліметрі

/* ---------- таблиця ---------- */
function parseCSV(text){
  const rows = []; let r = [], f = '', quoted = false;
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(quoted){
      if(c !== '"') f += c;
      else if(text[i+1] === '"'){ f += '"'; i++; }
      else quoted = false;
    }
    else if(c === '"') quoted = true;
    else if(c === ','){ r.push(f); f = ''; }
    else if(c === '\n' || c === '\r'){
      if(c === '\r' && text[i+1] === '\n') i++;
      r.push(f); f = ''; rows.push(r); r = [];
    }
    else f += c;
  }
  if(f !== '' || r.length){ r.push(f); rows.push(r); }
  return rows;
}
function csvToBooks(text){
  const rows = parseCSV(text), head = (rows[0]||[]).map(h => h.trim().toLowerCase());
  const at = name => head.indexOf(name);
  const s = at('полиця'), a = at('автор'), t = at('назва'), c = at('коментар');
  if(t < 0) throw new Error('У таблиці немає колонки «Назва»');
  const cell = (r, i) => i < 0 ? '' : (r[i]||'').trim();
  return rows.slice(1).filter(r => r.some(v => v.trim())).map(r => ({
    shelf: cell(r, s) || 'Без полиці', a: cell(r, a), t: cell(r, t) || 'Без назви', c: cell(r, c)
  }));
}

/* ---------- полиці: ліва шафа, права шафа, решта ---------- */
const place = s => { const m = /^([LR])(\d+)$/i.exec(s); return m && +m[2] ? [m[1].toUpperCase() === 'L' ? 0 : 1, +m[2]] : [2, m ? 1 : 0]; }; // L0 не основна: стоїть у кінці, сайт відкривається з L1
const byPlace = (x, y) => { const a = place(x), b = place(y); return a[0]-b[0] || a[1]-b[1] || x.localeCompare(y, 'uk'); };

/* ---------- вигляд книжки ---------- */
const PAINT = [ // тло і напис для книжок без фото
  ['#a52a2a','#f6e7d3'],['#23303f','#d9b65a'],['#d8cfae','#2b3a2e'],['#2f5d62','#f0ead8'],['#e8c7cf','#5a2140'],['#6f8b5a','#f7f4e6'],
  ['#c9743c','#1d1512'],['#3b4a8f','#f3d9c2'],['#e9e4d6','#8c2f2a'],['#26282b','#e9e6df'],['#e0ad3c','#2a2118'],['#8fb3c4','#1c2b38'],
  ['#6b2d4a','#f2d6c9'],['#c8c4bb','#20201f'],['#1f4a3a','#e7d9a8'],['#dd7f6b','#2c1512']];
function hash(s){ let h = 2166136261; for(const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ h >>> 16) >>> 0; }
const light = hex => { const n = parseInt(hex.slice(1), 16); return (n>>16)*.3 + (n>>8&255)*.59 + (n&255)*.11 > 140; };

// Розміри в міліметрах: у таблиці їх немає, тож вони умовні, але сталі для кожної книжки.
function dress(b){
  if(b.h) return;
  const n = hash(b.t + b.a), url = COVER_MAP.get(normTitle(b.t+' | '+b.a)) || COVER_MAP.get(normTitle(b.t));
  b.h = 194 + n % 20; b.w = 126 + (n >>> 5) % 15; b.d = 18 + (n >>> 9) % 16; b.f = (n >>> 13) % 3;
  [b.bg, b.ink] = PAINT[(n >>> 16) % PAINT.length]; b.v = (n >>> 20) % 5;
  if(!url) return;
  b.u = url.replace(/(openlibrary\.org\/.*)-[SM]\.jpg$/, '$1-L.jpg'); // -M завширшки лише 180 пікселів
  const g = SPINES[url.split('/').pop().replace(/\.\w+$/, '')];
  if(g){
    b.bg = g[1]; b.ink = light(b.bg) ? '#1d1b19' : '#fbf8f2';
    const v = g[0].split(' ').map(Number), p = []; for(let i = 0; i < v.length; i += 2) p.push([v[i]/1000, v[i+1]/1000]);
    if(p.length === 6){
      b.q = [p[1], p[2], p[3], p[4]]; b.s = [p[0], p[1], p[4], p[5]];
      const e = p[1][0]; b.d = Math.max(13, Math.min(56, e/(1-e)*b.w*.95)); // товщина з пропорцій на фото
    } else b.q = p;
  } else if(!url.includes('book-ye')) b.q = [[0,0],[1,0],[1,1],[0,1]];
}

// Проєктивне перетворення: чотирикутник на фото -> прямокутна грань книжки
function warp(src, W, H){
  const dst = [[0,0],[W,0],[W,H],[0,H]], M = [];
  src.forEach(([x,y], i) => { const [u,v] = dst[i]; M.push([x,y,1,0,0,0,-u*x,-u*y,u], [0,0,0,x,y,1,-v*x,-v*y,v]); });
  for(let c = 0; c < 8; c++){
    let p = c; for(let r = c+1; r < 8; r++) if(Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for(let r = 0; r < 8; r++) if(r !== c){ const f = M[r][c]/M[c][c]; for(let j = c; j < 9; j++) M[r][j] -= f*M[c][j]; }
  }
  const h = M.map((r, i) => r[8]/r[i]);
  return `matrix3d(${[h[0],h[3],0,h[6],h[1],h[4],0,h[7],0,0,1,0,h[2],h[5],0,1].join()})`;
}
function fit(img){
  const quad = img.quad, face = img.parentNode;
  if(!quad || !img.naturalWidth || !face) return;
  const W = face.offsetWidth, H = face.offsetHeight, h = H*1.08, w = h*img.naturalWidth/img.naturalHeight;
  img.style.width = w+'px'; img.style.height = h+'px';
  img.style.transform = warp(quad.map(([x,y]) => [x*w, y*h]), W, H);
}

const el = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent.append(e); return e; };
const text = (parent, cls, s) => { const e = document.createElement('span'); e.className = cls; e.textContent = s; parent.append(e); };
function photo(face, url, quad, real){
  const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.quad = quad; // деякі магазини не віддають фото іншим сайтам
  if(!quad) face.classList.add('whole');
  i.onload = () => { fit(i); i.classList.add('ok'); if(real) face.classList.add('real'); };
  face.append(i); i.src = url; // якщо фото не відкриється, під ним лишиться намальована обкладинка
}
const seen = new IntersectionObserver(list => list.forEach(e => {
  if(!e.isIntersecting) return;
  seen.unobserve(e.target);
  const o = slots.find(o => o.s === e.target); if(!o || !o.b.u) return;
  photo(o.front, o.b.u, o.b.q); if(o.b.s) photo(o.spine, o.b.u, o.b.s, true);
}), {root: rail, rootMargin: '0px 700px'});

function build(b, i){
  dress(b);
  const s = document.createElement('button'); s.type = 'button'; s.className = 'slot' + (b.u && b.q ? '' : ' v'+b.v);
  s.setAttribute('aria-label', b.a ? b.t+', '+b.a : b.t);
  const x = el('box', s), face = cls => { const f = el('face '+cls, x); f.style.background = b.bg; f.style.color = b.ink; return f; };
  const rear = face('rear'), top = face('paper'), front = face('front f'+b.f), spine = face('spine f'+b.f);
  top.style.background = '';
  const sp = el('sp', spine), co = el('co', front);
  text(sp, 'a', b.a); text(sp, 't', b.t); text(co, 't', b.t); text(co, 'a', b.a);
  if(b.c) el('mark', x);
  const o = {b, s, x, rear, top, front, spine, sp, co, hit: true};
  s.onclick = () => pick(open === i ? -1 : i);
  s.onmouseenter = () => { o.over = true; pose(i); };
  s.onmouseleave = () => { o.over = false; pose(i); };
  s.ontransitionend = e => { if(e.propertyName === 'width' && open === i) centre(i, true); }; // ряд уже повної ширини
  row.append(s); seen.observe(s);
  return o;
}

/* ---------- розміри й положення ---------- */
const slotW = i => { const b = slots[i].b; return i === open ? b.w*k + b.d*k*.35 + 56 : b.d*k + GAP; };
function pose(i){
  const o = slots[i]; if(!o) return;
  const D = o.b.w*k, out = o.over || (sifting() && o.hit);
  o.s.style.width = slotW(i)+'px';
  o.x.style.transform = i === open ? 'translateZ(30px) rotateY(-80deg)' : `translateZ(${-D/2 + (out ? 46 : 0)}px) rotateY(0deg)`;
}
function size(){
  const other = [...document.querySelectorAll('header,nav,.now,footer')].reduce((n, e) => n + e.offsetHeight, 90);
  k = Math.max(240, Math.min(480, innerHeight - other)) / 215;
  if(innerWidth < 640) k = Math.min(k, 1.6);
  slots.forEach((o, i) => {
    const b = o.b, H = b.h*k, D = b.w*k, T = b.d*k;
    const set = (f, w, h, t) => Object.assign(f.style, {width: w+'px', height: h+'px', left: (T-w)/2+'px', transform: t});
    o.s.style.height = H+'px';
    Object.assign(o.x.style, {width: T+'px', height: H+'px', marginLeft: -T/2+'px'});
    set(o.spine, T, H, `translateZ(${D/2}px)`);
    set(o.front, D, H, `rotateY(90deg) translateZ(${T/2}px)`);
    set(o.rear, D, H, `rotateY(-90deg) translateZ(${T/2}px)`);
    set(o.top, T, D, `translateY(${-D/2}px) rotateX(90deg)`);
    o.sp.style.padding = H*.055+'px 0';
    let f = Math.min(T*.5, 30); o.sp.style.fontSize = f+'px';
    const need = () => [...o.sp.children].reduce((n, e) => n + e.offsetHeight, 14);
    while(f > 7 && need() > H*.86) o.sp.style.fontSize = (f -= .5)+'px';
    f = D*.17; o.co.style.fontSize = f+'px';
    while(f > 10 && (o.co.scrollWidth > D+1 || o.co.scrollHeight > H+1)) o.co.style.fontSize = (f -= 1)+'px';
    o.x.querySelectorAll('img').forEach(fit);
    pose(i);
  });
}
function centre(i, smooth){
  let x = parseFloat(getComputedStyle(row).paddingLeft);
  for(let j = 0; j < i; j++) x += slotW(j);
  rail.scrollTo({left: x + slotW(i)/2 - rail.clientWidth/2, behavior: smooth && !still ? 'smooth' : 'auto'});
}

/* ---------- пошук і «у когось» ---------- */
const plain = s => s.toLowerCase().replace(/ґ/g, 'г').replace(/[’ʼ`]/g, "'");
const sifting = () => lentOnly || !!q.value.trim();
function matches(b){
  const v = plain(q.value.trim());
  return (!lentOnly || !!b.c) && (!v || plain(b.t+' '+b.a+' '+b.c).includes(v));
}
const found = () => BOOKS.filter(matches);

/* ---------- що зараз на екрані ---------- */
const count = n => n + (n%10 === 1 && n%100 !== 11 ? ' книжка' : n%10 >= 2 && n%10 <= 4 && (n%100 < 12 || n%100 > 14) ? ' книжки' : ' книжок');
const shelfName = s => /^[LR]\d+$/i.test(s) ? 'Полиця '+s : s;
function head(){
  const b = slots[open] && slots[open].b, hits = sifting() ? found() : null;
  $('t').textContent = b ? b.t : hits && !hits.length ? 'Нічого не знайдено' : shelfName(shelf);
  $('t').className = b && b.t.length > 30 ? 'long' : '';
  $('a').textContent = b ? [b.a, shelfName(shelf).replace(/^П/, 'п')].filter(Boolean).join(', ')
    : !hits ? count(slots.length)
    : hits.length ? `Знайдено: ${count(hits.length)}, полиць: ${new Set(hits.map(x => x.shelf)).size}`
    : 'Спробуйте частину назви або прізвище автора';
  $('c').textContent = b ? b.c : '';
  $('n').textContent = b ? `${open+1} з ${slots.length}` : count(slots.length);
  const with_ = hits && new Set(hits.map(x => x.shelf));
  $('shelves').className = hits ? 'sift' : '';
  $('shelves').querySelectorAll('button').forEach(e => {
    e.setAttribute('aria-current', e.shelf === shelf);
    e.classList.toggle('hit', !!with_ && with_.has(e.shelf));
  });
}
function pick(i, smooth = true){
  open = i;
  slots.forEach((o, j) => { o.s.setAttribute('aria-expanded', j === i); o.over = false; pose(j); });
  head();
  if(i >= 0){ centre(i, smooth); setTimeout(() => { if(open === i) centre(i, smooth); }, still ? 0 : 720); }
}
function show(s){
  shelf = s; open = -1; seen.disconnect(); row.textContent = '';
  slots = []; BOOKS.filter(b => b.shelf === s).forEach((b, i) => slots.push(build(b, i)));
  mark(); size(); head(); rail.scrollLeft = 0;
  const e = [...$('shelves').children].find(e => e.shelf === s);
  if(e) $('shelves').scrollTo({left: e.offsetLeft - $('shelves').offsetLeft - $('shelves').clientWidth/2 + e.offsetWidth/2});
  try{ history.replaceState(null, '', '#'+encodeURIComponent(s)); }catch(_){}
}
function mark(){ slots.forEach((o, i) => { o.hit = matches(o.b); o.s.classList.toggle('dim', !o.hit); pose(i); }); }
function sift(){
  const hits = sifting() ? found() : [];
  if(hits.length && !hits.some(b => b.shelf === shelf)) show(shelves.find(s => hits.some(b => b.shelf === s)));
  else mark();
  const here = slots.findIndex(o => o.hit);
  pick(hits.length === 1 ? here : -1);
  if(hits.length > 1) centre(here, true);
}
// Стрілки: усі книжки полиці, а під час пошуку лише знайдені, з переходом на інші полиці.
function step(d){
  if(!slots.length) return;
  if(!sifting()) return pick(open < 0 ? (d > 0 ? 0 : slots.length-1) : (open+d+slots.length) % slots.length);
  const hits = shelves.flatMap(s => BOOKS.filter(b => b.shelf === s && matches(b))); if(!hits.length) return;
  const cur = open >= 0 ? hits.indexOf(slots[open].b) : -1;
  const from = hits.findIndex(b => b.shelf === shelf);
  const b = hits[(cur < 0 ? (d > 0 ? Math.max(from, 0) : Math.max(from, 0)-1 + hits.length) : cur+d+hits.length) % hits.length];
  if(b.shelf !== shelf) show(b.shelf);
  pick(slots.findIndex(o => o.b === b));
}

function nav(){
  const names = ['Ліва шафа', 'Права шафа', 'Інше']; let last = -1;
  $('shelves').textContent = '';
  shelves.forEach(s => {
    const g = place(s)[0];
    if(g !== last){ text($('shelves'), '', names[g]); last = g; }
    const e = document.createElement('button'); e.type = 'button'; e.shelf = s; e.textContent = s;
    e.title = count(BOOKS.filter(b => b.shelf === s).length);
    e.onclick = () => { show(s); if(sifting()){ const i = slots.findIndex(o => o.hit); if(i >= 0) centre(i, true); } };
    $('shelves').append(e);
  });
}

$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('lent').onclick = () => { lentOnly = !lentOnly; $('lent').setAttribute('aria-pressed', lentOnly); sift(); };
q.oninput = sift;
q.onkeydown = e => { if(e.key === 'Enter') step(1); };
addEventListener('keydown', e => {
  if(e.key === 'Escape'){
    q.value = ''; lentOnly = false; $('lent').setAttribute('aria-pressed', false); mark(); pick(-1);
  }
  else if(e.target !== q && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')){ e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
});
const hashShelf = () => { try{ return decodeURIComponent(location.hash.slice(1)); }catch(_){ return ''; } };
addEventListener('hashchange', () => { const s = hashShelf(); if(shelves.includes(s) && s !== shelf) show(s); });
let lastW = innerWidth;
addEventListener('resize', () => {
  if(innerWidth === lastW && innerWidth < 640) return; // на телефоні висота змінюється, коли ховається адресний рядок
  lastW = innerWidth; size(); if(open >= 0) centre(open);
});

(async function start(){
  try{
    const res = await fetch(SHEET_CSV_URL + '&_=' + Date.now());
    if(!res.ok) throw new Error('Таблиця відповіла ' + res.status);
    BOOKS = csvToBooks(await res.text());
    if(!BOOKS.length) throw new Error('Таблиця порожня');
  }catch(e){
    console.error(e);
    $('t').textContent = 'Не вдалося завантажити таблицю';
    $('a').textContent = 'Перевірте інтернет і оновіть сторінку';
    return;
  }
  shelves = [...new Set(BOOKS.map(b => b.shelf))].sort(byPlace);
  $('total').textContent = count(BOOKS.length);
  const lent = BOOKS.filter(b => b.c).length;
  $('lent').hidden = !lent; $('lent').textContent = 'У когось: ' + lent;
  nav();
  show(shelves.includes(hashShelf()) ? hashShelf() : shelves[0]);
  if(document.fonts) document.fonts.ready.then(() => { size(); if(open >= 0) centre(open); });
})();
