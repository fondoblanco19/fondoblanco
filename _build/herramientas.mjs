// Páginas de las herramientas (/herramientas/ y cada una). La lógica está en 4k/*.js y se sirve tal cual.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function crearHerramientas({ layout, write, esc, URL, ROOT }) {
  const v = (f) => (f === 'ia.js' ? ['ia.js', 'ia-worker.js'] : [f]).reduce((h, x) => h.update(fs.readFileSync(path.join(ROOT, '4k', x))), crypto.createHash('sha1')).digest('hex').slice(0, 8);
  const js = (...fs_) => fs_.map((f) => `<script src="/4k/${f}?v=${v(f)}" defer></script>`).join('\n');
  const seg = (name, ops, sel, label) => `<div class="amp-seg${ops.length > 3 ? ' muchas' : ''}" role="radiogroup" aria-label="${label}">${ops.map(([id, val, t]) => `<input type="radio" name="${name}" id="${id}" value="${val}"${val === sel ? ' checked' : ''}><label for="${id}">${t}</label>`).join('')}</div>`;
  const rango = (id, label, val, min = 0, max = 100, paso = 1, hint = '') => `<label class="label" for="${id}">${label} <output id="${id}Out">${val}</output></label><input class="amp-range" type="range" id="${id}" min="${min}" max="${max}" step="${paso}" value="${val}">${hint ? `<p class="amp-hint"${id === 'fid' ? ' id="fidHint"' : ''}>${hint}</p>` : ''}`;
  const zona = (titulo, extra = '', legal = 'Usa solo imágenes que tengas derecho a modificar. <a href="/terminos/">Términos</a>') => `<div class="amp-drop" id="drop" tabindex="0" role="button" aria-label="${titulo}"><div><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 34V12M14 21l10-10 10 10M8 38h32"/></svg><p class="amp-big">${titulo}</p><p>o toca para elegir. También puedes pegarla con Ctrl+V.</p><span class="mono">JPG · PNG · WebP · AVIF</span>${extra}<p class="amp-legal">${legal}</p></div></div>`;
  const trabajando = `<div class="amp-working" id="working" hidden role="status" aria-live="polite"><div class="amp-wbox"><div class="amp-pct" id="pct">0%</div><div class="amp-progress"><i id="bar2"></i></div><p id="stageTxt">Preparando…</p><p class="mono" id="eta"></p><button class="btn ghost" type="button" id="cancel">Cancelar</button></div></div>`;
  const PRIVADO = 'Todo ocurre en tu equipo: tus imágenes no se suben a ningún servidor.';

  const H = [
    { slug: 'ampliar', n: 'Ampliar imagen', d: 'Agranda fotos hasta 4 veces con IA, sin perder la textura ni cambiar los colores.', ic: '<path d="M8 20V8h12M40 28v12H28M8 8l13 13M40 40 27 27"/>' },
    { slug: 'quitar-fondo', n: 'Quitar fondo', d: 'Recorta personas, productos y animales. Corrige con pincel y descarga en PNG.', ic: '<path d="M24 8a8 8 0 0 1 8 8c0 5-3 9-8 9s-8-4-8-9a8 8 0 0 1 8-8ZM8 41c1-8 7-12 16-12s15 4 16 12" /><path d="M5 5h5M5 5v5M43 5h-5M43 5v5" stroke-dasharray="3 3"/>' },
    { slug: 'comprimir-imagen', n: 'Comprimir y convertir', d: 'Baja el peso de tus imágenes o pásalas a JPG, PNG o WebP. Hasta 40 a la vez.', ic: '<path d="M10 6h20l8 8v28H10zM24 14v8M20 19l4 4 4-4M24 38v-8M20 33l4-4 4 4"/>' },
    { slug: 'foto-documento', n: 'Foto para documento', d: 'Pon fondo blanco o de color, encuadra la cara y arma la hoja para imprimir.', ic: '<path d="M8 8h32v32H8zM24 15a5.500 5.500 0 0 1 0 11 5.500 5.500 0 0 1 0-11ZM14 40c0-6 4-10 10-10s10 4 10 10"/>' },
    { slug: 'banner', n: 'Hacer un banner', d: 'Crea posts, historias, miniaturas y portadas con tu foto, tu texto y tu logo.', ic: '<path d="M6 11h36v26H6zM12 30h14M12 24h20"/>' },
    { slug: 'fondos-lisos', n: 'Fondos lisos', d: 'Fondos de un solo color en la medida que necesites.', ic: '<path d="M8 8h32v32H8zM8 24h32M24 8v32"/>' },
  ];
  const otras = (slug) => `<section class="her-otras" aria-labelledby="h-otras"><div class="section-head"><h2 id="h-otras">Más herramientas</h2><a class="mono" href="/herramientas/">Ver todas →</a></div>${tarjetas(H.filter((h) => h.slug !== slug).slice(0, 4))}</section>`;
  const tarjetas = (hs) => `<ul class="her">${hs.map((h) => `<li><a href="/${h.slug}/"><svg viewBox="0 0 48 48" aria-hidden="true">${h.ic}</svg><b>${h.n}</b><span>${h.d}</span></a></li>`).join('')}</ul>`;

  function pagina({ slug, h1, titulo, desc, intro, cuerpo, pasos, faqs, scripts }) {
    const her = H.find((h) => h.slug === slug), canon = `/${slug}/`;
    const body = `<div class="wrap her-pag">
<header class="page-head"><nav class="crumbs mono" aria-label="Ruta" style="margin:0"><a href="/">Inicio</a><span aria-hidden="true">/</span><a href="/herramientas/">Herramientas</a><span aria-hidden="true">/</span><span aria-current="page">${her.n}</span></nav><h1>${h1}</h1><p>${intro} ${PRIVADO}</p></header>
${cuerpo}
<noscript><p class="amp-note">Para usar esta herramienta necesitas activar JavaScript en tu navegador.</p></noscript>
<div class="steps">${pasos.map(([t, p], i) => `<div><div class="num">0${i + 1}</div><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>
<div class="prose seo-text"><h2>Preguntas frecuentes</h2>${faqs.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('\n')}</div>
${otras(slug)}
</div>`;
    const jsonld = [
      { '@context': 'https://schema.org', '@type': 'WebApplication', name: `${her.n} — Fondo Blanco`, url: URL + canon, applicationCategory: 'MultimediaApplication', operatingSystem: 'Cualquiera con navegador moderno', inLanguage: 'es', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'COP' }, description: desc },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Inicio', '/'], ['Herramientas', '/herramientas/'], [her.n, canon]].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: URL + u })) },
    ];
    write(`${slug}/index.html`, layout({ title: titulo, desc, canon, nav: 'herramientas', body, jsonld, ext: js('comun.js', ...scripts) }));
  }
  const amp = (stage, panel, label) => `<section class="amp" aria-label="${label}"><div class="amp-stage" id="stage">${stage}</div><aside class="amp-panel" aria-label="Ajustes">${panel}</aside></section>`;
  const nota = '<p class="amp-note" id="note" role="status" hidden></p>';

  function generar() {
    pagina({
      slug: 'ampliar', h1: 'Ampliar imagen', titulo: 'Ampliar imagen con IA gratis y sin perder calidad | Fondo Blanco',
      desc: 'Amplía imágenes hasta 4 veces o a 4K con inteligencia artificial. Conserva la textura, la piel y los colores del original. Gratis, sin registro y sin subir nada.',
      intro: 'Agranda una foto pequeña hasta 4 veces, o a 4K, con inteligencia artificial. El resultado se compara con tu original para no cambiar los colores ni borrar la textura.',
      cuerpo: amp(`${zona('Suelta tu imagen aquí')}
<div class="amp-view" id="view" hidden><div class="amp-cmp" id="cmp"><img id="imgBefore" alt="Imagen original"><div class="amp-after" id="afterWrap" hidden><img id="imgAfter" alt="Imagen ampliada"></div><div class="amp-bar" id="bar" hidden></div><div class="amp-knob" id="knob" hidden>↔</div><span class="amp-tag" id="tagL">Original</span><span class="amp-tag r" id="tagR" hidden>Ampliada</span><input type="range" id="slider" min="0" max="100" value="50" aria-label="Comparar original y ampliada" hidden></div>
<div class="amp-lupa" id="detalle" hidden><p class="mono">Detalle al 100 % · mueve el puntero sobre la imagen</p><div><figure><canvas id="dA" aria-label="Detalle del original"></canvas><figcaption class="amp-tag">Original</figcaption></figure><figure><canvas id="dB" aria-label="Detalle de la imagen ampliada"></canvas><figcaption class="amp-tag r">Ampliada</figcaption></figure></div></div></div>${trabajando}`,
`<div class="amp-engine" id="engine"><i></i><span id="engineTxt">Detectando equipo…</span></div>
<div class="amp-field"><p class="label">Tamaño final</p>${seg('scale', [['s2', '2', '2×'], ['s3', '3', '3×'], ['s4', '4', '4×'], ['sk', '4k', 'A 4K']], '2', 'Tamaño final')}<p class="amp-hint" id="sizeHint">Elige una imagen para ver el tamaño final.</p></div>
<div class="amp-field"><p class="label">Tipo de imagen</p>${seg('tipo', [['ta', 'auto', 'Automático'], ['tf', 'foto', 'Foto'], ['tc', 'comprimida', 'Con ruido'], ['td', 'dibujo', 'Dibujo o logo']], 'auto', 'Tipo de imagen')}<p class="amp-hint" id="tipoHint">Al subir la imagen elegimos el modo que mejor le va.</p></div>
<div class="amp-field">${rango('fid', 'Fidelidad al original', 100, 0, 100, 5, 'Alta: igual a tu foto, con su textura. Baja: más limpia y lisa.')}</div>
<div class="amp-field">${rango('sharp', 'Nitidez', 15)}</div>
<div class="amp-field"><p class="label">Formato</p>${seg('fmt', [['fj', 'jpg', 'JPG'], ['fw', 'webp', 'WebP'], ['fp', 'png', 'PNG']], 'jpg', 'Formato')}</div>
<div class="amp-field" id="qField">${rango('qual', 'Calidad', 93, 60, 100)}</div>${nota}
<div class="amp-row"><a class="btn primary" id="dl" hidden download>Descargar resultado</a><button class="btn primary" id="go" type="button" disabled>Ampliar imagen</button><button class="btn ghost" id="again" type="button" hidden>Elegir otra imagen</button></div><div class="amp-meta" id="meta" hidden></div>`, 'Ampliador de imágenes'),
      pasos: [['Elige', 'Sube, arrastra o pega una imagen. Detectamos si es una foto, una imagen con ruido o un dibujo.'], ['Amplía', 'La IA añade detalle y luego se corrige con tu original para que siga siendo la misma imagen.'], ['Compara y descarga', 'Mira el antes y el después al 100 % y descarga en JPG, WebP o PNG, sin marca de agua.']],
      faqs: [['¿Cambia la cara de las personas?', 'Con la fidelidad al máximo, el resultado visto al tamaño original coincide con tu foto, así que no cambia los rasgos. En caras muy pequeñas o borrosas no puede inventar el detalle que no existe.'],
        ['¿Se sube mi imagen a algún servidor?', 'No. La IA se descarga una sola vez a tu navegador (unos 5 MB, más el motor) y la imagen se procesa en tu equipo.'],
        ['¿Cuánto tarda?', 'Con tarjeta gráfica compatible, normalmente segundos. Sin ella se usan varios núcleos del procesador y una foto de 1 megapíxel puede tardar alrededor de un minuto o más. Ves el tiempo restante y puedes cancelar.'],
        ['¿Qué tamaño máximo admite?', 'Hasta 40 MB por archivo. El resultado puede llegar a 60 megapíxeles en computador, 24 en Android y 16 en iPhone. Si tu imagen es grande, se conserva todo el detalle del original.'],
        ['¿Tiene costo?', 'No. Es gratis, sin registro y sin marca de agua. Al usarla aceptas los <a href="/terminos/">Términos de uso</a>.']],
      scripts: ['ia.js', 'ampliar.js'],
    });

    pagina({
      slug: 'quitar-fondo', h1: 'Quitar fondo', titulo: 'Quitar fondo de una imagen gratis (PNG transparente) | Fondo Blanco',
      desc: 'Quita el fondo de fotos de personas, productos y animales con IA. Corrige con pincel, pon fondo blanco o de color y descarga en alta resolución. Gratis y sin subir nada.',
      intro: 'Recorta personas, productos, animales y objetos con inteligencia artificial, corrige con el pincel si hace falta y descarga en alta resolución.',
      cuerpo: amp(`${zona('Suelta tu imagen aquí')}
<div class="amp-view qf-vista" id="view" hidden><canvas id="lienzo" class="qf-canvas" role="img" aria-label="Imagen con el fondo quitado"></canvas><i class="qf-cursor" id="cursor" hidden></i></div>${trabajando}`,
`<div class="amp-field"><p class="label">Precisión</p>${seg('modo', [['mp', 'preciso', 'Precisa'], ['mr', 'rapido', 'Rápida']], 'preciso', 'Precisión')}<p class="amp-hint">Precisa: mejores bordes y pelo; descarga 47 MB la primera vez. Rápida: 5 MB, para objetos sencillos.</p></div>
<div id="trasRes" class="amp-grupo" hidden>
<div class="amp-field"><p class="label">Fondo</p>${seg('bg', [['bt', 'transparent', 'Sin fondo'], ['bw', 'white', 'Blanco'], ['bc', 'color', 'Color'], ['bb', 'blur', 'Desenfocado']], 'transparent', 'Fondo')}<p class="amp-hint"><input type="color" id="bgcolor" value="#e8dcc8" disabled aria-label="Color de fondo"> Elige «Color» para usar este tono.</p></div>
<div class="amp-field"><p class="label">Corregir a mano</p>${seg('pincel', [['pn', 'no', 'No'], ['pb', 'borrar', 'Borrar'], ['pr', 'restaurar', 'Restaurar']], 'no', 'Pincel')}<div class="qf-pincel">${rango('tam', 'Tamaño del pincel', 36, 6, 160)}</div><div class="qf-botones"><button type="button" class="btn ghost" id="deshacer" disabled>Deshacer</button><span class="qf-zoom"><button type="button" class="btn ghost" id="zoomMenos" aria-label="Alejar">−</button><b id="zoomTxt">100%</b><button type="button" class="btn ghost" id="zoomMas" aria-label="Acercar">+</button></span></div><i id="pinceles" hidden></i></div>
<details class="amp-mas"><summary>Ajustes del borde</summary><div class="amp-field">${rango('sens', 'Cuánto conservar', 50, 0, 100, 1, 'Súbelo si faltan partes; bájalo si quedan restos de fondo.')}</div><div class="amp-field">${rango('soft', 'Suavidad del borde', 60)}</div><label class="qf-check"><input type="checkbox" id="refine" checked> Pegar el borde a la foto</label></details>
<div class="amp-field"><p class="label">Descarga</p>${seg('fmt', [['fp', 'png', 'PNG'], ['fw', 'webp', 'WebP'], ['fj', 'jpg', 'JPG']], 'png', 'Formato')}<label class="qf-check" style="margin-top:10px"><input type="checkbox" id="recortar"> Recortar al tamaño del objeto</label></div></div>${nota}
<div class="amp-row"><button class="btn primary" id="dl" type="button" hidden>Descargar</button><button class="btn primary" id="go" type="button" disabled>Quitar fondo</button><button class="btn ghost" id="orig" type="button" hidden>Mantén pulsado para ver el original</button><button class="btn ghost" id="again" type="button" hidden>Elegir otra imagen</button></div><div class="amp-meta" id="meta" hidden></div>`, 'Quitar fondo de imágenes'),
      pasos: [['Elige', 'Sube, arrastra o pega una foto de una persona, un producto, un animal o un objeto.'], ['Quita el fondo', 'La IA separa el objeto y limpia el color del borde para que no quede un halo del fondo anterior.'], ['Corrige y descarga', 'Usa el pincel para borrar o recuperar partes, elige el fondo y descarga en PNG, WebP o JPG.']],
      faqs: [['¿Con qué imágenes funciona?', 'Con fotos en las que se distingue un objeto principal: personas, productos, animales, comida o vehículos. Los objetos transparentes, el humo o las escenas con muchas cosas a la vez pueden necesitar retoques con el pincel.'],
        ['¿Baja la calidad de mi foto?', 'No. Se trabaja al tamaño original, hasta 4000 px de lado en computador y 2400 en celular.'],
        ['¿Se sube mi imagen a algún servidor?', 'No. La IA se descarga a tu navegador una sola vez y la foto se procesa en tu equipo.'],
        ['¿Cómo pongo un fondo blanco?', 'Quita el fondo y elige «Blanco». Si necesitas la foto con medidas de documento, usa <a href="/foto-documento/">Foto para documento</a>.'],
        ['¿Tiene costo?', 'No. Es gratis, sin registro y sin marca de agua. Al usarla aceptas los <a href="/terminos/">Términos de uso</a>.']],
      scripts: ['ia.js', 'quitar.js'],
    });

    pagina({
      slug: 'comprimir-imagen', h1: 'Comprimir imagen', titulo: 'Comprimir imagen gratis: JPG, PNG y WebP | Fondo Blanco',
      desc: 'Reduce el peso de tus imágenes, ponlas en los KB que te piden o conviértelas a JPG, PNG o WebP. Hasta 40 a la vez, gratis y sin subirlas a ningún servidor.',
      intro: 'Reduce el peso de tus fotos, ajústalas a los KB que te piden o conviértelas a otro formato. Hasta 40 a la vez.',
      cuerpo: amp(`${zona('Suelta tus imágenes aquí')}<ul class="cp-lista" id="lista" hidden></ul>`,
`<div class="amp-field"><p class="label">Formato de salida</p>${seg('fmt', [['f0', 'igual', 'El mismo'], ['fj', 'jpg', 'JPG'], ['fw', 'webp', 'WebP'], ['fp', 'png', 'PNG']], 'igual', 'Formato de salida')}<p class="amp-hint">WebP suele pesar menos que JPG. Usa JPG si te piden ese formato.</p></div>
<div class="amp-field"><p class="label">Ajustar por</p>${seg('meta', [['mc', 'calidad', 'Calidad'], ['mk', 'peso', 'Peso máximo']], 'calidad', 'Ajustar por')}</div>
<div class="amp-field" id="qField">${rango('qual', 'Calidad', 80, 30, 100)}<p class="amp-hint">80 reduce mucho y casi no se nota.</p></div>
<div class="amp-field" id="kField" hidden><label class="label" for="maxKb">Peso máximo por imagen</label><div class="cp-num"><input type="number" id="maxKb" min="5" max="20000" value="200" inputmode="numeric"> KB</div><p class="amp-hint">Si la calidad no alcanza, también se reduce el tamaño.</p></div>
<div class="amp-field"><label class="label" for="tam">Tamaño</label><select id="tam"><option value="0">Original</option><option value="2560">Máx. 2560 px</option><option value="1920">Máx. 1920 px</option><option value="1280">Máx. 1280 px</option><option value="1080">Máx. 1080 px</option><option value="800">Máx. 800 px</option><option value="otro">Otro…</option></select><div class="cp-num" id="pField" hidden><input type="number" id="tamPx" min="16" max="10000" value="1500" inputmode="numeric" aria-label="Lado mayor en píxeles"> px de lado mayor</div></div>${nota}
<div class="amp-meta" id="resumen" hidden></div>
<div class="amp-row"><button class="btn primary" id="zip" type="button" hidden>Descargar todas (ZIP)</button><button class="btn ghost" id="mas" type="button" hidden>Añadir más imágenes</button><button class="btn ghost" id="limpiar" type="button" hidden>Vaciar la lista</button></div>`, 'Comprimir y convertir imágenes'),
      pasos: [['Añade tus imágenes', 'Arrastra una o varias. Se procesan al momento.'], ['Ajusta', 'Elige formato, calidad o el peso máximo que te piden.'], ['Descarga', 'Baja cada una o todas juntas en un ZIP.']],
      faqs: [['¿Cómo bajo una foto a menos de 200 KB?', 'Elige «Peso máximo», escribe 200 y listo. Se busca la mejor calidad que quepa en ese peso y, si no alcanza, se reduce un poco el tamaño.'],
        ['¿Se pierde calidad?', 'JPG y WebP quitan información que casi no se ve; con calidad 80 la diferencia suele ser imperceptible. En PNG se reduce el número de colores a 256, ideal para logos y capturas.'],
        ['¿Se suben mis imágenes?', 'No. Todo ocurre en tu navegador, también con varias imágenes.'],
        ['¿Se borran los datos ocultos de la foto?', 'Sí. Al volver a guardar la imagen desaparecen datos como la ubicación GPS o el modelo del celular. Si la imagen ya estaba optimizada se devuelve tu archivo original, con sus datos.'],
        ['¿Tiene costo?', 'No. Es gratis, sin registro y sin marca de agua.']],
      scripts: ['comprimir.js'],
    });

    const COL = [['#ffffff', 'Blanco'], ['#d6e6f5', 'Azul claro'], ['#2f6fb7', 'Azul'], ['#e4e4e2', 'Gris claro'], ['#c4161c', 'Rojo']];
    pagina({
      slug: 'foto-documento', h1: 'Foto para documento', titulo: 'Foto para documento con fondo blanco gratis (3×4 y más) | Fondo Blanco',
      desc: 'Convierte una foto tuya en foto tipo documento: fondo blanco, azul o del color que pidan, medidas 3×4, 3,5×4,5, 5×5 y hoja lista para imprimir. Gratis y privada.',
      intro: 'Sube una foto tuya de frente y conviértela en foto de documento: fondo blanco o de color, medida exacta y hoja lista para imprimir.',
      cuerpo: amp(`${zona('Suelta tu foto aquí', '<p class="amp-legal doc-tip"><strong>Mejor de frente, con buena luz, sin gorra y con los hombros visibles.</strong></p>')}
<div class="amp-view doc-vista" id="view" hidden><canvas id="lienzo" class="qf-canvas" tabindex="0" role="img" aria-label="Foto encuadrada. Arrastra o usa las flechas para moverla"></canvas></div>${trabajando}`,
`<div class="amp-field"><label class="label" for="medida">Medida</label><select id="medida"><option value="30x40">3 × 4 cm</option><option value="35x45">3,5 × 4,5 cm</option><option value="40x50">4 × 5 cm</option><option value="51x51">5 × 5 cm (2 × 2 pulgadas)</option><option value="25x30">2,5 × 3 cm</option><option value="40x40">4 × 4 cm</option><option value="otra">Otra medida…</option></select><div class="cp-num" id="otra" hidden><input type="number" id="ancho" min="10" max="150" value="33" aria-label="Ancho en milímetros"> × <input type="number" id="alto" min="10" max="150" value="48" aria-label="Alto en milímetros"> mm</div></div>
<div class="amp-field"><p class="label">Fondo</p><div class="doc-colores" role="group" aria-label="Color de fondo">${COL.map(([c, n], i) => `<button type="button" data-c="${c}" aria-pressed="${!i}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join('')}<input type="color" id="fondo" value="#ffffff" aria-label="Otro color"></div></div>
<div id="controles" class="amp-grupo" hidden><div class="amp-field">${rango('zoom', 'Acercar', 100, 50, 200)}<p class="amp-hint">Arrastra la foto para moverla. La cara debe llenar el óvalo.</p></div><div class="amp-field">${rango('giro', 'Enderezar', 0, -15, 15, 0.5)}</div><div class="amp-field">${rango('luz', 'Luz', 0, -40, 40)}</div><label class="qf-check"><input type="checkbox" id="guia" checked> Mostrar guías (no salen en la foto)</label><button class="btn ghost" id="ajustar" type="button">Encuadrar de nuevo</button>
<div class="amp-field"><label class="label" for="hoja">Hoja para imprimir</label><select id="hoja"><option value="102x152">10 × 15 cm (papel de foto)</option><option value="216x279">Carta</option><option value="210x297">A4</option><option value="127x178">13 × 18 cm</option></select><p class="amp-hint" id="hojaInfo"></p></div></div>${nota}
<div class="amp-row"><button class="btn primary" id="dl" type="button" hidden>Descargar la foto</button><button class="btn ghost" id="dlHoja" type="button" hidden>Descargar la hoja para imprimir</button><button class="btn ghost" id="again" type="button" hidden>Usar otra foto</button></div>`, 'Foto para documento'),
      pasos: [['Sube tu foto', 'De frente, con luz pareja. Sirve una tomada con el celular.'], ['Ajusta', 'Elige la medida y el color de fondo. La cabeza se encuadra sola y puedes corregirla.'], ['Descarga o imprime', 'Baja la foto a 600 ppp o una hoja con varias copias para imprimir y recortar.']],
      faqs: [['¿Sirve para pasaporte, visa o cédula?', 'Depende de la entidad. Algunas exigen que la foto no esté editada o la toman ellas mismas. Revisa primero el tamaño, el color de fondo y las reglas del trámite.'],
        ['¿Cómo imprimo al tamaño correcto?', 'Descarga la hoja, elige el mismo tamaño de papel e imprime al 100 %, sin «ajustar a la página». Cada foto trae una línea gris para recortar.'],
        ['¿Me cambia la cara?', 'No. Solo se quita el fondo; tu cara no se retoca. Si mueves «Luz», cambia el brillo de toda la foto.'],
        ['¿Se sube mi foto a algún servidor?', 'No. Todo ocurre en tu equipo: no la vemos ni la guardamos.'],
        ['¿Tiene costo?', 'No. Es gratis, sin registro y sin marca de agua.']],
      scripts: ['ia.js', 'documento.js'],
    });

    const sel = (id, ops) => `<select id="${id}">${ops.map(([a, b]) => `<option value="${a}">${b}</option>`).join('')}</select>`;
    pagina({
      slug: 'banner', h1: 'Hacer un banner', titulo: 'Hacer un banner gratis para redes y YouTube | Fondo Blanco',
      desc: 'Crea banners, posts, historias, miniaturas de YouTube y portadas con tu foto, tu texto y tu logo. Medidas listas, sin registro y sin marca de agua.',
      intro: 'Elige el formato, pon tu foto, tu texto y tu logo, y descarga la pieza lista para publicar.',
      cuerpo: `<div class="banner-grid"><form class="banner-panel" id="panel">
<p class="label">1 · Imagen</p><label class="btn ghost banner-file"><span>Cargar mi imagen</span><input id="archivo" type="file" accept="image/*" hidden></label><p class="banner-help">O abre una foto del banco y toca «Hacer un banner».</p>
<label>Formato<select id="formato"></select></label><div>${rango('zoom', 'Acercar la foto', 100, 100, 300)}</div>
<p class="label">2 · Texto</p><label>Título<textarea id="titulo" rows="2" maxlength="120" placeholder="Escribe el título"></textarea></label><label>Subtítulo<input id="sub" type="text" maxlength="160" placeholder="Opcional"></label>
<div class="banner-dos"><label>Letra${sel('tipo', [['titular', 'Titular'], ['moderna', 'Moderna'], ['clasica', 'Clásica'], ['maquina', 'Máquina']])}</label><label>Alineación${sel('alinea', [['izquierda', 'Izquierda'], ['centro', 'Centro'], ['derecha', 'Derecha']])}</label><label>Posición${sel('pos', [['abajo', 'Abajo'], ['centro', 'Centro'], ['arriba', 'Arriba']])}</label><label>Color<input type="color" id="ctexto" value="#ffffff"></label></div>
<div>${rango('tam', 'Tamaño del texto', 100, 40, 250, 5)}</div><div>${rango('velo', 'Velo detrás del texto', 45)}</div><label class="check"><input id="sombra" type="checkbox"> Sombra en el texto</label>
<p class="label">3 · Logo y fondo</p><label class="btn ghost banner-file"><span>Añadir mi logo</span><input id="logo" type="file" accept="image/*" hidden></label>
<div id="logoOp" class="banner-dos" hidden><label>Lugar${sel('logopos', [['arr-der', 'Arriba derecha'], ['arr-izq', 'Arriba izquierda'], ['centro', 'Arriba centro'], ['ab-der', 'Abajo derecha'], ['ab-izq', 'Abajo izquierda']])}</label><label>Tamaño<input id="logotam" type="range" min="6" max="50" value="18"></label><button class="btn ghost" id="logoFuera" type="button">Quitar logo</button></div>
<label>Color de fondo, si no usas foto<input type="color" id="cfondo" value="#151513"></label>
<div class="banner-dos"><label>Archivo${sel('salida', [['jpg', 'JPG'], ['png', 'PNG']])}</label></div><button class="btn primary" id="bajar" type="button">Descargar</button>${nota}</form>
<div class="banner-vista" id="vista"><canvas id="lienzo" role="img" aria-label="Vista previa del banner"></canvas><p class="banner-help">Arrastra la foto para encuadrarla y el texto para moverlo.</p></div></div>`,
      pasos: [['Elige el formato', 'Post, historia, miniatura, pin o portada, con la medida exacta.'], ['Diseña', 'Mueve la foto y el texto con el dedo o el ratón. El texto se ajusta solo para que siempre quepa.'], ['Descarga', 'En JPG o PNG, sin marca de agua.']],
      faqs: [['¿Puedo usar las fotos de Fondo Blanco?', 'Sí, son de uso libre, también comercial. Abre una foto y toca «Hacer un banner con esta foto».'], ['¿Puedo poner mi logo?', 'Sí. Funciona mejor en PNG transparente; si el tuyo tiene fondo, quítalo antes con <a href="/quitar-fondo/">Quitar fondo</a>.'], ['¿Se suben mis imágenes?', 'No. El banner se crea en tu navegador.']],
      scripts: ['banner.js'],
    });

    write('herramientas/index.html', layout({ title: 'Herramientas gratis para imágenes | Fondo Blanco', canon: '/herramientas/', nav: 'herramientas',
      desc: 'Amplía imágenes con IA, quita fondos, comprime y convierte fotos, haz fotos para documento y banners. Gratis, sin registro y sin subir tus archivos.',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: H.map((h, i) => ({ '@type': 'ListItem', position: i + 1, url: `${URL}/${h.slug}/`, name: h.n })) }],
      body: `<div class="wrap her-pag"><header class="page-head"><nav class="crumbs mono" aria-label="Ruta" style="margin:0"><a href="/">Inicio</a><span aria-hidden="true">/</span><span aria-current="page">Herramientas</span></nav><h1>Herramientas</h1><p>Para trabajar tus imágenes gratis y sin registro. ${PRIVADO}</p></header>${tarjetas(H)}</div>` }));
  }
  return { generar, tarjetas: () => tarjetas(H), slugs: H.map((h) => h.slug).filter((s) => s !== 'fondos-lisos') };
}
