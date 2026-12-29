/* Comprimir y convertir imágenes (/comprimir-imagen/). Varias a la vez, en el navegador. */
(() => {
  'use strict';
  const { $, radio, alCambiar, peso, nota, lienzo, reducir, leer, entrada, aBlob, bajar, base, sobreBlanco } = FBUI;
  const el = Object.fromEntries('drop lista mas qual qualOut qField maxKb kField tam tamPx pField zip limpiar resumen'.split(' ').map((k) => [k, $(k)]));
  const MAX = 40, cosas = []; let vuelta = 0, reloj = 0;
  const EXT = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', pngl: 'image/png' };

  const elegir = entrada(async (fs) => {
    nota(''); let mal = 0; if (cosas.length + fs.length > MAX) { nota(`Puedes trabajar con ${MAX} imágenes a la vez.`); fs = fs.slice(0, MAX - cosas.length); }
    for (const f of fs) { const x = { f, id: Math.random().toString(36).slice(2) }; cosas.push(x); fila(x); }
    ver(); procesar();
  }, { varias: true });
  el.mas.addEventListener('click', elegir);
  const ver = () => { const n = cosas.length; el.drop.hidden = !!n; el.lista.hidden = el.mas.hidden = el.limpiar.hidden = !n; el.zip.hidden = n < 2; };
  function fila(x) {
    const li = x.li = document.createElement('li'); li.innerHTML = '<span class="cp-mini"></span><span class="cp-dat"><b></b><small>En espera…</small></span><span class="cp-acc"><a class="btn ghost" hidden>Descargar</a><button type="button" class="cp-x" aria-label="Quitar de la lista">×</button></span>';
    li.querySelector('b').textContent = x.f.name; li.querySelector('.cp-x').addEventListener('click', () => { cosas.splice(cosas.indexOf(x), 1); li.remove(); ver(); suma(); }); li.querySelector('a').addEventListener('click', (e) => { e.preventDefault(); if (x.out) bajar(x.out, x.nombre); }); el.lista.append(li);
  }
  el.limpiar.addEventListener('click', () => { cosas.length = 0; el.lista.replaceChildren(); vuelta++; ver(); suma(); nota(''); });

  const sinc = () => { const f = radio('fmt'), k = radio('meta') === 'peso'; el.qualOut.textContent = el.qual.value; el.qField.hidden = k || f === 'png' || f === 'pngl'; el.kField.hidden = !k; el.pField.hidden = el.tam.value !== 'otro'; };
  const cambio = () => { sinc(); clearTimeout(reloj); reloj = setTimeout(procesar, 350); };
  for (const n of ['fmt', 'meta']) alCambiar(n, cambio); for (const k of ['qual', 'maxKb', 'tam', 'tamPx']) el[k].addEventListener('input', cambio); sinc();

  async function procesar() {
    const v = ++vuelta; for (const x of cosas) { x.out = null; x.li.classList.add('va'); }
    for (const x of [...cosas]) {
      if (v !== vuelta) return; const t = x.li.querySelector('small'), a = x.li.querySelector('a'); t.textContent = 'Procesando…'; a.hidden = true; await FBUI.esperar();
      try { const r = await una(x); if (v !== vuelta) return; x.out = r.b; x.nombre = r.n; const d = 1 - r.b.size / x.f.size; t.innerHTML = `${peso(x.f.size)} → <strong>${peso(r.b.size)}</strong> <em class="${d >= 0.005 ? 'ok' : ''}">${d >= 0.005 ? '−' + Math.round(d * 100) + ' %' : r.igual ? 'ya estaba optimizada' : d < -0.005 ? '+' + Math.round(-d * 100) + ' %' : 'igual'}</em> · ${r.w}×${r.h}${r.aviso ? ' · ' + r.aviso : ''}`; a.hidden = false; }
      catch (e) { t.textContent = e.message; } x.li.classList.remove('va'); suma();
    }
  }
  function suma() { const h = cosas.filter((x) => x.out), a = h.reduce((s, x) => s + x.f.size, 0), b = h.reduce((s, x) => s + x.out.size, 0); el.resumen.hidden = !h.length; el.zip.disabled = h.length !== cosas.length; if (h.length) el.resumen.innerHTML = `<span><b>${h.length}</b> ${h.length === 1 ? 'imagen' : 'imágenes'}</span><span><b>${peso(a)}</b> → <b>${peso(b)}</b></span>${b < a ? `<span>Ahorras <b>${Math.round((1 - b / a) * 100)} %</b></span>` : ''}`; }

  async function una(x) {
    if (!x.mini) { const c0 = await leer(x.f, 60), k = 96 / Math.max(c0.width, c0.height); x.mini = reducir(c0, Math.max(1, Math.round(c0.width * k)), Math.max(1, Math.round(c0.height * k))); x.li.querySelector('.cp-mini').append(x.mini); x._c = c0; }
    let c = x._c || await leer(x.f, 60); x._c = null; const W = c.width, H = c.height; let fmt = radio('fmt'); const orig = /png/.test(x.f.type) ? 'png' : /webp/.test(x.f.type) ? 'webp' : 'jpg'; if (fmt === 'igual') fmt = orig === 'png' ? 'pngl' : orig;
    const lado = el.tam.value === 'otro' ? +el.tamPx.value || 0 : +el.tam.value; if (lado && Math.max(W, H) > lado) { const k = lado / Math.max(W, H); c = reducir(c, Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k))); }
    const cambia = c.width !== W, ext = fmt === 'pngl' ? 'png' : fmt; if (fmt === 'jpg') c = sobreBlanco(c);
    let b, aviso = ''; const hacer = (q, d = c) => (fmt === 'pngl' ? pngLigero(d) : aBlob(d, EXT[fmt], q));
    if (radio('meta') === 'peso') {
      const max = Math.max(5, +el.maxKb.value || 200) * 1024; let d = c;
      if (!cambia && orig === ext && x.f.size <= max) return { b: x.f, n: x.f.name, w: W, h: H, igual: true };
      for (let paso = 0; paso < 12; paso++) { if (fmt === 'png' || fmt === 'pngl') b = await hacer(0, d); else { let lo = 0.3, hi = 0.95; b = await hacer(hi, d); if (b.size > max) { b = await hacer(lo, d); if (b.size <= max) for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2, t = await hacer(m, d); if (t.size <= max) { b = t; lo = m; } else hi = m; } } } if (b.size <= max || Math.max(d.width, d.height) < 120) break; const k = Math.min(0.9, Math.max(0.5, Math.sqrt(max / b.size) * 0.98)); d = reducir(c, Math.max(1, Math.round(d.width * k)), Math.max(1, Math.round(d.height * k))); }
      if (d !== c) aviso = 'reducida para llegar al peso'; c = d;
    } else b = await hacer(el.qual.value / 100);
    if (ext === 'png' && orig === 'jpg' && b.size > x.f.size) aviso = 'en fotos, PNG pesa más que JPG';
    if (!cambia && orig === ext && b.size >= x.f.size && c.width === W) return { b: x.f, n: x.f.name, w: W, h: H, igual: true };
    return { b, n: `${base(x.f.name)}${cambia || c.width !== W ? '-' + c.width + 'x' + c.height : ''}.${ext}`, w: c.width, h: c.height, aviso };
  }

  /* PNG con paleta de hasta 256 colores (corte por la mediana + k-medias + difusión suave): suele pesar mucho menos */
  async function pngLigero(c) {
    const w = c.width, h = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, n = w * h, paso = Math.max(1, Math.floor(n / 60000)), exactos = new Map(), m = [];
    for (let i = 0; i < n && exactos.size <= 256; i++) { const p = i * 4, k = d[p + 3] ? ((d[p] << 24) | (d[p + 1] << 16) | (d[p + 2] << 8) | d[p + 3]) >>> 0 : 0; if (!exactos.has(k)) exactos.set(k, exactos.size); }
    let pal; const exacto = exactos.size <= 256;
    if (exacto) pal = [...exactos.keys()].map((k) => [k >>> 24, (k >>> 16) & 255, (k >>> 8) & 255, k & 255]);
    else {
      for (let i = 0; i < n; i += paso) { const p = i * 4, a = d[p + 3]; m.push(a ? [d[p], d[p + 1], d[p + 2], a] : [0, 0, 0, 0]); }
      let cajas = [m]; while (cajas.length < 256) { let bi = -1, bv = 0, bc = 0; cajas.forEach((q, i) => { if (q.length < 2) return; for (let k = 0; k < 4; k++) { let lo = 255, hi = 0; for (const v of q) { if (v[k] < lo) lo = v[k]; if (v[k] > hi) hi = v[k]; } const s = (hi - lo) * Math.sqrt(q.length); if (s > bv) { bv = s; bi = i; bc = k; } } }); if (bi < 0) break; const q = cajas[bi].sort((a, b) => a[bc] - b[bc]), z = q.length >> 1; cajas.splice(bi, 1, q.slice(0, z), q.slice(z)); if (!(cajas.length % 64)) await FBUI.esperar(); }
      pal = cajas.map((q) => [0, 1, 2, 3].map((k) => q.reduce((s, v) => s + v[k], 0) / q.length));
      for (let it = 0; it < 3; it++) { const s = pal.map(() => [0, 0, 0, 0, 0]); for (let i = 0; i < m.length; i += 2) { const v = m[i], j = cerca(pal, v[0], v[1], v[2], v[3]), q = s[j]; q[0] += v[0]; q[1] += v[1]; q[2] += v[2]; q[3] += v[3]; q[4]++; } pal = pal.map((p, i) => (s[i][4] ? s[i].slice(0, 4).map((x) => x / s[i][4]) : p)); await FBUI.esperar(); }
      pal = pal.map((p) => p.map(Math.round));
    }
    const raw = new Uint8Array((w + 1) * h), memo = new Int16Array(32768).fill(-1); let e = new Float32Array((w + 2) * 3), f = new Float32Array((w + 2) * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4, a = d[p + 3]; let j;
        if (exacto) j = exactos.get(a ? ((d[p] << 24) | (d[p + 1] << 16) | (d[p + 2] << 8) | a) >>> 0 : 0);
        else { const o = (x + 1) * 3, r = lim(d[p] + e[o]), g = lim(d[p + 1] + e[o + 1]), b = lim(d[p + 2] + e[o + 2]); if (a > 250) { const k = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3; j = memo[k]; if (j < 0) j = memo[k] = cerca(pal, r, g, b, 255); } else j = a ? cerca(pal, r, g, b, a) : cerca(pal, 0, 0, 0, 0); if (a > 8) { const q = pal[j]; for (let k = 0; k < 3; k++) { const z = ([r, g, b][k] - q[k]) * 0.7; e[o + 3 + k] += z * 0.4375; f[o - 3 + k] += z * 0.1875; f[o + k] += z * 0.3125; f[o + 3 + k] += z * 0.0625; } } }
        raw[y * (w + 1) + 1 + x] = j;
      }
      e = f; f = new Float32Array((w + 2) * 3); if (!(y % 300)) await FBUI.esperar();
    }
    const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), trozo = (t, u) => { const o = new Uint8Array(12 + u.length), v = new DataView(o.buffer); v.setUint32(0, u.length); for (let i = 0; i < 4; i++) o[4 + i] = t.charCodeAt(i); o.set(u, 8); v.setUint32(8 + u.length, crc(o.subarray(4, 8 + u.length))); return o; };
    const ih = new Uint8Array(13), v = new DataView(ih.buffer); v.setUint32(0, w); v.setUint32(4, h); ih[8] = 8; ih[9] = 3; const pl = new Uint8Array(pal.length * 3), tr = new Uint8Array(pal.length); pal.forEach((p, i) => { pl[i * 3] = p[0]; pl[i * 3 + 1] = p[1]; pl[i * 3 + 2] = p[2]; tr[i] = p[3]; });
    const b = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ih), trozo('PLTE', pl), ...(tr.some((q) => q < 255) ? [trozo('tRNS', tr)] : []), trozo('IDAT', z), trozo('IEND', new Uint8Array(0))], { type: 'image/png' }), normal = await aBlob(c, 'image/png'); return normal.size < b.size ? normal : b;
  }
  const lim = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
  function cerca(pal, r, g, b, a) { let m = Infinity, j = 0; for (let i = 0; i < pal.length; i++) { const p = pal[i], x = r - p[0], y = g - p[1], z = b - p[2], w = a - p[3], d = x * x * 0.3 + y * y * 0.59 + z * z * 0.11 + w * w; if (d < m) { m = d; j = i; } } return j; }
  const TC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = TC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

  /* ZIP sin compresión (las imágenes ya vienen comprimidas) */
  el.zip.addEventListener('click', async () => {
    const usados = new Set(), P = [], C = []; let o = 0; const t = new Date(), H = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, D = (t.getFullYear() - 1980) << 9 | (t.getMonth() + 1) << 5 | t.getDate();
    for (const x of cosas) { if (!x.out) continue; let n = x.nombre, i = 2; while (usados.has(n)) n = x.nombre.replace(/(\.[^.]+)$/, `-${i++}$1`); usados.add(n); const u = new Uint8Array(await x.out.arrayBuffer()), nb = new TextEncoder().encode(n), k = crc(u), cab = (central) => { const b = new Uint8Array((central ? 46 : 30) + nb.length), v = new DataView(b.buffer), s = central ? 2 : 0; v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) v.setUint16(4, 20, true); v.setUint16(4 + s, 20, true); v.setUint16(6 + s, 0x800, true); v.setUint16(10 + s, H, true); v.setUint16(12 + s, D, true); v.setUint32(14 + s, k, true); v.setUint32(18 + s, u.length, true); v.setUint32(22 + s, u.length, true); v.setUint16(26 + s, nb.length, true); if (central) v.setUint32(42, o, true); b.set(nb, central ? 46 : 30); return b; }; const l = cab(false); C.push(cab(true)); P.push(l, u); o += l.length + u.length; }
    const cs = C.reduce((s, x) => s + x.length, 0), e = new Uint8Array(22), v = new DataView(e.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, C.length, true); v.setUint16(10, C.length, true); v.setUint32(12, cs, true); v.setUint32(16, o, true); bajar(new Blob([...P, ...C, e], { type: 'application/zip' }), 'imagenes-fondo-blanco.zip');
  });
})();
