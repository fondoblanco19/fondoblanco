/* Cliente del motor de IA: window.FBIA. Reparte el trabajo entre varios hilos y une el resultado. */
(() => {
  'use strict';
  if (window.FBIA) return;
  const base = new URL('./', document.currentScript.src).href, VER = new URL(document.currentScript.src).search; // la misma huella que ia.js
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const MOVIL = IOS || /Android|Mobile/.test(navigator.userAgent);
  const PAD = 20, MAX_IA = IOS ? 1.0e6 : 2.25e6, MAX_SALIDA = IOS ? 16.0e6 : MOVIL ? 24e6 : 60e6;
  const forzarCpu = new URLSearchParams(location.search).has('cpu');
  const hayGpu = (async () => { try { return !forzarCpu && !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch { return false; } })();

  let id = 0;
  class Hilo {
    constructor() { this.w = new Worker(base + 'ia-worker.js' + VER); this.p = new Map(); this.w.onmessage = ({ data }) => { const x = this.p.get(data.id); if (!x) return; if (data.que) return x.avisa?.(data.que, data.p); this.p.delete(data.id); data.error ? x.no(new Error(data.error)) : x.si(data.ok); }; this.w.onerror = (e) => { for (const x of this.p.values()) x.no(new Error('el motor de IA no pudo arrancar' + (e.message ? ` (${e.message})` : ''))); this.p.clear(); }; }
    pide(m, t = [], avisa) { return new Promise((si, no) => { const k = ++id; this.p.set(k, { si, no, avisa }); this.w.postMessage({ ...m, id: k }, t); }); }
    fin() { this.w.terminate(); for (const x of this.p.values()) x.no(new Error('cancelado')); this.p.clear(); }
  }
  let hilos = []; const cerrar = () => { hilos.forEach((h) => h.fin()); hilos = []; };
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const pintar = (src, w, h) => { const c = lienzo(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); return c; };
  // Reducir a menos de la mitad de una vez deja dientes de sierra: se hace por pasos
  const reducir = (src, w, h) => { let c = src, cw = src.width, ch = src.height; while (cw > w * 2 && ch > h * 2) { cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); c = pintar(c, cw, ch); } return pintar(c, w, h); };

  /* Mira la imagen y elige el modelo: foto limpia, foto comprimida o con ruido, o dibujo/logo */
  async function analizar(src, archivo) {
    const k = Math.min(1, 900 / Math.max(src.width, src.height)), w = Math.max(8, Math.round(Math.min(src.width, 900))), h = Math.max(8, Math.round(Math.min(src.height, 900))), c = lienzo(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, (w - src.width) / 2, (h - src.height) / 2); // recorte central a tamaño real, para ver el ruido de verdad
    const d = g.getImageData(0, 0, w, h).data, cuenta = new Map(); let iguales = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const v = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3; cuenta.set(v, (cuenta.get(v) || 0) + 1); }
    let dom = 0, dc = 0; for (const [v, q] of cuenta) if (q > dc) { dc = q; dom = v; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) { const i = (y * w + x) * 4, v = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3; if (v === dom) continue; n++; if (Math.abs(d[i] - d[i + 4]) + Math.abs(d[i + 1] - d[i + 5]) + Math.abs(d[i + 2] - d[i + 6]) < 3) iguales++; }
    const plano = n > 400 ? iguales / n : 0; let ruta = 0; for (const q of [...cuenta.values()].sort((a, b) => b - a).slice(0, 12)) ruta += q; const pocos = ruta / (w * h);
    if (plano > 0.62 && pocos > 0.75) return 'dibujo';
    if (archivo && /jpe?g/.test(archivo.type)) { // tabla de cuantización del JPG: cuánto se comprimió
      const u = new Uint8Array(await archivo.slice(0, 65536).arrayBuffer());
      for (let i = 2; i + 4 < u.length && u[i] === 0xff && u[i + 1] !== 0xda;) { const l = u[i + 2] << 8 | u[i + 3]; if (u[i + 1] === 0xdb && !(u[i + 4] >> 4)) { let s = 0; for (let q = 0; q < 64; q++) s += u[i + 5 + q]; if (s / 64 > 21) return 'comprimida'; break; } i += 2 + l; }
    }
    // ruido: en las zonas más lisas, cuánto tiembla cada píxel respecto a sus vecinos
    const b = []; for (let y = 1; y + 9 < h; y += 8) for (let x = 1; x + 9 < w; x += 8) { let s = 0, m0 = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const q = ((y + j) * w + x + i) * 4 + 1, l = 4 * d[q] - d[q - 4] - d[q + 4] - d[q - w * 4] - d[q + w * 4]; s += l * l; m0 += d[q]; } m0 /= 64; if (m0 > 12 && m0 < 243) b.push(Math.sqrt(s / 64 / 20)); }
    b.sort((p, q) => p - q); if (b.length > 40 && b[Math.floor(b.length * 0.1)] > 3.2) return 'comprimida';
    return 'foto';
  }

  /* Ampliar. src: canvas. esc: 1-4 (admite decimales). Devuelve un canvas */
  async function ampliar(src, { modo = 'foto', esc = 4, fid = 1, nit = 0.12, tope = MAX_IA, avisa = () => {}, señal } = {}) {
    const W0 = src.width, H0 = src.height, Wf = Math.round(W0 * esc), Hf = Math.round(H0 * esc), gpu = await hayGpu;
    const k = Math.min(1, Math.sqrt(Math.min(tope, MAX_IA) / (W0 * H0))), chica = k < 1, ent = chica ? reducir(src, Math.max(1, Math.round(W0 * k)), Math.max(1, Math.round(H0 * k))) : src;
    const entero = Number.isInteger(esc) && !chica, e = entero ? esc : 4, w = ent.width, h = ent.height;
    const d = ent.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data; let alfa = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { alfa = true; break; }
    const n = gpu ? 1 : Math.max(1, Math.min(MOVIL ? 2 : 4, Math.round((navigator.hardwareConcurrency || 2) * 0.75))), core = gpu ? 216 : 152, T = core + PAD * 2;
    while (hilos.length < n) hilos.push(new Hilo());
    señal?.addEventListener('abort', cerrar, { once: true });
    try {
      avisa(0, 'bajar');
      const prep = await hilos[0].pide({ tipo: 'preparar', modo, gpu }, [], (q, p) => avisa(p * 0.06, 'bajar'));
      const out = lienzo(w * e, h * e), og = out.getContext('2d'), cola = [];
      for (let y = 0; y < h; y += core) for (let x = 0; x < w; x += core) cola.push([x, y]);
      const total = cola.length, t0 = performance.now(); let hechos = 0; const cx = w / 2, cy = h / 2; cola.sort((a, b) => Math.hypot(a[0] + core / 2 - cx, a[1] + core / 2 - cy) - Math.hypot(b[0] + core / 2 - cx, b[1] + core / 2 - cy));
      avisa(0.06, 'ia', { hechos, total });
      await Promise.all(hilos.slice(0, n).map(async (hl) => {
        for (;;) {
          const b = cola.shift(); if (!b) return; if (señal?.aborted) throw new Error('cancelado');
          const [x, y] = b, px = new Uint8ClampedArray(T * T * 4);
          for (let j = 0; j < T; j++) { const sy = Math.min(h - 1, Math.max(0, y - PAD + j)) * w; for (let i = 0; i < T; i++) { const q = (sy + Math.min(w - 1, Math.max(0, x - PAD + i))) * 4, p = (j * T + i) * 4; px[p] = d[q]; px[p + 1] = d[q + 1]; px[p + 2] = d[q + 2]; px[p + 3] = d[q + 3]; } }
          const r = await hl.pide({ tipo: 'bloque', modo, gpu, T, pad: PAD, cw: Math.min(core, w - x), ch: Math.min(core, h - y), esc: e, fid, nit, alfa, px: px.buffer }, [px.buffer]);
          og.putImageData(new ImageData(new Uint8ClampedArray(r.px), r.W, r.H), x * e, y * e); hechos++;
          const s = (performance.now() - t0) / 1000; avisa(0.06 + 0.9 * hechos / total, 'ia', { hechos, total, quedan: hechos >= Math.min(total, n + 1) ? s / hechos * (total - hechos) : null, parcial: out });
        }
      }));
      avisa(0.97, 'unir');
      let fin = out;
      if (!entero) { fin = out.width > Wf * 2 ? reducir(out, Wf, Hf) : pintar(out, Wf, Hf); if (chica) await fundir(fin, src, fid); }
      return { canvas: fin, alfa, motor: prep.motor, hibrida: chica };
    } catch (err) { if (señal?.aborted) throw new Error('cancelado'); cerrar(); throw err; }
  }
  /* Imagen grande: la IA trabajó sobre una copia reducida. Aquí se recupera el detalle del original completo:
     resultado = original ampliado + (IA − IA vista al tamaño del original) */
  async function fundir(fin, orig, fid) {
    const W = fin.width, H = fin.height, A = pintar(orig, W, H), B = pintar(reducir(fin, orig.width, orig.height), W, H), P = 256, [f, a, b] = [fin, A, B].map((c) => c.getContext('2d', { willReadFrequently: true }));
    for (let y = 0; y < H; y += P) { const q = Math.min(P, H - y), x = f.getImageData(0, y, W, q), u = a.getImageData(0, y, W, q).data, v = b.getImageData(0, y, W, q).data, d = x.data; for (let i = 0; i < d.length; i++) if ((i & 3) !== 3) d[i] += (u[i] - v[i]) * fid; f.putImageData(x, 0, y); if (!(y % 1024)) await new Promise((r) => setTimeout(r)); }
  }

  /* Quitar fondo. src: canvas. Devuelve máscaras (0-255) y los colores limpios del borde */
  async function recortar(src, { modo = 'preciso', avisa, señal } = {}) {
    const gpu = modo === 'preciso' && await hayGpu, w = src.width, h = src.height, px = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data; if (!hilos.length) hilos.push(new Hilo());
    señal?.addEventListener('abort', cerrar, { once: true });
    const r = await hilos[0].pide({ tipo: 'recorte', modo, gpu, w, h, px: px.buffer }, [px.buffer], avisa);
    return { cruda: new Uint8Array(r.cruda), fina: new Uint8Array(r.fina), color: new Uint8ClampedArray(r.color), motor: r.motor };
  }
  /* Busca la cara principal: { x0, y0, x1, y1 } en píxeles de la imagen, o null */
  async function cara(src) {
    const k = Math.min(320 / src.width, 240 / src.height), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), c = lienzo(320, 240), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#7f7f7f'; g.fillRect(0, 0, 320, 240); g.drawImage(reducir(src, w, h), 0, 0);
    if (!hilos.length) hilos.push(new Hilo()); const px = g.getImageData(0, 0, 320, 240).data, r = await hilos[0].pide({ tipo: 'cara', gpu: await hayGpu, px: px.buffer }, [px.buffer]);
    return r.cara && { x0: r.cara[0] * 320 / k, y0: r.cara[1] * 240 / k, x1: r.cara[2] * 320 / k, y1: r.cara[3] * 240 / k };
  }
  window.FBIA = { ampliar, recortar, cara, analizar, reducir, pintar, lienzo, cerrar, hayGpu, IOS, MOVIL, MAX_SALIDA };
})();
