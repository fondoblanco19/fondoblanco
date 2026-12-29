/* Hacer un banner (/banner/) */
(() => {
  'use strict';
  const { $, nota, leer, aBlob, bajar, base, lienzo } = FBUI;
  const cv = $('lienzo'), ctx = cv.getContext('2d'), v = (k) => $(k).value;
  const FORMATOS = [['Post cuadrado', 1080, 1080], ['Post vertical (Instagram)', 1080, 1350], ['Historia, Reel o TikTok', 1080, 1920], ['Pin de Pinterest', 1000, 1500], ['Miniatura de YouTube', 1280, 720], ['Portada de canal de YouTube', 2560, 1440], ['Portada de Facebook', 1640, 624], ['Publicación en X', 1600, 900], ['Portada de LinkedIn', 1584, 396], ['Web o enlace compartido', 1200, 630], ['Presentación (16:9)', 1920, 1080]];
  const TIPOS = { titular: ['"archivo-black","Arial Black",Impact,sans-serif', 900, 1.02], moderna: ['"acumin-pro",system-ui,"Segoe UI",Roboto,Arial,sans-serif', 700, 1.08], clasica: ['Georgia,"Times New Roman",serif', 700, 1.12], maquina: ['"source-code-pro",Menlo,Consolas,monospace', 600, 1.16] };
  FORMATOS.forEach((f, i) => $('formato').append(new Option(`${f[0]} · ${f[1]}×${f[2]}`, i)));
  const st = { img: null, logo: null, nombre: 'banner', fx: 0.5, fy: 0.5, tx: null, ty: null };

  function lineas(g, txt, max) { const out = []; for (const p of String(txt).split('\n')) { let l = ''; for (const w of p.split(' ')) { const t = l ? l + ' ' + w : w; if (l && g.measureText(t).width > max) { out.push(l); l = w; } else l = t; } out.push(l); } return out; }
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
  let caja = null;
  function dibujar(g = ctx, final = false) {
    const [, W, H] = FORMATOS[v('formato')]; if (g === ctx) { cv.width = W; cv.height = H; } g.fillStyle = v('cfondo'); g.fillRect(0, 0, W, H);
    if (st.img) { const e = Math.max(W / st.img.width, H / st.img.height) * v('zoom') / 100, w = st.img.width * e, h = st.img.height * e; g.imageSmoothingQuality = 'high'; g.drawImage(st.img, (W - w) * st.fx, (H - h) * st.fy, w, h); }
    const t = v('titulo').trim(), s = v('sub').trim(), m = Math.min(W, H, Math.max(W, H) * 0.62), [fam, pes, int] = TIPOS[v('tipo')], al = v('alinea'), mx = W * 0.07, max = W - mx * 2;
    let fT = m * 0.1 * v('tam') / 100, lt, ls, fS, alto; for (let i = 0; i < 24; i++) { fS = fT * 0.44; g.font = `${pes} ${fT}px ${fam}`; lt = t ? lineas(g, t, max) : []; const ancho = Math.max(0, ...lt.map((l) => g.measureText(l).width)); g.font = `400 ${fS}px ${TIPOS.moderna[0]}`; ls = s ? lineas(g, s, max) : []; alto = lt.length * fT * int + (ls.length ? (lt.length ? fT * 0.35 : 0) + ls.length * fS * 1.32 : 0); if (alto <= H * 0.86 && ancho <= max + 1) break; fT *= 0.93; } // si no cabe, se achica solo
    const pos = v('pos'), y0 = st.ty != null ? st.ty * H : pos === 'arriba' ? H * 0.08 : pos === 'centro' ? (H - alto) / 2 : H * 0.92 - alto, x0 = st.tx != null ? st.tx * W : 0, velo = v('velo') / 100, luz = (() => { const [r, q, b] = rgb(v('ctexto')).split(','); return r * 0.3 + q * 0.59 + b * 0.11 > 128; })();
    if (velo && st.img && (t || s)) { const c = luz ? '0,0,0' : '255,255,255', cy = y0 + alto / 2, R = Math.max(alto * 1.1, H * 0.35), q = g.createLinearGradient(0, cy - R, 0, cy + R), arr = cy - R <= 0, aba = cy + R >= H; q.addColorStop(0, `rgba(${c},${arr ? velo : 0})`); q.addColorStop(0.5, `rgba(${c},${velo})`); q.addColorStop(1, `rgba(${c},${aba ? velo : 0})`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    g.textBaseline = 'alphabetic'; g.textAlign = al === 'centro' ? 'center' : al === 'derecha' ? 'right' : 'left'; const x = (al === 'centro' ? W / 2 : al === 'derecha' ? W - mx : mx) + x0; let y = y0; g.fillStyle = v('ctexto');
    if ($('sombra').checked) { g.shadowColor = luz ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.6)'; g.shadowBlur = fT * 0.22; g.shadowOffsetY = fT * 0.03; }
    g.font = `${pes} ${fT}px ${fam}`; for (const l of lt) { g.fillText(l, x, y + fT * 0.82); y += fT * int; } if (ls.length) { if (lt.length) y += fT * 0.35; g.font = `400 ${fS}px ${TIPOS.moderna[0]}`; for (const l of ls) { g.fillText(l, x, y + fS * 0.95); y += fS * 1.32; } } g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; caja = t || s ? [y0, y0 + alto] : null;
    if (st.logo) { const q = v('logopos'), lw = W * 0.01 * v('logotam') * Math.min(1, st.logo.width / st.logo.height * 1.2), lh = lw * st.logo.height / st.logo.width, M = m * 0.055; g.drawImage(st.logo, q.includes('izq') ? M : q === 'centro' ? (W - lw) / 2 : W - M - lw, q.startsWith('ab') ? H - M - lh : M, lw, lh); }
    if (!st.img && !final && !t && !s) { g.fillStyle = 'rgba(128,128,128,.9)'; g.textAlign = 'center'; g.font = `400 ${Math.round(m * 0.045)}px ${TIPOS.moderna[0]}`; g.fillText('Carga una imagen o escribe un título', W / 2, H / 2); }
    $('tamOut').textContent = v('tam') + '%'; $('zoomOut').textContent = v('zoom') + '%'; $('veloOut').textContent = v('velo') + '%';
  }
  const pon = (c, n) => { st.img = c; st.nombre = n; st.fx = st.fy = 0.5; $('zoom').value = 100; nota(''); dibujar(); };
  $('panel').addEventListener('submit', (e) => e.preventDefault()); document.querySelectorAll('#panel input:not([type=file]),#panel select,#panel textarea').forEach((e) => e.addEventListener('input', () => { if (e.id === 'pos' || e.id === 'formato' || e.id === 'alinea') st.tx = st.ty = null; dibujar(); }));
  $('archivo').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) try { pon(await leer(f), base(f.name)); } catch (x) { nota(x.message); } });
  $('logo').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) try { st.logo = await leer(f); $('logoOp').hidden = false; dibujar(); } catch (x) { nota(x.message); } }); $('logoFuera').addEventListener('click', () => { st.logo = null; $('logoOp').hidden = true; dibujar(); });
  const zona = $('vista'); ['dragover', 'drop'].forEach((t) => zona.addEventListener(t, (e) => e.preventDefault())); zona.addEventListener('drop', async (e) => { const f = e.dataTransfer.files[0]; if (f) try { pon(await leer(f), base(f.name)); } catch (x) { nota(x.message); } });

  /* Arrastrar: sobre el texto mueve el texto; en el resto, la foto. Rueda: acercar */
  let ar = null; const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
  const enTexto = (p) => caja && p[1] > caja[0] - 8 && p[1] < caja[1] + 8;
  cv.addEventListener('pointerdown', (e) => { const p = pt(e); ar = { p, texto: enTexto(p), y: caja ? caja[0] / cv.height : 0, x: st.tx || 0, fx: st.fx, fy: st.fy }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { const p = pt(e); if (!ar) { cv.style.cursor = enTexto(p) ? 'move' : st.img ? 'grab' : 'default'; return; } const dx = p[0] - ar.p[0], dy = p[1] - ar.p[1]; if (ar.texto) { st.tx = ar.x + dx / cv.width; st.ty = ar.y + dy / cv.height; } else if (st.img) { const k = Math.max(cv.width / st.img.width, cv.height / st.img.height) * v('zoom') / 100, sw = cv.width - st.img.width * k, sh = cv.height - st.img.height * k; if (sw < -1) st.fx = Math.min(1, Math.max(0, ar.fx + dx / sw)); if (sh < -1) st.fy = Math.min(1, Math.max(0, ar.fy + dy / sh)); } dibujar(); });
  ['pointerup', 'pointercancel'].forEach((t) => cv.addEventListener(t, () => { ar = null; }));
  cv.addEventListener('wheel', (e) => { if (!st.img) return; e.preventDefault(); $('zoom').value = +v('zoom') - Math.sign(e.deltaY) * 5; dibujar(); }, { passive: false });

  $('bajar').addEventListener('click', async () => { const [, W, H] = FORMATOS[v('formato')], c = lienzo(W, H), f = v('salida'); dibujar(c.getContext('2d'), true); try { bajar(await aBlob(c, f === 'png' ? 'image/png' : 'image/jpeg', 0.93), `${st.nombre}-${W}x${H}.${f}`); } catch (e) { nota(e.message); } });
  const q = new URLSearchParams(location.search || location.hash.slice(1)), s = q.get('foto'); if (s && /^[a-z0-9-]+$/.test(s)) { const i = new Image(); i.onload = () => pon(FBUI.pintar(i, i.naturalWidth, i.naturalHeight), s); i.onerror = () => nota('No pude abrir esa foto.'); i.src = `/descargas/fondo-blanco-${s}.jpg`; }
  dibujar(); document.fonts?.ready.then(() => Promise.all(['900 40px archivo-black', '700 40px acumin-pro', '600 40px source-code-pro'].map((f) => document.fonts.load(f).catch(() => {}))).then(() => dibujar()));
})();
