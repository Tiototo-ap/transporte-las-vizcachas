/* =====================================================================
   Lógica del sitio  ·  mapa de áreas, búsqueda por punto y fichas
   No hace falta editar este archivo: los datos están en datos/datos.js
   ===================================================================== */
(function () {
  'use strict';

  var D = window.DATOS;
  var $ = function (sel, raiz) { return (raiz || document).querySelector(sel); };

  var lugares = {};
  D.lugares.forEach(function (l) { lugares[l.id] = l; });

  var equipo = D.transportistas.slice().sort(function (a, b) {
    return (a.numero || 99) - (b.numero || 99);
  });

  var estado = { q: '', area: null, driver: null, punto: null, coincidencias: [] };

  /* Si algo falla en el mapa, se avisa en pantalla en vez de quedarse en silencio. */
  window.addEventListener('error', function (ev) {
    var caja = document.getElementById('error-js');
    if (caja) {
      caja.hidden = false;
      caja.textContent = 'Error en el mapa: ' + (ev.message || 'desconocido');
    }
  });

  /* ---------------- utilidades ---------------- */

  function norm(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function nombresDe(t) {
    return t.paradas.map(function (id) { return lugares[id] ? lugares[id].nombre : ''; }).filter(Boolean);
  }

  function camposDe(t) {
    return norm([t.nombre].concat(nombresDe(t)).join(' | '));
  }

  function coincide(t) {
    var tokens = norm(estado.q).split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    var campos = camposDe(t);
    return tokens.every(function (tok) { return campos.indexOf(tok) !== -1; });
  }

  function enArea(t, area) {
    if (!area) return true;
    return t.paradas.some(function (id) { return lugares[id] && lugares[id].area === area; });
  }

  function visibles() {
    return equipo.filter(function (t) {
      if (estado.punto && estado.coincidencias.indexOf(t.id) === -1) return false;
      return coincide(t) && enArea(t, estado.area);
    });
  }

  function porId(id) {
    for (var i = 0; i < equipo.length; i++) if (equipo[i].id === id) return equipo[i];
    return null;
  }

  function soloDigitos(v) { return String(v || '').replace(/\D/g, ''); }

  function enlaceWhatsApp(t) {
    var texto = 'Hola ' + t.nombre + ', vi la página de transporte escolar del CEC Las Vizcachas y quiero consultar por un cupo.';
    return 'https://wa.me/' + soloDigitos(t.whatsapp) + '?text=' + encodeURIComponent(texto);
  }

  function areaNombre(id) {
    for (var i = 0; i < D.areas.length; i++) if (D.areas[i].id === id) return D.areas[i].nombre;
    return '';
  }

  /* ---------------- geometría: corredor de trabajo de cada tío ---------------- */

  var RADIO_CORREDOR = 450; /* metros a cada lado de la ruta */

  function puntosDeRuta(t) {
    return t.paradas.map(function (id) { return lugares[id]; }).filter(Boolean);
  }

  /* Distancia en metros de un punto a un segmento (aproximación plana local). */
  function distanciaASegmento(p, a, b) {
    var mLat = 111320;
    var mLng = 111320 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
    var bx = (b.lng - a.lng) * mLng;
    var by = (b.lat - a.lat) * mLat;
    var px = (p.lng - a.lng) * mLng;
    var py = (p.lat - a.lat) * mLat;
    var largo2 = bx * bx + by * by;
    var t = largo2 ? (px * bx + py * by) / largo2 : 0;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    var cx = t * bx;
    var cy = t * by;
    return Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
  }

  function distanciaARuta(t, punto) {
    var pts = puntosDeRuta(t);
    if (!pts.length) return Infinity;
    if (pts.length === 1) return distanciaM(punto, { lat: pts[0].lat, lng: pts[0].lng });
    var menor = Infinity;
    for (var i = 0; i < pts.length - 1; i++) {
      var d = distanciaASegmento(punto, pts[i], pts[i + 1]);
      if (d < menor) menor = d;
    }
    return menor;
  }

  function cubre(t, punto) {
    return distanciaARuta(t, punto) <= RADIO_CORREDOR;
  }

  /* Ancho del corredor en píxeles según el zoom. */
  function pesoCorredor(lat) {
    var mpp = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, mapa.getZoom());
    return Math.max(6, (2 * RADIO_CORREDOR) / mpp);
  }

  function distanciaM(a, b) {
    var R = 6371000;
    var rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad;
    var dLng = (b.lng - a.lng) * rad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function distanciaAParada(t, punto) {
    var menor = Infinity;
    t.paradas.forEach(function (id) {
      var l = lugares[id];
      if (!l) return;
      var d = distanciaM(punto, { lat: l.lat, lng: l.lng });
      if (d < menor) menor = d;
    });
    return menor;
  }

  function textoDistancia(d) {
    if (!isFinite(d)) return 'sin paradas';
    if (d < 80) return 'muy cerca';
    if (d < 950) return 'a ' + Math.round(d / 50) * 50 + ' m';
    return 'a ' + (d / 1000).toFixed(1).replace('.', ',') + ' km';
  }

  /* ---------------- mapa ---------------- */

  var mapa = L.map('mapa', {
    scrollWheelZoom: false,
    zoomControl: true,
    attributionControl: true
  }).setView([-33.600, -70.560], 12);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19
  }).addTo(mapa);

  var capaBase = L.layerGroup().addTo(mapa);
  var capaCobertura = L.layerGroup().addTo(mapa);
  var capaRuta = L.layerGroup().addTo(mapa);
  var capaPunto = L.layerGroup().addTo(mapa);

  L.circleMarker([D.colegio.lat, D.colegio.lng], {
    radius: 8, color: '#ffffff', weight: 3, fillColor: '#fbc02d', fillOpacity: 1
  }).addTo(mapa).bindTooltip('Colegio CEC Las Vizcachas', {
    permanent: true, direction: 'right', className: 'etiqueta-mapa', offset: [10, 0]
  });

  D.lugares.forEach(function (l) {
    L.circleMarker([l.lat, l.lng], {
      radius: 3,
      color: '#0d69b0',
      weight: 1,
      opacity: 0.4,
      fillColor: '#0d69b0',
      fillOpacity: 0.25
    }).addTo(capaBase).bindTooltip(l.nombre, { direction: 'top', className: 'etiqueta-mapa', offset: [0, -6] });
  });

  function limitesDe(ids) {
    var pts = [];
    ids.forEach(function (id) {
      var l = lugares[id];
      if (l) pts.push([l.lat, l.lng]);
    });
    pts.push([D.colegio.lat, D.colegio.lng]);
    return pts.length ? L.latLngBounds(pts) : null;
  }

  function encuadrar(ids, maxZoom) {
    var b = limitesDe(ids);
    if (b) mapa.fitBounds(b, { padding: [40, 40], maxZoom: maxZoom || 14 });
  }

  function idsDeArea(area) {
    return D.lugares.filter(function (l) { return !area || l.area === area; }).map(function (l) { return l.id; });
  }

  function idsPuenteAlto() {
    return D.lugares.filter(function (l) { return l.area !== 'cajon'; }).map(function (l) { return l.id; });
  }

  function nota(texto) { $('#mapa-nota').textContent = texto; }

  function marcarTarjeta(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.tarjeta'), function (el) {
      el.classList.toggle('tarjeta--activa', el.dataset.id === id);
    });
  }

  function irAlMapa() {
    var bloque = document.querySelector('.seccion-mapa');
    if (!bloque) return;
    var y = bloque.getBoundingClientRect().top + window.pageYOffset - 78;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }

  /* modo: 'todas' | 'driver' | 'punto' */
  function pintarCoberturas(modo, resaltadas) {
    capaCobertura.clearLayers();
    resaltadas = resaltadas || [];

    equipo.forEach(function (t) {
      var pts = puntosDeRuta(t);
      if (pts.length < 2) return;

      var mostrar = modo === 'todas' || resaltadas.indexOf(t.id) !== -1;
      if (!mostrar) return;

      var linea = pts.map(function (l) { return [l.lat, l.lng]; });
      var destacado = modo !== 'todas';

      L.polyline(linea, {
        color: t.color,
        weight: pesoCorredor(pts[0].lat),
        opacity: destacado ? 0.3 : 0.16,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false
      }).addTo(capaCobertura);

      L.polyline(linea, {
        color: t.color,
        weight: destacado ? 2.5 : 1.5,
        opacity: destacado ? 0.95 : 0.55,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false
      }).addTo(capaCobertura);
    });
  }

  function dibujarRuta(t) {
    capaRuta.clearLayers();

    puntosDeRuta(t).forEach(function (l, i) {
      L.marker([l.lat, l.lng], {
        icon: L.divIcon({
          className: 'pin-lienzo',
          html: '<span class="pin-parada" style="--c:' + t.color + '">' + (i + 1) + '</span>',
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        }),
        title: l.nombre,
        alt: l.nombre
      }).addTo(capaRuta).bindTooltip(l.nombre, { direction: 'top', className: 'etiqueta-mapa', offset: [0, -12] });
    });
  }

  function verRuta(id) {
    var t = porId(id);
    if (!t) return;

    quitarPunto(true);
    estado.driver = id;
    dibujarRuta(t);
    pintarCoberturas('driver', [id]);
    marcarTarjeta(id);

    if (t.paradas.length) {
      var b = limitesDe(t.paradas);
      if (b) mapa.fitBounds(b, { padding: [50, 50], maxZoom: 14 });
      nota('Corredor de ' + t.nombre + ': ' + nombresDe(t).length + ' paradas. Toca los números para ver cada una.');
    } else {
      mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });
      nota(t.nombre + ' todavía no tiene la ruta cargada. Escríbele por WhatsApp para consultar.');
    }

    irAlMapa();
  }

  function verTodo() {
    quitarPunto(true);
    estado.driver = null;
    marcarTarjeta(null);
    capaRuta.clearLayers();
    pintarCoberturas('todas');
    mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });
    nota('Cada franja de color es el corredor de un tío. Toca el mapa donde está tu casa.');
  }

  /* ---------------- búsqueda tocando el mapa ---------------- */

  function analizarPunto(latlng) {
    estado.punto = { lat: latlng.lat, lng: latlng.lng };
    estado.driver = null;
    marcarTarjeta(null);
    capaRuta.clearLayers();

    estado.coincidencias = equipo.filter(function (t) {
      return t.paradas.length && cubre(t, estado.punto);
    }).map(function (t) {
      return { id: t.id, d: distanciaAParada(t, estado.punto) };
    }).sort(function (a, b) {
      return a.d - b.d;
    }).map(function (x) {
      return x.id;
    });

    capaPunto.clearLayers();
    L.marker([latlng.lat, latlng.lng], {
      icon: L.divIcon({
        className: 'pin-lienzo',
        html: '<span class="pin-casa" aria-hidden="true"></span>',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      }),
      zIndexOffset: 1000,
      title: 'Tu casa',
      alt: 'Punto marcado en el mapa'
    }).addTo(capaPunto).bindTooltip('Tu casa', {
      permanent: true, direction: 'right', className: 'etiqueta-mapa', offset: [16, 0]
    });

    pintarCoberturas('punto', estado.coincidencias);
    pintarResultado();
    render();

    if (mapa.getZoom() < 14) mapa.setView(latlng, 14);
  }

  function quitarPunto(silencioso) {
    if (!estado.punto) return;
    estado.punto = null;
    estado.coincidencias = [];
    capaPunto.clearLayers();
    $('#resultado-punto').hidden = true;
    if (!silencioso) {
      pintarCoberturas(estado.driver ? 'driver' : 'todas', estado.driver ? [estado.driver] : []);
      render();
      nota('Toca el mapa donde está tu casa para ver cuántos tíos pasan por ahí.');
    }
  }

  function pintarResultado() {
    var caja = $('#resultado-punto');
    if (!estado.punto) { caja.hidden = true; return; }

    var n = estado.coincidencias.length;
    var titulo = $('#resultado-titulo');
    var detalle = $('#resultado-detalle');

    if (n === 0) {
      titulo.textContent = 'Ningún tío tiene este punto en su ruta';
      detalle.textContent = 'Marca otro punto o escríbenos y buscamos una opción para tu dirección.';
      caja.classList.add('resultado-punto--vacio');
    } else {
      titulo.textContent = n === 1 ? '1 tío pasa por este punto' : n + ' tíos pasan por este punto';
      detalle.textContent = estado.coincidencias.map(function (id) {
        var t = porId(id);
        return t.numero + ' ' + t.nombre + ' · ' + textoDistancia(distanciaAParada(t, estado.punto));
      }).join(' · ');
      caja.classList.remove('resultado-punto--vacio');
    }

    caja.hidden = false;
    nota(n === 0
      ? 'Ningún área cubre este punto.'
      : 'Este punto queda dentro de ' + n + (n === 1 ? ' área de trabajo.' : ' áreas de trabajo.'));
  }

  function usarUbicacion() {
    if (!navigator.geolocation) {
      nota('Tu navegador no permite obtener la ubicación. Toca el mapa en tu casa.');
      return;
    }
    nota('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      desactivarMarcar();
      mapa.setView(p, 16);
      analizarPunto(p);
    }, function () {
      nota('No pudimos obtener tu ubicación. Toca el mapa donde está tu casa.');
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  }

  /* --- modo "marcar mi casa" --- */

  var modoMarcar = false;

  function activarMarcar() {
    modoMarcar = true;
    $('#mapa-aviso').hidden = false;
    $('#mapa-marco').classList.add('mapa-marco--marcando');
    nota('Toca en el mapa dónde está tu casa.');
  }

  function desactivarMarcar() {
    modoMarcar = false;
    $('#mapa-aviso').hidden = true;
    $('#mapa-marco').classList.remove('mapa-marco--marcando');
  }

  mapa.on('click', function (e) {
    analizarPunto(e.latlng);
    if (modoMarcar) desactivarMarcar();
  });

  /* El corredor se mide en metros: al cambiar el zoom hay que redibujarlo. */
  mapa.on('zoomend', function () {
    if (estado.punto) pintarCoberturas('punto', estado.coincidencias);
    else if (estado.driver) pintarCoberturas('driver', [estado.driver]);
    else pintarCoberturas('todas');
  });

  /* ---------------- tarjetas ---------------- */

  function chipParada(id, color) {
    var l = lugares[id];
    if (!l) return '';
    return '<li class="zona-chip" style="--c:' + color + '">' + esc(l.nombre) + '</li>';
  }

  function botonWhatsApp(t, clase) {
    if (!t.whatsapp) {
      return '<button class="boton ' + (clase || 'boton--wa') + '" type="button" disabled title="Teléfono por confirmar">WhatsApp</button>';
    }
    return '<a class="boton ' + (clase || 'boton--wa') + '" href="' + enlaceWhatsApp(t) +
      '" target="_blank" rel="noopener">WhatsApp</a>';
  }

  function bloqueTelefono(t) {
    if (!t.telefono) return '<p class="telefono telefono--pendiente">Teléfono por confirmar</p>';
    return '<a class="telefono" href="tel:+' + soloDigitos(t.telefono) + '">' + esc(t.telefono) + '</a>';
  }

  function crearTarjeta(t) {
    var art = document.createElement('article');
    art.className = 'tarjeta';
    art.dataset.id = t.id;

    var chips;
    if (t.paradas.length) {
      chips = '<ul class="zonas">' + t.paradas.slice(0, 4).map(function (id) { return chipParada(id, t.color); }).join('') +
        (t.paradas.length > 4 ? '<li class="zona-chip zona-chip--mas">+' + (t.paradas.length - 4) + '</li>' : '') + '</ul>';
    } else {
      chips = '<p class="tarjeta__pendiente">Ruta por confirmar</p>';
    }

    art.innerHTML =
      '<button class="tarjeta__foto" type="button" aria-label="Ver la ficha de ' + esc(t.nombre) + '">' +
        '<img src="' + esc(t.foto) + '" alt="' + esc(t.nombre) + ' junto a su furgón escolar" loading="lazy" width="700" height="525">' +
        '<span class="tarjeta__numero">' + t.numero + '</span>' +
      '</button>' +
      '<div class="tarjeta__cuerpo">' +
        '<div class="tarjeta__cabecera">' +
          '<h3 class="tarjeta__nombre"><button type="button" class="tarjeta__abrir">' + esc(t.nombre) + '</button></h3>' +
          '<span class="punto" style="--c:' + t.color + '" aria-hidden="true"></span>' +
        '</div>' +
        chips +
        bloqueTelefono(t) +
        '<div class="tarjeta__acciones">' +
          botonWhatsApp(t) +
          '<button class="boton boton--fantasma" type="button" data-ruta="' + t.id + '">Ver ruta</button>' +
        '</div>' +
      '</div>';

    art.addEventListener('click', function (e) {
      if (e.target.closest('a, button')) return;
      abrirFicha(t);
    });
    art.querySelector('.tarjeta__foto').addEventListener('click', function () { abrirFicha(t); });
    art.querySelector('.tarjeta__abrir').addEventListener('click', function () { abrirFicha(t); });
    art.querySelector('[data-ruta]').addEventListener('click', function (e) {
      e.stopPropagation();
      verRuta(t.id);
    });

    return art;
  }

  (function pintarTarjetas() {
    var frag = document.createDocumentFragment();
    equipo.forEach(function (t) { frag.appendChild(crearTarjeta(t)); });
    $('#tarjetas').appendChild(frag);
  })();

  /* ---------------- ficha ---------------- */

  var dlg = $('#detalle');
  var fichaActual = null;

  function abrirFicha(t) {
    fichaActual = t;

    $('#detalle-foto').src = t.foto;
    $('#detalle-foto').alt = t.nombre + ' junto a su furgón escolar';
    $('#detalle-numero').textContent = t.numero;
    $('#detalle-nombre').textContent = t.nombre;

    var paradas = t.paradas.map(function (id) { return lugares[id]; }).filter(Boolean);
    $('#detalle-resumen').textContent = paradas.length
      ? paradas.length + ' paradas · ' + areaNombre(paradas[0].area)
      : 'Ruta por confirmar';

    $('#detalle-telefono').innerHTML = bloqueTelefono(t);

    if (paradas.length) {
      $('#detalle-paradas').innerHTML = paradas.map(function (l, i) {
        return '<li class="parada"><span class="parada__num" style="--c:' + t.color + '">' + (i + 1) + '</span>' +
          '<span class="parada__nombre">' + esc(l.nombre) + '</span></li>';
      }).join('');
      $('#detalle-paradas').hidden = false;
      $('#detalle-sinruta').hidden = true;
    } else {
      $('#detalle-paradas').hidden = true;
      $('#detalle-sinruta').hidden = false;
    }

    var wa = $('#detalle-wa');
    if (t.whatsapp) {
      wa.href = enlaceWhatsApp(t);
      wa.textContent = 'Escribir por WhatsApp';
      wa.classList.remove('boton--inactivo');
      wa.removeAttribute('aria-disabled');
    } else {
      wa.removeAttribute('href');
      wa.setAttribute('aria-disabled', 'true');
      wa.classList.add('boton--inactivo');
      wa.textContent = 'Teléfono por confirmar';
    }

    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  function cerrarFicha() {
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  }

  $('#detalle-cerrar').addEventListener('click', cerrarFicha);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) cerrarFicha(); });
  $('#detalle-ruta').addEventListener('click', function () {
    if (!fichaActual) return;
    cerrarFicha();
    verRuta(fichaActual.id);
  });

  /* ---------------- filtros ---------------- */

  function crearChips() {
    var cont = $('#chips');
    var todos = document.createElement('button');
    todos.type = 'button';
    todos.className = 'chip';
    todos.textContent = 'Todos';
    todos.dataset.area = '';
    todos.setAttribute('aria-pressed', 'true');
    cont.appendChild(todos);

    D.areas.forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = a.nombre;
      b.dataset.area = a.id;
      b.setAttribute('aria-pressed', 'false');
      cont.appendChild(b);
    });

    cont.addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      filtrarArea(b.dataset.area || null);
    });
  }

  function pintarChips() {
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (b) {
      b.setAttribute('aria-pressed', (b.dataset.area || null) === estado.area ? 'true' : 'false');
    });
  }

  function filtrarArea(area) {
    estado.area = area;
    quitarPunto(true);
    estado.driver = null;
    marcarTarjeta(null);
    capaRuta.clearLayers();
    pintarChips();

    if (area) {
      encuadrar(idsDeArea(area), 13);
      nota(areaNombre(area) + ': ' + D.lugares.filter(function (l) { return l.area === area; }).length + ' paradas.');
    } else {
      mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });
      nota('Cada franja de color es el corredor de un tío. Toca el mapa donde está tu casa.');
    }

    pintarCoberturas('todas');
    render();
  }

  /* ---------------- render ---------------- */

  function render() {
    var lista = visibles();
    var ids = {};
    lista.forEach(function (t) { ids[t.id] = true; });

    Array.prototype.forEach.call(document.querySelectorAll('.tarjeta'), function (el) {
      el.hidden = !ids[el.dataset.id];
    });

    var contador = $('#contador');
    if (estado.punto) {
      contador.textContent = lista.length + (lista.length === 1 ? ' alternativa en el punto marcado' : ' alternativas en el punto marcado');
    } else if (estado.q) {
      contador.textContent = lista.length + (lista.length === 1 ? ' coincidencia' : ' coincidencias') + ' para “' + estado.q + '”';
    } else if (estado.area) {
      contador.textContent = lista.length + ' transportistas en ' + areaNombre(estado.area);
    } else {
      contador.textContent = lista.length + ' transportistas';
    }

    $('#vacio').hidden = lista.length !== 0;
    $('#limpiar').hidden = !estado.q;
  }

  /* ---------------- buscador ---------------- */

  var input = $('#busqueda');
  var temporizador = null;

  input.addEventListener('input', function () {
    clearTimeout(temporizador);
    temporizador = setTimeout(function () {
      estado.q = input.value;
      render();
    }, 110);
  });

  $('#limpiar').addEventListener('click', function () {
    input.value = '';
    estado.q = '';
    render();
    input.focus();
  });

  /* ---------------- varios ---------------- */

  $('#btn-todas').addEventListener('click', verTodo);
  $('#btn-marcar').addEventListener('click', activarMarcar);
  $('#cancelar-marca').addEventListener('click', function () {
    desactivarMarcar();
    nota('Toca "Marcar mi casa" o el mapa para buscar por tu dirección.');
  });
  $('#btn-ubicacion').addEventListener('click', usarUbicacion);
  $('#quitar-punto').addEventListener('click', function () { quitarPunto(false); });

  $('#copiar-enlace').addEventListener('click', function () {
    var boton = this;
    var texto = window.QR ? window.QR.url : location.href;
    var listo = function () {
      boton.textContent = '¡Copiado!';
      setTimeout(function () { boton.textContent = 'Copiar enlace'; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(listo, function () { window.prompt('Copia el enlace:', texto); });
    } else {
      window.prompt('Copia el enlace:', texto);
    }
  });

  /* ---------------- arranque ---------------- */

  crearChips();
  render();

  $('#pie-actualizado').textContent = D.actualizado;
  var cifraParadas = $('#cifra-paradas');
  if (cifraParadas) cifraParadas.textContent = D.lugares.length;

  var contacto = D.contacto;
  $('#vacio-contacto').href = 'https://wa.me/' + soloDigitos(contacto.whatsapp) +
    '?text=' + encodeURIComponent('Hola, no encontré mi calle en la página de transporte escolar. ¿Me ayudan a ubicar un furgón?');

  pintarCoberturas('todas');
  mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });

  try {
    if (capaCobertura.getLayers().length === 0) {
      var aviso = $('#error-js');
      aviso.hidden = false;
      aviso.textContent = 'No se pudieron dibujar las áreas de cobertura.';
    }
  } catch (e) { /* sin problema */ }

  if (window.QR) {
    var esLocal = /^(file:|https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.))/i.test(window.location.href);
    if (esLocal) {
      $('#qr-portada').innerHTML = '<p class="qr-local">Vista local.<br>El QR se activa al publicar el sitio.</p>';
      $('#qr-url').textContent = 'sin publicar todavía';
    } else {
      try {
        window.QR.dibujar($('#qr-portada'), window.QR.url, 124);
        $('#qr-url').textContent = window.QR.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      } catch (err) {
        $('#qr-url').textContent = 'QR no disponible';
      }
    }
  }

  setTimeout(function () { mapa.invalidateSize(); }, 250);
})();
