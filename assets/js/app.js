/* =====================================================================
   Lógica del sitio  ·  mapa, búsqueda por dirección y fichas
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

  var estado = { driver: null, punto: null, coincidencias: [], etiqueta: '' };

  /* Si algo falla en el mapa, se avisa en pantalla en vez de quedarse en silencio. */
  window.addEventListener('error', function (ev) {
    var caja = document.getElementById('error-js');
    if (caja) {
      caja.hidden = false;
      caja.textContent = 'Error en el mapa: ' + (ev.message || 'desconocido');
    }
  });

  /* ---------------- utilidades ---------------- */

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function nombresDe(t) {
    return t.paradas.map(function (id) { return lugares[id] ? lugares[id].nombre : ''; }).filter(Boolean);
  }

  function porId(id) {
    for (var i = 0; i < equipo.length; i++) if (equipo[i].id === id) return equipo[i];
    return null;
  }

  function soloDigitos(v) { return String(v || '').replace(/\D/g, ''); }

  function patenteLimpia(p) {
    return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function patenteVisible(p) {
    var l = patenteLimpia(p);
    if (l.length !== 6) return l;
    return l.slice(0, 2) + '·' + l.slice(2, 4) + '·' + l.slice(4);
  }

  function enlaceWhatsApp(t) {
    var texto = 'Hola ' + t.nombre + ', vi la página de transporte escolar del CEC Las Vizcachas y quiero consultar por un cupo.';
    return 'https://wa.me/' + soloDigitos(t.whatsapp) + '?text=' + encodeURIComponent(texto);
  }

  function areaNombre(id) {
    for (var i = 0; i < D.areas.length; i++) if (D.areas[i].id === id) return D.areas[i].nombre;
    return '';
  }

  /* ---------------- geometría ---------------- */

  var RADIO_ZONA = 600;      /* metros: ensanche de cada parada en el área amplia */
  var RADIO_CORREDOR = 450;  /* metros: media franja del corredor */

  function puntosDeRuta(t) {
    return t.paradas.map(function (id) { return lugares[id]; }).filter(Boolean);
  }

  function esCorredor(t) { return t.zona === 'corredor'; }

  function puntosDelCirculo(lat, lng, radio, cuantos) {
    var pts = [];
    var dLat = radio / 111320;
    var dLng = radio / (111320 * Math.cos(lat * Math.PI / 180));
    for (var i = 0; i < cuantos; i++) {
      var a = (i / cuantos) * Math.PI * 2;
      pts.push([lat + dLat * Math.sin(a), lng + dLng * Math.cos(a)]);
    }
    return pts;
  }

  /* Casco convexo (Andrew monotone chain) sobre [lat, lng]. */
  function cascoConvexo(puntos) {
    if (puntos.length < 3) return puntos.slice();
    var pts = puntos.slice().sort(function (a, b) {
      return a[1] === b[1] ? a[0] - b[0] : a[1] - b[1];
    });

    function cross(o, a, b) {
      return (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
    }

    var bajo = [];
    for (var i = 0; i < pts.length; i++) {
      while (bajo.length >= 2 && cross(bajo[bajo.length - 2], bajo[bajo.length - 1], pts[i]) <= 0) bajo.pop();
      bajo.push(pts[i]);
    }
    var alto = [];
    for (var j = pts.length - 1; j >= 0; j--) {
      while (alto.length >= 2 && cross(alto[alto.length - 2], alto[alto.length - 1], pts[j]) <= 0) alto.pop();
      alto.push(pts[j]);
    }
    bajo.pop();
    alto.pop();
    return bajo.concat(alto);
  }

  var cacheZona = {};

  function zonaDe(t) {
    if (cacheZona[t.id]) return cacheZona[t.id];
    var puntos = [];
    puntosDeRuta(t).forEach(function (l) {
      puntos = puntos.concat(puntosDelCirculo(l.lat, l.lng, RADIO_ZONA, 14));
    });
    var poli = puntos.length ? cascoConvexo(puntos) : [];
    cacheZona[t.id] = poli;
    return poli;
  }

  function dentroDe(p, poli) {
    var x = p.lng, y = p.lat, dentro = false;
    for (var i = 0, j = poli.length - 1; i < poli.length; j = i++) {
      var xi = poli[i][1], yi = poli[i][0];
      var xj = poli[j][1], yj = poli[j][0];
      var cruza = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
      if (cruza) dentro = !dentro;
    }
    return dentro;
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
    if (!t.paradas.length) return false;
    if (esCorredor(t)) return distanciaARuta(t, punto) <= RADIO_CORREDOR;
    return dentroDe(punto, zonaDe(t));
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

  function pesoCorredor(lat) {
    var mpp = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, mapa.getZoom());
    return Math.max(6, (2 * RADIO_CORREDOR) / mpp);
  }


  /* ---------------- buscador local (funciona sin internet) ---------------- */

  function norm(t) {
    return String(t || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\bavenida\b/g, 'av')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function palabras(t) {
    return norm(t).split(' ').filter(function (p) { return p && !/^\d+$/.test(p); });
  }

  var INDICE = D.lugares.map(function (l) {
    var clave = norm(l.nombre);
    return { nombre: l.nombre, lat: l.lat, lng: l.lng, clave: clave, tokens: clave.split(' ') };
  });

  function buscarLocal(texto) {
    var qt = palabras(texto);
    if (!qt.length) return null;
    var mejor = null;
    var puntaje = 0;
    INDICE.forEach(function (l) {
      var todos = qt.every(function (p) { return l.tokens.indexOf(p) !== -1; });
      if (!todos) return;
      var p = qt.length * 1000 - (l.tokens.length - qt.length) * 50 + l.clave.length;
      if (p > puntaje) { puntaje = p; mejor = l; }
    });
    return mejor;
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

  function dibujarZona(t, destacado) {
    var pts = puntosDeRuta(t);
    if (pts.length < 2) return;

    if (esCorredor(t)) {
      var linea = pts.map(function (l) { return [l.lat, l.lng]; });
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
      return;
    }

    L.polygon(zonaDe(t), {
      color: t.color,
      weight: destacado ? 3 : 2.5,
      opacity: destacado ? 0.95 : 0.85,
      fillColor: t.color,
      fillOpacity: destacado ? 0.22 : 0.16,
      interactive: false
    }).addTo(capaCobertura);
  }

  /* modo: 'todas' | 'punto' | 'driver' */
  function pintarCoberturas(modo, resaltadas) {
    capaCobertura.clearLayers();
    resaltadas = resaltadas || [];
    equipo.forEach(function (t) {
      if (modo !== 'todas' && resaltadas.indexOf(t.id) === -1) return;
      dibujarZona(t, modo !== 'todas');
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
      nota('Zona de ' + t.nombre + ': ' + nombresDe(t).length + ' paradas. Toca los números para ver cada una.');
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
    nota('Toca el mapa o escribe una dirección para ver qué tíos pasan por ahí.');
  }

  /* ---------------- resultado del punto ---------------- */

  function mostrarPanel(titulo, detalle, dir, tipo) {
    $('#resultado-titulo').textContent = titulo;
    $('#resultado-detalle').textContent = detalle || '';
    $('#resultado-detalle').hidden = !detalle;

    var linea = $('#resultado-dir');
    linea.textContent = dir || '';
    linea.hidden = !dir;

    var caja = $('#resultado-punto');
    caja.classList.toggle('resultado-punto--vacio', tipo === 'vacio');
    caja.hidden = false;
  }

  function analizarPunto(latlng, etiqueta) {
    estado.punto = { lat: latlng.lat, lng: latlng.lng };
    estado.etiqueta = etiqueta || '';
    estado.driver = null;
    marcarTarjeta(null);
    capaRuta.clearLayers();

    estado.coincidencias = equipo.filter(function (t) {
      return cubre(t, estado.punto);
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
      title: 'Tu dirección',
      alt: 'Punto marcado en el mapa'
    }).addTo(capaPunto).bindTooltip('Tu dirección', {
      permanent: true, direction: 'right', className: 'etiqueta-mapa', offset: [16, 0]
    });

    pintarCoberturas('punto', estado.coincidencias);
    pintarResultado();
    render();

    if (mapa.getZoom() < 14) mapa.setView(latlng, 14);
  }

  function quitarPunto(silencioso) {
    if (!estado.punto && !estado.etiqueta) {
      if (!silencioso) {
        pintarCoberturas('todas');
        render();
      }
      return;
    }
    estado.punto = null;
    estado.coincidencias = [];
    estado.etiqueta = '';
    capaPunto.clearLayers();
    $('#resultado-punto').hidden = true;
    if (!silencioso) {
      pintarCoberturas('todas');
      render();
      nota('Toca el mapa o escribe una dirección para ver qué tíos pasan por ahí.');
    }
  }

  function pintarResultado() {
    if (!estado.punto) { $('#resultado-punto').hidden = true; return; }

    var n = estado.coincidencias.length;
    var dir = estado.etiqueta || 'Punto marcado en el mapa';

    if (n === 0) {
      mostrarPanel(
        'No encontramos un tío para esta dirección',
        'Escríbele igual a uno de ellos: conocen los recorridos y pueden orientarte para encontrar la mejor opción.',
        dir,
        'vacio'
      );
    } else {
      mostrarPanel(
        n === 1 ? '1 tío pasa por esta dirección' : n + ' tíos pasan por esta dirección',
        estado.coincidencias.map(function (id) {
          var t = porId(id);
          return t.numero + ' ' + t.nombre + ' · ' + textoDistancia(distanciaAParada(t, estado.punto));
        }).join(' · '),
        dir
      );
    }

    nota(n === 0 ? 'Ninguna zona cubre este punto.' : 'Este punto queda dentro de ' + n + (n === 1 ? ' zona de trabajo.' : ' zonas de trabajo.'));
  }

  mapa.on('click', function (e) { analizarPunto(e.latlng, ''); });

  mapa.on('zoomend', function () {
    if (estado.punto) pintarCoberturas('punto', estado.coincidencias);
    else if (estado.driver) pintarCoberturas('driver', [estado.driver]);
    else pintarCoberturas('todas');
  });

  /* ---------------- búsqueda de direcciones ---------------- */

  var input = $('#busqueda');
  var temporizador = null;
  var ultima = '';
  var turnoBusqueda = 0;
  var peticionActual = null;

  /* Pide una URL con tiempo máximo; devuelve null si falla o se demora. */
  function consultar(url, ms) {
    if (peticionActual) { try { peticionActual.abort(); } catch (e) {} }

    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    peticionActual = ctrl;

    var reloj = setTimeout(function () {
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
    }, ms);

    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (r) {
        clearTimeout(reloj);
        if (!r.ok) return null;
        return r.json();
      })
      .catch(function () {
        clearTimeout(reloj);
        return null;
      });
  }

  function acortarDireccion(dir) {
    return String(dir || '').split(',').slice(0, 3).join(', ').trim();
  }

  function nombreDe(f) {
    var p = (f && f.properties) || {};
    var partes = [];
    if (p.name) partes.push(p.name);
    if (p.street && p.street !== p.name) partes.push(p.street);
    if (p.city) partes.push(p.city);
    if (p.district && p.district !== p.city) partes.push(p.district);
    return partes.join(', ');
  }

  function buscarDireccion(texto) {
    texto = (texto || '').trim();
    if (texto.length < 4) return;
    if (texto === ultima && estado.punto) return;
    ultima = texto;

    /* 1. Sectores y calles del servicio: instantáneo y sin internet. */
    var local = buscarLocal(texto);
    if (local) {
      irAPunto({ lat: local.lat, lng: local.lng }, local.nombre);
      return;
    }

    var turno = ++turnoBusqueda;
    mostrarPanel('Buscando “' + texto + '”…', 'Puede demorar unos segundos.', '', 'buscando');

    var q = encodeURIComponent(texto);
    var huboRespuesta = false;

    /* 2. Nominatim (rápido). 3. Photon, solo si no hubo resultado. */
    consultar('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=cl&q=' + q, 6000)
      .then(function (lista) {
        if (turno !== turnoBusqueda) return 'cancelado';
        if (lista !== null) huboRespuesta = true;
        if (lista && lista.length) {
          irAPunto(
            { lat: parseFloat(lista[0].lat), lng: parseFloat(lista[0].lon) },
            acortarDireccion(lista[0].display_name)
          );
          return 'listo';
        }
        return consultar(
          'https://photon.komoot.io/api/?q=' + q + '&limit=1&lang=default&bbox=-70.72,-33.72,-70.28,-33.50',
          15000
        ).then(function (res) {
          if (turno !== turnoBusqueda) return 'cancelado';
          if (res !== null) huboRespuesta = true;
          if (res && res.features && res.features[0]) {
            var f = res.features[0];
            irAPunto({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }, nombreDe(f) || texto);
            return 'listo';
          }
          return huboRespuesta ? 'sindireccion' : 'sinconexion';
        });
      })
      .then(function (fin) {
        if (turno !== turnoBusqueda) return;
        if (fin === 'sindireccion') sinDireccion(texto);
        else if (fin === 'sinconexion') sinConexion(texto);
      })
      .catch(function () {
        if (turno !== turnoBusqueda) return;
        sinConexion(texto);
      });
  }

  function irAPunto(p, etiqueta) {
    var cerca = Infinity;
    D.lugares.forEach(function (l) {
      var d = distanciaM(p, { lat: l.lat, lng: l.lng });
      if (d < cerca) cerca = d;
    });

    if (cerca > 4000) {
      mostrarPanel(
        'Esa dirección queda fuera de la zona',
        'El servicio cubre Puente Alto, La Florida, San José de Maipo y La Pintana.',
        etiqueta,
        'vacio'
      );
      nota('La dirección está fuera de la zona de cobertura.');
      limpiarBusqueda();
      return;
    }

    mapa.setView([p.lat, p.lng], 15);
    analizarPunto(p, etiqueta);
    irAlMapa();
  }

  function limpiarBusqueda() {
    estado.punto = null;
    estado.coincidencias = [];
    estado.etiqueta = '';
    capaPunto.clearLayers();
    pintarCoberturas('todas');
    render();
  }

  function sinConexion(texto) {
    mostrarPanel(
      'No pudimos buscar la dirección',
      'Revisa tu conexión a internet o toca el mapa donde está tu casa.',
      texto,
      'vacio'
    );
    nota('No pudimos conectar con el buscador. Toca el mapa o escribe el nombre del sector.');
    limpiarBusqueda();
  }

  function sinDireccion(texto) {
    mostrarPanel(
      'No encontramos esa dirección',
      'Prueba con la calle y el número, con otro nombre, o toca el mapa donde está tu casa.',
      texto,
      'vacio'
    );
    nota('No encontramos la dirección. Toca el mapa o prueba con otro nombre.');
    limpiarBusqueda();
  }

  input.addEventListener('input', function () {
    clearTimeout(temporizador);
    var texto = input.value.trim();
    if (!texto) { quitarPunto(false); return; }
    if (texto.length < 4) return;
    temporizador = setTimeout(function () { buscarDireccion(texto); }, 900);
  });

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(temporizador);
      buscarDireccion(input.value.trim());
    }
  });

  $('#limpiar').addEventListener('click', function () {
    input.value = '';
    ultima = '';
    quitarPunto(false);
    input.focus();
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

    var placa = patenteLimpia(t.patente);
    var cajaPlaca = $('#detalle-placa');
    if (placa) {
      $('#placa-valor').textContent = patenteVisible(placa);
      cajaPlaca.classList.remove('placa--pendiente');
      $('#copiar-patente').hidden = false;
      $('#placa-nota').textContent = 'Copia la patente y pégala en el MTT o en Fiscalización para revisarla.';
    } else {
      $('#placa-valor').textContent = 'Por confirmar';
      cajaPlaca.classList.add('placa--pendiente');
      $('#copiar-patente').hidden = true;
      $('#placa-nota').textContent = 'Estamos confirmando esta patente.';
    }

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

  $('#copiar-patente').addEventListener('click', function () {
    if (!fichaActual) return;
    var texto = patenteLimpia(fichaActual.patente);
    if (!texto) return;
    var boton = this;
    var listo = function () {
      boton.textContent = '¡Copiada!';
      setTimeout(function () { boton.textContent = 'Copiar patente'; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(listo, function () { window.prompt('Copia la patente:', texto); });
    } else {
      window.prompt('Copia la patente:', texto);
    }
  });

  /* ---------------- render ---------------- */

  function visibles() {
    if (!estado.punto) return equipo.slice();
    return equipo.filter(function (t) { return estado.coincidencias.indexOf(t.id) !== -1; });
  }

  function render() {
    var lista = visibles();
    var ids = {};
    lista.forEach(function (t) { ids[t.id] = true; });

    Array.prototype.forEach.call(document.querySelectorAll('.tarjeta'), function (el) {
      el.hidden = !ids[el.dataset.id];
    });

    var contador = $('#contador');
    if (estado.punto) {
      contador.textContent = lista.length + (lista.length === 1 ? ' alternativa' : ' alternativas');
    } else {
      contador.textContent = lista.length + ' transportistas';
    }

    $('#vacio').hidden = lista.length !== 0;
    $('#limpiar').hidden = !input.value;
  }

  /* ---------------- varios ---------------- */

  $('#btn-todas').addEventListener('click', verTodo);
  $('#quitar-punto').addEventListener('click', function () {
    input.value = '';
    ultima = '';
    quitarPunto(false);
  });
  $('#vacio-ver-todos').addEventListener('click', function () {
    input.value = '';
    ultima = '';
    quitarPunto(false);
  });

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

  render();

  $('#pie-actualizado').textContent = D.actualizado;

  var contacto = D.contacto;
  $('#vacio-contacto').href = 'https://wa.me/' + soloDigitos(contacto.whatsapp) +
    '?text=' + encodeURIComponent('Hola, no encontré mi calle en la página de transporte escolar. ¿Me ayudan a ubicar un furgón?');

  pintarCoberturas('todas');
  mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });

  try {
    if (capaCobertura.getLayers().length === 0) {
      var aviso = $('#error-js');
      aviso.hidden = false;
      aviso.textContent = 'No se pudieron dibujar las zonas de cobertura.';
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
