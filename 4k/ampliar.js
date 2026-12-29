/* Ampliar imagen (/ampliar/). El trabajo pesado lo hace el motor de ia.js / ia-worker.js, en segundo plano. */
(() => {
  'use strict';
  const { $, radio, alCambiar, peso, tiempo, nota, avance, lienzo, leer, entrada, aBlob, base, sobreBlanco } = FBUI;
  const el = Object.fromEntries('drop view cmp imgBefore imgAfter afterWrap bar knob tagR slider working cancel go dl again sharp sharpOut fid fidOut fidHint qual qualOut qField sizeHint tipoHint meta engine engineTxt detalle dA dB'.split(' ').map((k) => [k, $(k)]));
  const st = { archivo: null, src: null, auto: 'foto', ocupado: false, ctl: null, res: null, urls: [], tocoFid: false };
  const NOMBRE = { foto: 'foto', comprimida: 'foto con ruido o muy comprimida', dibujo: 'dibujo, logo o captura' }, FID = { foto: 100, comprimida: 60, dibujo: 50 };
  const modo = () => (radio('tipo') === 'auto' ? st.auto : radio('tipo'));

  FBIA.hayGpu.then((g) => { el.engine.classList.add(g ? 'fast' : 'slow'); el.engineTxt.textContent = g ? 'Tarjeta gráfica · rápido' : 'Procesador · más lento'; });

  /* ---------- ajustes ---------- */
  const sinc = () => { el.sharpOut.textContent = el.sharp.value; el.fidOut.textContent = el.fid.value; el.qualOut.textContent = el.qual.value; el.qField.hidden = radio('fmt') === 'png'; };
  el.sharp.addEventListener('input', sinc); el.qual.addEventListener('input', sinc); el.fid.addEventListener('input', () => { st.tocoFid = true; sinc(); }); alCambiar('fmt', sinc);
  const porTipo = () => { if (!st.tocoFid) el.fid.value = FID[modo()]; el.tipoHint.textContent = !st.src ? 'Al subir la imagen elegimos el modo que mejor le va.' : radio('tipo') === 'auto' ? `Detectado: ${NOMBRE[st.auto]}.` : `Modo: ${NOMBRE[modo()]}.`; sinc(); };
  alCambiar('tipo', () => { st.tocoFid = false; porTipo(); });
  const escala = (v = radio('scale')) => (v === '4k' ? 3840 / Math.max(st.src.width, st.src.height) : +v);
  function tamanos() {
    if (!st.src) return; const { width: w, height: h } = st.src;
    let ok = null; for (const v of ['4', '3', '2', '4k']) { const i = document.querySelector(`input[name="scale"][value="${v}"]`), e = escala(v); i.disabled = e <= 1.02 || w * h * e * e > FBIA.MAX_SALIDA; if (!i.disabled && !ok) ok = i; if (i.disabled && i.checked) i.checked = false; }
    if (!radio('scale') && ok) ok.checked = true;
    if (!radio('scale')) { el.sizeHint.textContent = `${w}×${h} px`; el.go.disabled = true; return nota('Esta imagen ya es muy grande: ampliarla más no cabría en la memoria de tu equipo.'); }
    const e = escala(); el.sizeHint.textContent = `${w}×${h} px → ${Math.round(w * e)}×${Math.round(h * e)} px`;
  }
  alCambiar('scale', tamanos); sinc();

  /* ---------- imagen ---------- */
  entrada(async (f) => {
    if (st.ocupado) return; nota('');
    try { st.src = await leer(f); } catch (e) { return nota(e.message); }
    st.archivo = f; st.urls.forEach(URL.revokeObjectURL); st.urls = [URL.createObjectURL(f)]; st.res = null; st.tocoFid = false;
    el.imgBefore.src = st.urls[0]; limpiarComparador(); el.drop.hidden = true; el.view.hidden = false;
    el.go.textContent = 'Ampliar imagen'; el.go.className = 'btn primary'; el.go.disabled = false; el.dl.hidden = true; el.again.hidden = false; el.meta.hidden = true;
    st.auto = await FBIA.analizar(st.src, f); porTipo(); tamanos();
  });
  el.again.addEventListener('click', () => { if (st.ocupado) return; limpiarComparador(); st.src = st.res = null; el.view.hidden = true; el.drop.hidden = false; el.go.hidden = false; el.go.textContent = 'Ampliar imagen'; el.go.className = 'btn primary'; el.go.disabled = true; el.dl.hidden = true; el.again.hidden = true; el.meta.hidden = true; el.sizeHint.textContent = 'Elige una imagen para ver el tamaño final.'; nota(''); porTipo(); });

  /* ---------- comparador y lupa ---------- */
  function limpiarComparador() { for (const k of ['afterWrap', 'bar', 'knob', 'tagR', 'slider', 'detalle']) el[k].hidden = true; el.slider.value = 50; el.cmp.style.setProperty('--pos', '50%'); }
  el.slider.addEventListener('input', () => el.cmp.style.setProperty('--pos', el.slider.value + '%'));
  const lupa = (e) => {
    if (!st.res) return; const r = el.imgAfter.getBoundingClientRect(), R = st.res.width / st.res.height; let w = r.width, h = r.height; if (w / h > R) w = h * R; else h = w / R;
    const x = e ? (e.clientX - r.left - (r.width - w) / 2) / w : 0.5, y = e ? (e.clientY - r.top - (r.height - h) / 2) / h : 0.5; ver(Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y)));
  };
  function ver(x, y) {
    const c = st.res, k = c.width / st.src.width, W = el.dA.clientWidth * devicePixelRatio | 0, H = el.dA.clientHeight * devicePixelRatio | 0; if (!W) return;
    const sx = Math.min(Math.max(0, x * c.width - W / 2), Math.max(0, c.width - W)), sy = Math.min(Math.max(0, y * c.height - H / 2), Math.max(0, c.height - H));
    for (const [d, s, q] of [[el.dA, st.src, k], [el.dB, c, 1]]) { d.width = W; d.height = H; const g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, sx / q, sy / q, W / q, H / q, 0, 0, W, H); }
  }
  el.cmp.addEventListener('pointermove', lupa); el.cmp.addEventListener('pointerdown', lupa); addEventListener('resize', () => st.res && ver(0.5, 0.5));

  /* ---------- proceso ---------- */
  el.cancel.addEventListener('click', () => st.ctl?.abort());
  el.go.addEventListener('click', async () => {
    if (!st.src || st.ocupado) return;
    st.ocupado = true; nota(''); el.go.disabled = el.again.disabled = true; el.working.hidden = false; avance(0, 'Preparando…', ''); st.ctl = new AbortController();
    const fmt = radio('fmt'), t0 = performance.now(), esc = escala();
    try {
      const r = await FBIA.ampliar(st.src, { modo: modo(), esc, fid: el.fid.value / 100, nit: el.sharp.value / 100, señal: st.ctl.signal, avisa: (p, que, d) => avance(p, que === 'bajar' ? 'Preparando la IA (la primera vez se descarga el modelo)…' : que === 'unir' ? 'Uniendo el detalle de tu original…' : `Ampliando · parte ${d.hechos} de ${d.total}`, d?.quedan ? `Faltan unos ${tiempo(d.quedan)}` : '') });
      const fin = r.alfa && fmt === 'jpg' ? sobreBlanco(r.canvas) : r.canvas; avance(0.99, 'Creando el archivo…', '');
      const blob = await aBlob(fin, { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' }[fmt], el.qual.value / 100), u = URL.createObjectURL(blob); st.urls.push(u);
      st.res = fin; el.imgAfter.src = u; await el.imgAfter.decode().catch(() => {});
      el.dl.href = u; el.dl.download = `${base(st.archivo.name)}-${fin.width}x${fin.height}.${fmt}`;
      for (const k of ['afterWrap', 'bar', 'knob', 'tagR', 'slider', 'detalle', 'dl', 'meta']) el[k].hidden = false;
      el.go.textContent = 'Ampliar de nuevo'; el.go.className = 'btn ghost';
      el.meta.innerHTML = `<span><b>${st.src.width}×${st.src.height}</b> → <b>${fin.width}×${fin.height}</b> px</span><span><b>${peso(blob.size)}</b></span><span><b>${tiempo((performance.now() - t0) / 1000)}</b></span>`; ver(0.5, 0.5);
      if (r.alfa && fmt === 'jpg') nota('Tu imagen tiene transparencia y en JPG se rellenó de blanco. Usa PNG o WebP para conservarla.');
    } catch (e) { if (e.message !== 'cancelado') { console.error(e); nota('Algo falló: ' + e.message + '. Prueba con un tamaño menor.'); } }
    st.ocupado = false; el.working.hidden = true; el.go.disabled = el.again.disabled = false;
  });
})();
