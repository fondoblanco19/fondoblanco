/* Quitar fondo (/quitar-fondo/): recorte con IA, fondos, y pincel para corregir a mano. */
(() => {
  'use strict';
  const { $, radio, alCambiar, peso, tiempo, nota, avance, lienzo, pintar, reducir, leer, entrada, aBlob, bajar, base } = FBUI;
  const el = Object.fromEntries('drop view lienzo working cancel go dl again orig sens sensOut soft softOut refine bgcolor recortar pinceles tam tamOut deshacer cursor zoomMas zoomMenos zoomTxt trasRes meta stage'.split(' ').map((k) => [k, $(k)]));
  const MAX = FBIA.MOVIL ? 2400 : 4000;
  const st = { archivo: null, src: null, px: null, w: 0, h: 0, m: null, man: null, pes: null, borroso: null, ocupado: false, ctl: null, orig: false, zoom: 1, pasos: [], raf: 0, sucio: null };
  const ctx = el.lienzo.getContext('2d');

  if (FBIA.MOVIL || navigator.connection?.saveData) $('mr').checked = true;

  entrada(async (f) => {
    if (st.ocupado) return; nota(''); let c; try { c = await leer(f); } catch (e) { return nota(e.message); }
    const k = Math.min(1, MAX / Math.max(c.width, c.height)); if (k < 1) { c = reducir(c, Math.round(c.width * k), Math.round(c.height * k)); nota(`Tu imagen era enorme: trabajamos con una copia de ${c.width}×${c.height} px.`); }
    const { width: w, height: h } = c; Object.assign(st, { archivo: f, src: c, w, h, px: c.getContext('2d').getImageData(0, 0, w, h).data, m: null, borroso: null, zoom: 1, pasos: [] });
    el.lienzo.width = w; el.lienzo.height = h; ctx.drawImage(c, 0, 0); zoom(1); el.drop.hidden = true; el.view.hidden = false;
    listo(false); el.go.hidden = el.again.hidden = false; el.go.disabled = false;
  });
  const listo = (v) => { el.trasRes.hidden = el.dl.hidden = el.orig.hidden = el.meta.hidden = !v; if (!v) { $('pn').checked = true; cursor(); } };
  el.again.addEventListener('click', () => { if (st.ocupado) return; el.view.hidden = true; el.drop.hidden = false; el.go.hidden = false; el.go.disabled = true; el.go.textContent = 'Quitar fondo'; el.again.hidden = true; listo(false); st.src = st.m = null; nota(''); });
  alCambiar('modo', () => { if (st.src) { el.go.hidden = false; el.go.textContent = st.m ? 'Repetir con este modo' : 'Quitar fondo'; } });

  /* ---------- IA ---------- */
  el.cancel.addEventListener('click', () => st.ctl?.abort());
  el.go.addEventListener('click', async () => {
    if (!st.src || st.ocupado) return; st.ocupado = true; nota(''); el.working.hidden = false; el.go.disabled = true; avance(0.02, 'Preparando…', ''); st.ctl = new AbortController();
    const modo = radio('modo'), t0 = performance.now(); let reloj = 0;
    try {
      const m = await FBIA.recortar(st.src, { modo, señal: st.ctl.signal, avisa: (q, p) => {
        if (q === 'bajar') avance(0.02 + p * 0.38, modo === 'preciso' ? 'Descargando la IA precisa (47 MB, solo la primera vez)…' : 'Descargando la IA (5 MB, solo la primera vez)…');
        if (q === 'pensar') { const t = performance.now(); reloj = setInterval(() => avance(0.4 + 0.5 * (1 - Math.exp(-(performance.now() - t) / (modo === 'preciso' ? 9000 : 1500))), 'Separando el objeto del fondo…'), 200); }
        if (q === 'afinar') { clearInterval(reloj); avance(0.93, 'Afinando los bordes…'); }
      } });
      st.m = m; st.man = new Uint8Array(st.w * st.h); st.pes = new Uint8Array(st.w * st.h); st.pasos = []; el.deshacer.disabled = true;
      let s = 0; for (let i = 0; i < m.fina.length; i += 7) s += m.fina[i]; if (s * 7 / m.fina.length < 1.5) nota('Casi no encontré un objeto claro. Usa el pincel «Restaurar» o prueba con otra imagen.');
      listo(true); el.go.hidden = true; todo(); el.meta.innerHTML = `<span><b>${st.w}×${st.h}</b> px</span><span><b>${tiempo((performance.now() - t0) / 1000)}</b></span>`;
    } catch (e) { if (e.message !== 'cancelado') { console.error(e); nota('Algo falló: ' + e.message + (modo === 'preciso' ? '. Prueba con el modo Rápido.' : '.')); FBIA.cerrar(); } }
    clearInterval(reloj); st.ocupado = false; el.working.hidden = true; el.go.disabled = false;
  });

  /* ---------- composición ---------- */
  const curva = () => { const c = 0.8 - 0.6 * (el.sens.value / 100), s = 0.02 + 0.44 * (el.soft.value / 100), l = new Uint8Array(256); for (let i = 0; i < 256; i++) { const t = Math.min(1, Math.max(0, (i / 255 - c + s) / (2 * s))); l[i] = Math.round((t * t * (3 - 2 * t)) * 255); } return l; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function borroso() { if (st.borroso) return st.borroso; const k = Math.max(st.w, st.h) / 42, a = reducir(st.src, Math.max(2, Math.round(st.w / k)), Math.max(2, Math.round(st.h / k))); const b = pintar(pintar(a, Math.round(st.w / 8) || 2, Math.round(st.h / 8) || 2), st.w, st.h); return (st.borroso = b.getContext('2d').getImageData(0, 0, st.w, st.h).data); }
  function componer(x0, y0, w, h, transparente) {
    const o = new ImageData(w, h), d = o.data, { px, m, man, pes, w: W } = st, a = el.refine.checked ? m.fina : m.cruda, l = st.lut, bg = transparente ? 'transparent' : radio('bg'), col = bg === 'white' ? [255, 255, 255] : bg === 'color' ? hex(el.bgcolor.value) : null, bl = bg === 'blur' ? borroso() : null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y0 + y) * W + x0 + x, p = i * 4, q = (y * w + x) * 4; let al = l[a[i]]; const ps = pes[i], s = al < 255 && ps < 128 ? m.color : px; if (ps) al = al + (man[i] - al) * ps / 255;
      if (!col && !bl) { d[q] = s[p]; d[q + 1] = s[p + 1]; d[q + 2] = s[p + 2]; d[q + 3] = al; } else { const k = al / 255, n = 1 - k; d[q] = s[p] * k + (col ? col[0] : bl[p]) * n; d[q + 1] = s[p + 1] * k + (col ? col[1] : bl[p + 1]) * n; d[q + 2] = s[p + 2] * k + (col ? col[2] : bl[p + 2]) * n; d[q + 3] = 255; }
    }
    return o;
  }
  function pinta() { st.raf = 0; if (!st.src) return; if (!st.m || st.orig) return ctx.drawImage(st.src, 0, 0); st.lut = curva(); const s = st.sucio || [0, 0, st.w, st.h]; st.sucio = null; ctx.putImageData(componer(s[0], s[1], s[2] - s[0], s[3] - s[1]), s[0], s[1]); }
  const pide = () => { if (!st.raf) st.raf = requestAnimationFrame(pinta); }, todo = () => { st.sucio = [0, 0, st.w, st.h]; pide(); };
  const zona = (x0, y0, x1, y1) => { const s = st.sucio || [st.w, st.h, 0, 0]; st.sucio = [Math.min(s[0], Math.max(0, x0 | 0)), Math.min(s[1], Math.max(0, y0 | 0)), Math.max(s[2], Math.min(st.w, Math.ceil(x1))), Math.max(s[3], Math.min(st.h, Math.ceil(y1)))]; if (s && st.sucio[2] > st.sucio[0]) pide(); };
  el.sens.addEventListener('input', () => { el.sensOut.textContent = el.sens.value; todo(); }); el.soft.addEventListener('input', () => { el.softOut.textContent = el.soft.value; todo(); }); el.refine.addEventListener('change', todo);
  alCambiar('bg', () => { el.bgcolor.disabled = radio('bg') !== 'color'; todo(); }); el.bgcolor.addEventListener('input', todo);
  const ver = (v) => { st.orig = v; todo(); }; el.orig.addEventListener('pointerdown', (e) => { e.preventDefault(); ver(true); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => el.orig.addEventListener(t, () => st.orig && ver(false)));

  /* ---------- zoom ---------- */
  function zoom(z) { st.zoom = Math.min(8, Math.max(1, z)); const v = el.view, r = Math.min((el.stage.clientWidth - 2) / st.w || 1, innerHeight * 0.74 / st.h, 1), a = (v.scrollLeft + v.clientWidth / 2) / (v.scrollWidth || 1), b = (v.scrollTop + v.clientHeight / 2) / (v.scrollHeight || 1); el.lienzo.style.width = Math.round(st.w * r * st.zoom) + 'px'; v.scrollLeft = a * v.scrollWidth - v.clientWidth / 2; v.scrollTop = b * v.scrollHeight - v.clientHeight / 2; el.zoomTxt.textContent = Math.round(st.zoom * 100) + '%'; cursor(); }
  el.zoomMas.addEventListener('click', () => zoom(st.zoom * 1.5)); el.zoomMenos.addEventListener('click', () => zoom(st.zoom / 1.5)); addEventListener('resize', () => st.src && zoom(st.zoom));

  /* ---------- pincel ---------- */
  const pincel = () => radio('pincel'), escala = () => st.w / (el.lienzo.clientWidth || 1), radioPx = () => el.tam.value / 2 * escala();
  function cursor(e) { const v = st.m && pincel() !== 'no'; el.lienzo.style.touchAction = v ? 'none' : 'auto'; el.lienzo.style.cursor = v ? 'none' : 'default'; el.cursor.hidden = !v || !e; if (v && e) { const r = el.view.getBoundingClientRect(); el.cursor.style.cssText = `width:${el.tam.value}px;height:${el.tam.value}px;left:${e.clientX - r.left + el.view.scrollLeft}px;top:${e.clientY - r.top + el.view.scrollTop}px`; } }
  el.tam.addEventListener('input', () => { el.tamOut.textContent = el.tam.value; }); alCambiar('pincel', () => cursor());
  const punto = (e) => { const r = el.lienzo.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * st.w, (e.clientY - r.top) / r.height * st.h]; };
  function toque(cx, cy) {
    const R = Math.max(1, radioPx()), v = pincel() === 'restaurar' ? 255 : 0, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(st.w - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(st.h - 1, Math.ceil(cy + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x - cx, y - cy) / R; if (d >= 1) continue; const f = d < 0.7 ? 255 : 255 * (1 - (d - 0.7) / 0.3), i = y * st.w + x; if (f > 0) { const p = st.pes[i]; if (st.man[i] === v || !p) { st.man[i] = v; if (f > p) st.pes[i] = f; } else { const n = (st.man[i] * p * (255 - f) / 255 + v * f) / 255; st.man[i] = Math.min(255, n * 255 / Math.max(p, f)); st.pes[i] = Math.max(p, f); } } }
    zona(x0, y0, x1 + 1, y1 + 1);
  }
  let ult = null;
  el.lienzo.addEventListener('pointerdown', (e) => { if (!st.m || pincel() === 'no' || e.button) return; e.preventDefault(); el.lienzo.setPointerCapture(e.pointerId); st.pasos.push([st.man.slice(), st.pes.slice()]); if (st.pasos.length > (FBIA.MOVIL ? 5 : 12)) st.pasos.shift(); el.deshacer.disabled = false; ult = punto(e); toque(...ult); cursor(e); });
  el.lienzo.addEventListener('pointermove', (e) => { cursor(e); if (!ult) return; const p = punto(e), d = Math.hypot(p[0] - ult[0], p[1] - ult[1]), n = Math.max(1, Math.ceil(d / Math.max(1, radioPx() * 0.35))); for (let i = 1; i <= n; i++) toque(ult[0] + (p[0] - ult[0]) * i / n, ult[1] + (p[1] - ult[1]) * i / n); ult = p; });
  ['pointerup', 'pointercancel'].forEach((t) => el.lienzo.addEventListener(t, () => { ult = null; })); el.lienzo.addEventListener('pointerleave', () => { if (!ult) el.cursor.hidden = true; });
  const atras = () => { const p = st.pasos.pop(); if (!p) return; [st.man, st.pes] = p; el.deshacer.disabled = !st.pasos.length; todo(); };
  el.deshacer.addEventListener('click', atras); addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && st.m && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); atras(); } });

  /* ---------- descarga ---------- */
  el.dl.addEventListener('click', async (e) => {
    e.preventDefault(); if (!st.m) return; el.dl.disabled = true; await FBUI.esperar();
    try {
      st.lut = curva(); let c = lienzo(st.w, st.h); c.getContext('2d').putImageData(componer(0, 0, st.w, st.h), 0, 0);
      if (el.recortar.checked) { const a = componer(0, 0, st.w, st.h, true).data; let x0 = st.w, y0 = st.h, x1 = 0, y1 = 0; for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) if (a[(y * st.w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 > x0) { const mg = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03); x0 = Math.max(0, x0 - mg); y0 = Math.max(0, y0 - mg); x1 = Math.min(st.w - 1, x1 + mg); y1 = Math.min(st.h - 1, y1 + mg); const r = lienzo(x1 - x0 + 1, y1 - y0 + 1); r.getContext('2d').drawImage(c, -x0, -y0); c = r; } }
      const opaco = radio('bg') !== 'transparent', f = radio('fmt') === 'jpg' && opaco ? 'jpg' : radio('fmt') === 'webp' ? 'webp' : 'png', b = await aBlob(c, { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' }[f], 0.94);
      bajar(b, `${base(st.archivo.name)}-sin-fondo.${f}`); el.meta.innerHTML = `<span><b>${c.width}×${c.height}</b> px</span><span><b>${f.toUpperCase()} · ${peso(b.size)}</b></span>`; if (radio('fmt') === 'jpg' && !opaco) nota('El JPG no admite transparencia: lo descargamos en PNG.');
    } catch (x) { nota(x.message); } el.dl.disabled = false;
  });
})();
