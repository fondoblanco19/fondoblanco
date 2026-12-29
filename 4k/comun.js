/* Piezas comunes de las herramientas: elegir, soltar o pegar imágenes, avance, avisos y descarga. window.FBUI */
(() => {
  'use strict';
  if (window.FBUI) return;
  const $ = (id) => document.getElementById(id);
  const radio = (n) => document.querySelector(`input[name="${n}"]:checked`)?.value;
  const alCambiar = (n, f) => document.querySelectorAll(`input[name="${n}"]`).forEach((r) => r.addEventListener('change', f));
  const peso = (b) => (b >= 1048576 ? (b / 1048576).toLocaleString('es', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const tiempo = (s) => (s < 60 ? Math.max(1, Math.round(s)) + ' s' : Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s');
  const nota = (m) => { const n = $('note'); if (n) { n.textContent = m || ''; n.hidden = !m; } };
  const avance = (p, txt, eta) => { $('pct').textContent = Math.round(p * 100) + '%'; $('bar2').style.width = p * 100 + '%'; if (txt != null) $('stageTxt').textContent = txt; if (eta !== undefined && $('eta')) $('eta').textContent = eta || ''; };
  const esperar = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const pintar = (src, w, h) => { const c = lienzo(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); return c; };
  const reducir = (src, w, h) => { let c = src, a = src.width, b = src.height; while (a > w * 2 && b > h * 2) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); c = pintar(c, a, b); } return pintar(c, w, h); };
  const TIPOS = 'image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp';

  async function leer(f, max = 40) {
    if (/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) { try { return pintarBmp(await createImageBitmap(f)); } catch { throw new Error('Este navegador no abre fotos HEIC del iPhone. Ábrela en Safari o expórtala como JPG.'); } }
    if (!f.type.startsWith('image/')) throw new Error('Ese archivo no es una imagen.');
    if (f.size > max * 1048576) throw new Error(`La imagen pesa más de ${max} MB.`);
    try { return pintarBmp(await createImageBitmap(f)); } catch { /* algunos formatos solo abren con <img> */ }
    const u = URL.createObjectURL(f), i = new Image(); i.src = u;
    try { await i.decode(); return pintar(i, i.naturalWidth || 1000, i.naturalHeight || 1000); } catch { throw new Error('No pude leer esa imagen. Prueba con JPG, PNG o WebP.'); } finally { URL.revokeObjectURL(u); }
  }
  const pintarBmp = (b) => { const c = pintar(b, b.width, b.height); b.close?.(); return c; };

  function entrada(alRecibir, { varias = false } = {}) {
    const caja = $('stage'), d = $('drop');
    const elegir = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = TIPOS + ',.heic,.heif'; i.multiple = varias; i.onchange = () => i.files.length && alRecibir(varias ? [...i.files] : i.files[0]); i.click(); };
    d.addEventListener('click', (e) => { if (!e.target.closest('a')) elegir(); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(); } });
    ['dragenter', 'dragover'].forEach((t) => caja.addEventListener(t, (e) => { e.preventDefault(); d.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => caja.addEventListener(t, (e) => { e.preventDefault(); d.classList.remove('over'); }));
    caja.addEventListener('drop', (e) => { const f = [...e.dataTransfer.files]; if (f.length) alRecibir(varias ? f : f[0]); });
    addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/')); if (f.length) alRecibir(varias ? f : f[0]); });
    return elegir;
  }
  const aBlob = (c, tipo, q) => new Promise((si, no) => c.toBlob((b) => (b ? si(b) : no(new Error('No pude crear el archivo. Prueba con un tamaño más pequeño.'))), tipo, q));
  const bajar = (blob, nombre) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  const base = (n) => (n || 'imagen').replace(/\.[^.]+$/, '') || 'imagen';
  const sobreBlanco = (c, color = '#fff') => { const o = lienzo(c.width, c.height), g = o.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o; };
  /* Escribe la resolución (ppp) en un JPG para que se imprima al tamaño correcto */
  async function conPpp(blob, ppp) { const u = new Uint8Array(await blob.arrayBuffer()); if (u[2] === 0xff && u[3] === 0xe0 && u[6] === 0x4a) { u[13] = 1; u[14] = ppp >> 8; u[15] = ppp & 255; u[16] = ppp >> 8; u[17] = ppp & 255; return new Blob([u], { type: 'image/jpeg' }); } const j = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, ppp >> 8, ppp & 255, ppp >> 8, ppp & 255, 0, 0]); return new Blob([u.subarray(0, 2), j, u.subarray(2)], { type: 'image/jpeg' }); }
  window.FBUI = { $, radio, alCambiar, peso, tiempo, nota, avance, esperar, lienzo, pintar, reducir, leer, entrada, aBlob, bajar, base, sobreBlanco, conPpp };
})();
