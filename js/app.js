let BOOKS = [];
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT6b0jXQkJnrwtY0d60ninua_ZhOZTBFfwWb_WXl-ekMU-rkcLsd3dAJ2CDxnGWAQnc5OQeCBUeHHuo/pub?output=csv"
// Minimal CSV parser (handles quoted fields with commas/quotes/newlines)
function parseCSV(text){
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(inQuotes){
      if(c === '"'){
        if(text[i+1] === '"'){ field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += c;
      }
    } else {
      if(c === '"'){ inQuotes = true; }
      else if(c === ','){ row.push(field); field = ''; }
      else if(c === '\n' || c === '\r'){
        if(c === '\r' && text[i+1] === '\n') i++;
        row.push(field); field = '';
        if(row.length > 1 || row[0] !== ''){ rows.push(row); }
        row = [];
      } else {
        field += c;
      }
    }
  }
  if(field !== '' || row.length){ row.push(field); rows.push(row); }
  return rows;
}

function csvToBooks(text){
  const rows = parseCSV(text);
  if(!rows.length) return [];
  const header = rows[0].map(h => h.trim().toLowerCase());
  const idx = {
    shelf: header.indexOf('полиця'),
    author: header.indexOf('автор'),
    title: header.indexOf('назва'),
    comment: header.indexOf('коментар')
  };
  const out = [];
  for(let i = 1; i < rows.length; i++){
    const r = rows[i];
    if(!r || r.every(v => (v||'').trim()==='')) continue;
    out.push({
      shelf: (r[idx.shelf]||'').trim(),
      author: (r[idx.author]||'').trim(),
      title: (r[idx.title]||'').trim(),
      comment: (r[idx.comment]||'').trim()
    });
  }
  return out;
}

async function loadBooksFromSheet(){
  const results = document.getElementById('results');
  results.innerHTML = '<div class="empty-state"><div class="big">Завантаження…</div>тягнемо актуальний список з таблиці</div>';
  try{
    const res = await fetch(SHEET_CSV_URL + '&_=' + Date.now());
    if(!res.ok) throw new Error('bad response ' + res.status);
    const text = await res.text();
    BOOKS = csvToBooks(text);
  }catch(e){
    results.innerHTML = '<div class="empty-state"><div class="big">Не вдалося завантажити дані</div>перевір інтернет-з’єднання або спробуй оновити сторінку</div>';
    console.error('Failed to load books from sheet:', e);
    return false;
  }
  return true;
}

// Shelves: "L<n>" (left cabinet), "R<n>" (right cabinet), anything else is a
// separate storage place (e.g. "Металева шафа") shown in its own row.
const SHELF_RE = /^([LR])(\d+)$/i;
function shelfKind(s){
  const m = SHELF_RE.exec(s);
  return m ? m[1].toUpperCase() : 'other';
}
function compareShelves(a, b){
  if(a===b) return 0;
  if(a==='—') return 1;
  if(b==='—') return -1;
  const rank = {L:0, R:1, other:2};
  const ka = shelfKind(a), kb = shelfKind(b);
  if(ka!==kb) return rank[ka]-rank[kb];
  if(ka==='other') return a.localeCompare(b, 'uk');
  return parseInt(SHELF_RE.exec(a)[2],10) - parseInt(SHELF_RE.exec(b)[2],10);
}
let allShelves = [];
let leftShelves = [];
let rightShelves = [];
let otherShelves = [];
function recomputeShelves(){
  allShelves = [...new Set(BOOKS.map(b=>b.shelf).filter(Boolean))].sort(compareShelves);
  leftShelves = allShelves.filter(s=>shelfKind(s)==='L');
  rightShelves = allShelves.filter(s=>shelfKind(s)==='R');
  otherShelves = allShelves.filter(s=>shelfKind(s)==='other');
}

// vivid spine-like hue per shelf, spread across a rich saturated spectrum
const HUES = [355, 18, 32, 45, 150, 168, 190, 205, 265, 285, 320, 340];
function shelfHue(shelf){
  const idx = allShelves.indexOf(shelf);
  const h = HUES[idx % HUES.length];
  return h;
}
function shelfColor(shelf, sat=72, light=58){
  return 'hsl(' + shelfHue(shelf) + 'deg ' + sat + '% ' + light + '%)';
}

let activeShelf = null;
let query = '';
let borrowedOnly = false; // show only books that are lent to someone (have a comment)

function shelfCount(s){ return BOOKS.filter(b=>b.shelf===s).length; }

