/* =====================================================================
   Lógica del sitio  ·  mapa de rutas, buscador y fichas
   No hace falta editar este archivo: los datos están en datos/datos.js
   ===================================================================== */
(function () {
  'use strict';

  var D = window.DATOS;
  var $ = function (sel, raiz) { return (raiz || document).querySelector(sel); };

  var lugares = {};
  D.lugares.forEach(function (l) { lugares[l.id] = l; });
  var equipo = D.transportistas.filter(function (t) { return t && t.id; });

  var estado = { q: '', area: null, driver: null };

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
    return equipo.filter(function (t) { return coincide(t) && enArea(t, estado.area); });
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

  /* ---------------- mapa ---------------- */

  var mapa = L.map('mapa', {
    scrollWheelZoom: false,
    zoomControl: true,
    attributionControl: true
  });

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19
  }).addTo(mapa);

  var capaBase = L.layerGroup().addTo(mapa);
  var capaRuta = L.layerGroup().addTo(mapa);

  L.circleMarker([D.colegio.lat, D.colegio.lng], {
    radius: 8, color: '#ffffff', weight: 3, fillColor: '#fbc02d', fillOpacity: 1
  }).addTo(mapa).bindTooltip('Colegio CEC Las Vizcachas', {
    permanent: true, direction: 'right', className: 'etiqueta-mapa', offset: [10, 0]
  });

  var puntosBase = [];
  D.lugares.forEach(function (l) {
    var m = L.circleMarker([l.lat, l.lng], {
      radius: 4.5,
      color: '#0d69b0',
      weight: 1.5,
      opacity: 0.55,
      fillColor: '#0d69b0',
      fillOpacity: 0.18
    }).addTo(capaBase);
    m.bindTooltip(l.nombre, { direction: 'top', className: 'etiqueta-mapa', offset: [0, -6] });
    puntosBase.push(m);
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

  function limpiarRuta() {
    capaRuta.clearLayers();
    estado.driver = null;
    marcarTarjeta(null);
  }

  function dibujarRuta(t) {
    capaRuta.clearLayers();

    var puntos = t.paradas.map(function (id) { return lugares[id]; }).filter(Boolean);

    puntos.forEach(function (l, i) {
      L.circle([l.lat, l.lng], {
        radius: l.radio,
        color: t.color,
        weight: 1.5,
        opacity: 0.55,
        fillColor: t.color,
        fillOpacity: 0.12,
        interactive: false
      }).addTo(capaRuta);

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

    if (puntos.length > 1) {
      L.polyline(puntos.map(function (l) { return [l.lat, l.lng]; }), {
        color: t.color,
        weight: 3,
        opacity: 0.75,
        dashArray: '7 7',
        interactive: false
      }).addTo(capaRuta);
    }
  }

  function verRuta(id) {
    var t = porId(id);
    if (!t) return;

    estado.driver = id;
    dibujarRuta(t);
    marcarTarjeta(id);

    if (t.paradas.length) {
      var b = limitesDe(t.paradas);
      if (b) mapa.fitBounds(b, { padding: [50, 50], maxZoom: 14 });
      nota('Ruta de ' + t.nombre + ': ' + nombresDe(t).length + ' paradas. Toca los números para ver cada una.');
    } else {
      mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });
      nota(t.nombre + ' todavía no tiene la ruta cargada. Escríbele por WhatsApp para consultar.');
    }

    irAlMapa();
  }

  function verTodo() {
    limpiarRuta();
    capaRuta.clearLayers();
    mapa.fitBounds(limitesDe(idsDeArea(null)), { padding: [40, 40] });
    nota('Todas las paradas del servicio. Toca un tío o una tía para ver su ruta.');
  }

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

  function areaNombre(id) {
    for (var i = 0; i < D.areas.length; i++) if (D.areas[i].id === id) return D.areas[i].nombre;
    return '';
  }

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
    limpiarRuta();
    pintarChips();

    if (area) {
      encuadrar(idsDeArea(area), 13);
      nota(areaNombre(area) + ': ' + D.lugares.filter(function (l) { return l.area === area; }).length + ' paradas.');
    } else {
      mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });
      nota('Toca un tío o una tía para ver su ruta.');
    }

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
    if (estado.q) {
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
  $('#btn-centrar').addEventListener('click', function () {
    limpiarRuta();
    mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });
    nota('Toca un tío o una tía para ver su ruta.');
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

  crearChips();
  render();

  $('#pie-actualizado').textContent = D.actualizado;
  var cifraParadas = $('#cifra-paradas');
  if (cifraParadas) cifraParadas.textContent = D.lugares.length;

  var contacto = D.contacto;
  var enlaceContacto = 'https://wa.me/' + soloDigitos(contacto.whatsapp) +
    '?text=' + encodeURIComponent('Hola, no encontré mi calle en la página de transporte escolar. ¿Me ayudan a ubicar un furgón?');
  $('#vacio-contacto').href = enlaceContacto;

  mapa.fitBounds(limitesDe(idsPuenteAlto()), { padding: [40, 40] });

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
