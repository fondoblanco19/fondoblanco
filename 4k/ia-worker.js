/* Motor de IA de Fondo Blanco (Web Worker). Lo usan Ampliar, Quitar fondo, Foto documento y el botón 4K.
 * Todo ocurre en el equipo de la persona: ninguna imagen sale de aquí. Modelos y licencias: LEEME.txt */
'use strict';
const BASE = new URL('./', self.location.href).href, ORT = BASE + 'ort/', CACHE = 'fb-modelos-1';
const MODELOS = {
  foto: ['realesr-foto-x4v3.onnx', 5], comprimida: ['realesr-general-x4v3.onnx', 5], dibujo: ['realesr-dibujo-x4v3.onnx', 3],
  preciso: ['isnet-w8.onnx', 47], rapido: ['u2netp.onnx', 5], cara: ['cara-rfb320.onnx', 1],
};
let RT = null, gpu = false; const sesiones = {};

// Los modelos se guardan en el navegador: se descargan una sola vez
async function bajar(archivo, avisa) {
  const url = BASE + 'model/' + archivo; let c = null;
  try { c = await caches.open(CACHE); const r = await c.match(url); if (r) return await r.arrayBuffer(); } catch { c = null; }
  const r = await fetch(url); if (!r.ok) throw new Error('no se pudo descargar el modelo de IA. Revisa tu conexión');
  const total = +r.headers.get('content-length') || 0, trozos = []; let n = 0;
  if (r.body && total) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; trozos.push(value); n += value.length; avisa?.(Math.min(1, n / total)); } } else trozos.push(new Uint8Array(await r.arrayBuffer()));
  const buf = await new Blob(trozos).arrayBuffer();
  try { await c?.put(url, new Response(buf.slice(0))); } catch { /* sin espacio: se volverá a bajar */ }
  return buf;
}
async function preparar(nombre, quiereGpu, avisa) {
  if (!RT) {
    gpu = quiereGpu;
    importScripts(ORT + (gpu ? 'ort.webgpu.min.js' : 'ort.wasm.min.js')); RT = self.ort;
    RT.env.wasm.wasmPaths = ORT; RT.env.wasm.proxy = false; RT.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(navigator.hardwareConcurrency || 4, 8) : 1;
    RT.env.logLevel = 'error';
  }
  if (sesiones[nombre]) return sesiones[nombre];
  const buf = await bajar(MODELOS[nombre][0], avisa), crea = (ep) => RT.InferenceSession.create(buf, { executionProviders: ep, graphOptimizationLevel: 'all' });
  let s, motor = gpu ? 'webgpu' : 'wasm';
  try { s = await crea([motor]); } catch (e) { if (!gpu) throw e; console.warn('GPU no disponible para', nombre, e?.message || e); s = await crea(['wasm']); motor = 'wasm'; }
  return (sesiones[nombre] = { s, motor });
}