function renderTabs(){
  const mk = (s) => {
    const el = document.createElement('div');
    el.className = 'tab' + (activeShelf===s ? ' active' : '');
    el.style.setProperty('--tab-hue', shelfColor(s));
    el.innerHTML = '<span class="dot"></span>' + s + '<span class="count">' + shelfCount(s) + '</span>';
    el.onclick = () => { activeShelf = (activeShelf===s ? null : s); render(); };
    return el;
  };
  const left = document.getElementById('tabs-left');
  const right = document.getElementById('tabs-right');
  const other = document.getElementById('tabs-other');
  left.innerHTML=''; right.innerHTML=''; other.innerHTML='';
  leftShelves.forEach(s=>left.appendChild(mk(s)));
  rightShelves.forEach(s=>right.appendChild(mk(s)));
  otherShelves.forEach(s=>other.appendChild(mk(s)));
  const hasOther = otherShelves.length > 0;
  other.style.display = hasOther ? '' : 'none';
  document.getElementById('label-other').style.display = hasOther ? '' : 'none';
}

function normalize(s){ return (s||'').toLowerCase(); }

function filteredBooks(){
  let list = BOOKS;
  if(activeShelf) list = list.filter(b=>b.shelf===activeShelf);
  if(borrowedOnly) list = list.filter(b=>b.comment);
  if(query.trim()){
    const q = normalize(query);
    list = list.filter(b =>
      normalize(b.author).includes(q) ||
      normalize(b.title).includes(q) ||
      normalize(b.comment).includes(q)
    );
  }
  return list;
}

// ---- cover loading (lazy, via Google Books, then Open Library as fallback) ----
const coverCache = new Map(); // key -> url|null
let observer;
function coverKey(b){ return (b.title||'') + '||' + (b.author||''); }

function ensureObserver(){
  if(observer) return observer;
  observer = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        loadCover(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, {rootMargin:'200px'});
  return observer;
}

async function tryGoogleBooks(title, author){
  const attempts = [];
  if(title && author) attempts.push('intitle:' + title + '+inauthor:' + author);
  if(title) attempts.push('intitle:' + title);
  for(const q of attempts){
    try{
      const url = 'https://www.googleapis.com/books/v1/volumes?q=' + encodeURIComponent(q) + '&maxResults=1&country=US';
      const res = await fetch(url);
      if(!res.ok) continue;
      const data = await res.json();
      const item = data.items && data.items[0];
      const links = item && item.volumeInfo && item.volumeInfo.imageLinks;
      const thumb = links && (links.thumbnail || links.smallThumbnail);
      if(thumb) return thumb.replace('http://','https://').replace('zoom=1','zoom=2');
    }catch(e){ /* try next */ }
  }
  return null;
}

async function tryOpenLibrary(title){
  try{
    const url = 'https://openlibrary.org/search.json?title=' + encodeURIComponent(title) + '&fields=cover_i&limit=1';
    const res = await fetch(url);
    if(!res.ok) return null;
    const data = await res.json();
    const doc = data.docs && data.docs[0];
    return (doc && doc.cover_i) ? ('https://covers.openlibrary.org/b/id/' + doc.cover_i + '-M.jpg') : null;
  }catch(e){
    return null;
  }
}

async function loadCover(coverEl){
  const key = coverEl.dataset.key;
  const title = coverEl.dataset.title;
  const author = coverEl.dataset.author;
  if(coverCache.has(key)){
    applyCover(coverEl, coverCache.get(key));
    return;
  }
  if(!title){ coverCache.set(key, null); return; }
  const manual = COVER_MAP.get(normTitle(title + ' | ' + author)) || COVER_MAP.get(normTitle(title));
  if(manual){ coverCache.set(key, manual); applyCover(coverEl, manual); return; }

  let coverUrl = await tryGoogleBooks(title, author);
  if(!coverUrl) coverUrl = await tryOpenLibrary(title);

  coverCache.set(key, coverUrl);
  applyCover(coverEl, coverUrl);
}

function applyCover(coverEl, url){
  if(!url) return;
  const img = document.createElement('img');
  img.referrerPolicy = 'no-referrer'; // some shops refuse images requested from other sites
  img.alt = '';
  img.src = url;
  // no img.loading='lazy': a detached lazy image is never fetched; the IntersectionObserver already defers loading
  img.onload = ()=>{
    coverEl.innerHTML='';
    coverEl.appendChild(img);
    coverEl.classList.add('has-img');
    coverEl.onclick = ()=> openLightbox(url, coverEl.dataset.title, coverEl.dataset.author);
    coverEl.setAttribute('role','button');
    coverEl.tabIndex = 0;
    coverEl.setAttribute('aria-label', 'Збільшити обкладинку: ' + (coverEl.dataset.title||''));
    coverEl.onkeydown = e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); coverEl.onclick(); } };
  };
  img.onerror = ()=>{};
}

