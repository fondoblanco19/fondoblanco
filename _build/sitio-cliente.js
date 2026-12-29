/* Se carga en todas las páginas: favoritos y, en la ficha de una foto, compartir, tamaños listos y sugerencias tras descargar. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = (m) => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400); };
  const copiar = async (v, m) => { try { await navigator.clipboard.writeText(v); toast(m); } catch { toast(v); } };

  // ---------- favoritos: solo en este navegador (localStorage); no se envían a ningún sitio ----------
  const leer = () => { try { const v = JSON.parse(localStorage.getItem('fb_fav') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
  const guardar = (v) => { try { localStorage.setItem('fb_fav', JSON.stringify(v.slice(0, 300))); return true; } catch { return false; } };
  const nav = $('#nav-fav');
  const pintarNav = () => { if (!nav) return; const n = leer().length; nav.hidden = !n; nav.querySelector('b').textContent = n; nav.setAttribute('aria-label', `Favoritos: ${n}`); };
  pintarNav(); addEventListener('storage', pintarNav);

  const fav = $('#fav');
  if (fav) {
    const slug = fav.dataset.slug;
    const pintar = () => { const si = leer().includes(slug); fav.setAttribute('aria-pressed', si); fav.querySelector('span').textContent = si ? 'Guardada' : 'Guardar'; };
    pintar();
    fav.addEventListener('click', () => {
      const v = leer(), si = v.includes(slug);
      if (!guardar(si ? v.filter((x) => x !== slug) : [slug, ...v])) return toast('Tu navegador no deja guardar favoritos');
      pintar(); pintarNav(); toast(si ? 'Quitada de favoritos' : 'Guardada. Búscala en el corazón del menú');
    });
  }

  const lista = $('#favoritos');
  if (lista) {
    const vacio = $('#fav-vacio'), cuenta = $('#fav-n');
    fetch(lista.dataset.cat).then((r) => r.json()).then((j) => {
      const m = new Map(j.f.map((f) => [f[0], f]));
      const pintar = () => {
        const v = leer().filter((s) => m.has(s));
        cuenta.textContent = v.length === 1 ? '1 foto guardada' : `${v.length} fotos guardadas`; cuenta.hidden = !v.length; vacio.hidden = !!v.length;
        lista.replaceChildren(...v.map((s) => {
          const f = m.get(s), li = document.createElement('li'), a = document.createElement('a'), g = document.createElement('figure'), i = new Image(), b = document.createElement('button');
          li.className = 'card'; a.href = `/foto/${s}/`; a.title = f[1]; a.setAttribute('aria-label', f[1]); g.className = 'print'; g.style.setProperty('--c', f[5]);
          i.src = `/img/${s}-960.webp`; i.alt = f[2]; i.width = f[8]; i.height = f[9]; i.loading = 'lazy'; g.append(i); a.append(g);
          b.type = 'button'; b.className = 'fav-x'; b.textContent = 'Quitar'; b.setAttribute('aria-label', `Quitar ${f[1]} de favoritos`);
          b.addEventListener('click', () => { guardar(leer().filter((x) => x !== s)); pintar(); pintarNav(); });
          li.append(a, b); return li;
        }));
      };
      pintar();
    }).catch(() => { vacio.hidden = false; vacio.textContent = 'No se pudieron cargar tus favoritos. Recarga la página.'; });
  }

  // ---------- fondos lisos ----------
  const liso = $('#liso');
  if (liso) {
    const med = $('#liso-m'), fmt = $('#liso-f'), otra = $('#liso-otra'), iw = $('#liso-w'), ih = $('#liso-h'), info = $('#liso-info'), vista = $('.liso-vista', liso), tonos = $$('.liso-tonos button', liso);
    let hex = tonos[0].dataset.hex;
    tonos.forEach((b) => b.addEventListener('click', () => { hex = b.dataset.hex; tonos.forEach((x) => x.setAttribute('aria-pressed', x === b)); info.textContent = `${b.dataset.n} · ${hex}`; vista.style.setProperty('--c', hex); vista.classList.add('pintada'); }));
    med.addEventListener('change', () => { otra.hidden = med.value !== 'otra'; });
    $('#liso-dl').addEventListener('click', (e) => {
      e.preventDefault();
      const [w, h] = med.value === 'otra' ? [+iw.value, +ih.value] : med.value.split('x').map(Number);
      if (!(w >= 1 && w <= 8000 && h >= 1 && h <= 8000)) return toast('Escribe medidas entre 1 y 8000 px');
      const c = document.createElement('canvas'); c.width = w; c.height = h; const t = c.getContext('2d'); t.fillStyle = hex; t.fillRect(0, 0, w, h);
      c.toBlob((b) => { if (!b) return toast('Tu navegador no pudo crear esa medida. Prueba una más pequeña.'); const a = document.createElement('a'); a.href = window.URL.createObjectURL(b); a.download = `fondo-${liso.dataset.slug}-${w}x${h}.${fmt.value === 'png' ? 'png' : 'jpg'}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => window.URL.revokeObjectURL(a.href), 60000); }, `image/${fmt.value}`, 0.95);
    });
  }

  // ---------- ficha de foto ----------
  const ficha = $('#ficha');
  if (!ficha) return;
  $('#enlace').addEventListener('click', () => copiar(location.href.split('#')[0], 'Enlace copiado'));
  $$('.swatch').forEach((b) => b.addEventListener('click', () => copiar(b.dataset.v, `Color ${b.dataset.v} copiado`)));

  const listo = $('#listo'), dl = $('#descargar');
  const gracias = () => {
    if (!listo.hidden) return;
    const caja = $('.listo-fotos', listo);
    $$('#parecidas .card').slice(0, 3).forEach((c) => { const x = c.querySelector('a').cloneNode(true); x.querySelectorAll('source,img').forEach((e) => { if (e.hasAttribute('sizes')) e.sizes = '180px'; }); caja.append(x); });
    listo.hidden = false;
  };
  // Las 4K están en otro servidor, y ahí el navegador ignora «download»: se bajan aquí y se guardan con su nombre.
  dl.addEventListener('click', async (e) => {
    if (dl.origin === location.origin || e.ctrlKey || e.metaKey || e.shiftKey) return gracias();
    e.preventDefault(); if (dl.classList.contains('cargando')) return;
    const t = $('span', dl), antes = t.innerHTML; dl.classList.add('cargando'); t.textContent = 'Descargando…';
    try {
      const r = await fetch(dl.href); if (!r.ok) throw 0;
      const total = +r.headers.get('content-length'), partes = []; let n = 0;
      for (const lector = r.body.getReader(); ;) { const { done, value } = await lector.read(); if (done) break; partes.push(value); n += value.length; if (total) t.textContent = `Descargando… ${Math.min(99, Math.round(n / total * 100))} %`; }
      const url = window.URL.createObjectURL(new Blob(partes, { type: 'image/jpeg' })), a = document.createElement('a');
      a.href = url; a.download = dl.pathname.split('/').pop(); document.body.append(a); a.click(); a.remove(); setTimeout(() => window.URL.revokeObjectURL(url), 60000); gracias();
    } catch { location.href = dl.href; }
    t.innerHTML = antes; dl.classList.remove('cargando');
  });

  // Los recortes se hacen en el navegador. Se copia el bloque XMP del original para no perder el aviso de imagen hecha con IA.
  const xmpDe = (u) => { for (let i = 2; i + 4 < u.length && u[i] === 0xff && u[i + 1] !== 0xda;) { const n = (u[i + 2] << 8 | u[i + 3]) + 2; if (u[i + 1] === 0xe1 && String.fromCharCode(...u.subarray(i + 4, i + 32)) === 'http://ns.adobe.com/xap/1.0/') return u.slice(i, i + n); i += n; } return null; };
  $$('[data-w]', ficha).forEach((b) => b.addEventListener('click', async () => {
    if (b.disabled) return;
    const W = +b.dataset.w, H = +b.dataset.h, [fx, fy] = b.dataset.p.split(',').map(Number);
    b.disabled = true; b.classList.add('cargando');
    try {
      const r = await fetch(dl.href); if (!r.ok) throw 0;
      const orig = await r.blob(), im = await createImageBitmap(orig), k = Math.max(W / im.width, H / im.height), sw = W / k, sh = H / k;
      const x = Math.min(Math.max(fx * im.width - sw / 2, 0), im.width - sw), y = Math.min(Math.max(fy * im.height - sh / 2, 0), im.height - sh);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const t = c.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(im, x, y, sw, sh, 0, 0, W, H); im.close();
      const j = await new Promise((ok, no) => c.toBlob((v) => (v ? ok(v) : no()), 'image/jpeg', 0.92));
      const xmp = xmpDe(new Uint8Array(await orig.arrayBuffer())), u = new Uint8Array(await j.arrayBuffer());
      const url = window.URL.createObjectURL(new Blob(xmp ? [u.subarray(0, 2), xmp, u.subarray(2)] : [u], { type: 'image/jpeg' }));
      const a = document.createElement('a'); a.href = url; a.download = `fondo-blanco-${ficha.dataset.slug}-${W}x${H}.jpg`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 60000); gracias();
    } catch { toast('No se pudo preparar ese tamaño. Descarga el original.'); }
    b.disabled = false; b.classList.remove('cargando');
  }));
})();
