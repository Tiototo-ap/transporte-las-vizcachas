/* =====================================================================
   Utilidades de QR  ·  usa qrcode.js (MIT, Kazuhiko Arase / davidshimjs)
   ===================================================================== */
(function () {
  'use strict';

  function urlActual() {
    var u = window.location.href.split('#')[0].split('?')[0];
    return u.replace(/index\.html$/, '').replace(/qr\.html$/, '');
  }

  var configurada = (window.DATOS && window.DATOS.urlPublica) ? String(window.DATOS.urlPublica).trim() : '';
  var URL_SITIO = configurada || urlActual();

  /* Devuelve un canvas con el QR ya dibujado y su zona de silencio. */
  function crearCanvas(texto, px, margenModulos) {
    var margen = (margenModulos == null) ? 4 : margenModulos;
    var caja = document.createElement('div');
    caja.style.cssText = 'position:fixed;left:-9999px;top:0;';
    document.body.appendChild(caja);

    var qr = new QRCode(caja, {
      text: texto,
      width: px,
      height: px,
      colorDark: '#0f172a',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });

    var mods = (qr._oQRCode && qr._oQRCode.getModuleCount()) || 33;
    var quieta = Math.round((px / mods) * margen);

    var salida = document.createElement('canvas');
    salida.width = px + quieta * 2;
    salida.height = px + quieta * 2;

    var ctx = salida.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, salida.width, salida.height);
    ctx.drawImage(caja.querySelector('canvas'), quieta, quieta);

    caja.remove();
    return salida;
  }

  function dibujar(el, texto, tamano) {
    el.innerHTML = '';
    var lienzo = crearCanvas(texto, 620, 4);
    lienzo.style.width = tamano + 'px';
    lienzo.style.height = 'auto';
    el.appendChild(lienzo);
    el.style.padding = '0';
    return lienzo;
  }

  function descargar(texto, px, nombre) {
    var lienzo = crearCanvas(texto, px || 1600, 4);
    lienzo.toBlob(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.download = nombre || 'qr-transporte-escolar.png';
      a.href = url;
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    }, 'image/png');
  }

  window.QR = { dibujar: dibujar, descargar: descargar, crearCanvas: crearCanvas, url: URL_SITIO };
})();
