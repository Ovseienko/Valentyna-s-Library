// Обкладинки, прописані вручну.
// Ключ — назва книги точно як у Google Таблиці (регістр і зайві пробіли не важливі).
// Якщо книги тут немає, сайт сам шукає обкладинку в Google Books / Open Library.
// Більшість — з Книгарні «Є» (COVER_BASE), решта — повні посилання.
const COVER_BASE = "https://book-ye.com.ua/media/catalog/product/cache/274ba2bb1664e69238223826e1132b42/";
const COVER_OVERRIDES = {
  "Ататюрк біографія": COVER_BASE + "d/a/daf5d2f5-bc50-11e8-810a-000c29ae1566_072073f9-2b36-11eb-8140-000c29ae1566.jpg",
  "Шидеври світової літератури": COVER_BASE + "7/6/76ae34fc-a6df-11f1-91ed-005056b02ec0_8dd16d37-a6e1-11f1-91ed-005056b02ec0.jpg",
  "Панна ван Бруклін": COVER_BASE + "5/1/5145fe7f-775e-11eb-8149-0050568ef5e6_e371ddd3-775e-11eb-8149-0050568ef5e6.jpg",
  "Жінка Маркіза де Сада": COVER_BASE + "f/6/f6737c7c-66a6-11ef-81aa-005056857596_07d48dcf-66ab-11ef-81aa-005056857596.jpg",
  "Сповідь маски": COVER_BASE + "6/4/644e2596-9c56-11e6-80c0-000c29ae1566_bdf7c24a-66ae-11ef-81aa-005056857596.jpg",
  "Спогади про живих": COVER_BASE + "a/1/a174b7a7-76bf-11f1-91e8-005056b02ec0_c0dcd768-76c0-11f1-91e8-005056b02ec0.jpg",
  "Гра на багатьох барабанчиках": COVER_BASE + "f/8/f85892c3-c8d4-11ee-8192-00505684ea69_f3bf89fd-c8d5-11ee-8192-00505684ea69.jpg",
  "Маленький друг": COVER_BASE + "0/1/01cbf108-897d-11e6-80c0-000c29ae1566_03abef5e-128b-11ef-819c-005056857596.jpg",
  "Шукай стежку з-під гори": COVER_BASE + "9/4/94932dae-a068-11f1-91ed-005056b02ec0_eb7b86ba-a069-11f1-91ed-005056b02ec0.jpg",
  "Учасниця весілля": COVER_BASE + "5/f/5f98f3d0-926a-11f1-91ea-005056b02ec0_8c656b61-926b-11f1-91ea-005056b02ec0.jpg",
  "Про що ця п'єса?": COVER_BASE + "8/8/884c5bb8-60ae-11f1-91e6-005056b02ec0_a35bead4-6585-11f1-91e6-005056b02ec0.jpg",
  "Садівник і смерть": COVER_BASE + "c/3/c371bbec-ef85-11f0-91d6-005056b02ec0_98b5ea43-efab-11f0-91d6-005056b02ec0.jpg",
  "Дочка часу": COVER_BASE + "6/5/659d737e-e53b-11ef-81b7-005056857596_f6705031-e53d-11ef-81b7-005056857596.jpg",
  "Випишемо вам кота": COVER_BASE + "6/5/65af094b-6e21-11f1-91e8-005056b02ec0_2e43f18e-7ba4-11f1-91e8-005056b02ec0.jpg",
  "Проект \"Україна\"": "https://static.yakaboo.ua/media/catalog/product/3/9/399903_2256769.jpg",
  "Микольцьове щастя": "https://s4.vcdn.biz/static/f/12608964871/%D0%BE%D0%B1%D0%BA%D0%BB%D0%B0%D0%B4%D0%B8%D0%BD%D0%BA%D0%B0.png",
  // Open Library (other-language editions where no Ukrainian one was found)
  "Мешканка Вайлдфелл-Холу": "https://covers.openlibrary.org/b/id/1023552-M.jpg",
  "Авґуст": "https://covers.openlibrary.org/b/id/746850-M.jpg",
  "Сліпий вбивця": "https://covers.openlibrary.org/b/id/11041760-M.jpg",
  "Ангели і насєкомиє": "https://covers.openlibrary.org/b/id/420848-M.jpg",
  "Любовница французского лейтенанта": "https://covers.openlibrary.org/b/id/188822-M.jpg",
  "Возможность острова": "https://covers.openlibrary.org/b/id/1054299-M.jpg",
  "Три товстуни": "https://covers.openlibrary.org/b/id/1659914-M.jpg"
};
function normTitle(t){ return (t||'').toLowerCase().replace(/[’ʼ`]/g,"'").replace(/\s+/g,' ').trim(); }
const COVER_MAP = new Map(Object.entries(COVER_OVERRIDES).map(([k,v])=>[normTitle(k), v]));