/* ---------- ampliar: un bloque ---------- */
// Pesos bicúbicos (a = -0,5) para subir ×4: 4 fases
const CUB = [0, 1, 2, 3].map((k) => { const t = (k + 0.5) / 4 - 0.5, f = t - Math.floor(t), w = (x) => { x = Math.abs(x); return x < 1 ? 1.5 * x ** 3 - 2.5 * x * x + 1 : x < 2 ? -0.5 * x ** 3 + 2.5 * x * x - 4 * x + 2 : 0; }; return { o: Math.floor(t) - 1, w: [w(f + 1), w(f), w(1 - f), w(2 - f)] }; });
function subir4(e, T) {
  const O = T * 4, tmp = new Float32Array(O * T), out = new Float32Array(O * O), lim = (v) => (v < 0 ? 0 : v >= T ? T - 1 : v);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) for (let k = 0; k < 4; k++) { const c = CUB[k], b = x + c.o, r = y * T; tmp[y * O + x * 4 + k] = e[r + lim(b)] * c.w[0] + e[r + lim(b + 1)] * c.w[1] + e[r + lim(b + 2)] * c.w[2] + e[r + lim(b + 3)] * c.w[3]; }
  for (let y = 0; y < T; y++) for (let k = 0; k < 4; k++) { const c = CUB[k], b = y + c.o, r0 = lim(b) * O, r1 = lim(b + 1) * O, r2 = lim(b + 2) * O, r3 = lim(b + 3) * O, d = (y * 4 + k) * O; for (let x = 0; x < O; x++) out[d + x] = tmp[r0 + x] * c.w[0] + tmp[r1 + x] * c.w[1] + tmp[r2 + x] * c.w[2] + tmp[r3 + x] * c.w[3]; }
  return out;
}
function difuminar(e, T) { // gauss σ≈1,5 separable
  const g = [0.0366, 0.1111, 0.2165, 0.2716, 0.2165, 0.1111, 0.0366], t = new Float32Array(T * T), o = new Float32Array(T * T), lim = (v) => (v < 0 ? 0 : v >= T ? T - 1 : v);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let k = -3; k <= 3; k++) s += e[y * T + lim(x + k)] * g[k + 3]; t[y * T + x] = s; }
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let k = -3; k <= 3; k++) s += t[lim(y + k) * T + x] * g[k + 3]; o[y * T + x] = s; }
  return o;
}
// Fidelidad: el resultado, visto al tamaño original, tiene que coincidir con el original (retroproyección iterativa).
// Así no cambian los colores ni se pierden la textura y los rasgos. Con ruido o compresión se corrige solo lo grueso.
function fidelidad(o, lr, T, fuerza, suave) {
  const O = T * 4, n = suave ? 1 : 3;
  for (let it = 0; it < n; it++) {
    let e = new Float32Array(T * T);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let j = 0; j < 4; j++) { const r = (y * 4 + j) * O + x * 4; s += o[r] + o[r + 1] + o[r + 2] + o[r + 3]; } e[y * T + x] = lr[y * T + x] - s / 16; }
    if (suave) e = difuminar(e, T);
    const u = subir4(e, T); for (let i = 0; i < o.length; i++) o[i] += fuerza * u[i];
  }
}
async function bloque(m) {
  const { s } = await preparar(m.modo, m.gpu), T = m.T, n = T * T, O = T * 4, px = new Uint8ClampedArray(m.px), x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { x[i] = px[i * 4] / 255; x[n + i] = px[i * 4 + 1] / 255; x[2 * n + i] = px[i * 4 + 2] / 255; }
  const t = new RT.Tensor('float32', x, [1, 3, T, T]), res = await s.run({ input: t }), y = await res.output.getData(), N = O * O;
  const { pad, cw, ch, esc } = m, W = cw * esc, H = ch * esc, out = new Uint8ClampedArray(W * H * 4), R = 4 / esc;
  for (let c = 0; c < 3; c++) {
    const o = y.slice(c * N, (c + 1) * N); if (m.fid > 0) fidelidad(o, x.subarray(c * n, (c + 1) * n), T, m.fid, m.modo === 'comprimida');
    // reducción por área exacta de ×4 al tamaño pedido, y nitidez suave (con el margen del bloque, sin costuras)
    const M = 1, w2 = W + 2 * M, h2 = H + 2 * M, d = new Float32Array(w2 * h2), of = pad * 4 - M * R;
    if (R === 1) for (let j = 0; j < h2; j++) { const r = (of + j) * O + of; for (let i = 0; i < w2; i++) d[j * w2 + i] = o[r + i]; }
    else for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) {
      const y0 = of + j * R, y1 = y0 + R, x0 = of + i * R, x1 = x0 + R; let v = 0, a = 0;
      for (let q = Math.floor(y0 + 1e-6); q < y1 - 1e-6; q++) { const wy = Math.min(q + 1, y1) - Math.max(q, y0); for (let p = Math.floor(x0 + 1e-6); p < x1 - 1e-6; p++) { const w = wy * (Math.min(p + 1, x1) - Math.max(p, x0)); v += o[q * O + p] * w; a += w; } }
      d[j * w2 + i] = v / a;
    }
    const k = m.nit * 0.35;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = (j + M) * w2 + i + M; let v = d[p]; if (k) v = v * (1 + 4 * k) - k * (d[p - 1] + d[p + 1] + d[p - w2] + d[p + w2]); out[(j * W + i) * 4 + c] = v * 255; }
  }
  if (m.alfa) { // transparencia: subida suave
    for (let j = 0; j < H; j++) { const fy = pad + (j + 0.5) / esc - 0.5, iy = Math.floor(fy), dy = fy - iy; for (let i = 0; i < W; i++) { const fx = pad + (i + 0.5) / esc - 0.5, ix = Math.floor(fx), dx = fx - ix, A = (a, b) => px[(Math.min(T - 1, Math.max(0, b)) * T + Math.min(T - 1, Math.max(0, a))) * 4 + 3]; out[(j * W + i) * 4 + 3] = (A(ix, iy) * (1 - dx) + A(ix + 1, iy) * dx) * (1 - dy) + (A(ix, iy + 1) * (1 - dx) + A(ix + 1, iy + 1) * dx) * dy; } }
  } else for (let i = 3; i < out.length; i += 4) out[i] = 255;
  t.dispose?.(); res.output.dispose?.();
  return [{ px: out.buffer, W, H }, [out.buffer]];
}