// ---- enlarged cover view ----
function largeCoverUrl(url){
  return url
    .replace(/-M\.jpg$/, '-L.jpg')                 // Open Library
    .replace(/zoom=\d/, 'zoom=3');                  // Google Books
}
function openLightbox(url, title, author){
  const box = document.getElementById('lightbox');
  const img = box.querySelector('img');
  img.referrerPolicy = 'no-referrer';
  img.onerror = ()=>{ if(img.src !== url) img.src = url; }; // fall back to the small version
  img.src = largeCoverUrl(url);
  box.querySelector('.lb-title').textContent = title || '';
  box.querySelector('.lb-author').textContent = author || '';
  box.classList.add('open');
}
function closeLightbox(){ document.getElementById('lightbox').classList.remove('open'); }

function render(){
  renderTabs();
  const list = filteredBooks();
  const results = document.getElementById('results');
  const countEl = document.getElementById('result-count');
  const filterEl = document.getElementById('active-filter');

  const n = list.length;
  const word = (n%10===1 && n%100!==11) ? ' книга' : ((n%10>=2 && n%10<=4 && (n%100<10||n%100>=20)) ? ' книги' : ' книг');
  countEl.textContent = n + word;
  const filters = [];
  if(activeShelf) filters.push('полиця ' + activeShelf);
  if(borrowedOnly) filters.push('у когось');
  filterEl.textContent = filters.join(' · ');
  document.getElementById('stat-borrowed-btn').classList.toggle('active', borrowedOnly);

  results.innerHTML = '';

  if(list.length===0){
    results.innerHTML = '<div class="empty-state"><div class="big">Нічого не знайдено</div>спробуйте інший запит або скиньте фільтр</div>';
    return;
  }

  const groups = {};
  list.forEach(b=>{
    const key = b.shelf || '—';
    if(!groups[key]) groups[key]=[];
    groups[key].push(b);
  });

  const orderedKeys = Object.keys(groups).sort(compareShelves);

  const obs = ensureObserver();

  orderedKeys.forEach(key=>{
    const groupEl = document.createElement('div');
    groupEl.className = 'shelf-group';
    const heading = document.createElement('div');
    heading.className = 'shelf-heading';
    if(key !== '—') heading.style.setProperty('--tab-hue', shelfColor(key));
    heading.innerHTML = '<span class="dot"></span><span class="name">' + key + '</span><span class="n">' + groups[key].length + (groups[key].length===1?' книга':' книг') + '</span>';
    groupEl.appendChild(heading);

    groups[key].forEach(b=>{
      const row = document.createElement('div');
      row.className = 'book';

      const cover = document.createElement('div');
      cover.className = 'cover';
      if(key !== '—') cover.style.setProperty('--cover-hue', shelfColor(key, 55, 30));
      cover.dataset.key = coverKey(b);
      cover.dataset.title = b.title || '';
      cover.dataset.author = b.author || '';
      const letter = document.createElement('span');
      letter.className = 'letter';
      letter.textContent = (b.title || '?').trim().charAt(0).toUpperCase();
      cover.appendChild(letter);
      if(b.title) obs.observe(cover);

      const titleEl = document.createElement('div');
      titleEl.className = 'book-title';
      titleEl.textContent = b.title || '(без назви)';

      const authorEl = document.createElement('div');
      authorEl.className = 'book-author';
      authorEl.textContent = b.author || '(автор невідомий)';

      row.appendChild(cover);
      row.appendChild(titleEl);
      if(b.comment){
        const badge = document.createElement('div');
        badge.className = 'badge';
        badge.textContent = b.comment;
        row.appendChild(badge);
      }
      row.appendChild(authorEl);

      groupEl.appendChild(row);
    });
    results.appendChild(groupEl);
  });
}

document.getElementById('lightbox').addEventListener('click', closeLightbox);
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeLightbox(); });
document.getElementById('search').addEventListener('input', (e)=>{
  query = e.target.value;
  render();
});
document.getElementById('clear-filter').addEventListener('click', ()=>{
  activeShelf = null;
  borrowedOnly = false;
  render();
});
document.getElementById('stat-borrowed-btn').addEventListener('click', ()=>{
  borrowedOnly = !borrowedOnly;
  if(borrowedOnly) activeShelf = null;
  render();
  if(borrowedOnly) document.querySelector('main').scrollIntoView({behavior:'smooth'});
});

async function init(){
  const ok = await loadBooksFromSheet();
  if(!ok) return;
  recomputeShelves();
  document.getElementById('stat-total').textContent = BOOKS.length;
  document.getElementById('stat-shelves').textContent = allShelves.length;
  document.getElementById('stat-borrowed').textContent = BOOKS.filter(b=>b.comment).length;
  render();
}
init();
