/* Foto para documento (/foto-documento/): quita el fondo, encuadra la cabeza y arma la hoja para imprimir. */
(() => {
  'use strict';
  const { $, radio, alCambiar, peso, nota, avance, lienzo, reducir, leer, entrada, aBlob, bajar, conPpp } = FBUI;
  const el = Object.fromEntries('drop view lienzo working cancel dl again medida otra ancho alto fondo zoom zoomOut giro giroOut luz luzOut guia hoja dlHoja hojaInfo ajustar controles'.split(' ').map((k) => [k, $(k)]));
  const st = { src: null, corte: null, cab: null, x: 0, y: 0, k: 1, k0: 1, ocupado: false, ctl: null }, ctx = el.lienzo.getContext('2d'), PPP = 600;
  const mm = () => (el.medida.value === 'otra' ? [+el.ancho.value, +el.alto.value].map((v) => Math.min(150, Math.max(10, v || 30))) : el.medida.value.split('x').map(Number)), px = (v, d = PPP) => Math.round(v / 25.4 * d);

  entrada(async (f) => {
    if (st.ocupado) return; nota(''); let c; try { c = await leer(f); } catch (e) { return nota(e.message); }
    const M = FBIA.MOVIL ? 2000 : 3000, k = Math.min(1, M / Math.max(c.width, c.height)); if (k < 1) c = reducir(c, Math.round(c.width * k), Math.round(c.height * k));
    st.src = c; st.corte = null; el.drop.hidden = true; el.view.hidden = false; el.again.hidden = false; st.ocupado = true; el.working.hidden = false; avance(0.02, 'Preparando…'); st.ctl = new AbortController(); let reloj = 0;
    const modo = FBIA.MOVIL && navigator.connection?.saveData ? 'rapido' : 'preciso';
    try {
      const m = await FBIA.recortar(c, { modo, señal: st.ctl.signal, avisa: (q, p) => { if (q === 'bajar') avance(0.02 + p * 0.4, 'Descargando la IA (47 MB, solo la primera vez)…'); if (q === 'pensar') { const t = performance.now(); reloj = setInterval(() => avance(0.42 + 0.5 * (1 - Math.exp(-(performance.now() - t) / 9000)), 'Separándote del fondo…'), 200); } if (q === 'afinar') { clearInterval(reloj); avance(0.95, 'Afinando el pelo y los bordes…'); } } });
      const { width: w, height: h } = c, d = new ImageData(new Uint8ClampedArray(m.color), w, h), a = m.fina; for (let i = 0; i < a.length; i++) { const t = Math.min(1, Math.max(0, (a[i] / 255 - 0.12) / 0.76)); d.data[i * 4 + 3] = t * t * (3 - 2 * t) * 255; }
      st.corte = lienzo(w, h); st.corte.getContext('2d').putImageData(d, 0, 0); const f0 = await FBIA.cara(c).catch(() => null); st.cab = f0 ? deCara(f0, a, w, h) : cabeza(a, w, h); el.controles.hidden = false; el.dl.hidden = el.dlHoja.hidden = false; encuadrar();
      if (st.cab.ok && st.cab.top < h * 0.006) nota('En tu foto la cabeza sale cortada por arriba. Para un documento, usa otra con aire encima del pelo.');
      if (!st.cab.ok) nota('No reconocí bien la cabeza. Ajusta el encuadre a mano con las guías.');
    } catch (e) { if (e.message !== 'cancelado') { console.error(e); nota('Algo falló: ' + e.message); } vaciar(); }
    clearInterval(reloj); st.ocupado = false; el.working.hidden = true;
  });
  function vaciar() { el.view.hidden = true; el.drop.hidden = false; el.again.hidden = el.controles.hidden = el.dl.hidden = el.dlHoja.hidden = true; st.src = st.corte = null; }
  el.again.addEventListener('click', () => { if (!st.ocupado) { nota(''); vaciar(); } }); el.cancel.addEventListener('click', () => st.ctl?.abort());

  /* Con la cara detectada: barbilla = borde de abajo de la cara; coronilla = donde empieza la silueta (con el pelo) sobre ella */
  function deCara(f, a, w, h) {
    const an = f.x1 - f.x0, cx = (f.x0 + f.x1) / 2, x0 = Math.max(0, Math.round(cx - an * 0.3)), x1 = Math.min(w - 1, Math.round(cx + an * 0.3)), alto = f.y1 - f.y0; let top = Math.round(f.y0);
    for (let y = Math.max(0, Math.round(f.y0)); y >= Math.max(0, f.y0 - alto * 0.8); y--) { let n = 0; for (let x = x0; x <= x1; x++) if (a[y * w + x] > 127) n++; if (n < (x1 - x0) * 0.12) break; top = y; }
    return { ok: true, top: Math.max(0, top), bar: Math.min(h, f.y1 + alto * 0.02), cx };
  }
  /* Sin cara detectada: coronilla, barbilla y centro a partir de la silueta: la cabeza se ensancha, el cuello se estrecha y luego vienen los hombros */
  function cabeza(a, w, h) {
    const an = new Float32Array(h), ce = new Float32Array(h); let top = -1;
    for (let y = 0; y < h; y++) { let n = 0, s = 0; for (let x = 0; x < w; x++) if (a[y * w + x] > 127) { n++; s += x; } an[y] = n; ce[y] = n ? s / n : 0; if (top < 0 && n > w * 0.012) top = y; }
    if (top < 0) return { ok: false, top: h * 0.1, bar: h * 0.6, cx: w / 2 };
    const r = Math.max(2, Math.round(h * 0.006)), S = an.map((_, y) => { let s = 0, n = 0; for (let k = -r; k <= r; k++) if (an[y + k] !== undefined) { s += an[y + k]; n++; } return s / n; });
    let mx = 0, ym = top, cuello = 0, vm = 0; for (let y = top; y < h; y++) { if (S[y] > mx) { if (cuello && S[y] > vm * 1.35) break; mx = S[y]; ym = y; cuello = 0; } else if (S[y] < mx * 0.82 && y - top > mx * 0.7) { if (!cuello || S[y] < vm) { cuello = y; vm = S[y]; } else if (S[y] > vm * 1.35) break; } if (y - top > mx * 2.2 && mx > w * 0.05) break; }
    const fin = ym - top; let bar = cuello ? cuello - (cuello - ym) * 0.28 : top + mx * 1.32; bar = Math.min(bar, top + mx * 1.55); bar = Math.max(bar, top + mx * 1.12); let s = 0, n = 0; for (let y = top; y < Math.min(h, bar); y++) if (an[y]) { s += ce[y]; n++; }
    return { ok: !!cuello && fin > 0 && mx > w * 0.06, top, bar, cx: n ? s / n : w / 2 };
  }
  const PARTE = 0.66, AIRE = 0.11; // la cabeza ocupa cerca del 66 % del alto, con un poco de aire arriba
  function encuadrar() { const [W, H] = mm().map((v) => px(v)), { top, bar, cx } = st.cab; st.k0 = st.k = H * PARTE / Math.max(10, bar - top); el.zoom.value = 100; el.giro.value = 0; el.luz.value = 0; st.x = W / 2 - cx * st.k; st.y = H * AIRE - top * st.k; pinta(); }
  function dibujar(g, W, H) { // g ya escalado a W×H en unidades de 600 ppp
    g.fillStyle = el.fondo.value; g.fillRect(0, 0, W, H); g.save(); const a = el.giro.value * Math.PI / 180, cx = st.x + st.cab.cx * st.k, cy = st.y + (st.cab.top + st.cab.bar) / 2 * st.k; g.translate(cx, cy); g.rotate(a); g.translate(-cx, -cy); g.imageSmoothingQuality = 'high'; g.drawImage(st.claro || st.corte, st.x, st.y, st.corte.width * st.k, st.corte.height * st.k); g.restore();
  }
  function pinta() {
    if (!st.corte) return; const [W, H] = mm().map((v) => px(v)); el.lienzo.width = W; el.lienzo.height = H; dibujar(ctx, W, H);
    if (el.guia.checked) { ctx.save(); const lw = Math.max(2, W / 260), y0 = H * AIRE, y1 = H * (AIRE + PARTE); ctx.lineWidth = lw; ctx.setLineDash([lw * 5, lw * 4]); for (const [c, o] of [['rgba(255,255,255,.9)', 0], ['rgba(229,52,29,.95)', lw * 4.5]]) { ctx.strokeStyle = c; ctx.lineDashOffset = o; ctx.beginPath(); ctx.ellipse(W / 2, (y0 + y1) / 2, (y1 - y0) * 0.37, (y1 - y0) / 2, 0, 0, 7); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.moveTo(0, y1); ctx.lineTo(W, y1); ctx.stroke(); } ctx.restore(); }
    el.zoomOut.textContent = el.zoom.value + '%'; el.giroOut.textContent = el.giro.value + '°'; el.luzOut.textContent = el.luz.value; const [a, b] = mm(), n = hojaN(); el.hojaInfo.textContent = `Caben ${n.c * n.f} fotos de ${a.toLocaleString('es')}×${b.toLocaleString('es')} mm. Imprime al 100 %, sin «ajustar a la página».`;
  }
  el.zoom.addEventListener('input', () => { const [W, H] = mm().map((v) => px(v)), k = st.k0 * el.zoom.value / 100, q = k / st.k; st.x = W / 2 - (W / 2 - st.x) * q; st.y = H * 0.45 - (H * 0.45 - st.y) * q; st.k = k; pinta(); });
  el.giro.addEventListener('input', pinta); el.guia.addEventListener('change', pinta); el.fondo.addEventListener('input', () => { document.querySelectorAll('.doc-colores button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === el.fondo.value)); pinta(); }); el.hoja.addEventListener('change', pinta); el.ajustar.addEventListener('click', encuadrar);
  document.querySelectorAll('.doc-colores button').forEach((b) => b.addEventListener('click', () => { el.fondo.value = b.dataset.c; el.fondo.dispatchEvent(new Event('input')); }));
  let rl = 0; el.luz.addEventListener('input', () => { clearTimeout(rl); rl = setTimeout(() => { const v = +el.luz.value; if (!v) st.claro = null; else { const c = lienzo(st.corte.width, st.corte.height), g = c.getContext('2d'), d = st.corte.getContext('2d').getImageData(0, 0, c.width, c.height), l = new Uint8Array(256), y = 2 ** (-v / 60); for (let i = 0; i < 256; i++) l[i] = Math.round(255 * (i / 255) ** y); for (let i = 0; i < d.data.length; i++) if ((i & 3) !== 3) d.data[i] = l[d.data[i]]; g.putImageData(d, 0, 0); st.claro = c; } pinta(); }, 60); });
  const cambia = () => { el.otra.hidden = el.medida.value !== 'otra'; if (st.corte) encuadrar(); }; el.medida.addEventListener('change', cambia); el.ancho.addEventListener('change', cambia); el.alto.addEventListener('change', cambia);
  let ar = null; el.lienzo.addEventListener('pointerdown', (e) => { if (!st.corte) return; ar = [e.clientX, e.clientY]; el.lienzo.setPointerCapture(e.pointerId); }); el.lienzo.addEventListener('pointermove', (e) => { if (!ar) return; const k = el.lienzo.width / el.lienzo.clientWidth; st.x += (e.clientX - ar[0]) * k; st.y += (e.clientY - ar[1]) * k; ar = [e.clientX, e.clientY]; pinta(); }); ['pointerup', 'pointercancel'].forEach((t) => el.lienzo.addEventListener(t, () => { ar = null; }));
  el.lienzo.addEventListener('keydown', (e) => { const p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!p || !st.corte) return; e.preventDefault(); const k = el.lienzo.width / 200; st.x += p[0] * k; st.y += p[1] * k; pinta(); });

  const nombre = () => mm().join('x') + 'mm';
  function foto(ppp) { const [W, H] = mm().map((v) => px(v)), c = lienzo(px(mm()[0], ppp), px(mm()[1], ppp)), g = c.getContext('2d'); g.scale(c.width / W, c.height / H); dibujar(g, W, H); return c; }
  el.dl.addEventListener('click', async (e) => { e.preventDefault(); if (!st.corte) return; const c = foto(PPP), b = await conPpp(await aBlob(c, 'image/jpeg', 0.95), PPP); bajar(b, `foto-documento-${nombre()}.jpg`); nota(`Foto lista: ${c.width}×${c.height} px, ${peso(b.size)}.`); });
  function hojaN() { let [A, B] = el.hoja.value.split('x').map(Number); const [w, h] = mm(), m = 4, s = 2, q = (a, b) => ({ a, b, c: Math.max(0, Math.floor((a - 2 * m + s) / (w + s))), f: Math.max(0, Math.floor((b - 2 * m + s) / (h + s))) }), u = q(A, B), v = q(B, A); return v.c * v.f > u.c * u.f ? v : u; }
  el.dlHoja.addEventListener('click', async (e) => {
    e.preventDefault(); if (!st.corte) return; const P = 300, n = hojaN(), [w, h] = mm(); if (!n.c || !n.f) return nota('Esa foto no cabe en la hoja elegida.');
    const c = lienzo(px(n.a, P), px(n.b, P)), g = c.getContext('2d'), f = foto(P), s = 2, x0 = (n.a - n.c * w - (n.c - 1) * s) / 2, y0 = (n.b - n.f * h - (n.f - 1) * s) / 2; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#b8b8b8'; g.lineWidth = 1;
    for (let j = 0; j < n.f; j++) for (let i = 0; i < n.c; i++) { const x = px(x0 + i * (w + s), P), y = px(y0 + j * (h + s), P); g.drawImage(f, x, y); g.strokeRect(x - 0.5, y - 0.5, f.width + 1, f.height + 1); }
    const b = await conPpp(await aBlob(c, 'image/jpeg', 0.95), P); bajar(b, `hoja-${n.c * n.f}-fotos-${nombre()}.jpg`); nota(`Hoja lista con ${n.c * n.f} fotos. Imprímela al 100 % y recorta por la línea gris.`);
  });
})();