/* ---------- quitar fondo ---------- */
function caja(src, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const R = y * w; let s = 0; for (let x = 0; x <= r && x < w; x++) s += src[R + x]; for (let x = 0; x < w; x++) { if (x) { const a = x + r, b = x - r - 1; if (a < w) s += src[R + a]; if (b >= 0) s -= src[R + b]; } t[R + x] = s / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } }
  const col = new Float64Array(w); for (let y = 0; y <= r && y < h; y++) for (let x = 0; x < w; x++) col[x] += t[y * w + x];
  for (let y = 0; y < h; y++) { if (y) { const a = y + r, b = y - r - 1; if (a < h) for (let x = 0; x < w; x++) col[x] += t[a * w + x]; if (b >= 0) for (let x = 0; x < w; x++) col[x] -= t[b * w + x]; } const k = 1 / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); for (let x = 0; x < w; x++) o[y * w + x] = col[x] * k; }
  return o;
}
function reducir(px, w, h, W, H) { // RGBA → 3 planos en coma flotante, por área
  const P = [0, 1, 2].map(() => new Float32Array(W * H)), kx = w / W, ky = h / H;
  for (let j = 0; j < H; j++) { const y0 = Math.floor(j * ky), y1 = Math.max(y0 + 1, Math.min(h, Math.round((j + 1) * ky))); for (let i = 0; i < W; i++) { const x0 = Math.floor(i * kx), x1 = Math.max(x0 + 1, Math.min(w, Math.round((i + 1) * kx))); let r = 0, g = 0, b = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = (y * w + x) * 4; r += px[q]; g += px[q + 1]; b += px[q + 2]; n++; } const o = j * W + i; P[0][o] = r / n / 255; P[1][o] = g / n / 255; P[2][o] = b / n / 255; } }
  return P;
}
function muestrea(src, w, h, W, H) { // bilineal
  const o = new Float32Array(W * H);
  for (let j = 0; j < H; j++) { const fy = Math.min(h - 1, Math.max(0, (j + 0.5) * h / H - 0.5)), iy = fy | 0, dy = fy - iy, a = iy * w, b = Math.min(h - 1, iy + 1) * w; for (let i = 0; i < W; i++) { const fx = Math.min(w - 1, Math.max(0, (i + 0.5) * w / W - 0.5)), ix = fx | 0, dx = fx - ix, i2 = Math.min(w - 1, ix + 1); o[j * W + i] = (src[a + ix] * (1 - dx) + src[a + i2] * dx) * (1 - dy) + (src[b + ix] * (1 - dx) + src[b + i2] * dx) * dy; } }
  return o;
}
// Filtro guiado por color (He et al.), calculado en pequeño y aplicado a tamaño completo: pega la máscara a los bordes reales
function guiado(px, w, h, m, S) {
  const k = Math.min(1, S / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), n = W * H, I = reducir(px, w, h, W, H), p = muestrea(m, w, h, W, H), r = Math.max(2, Math.round(Math.max(W, H) * 0.0035)), eps = 0.0004;
  const mi = I.map((c) => caja(c, W, H, r)), mp = caja(p, W, H, r), mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return caja(o, W, H, r); };
  const cp = I.map((c) => mul(c, p)), v = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]].map(([a, b]) => mul(I[a], I[b])), A = [0, 1, 2].map(() => new Float32Array(n)), B = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [mi[0][i], mi[1][i], mi[2][i]], a = v[0][i] - x * x + eps, b = v[1][i] - x * y, c = v[2][i] - x * z, d = v[3][i] - y * y + eps, e = v[4][i] - y * z, f = v[5][i] - z * z + eps, q = [cp[0][i] - x * mp[i], cp[1][i] - y * mp[i], cp[2][i] - z * mp[i]];
    const c0 = d * f - e * e, c1 = c * e - b * f, c2 = b * e - c * d, det = a * c0 + b * c1 + c * c2 || 1e-12;
    const a0 = (c0 * q[0] + c1 * q[1] + c2 * q[2]) / det, a1 = (c1 * q[0] + (a * f - c * c) * q[1] + (b * c - a * e) * q[2]) / det, a2 = (c2 * q[0] + (b * c - a * e) * q[1] + (a * d - b * b) * q[2]) / det;
    A[0][i] = a0; A[1][i] = a1; A[2][i] = a2; B[i] = mp[i] - a0 * x - a1 * y - a2 * z;
  }
  const G = [...A, B].map((c) => muestrea(caja(c, W, H, r), W, H, w, h)), o = new Float32Array(w * h);
  for (let i = 0; i < o.length; i++) { const v = G[0][i] * px[i * 4] / 255 + G[1][i] * px[i * 4 + 1] / 255 + G[2][i] * px[i * 4 + 2] / 255 + G[3][i]; o[i] = v < 0 ? 0 : v > 1 ? 1 : v; }
  return o;
}
// Color limpio del borde: en los píxeles mezclados se usa el color del objeto cercano, no el del fondo (sin halo claro).
// Pirámide: se reduce el color seguro del objeto y luego se rellena de lo grueso a lo fino, con interpolación suave.
function limpiar(px, w, h, a) {
  const sube = (c, W, H, x, y, k) => { const fx = Math.min(W - 1, Math.max(0, x)), fy = Math.min(H - 1, Math.max(0, y)), ix = fx | 0, iy = fy | 0, dx = fx - ix, dy = fy - iy, x2 = Math.min(W - 1, ix + 1), y2 = Math.min(H - 1, iy + 1) * W, y1 = iy * W; return (c[k][y1 + ix] * (1 - dx) + c[k][y1 + x2] * dx) * (1 - dy) + (c[k][y2 + ix] * (1 - dx) + c[k][y2 + x2] * dx) * dy; };
  const mitad = (W, H, val) => { const W2 = (W + 1) >> 1, H2 = (H + 1) >> 1, c = [0, 1, 2].map(() => new Float32Array(W2 * H2)), q = new Float32Array(W2 * H2); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = val(x, y, W); if (!p[3]) continue; const j = (y >> 1) * W2 + (x >> 1); q[j] += p[3]; c[0][j] += p[0] * p[3]; c[1][j] += p[1] * p[3]; c[2][j] += p[2] * p[3]; } for (let j = 0; j < q.length; j++) if (q[j]) { for (let k = 0; k < 3; k++) c[k][j] /= q[j]; q[j] = Math.min(1, q[j]); } return { W: W2, H: H2, c, q }; };
  const t = [0, 0, 0, 0], N = [mitad(w, h, (x, y) => { const i = y * w + x; if (a[i] > 0.96) { t[0] = px[i * 4]; t[1] = px[i * 4 + 1]; t[2] = px[i * 4 + 2]; t[3] = 1; } else t[3] = 0; return t; })];
  while (Math.max(N[N.length - 1].W, N[N.length - 1].H) > 2) { const L = N[N.length - 1]; N.push(mitad(L.W, L.H, (x, y) => { const i = y * L.W + x; t[0] = L.c[0][i]; t[1] = L.c[1][i]; t[2] = L.c[2][i]; t[3] = L.q[i]; return t; })); }
  for (let l = N.length - 2; l >= 0; l--) { const L = N[l], G = N[l + 1]; for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) { const i = y * L.W + x, q = L.q[i]; if (q < 1) for (let k = 0; k < 3; k++) L.c[k][i] = L.c[k][i] * q + sube(G.c, G.W, G.H, (x - 0.5) / 2, (y - 0.5) / 2, k) * (1 - q); } }
  const out = new Uint8ClampedArray(px), L = N[0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = a[i]; if (v > 0.96 || v < 0.004) continue; const m = Math.min(1, (1 - v) * 1.6); for (let k = 0; k < 3; k++) out[i * 4 + k] = px[i * 4 + k] * (1 - m) + sube(L.c, L.W, L.H, (x - 0.5) / 2, (y - 0.5) / 2, k) * m; }
  return out;
}
// Detector de caras (Ultra-Light-Fast-Generic-Face-Detector): devuelve la cara más grande, en proporción de la imagen
async function cara(m) {
  const { s } = await preparar('cara', m.gpu), A = 320, B = 240, n = A * B, px = new Uint8ClampedArray(m.px), x = new Float32Array(3 * n); // llega ya a 320×240
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) x[k * n + i] = (px[i * 4 + k] - 127) / 128;
  const r = await s.run({ input: new RT.Tensor('float32', x, [1, 3, B, A]) }), p = await r.scores.getData(), c = await r.boxes.getData(); let mejor = null, mv = 0;
  for (let i = 0; i < p.length / 2; i++) { const v = p[i * 2 + 1]; if (v < 0.7) continue; const w = c[i * 4 + 2] - c[i * 4], h = c[i * 4 + 3] - c[i * 4 + 1], pts = v * v * Math.sqrt(w * h); if (pts > mv) { mv = pts; mejor = [c[i * 4], c[i * 4 + 1], c[i * 4 + 2], c[i * 4 + 3], v]; } }
  return [{ cara: mejor }, []];
}
async function recorte(m, avisa) {
  const { s, motor } = await preparar(m.modo, m.gpu, (p) => avisa('bajar', p)); avisa('pensar', 0);
  const { w, h } = m, px = new Uint8ClampedArray(m.px), S = m.modo === 'preciso' ? 1024 : 320, P = reducir(px, w, h, S, S), n = S * S, x = new Float32Array(3 * n);
  const med = m.modo === 'preciso' ? [0.5, 0.5, 0.5] : [0.485, 0.456, 0.406], des = m.modo === 'preciso' ? [1, 1, 1] : [0.229, 0.224, 0.225];
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) x[k * n + i] = (P[k][i] - med[k]) / des[k];
  const correr = async (ses) => { const r = await ses.run({ [ses.inputNames[0]]: new RT.Tensor('float32', x, [1, 3, S, S]) }); return r[ses.outputNames[0]].getData(); };
  const sano = (v) => { let m = 0, malo = 0; for (let i = 0; i < v.length; i += 13) { if (!(v[i] >= -0.01 && v[i] <= 1.01)) malo++; else if (v[i] > m) m = v[i]; } return !malo && m > 0.03; };
  let y; try { y = await correr(s); if (motor === 'webgpu' && !sano(y)) throw new Error('resultado no válido'); } catch (e) { if (motor !== 'webgpu') throw e; console.warn('La GPU falló, sigo con el procesador:', e?.message || e); delete sesiones[m.modo]; const b = await bajar(MODELOS[m.modo][0]); sesiones[m.modo] = { s: await RT.InferenceSession.create(b, { executionProviders: ['wasm'] }), motor: 'wasm' }; y = await correr(sesiones[m.modo].s); }
  let mn = Infinity, mx = -Infinity; for (let i = 0; i < n; i++) { if (y[i] < mn) mn = y[i]; if (y[i] > mx) mx = y[i]; }
  const z = new Float32Array(n), d = Math.max(mx - mn, 1e-6); for (let i = 0; i < n; i++) z[i] = (y[i] - mn) / d;
  avisa('afinar', 0);
  const cruda = muestrea(z, S, S, w, h), fina = guiado(px, w, h, cruda, 1600), c = new Uint8Array(w * h), f = new Uint8Array(w * h);
  // el filtro solo decide en la franja del borde; donde la IA está segura, manda la IA
  const zona = caja(cruda, w, h, Math.max(2, Math.round(Math.max(w, h) * 0.004)));
  for (let i = 0; i < c.length; i++) { const seg = zona[i] > 0.985 || zona[i] < 0.015; if (seg) fina[i] = cruda[i]; c[i] = cruda[i] * 255 + 0.5; f[i] = fina[i] * 255 + 0.5; }
  const color = limpiar(px, w, h, fina);
  return [{ cruda: c.buffer, fina: f.buffer, color: color.buffer, motor: sesiones[m.modo].motor, max: mx }, [c.buffer, f.buffer, color.buffer]];
}

self.onmessage = async ({ data: m }) => {
  const avisa = (que, p) => self.postMessage({ id: m.id, que, p });
  try {
    if (m.tipo === 'preparar') { const r = await preparar(m.modo, m.gpu, (p) => avisa('bajar', p)); self.postMessage({ id: m.id, ok: { motor: r.motor } }); return; }
    const [ok, t] = m.tipo === 'bloque' ? await bloque(m) : m.tipo === 'cara' ? await cara(m) : await recorte(m, avisa); self.postMessage({ id: m.id, ok }, t);
  } catch (e) { self.postMessage({ id: m.id, error: String(e?.message || e) }); }
};
