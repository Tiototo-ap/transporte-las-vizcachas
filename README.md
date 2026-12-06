# Transporte escolar · CEC Las Vizcachas

Página web con las rutas de los 12 transportistas escolares del
**Chilean Eagles College, sede Las Vizcachas**, con un **código QR** para que
los apoderados la abran desde el teléfono.

Son archivos estáticos: no necesitan servidor propio, base de datos ni tener
el computador encendido. Se publican gratis en internet.

---

## 1. Qué hay adentro

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Página principal: buscador, mapa y las 12 fichas |
| `qr.html` | Afiche A4 con el QR, listo para imprimir o guardar como PDF |
| `datos/datos.js` | **El único archivo que se edita**: tíos, teléfonos, paradas y áreas |
| `assets/img/tios/` | Fotos de cada transportista con su furgón |
| `assets/css/` | Estilos |
| `assets/js/app.js` | Mapa, buscador y fichas |
| `assets/js/qrcode.js`, `qr.js` | Generador de QR (librería libre MIT) |
| `ver-local.cmd` | Abre el sitio en este computador para revisarlo |

### Qué hace

- **Buscar en el mapa.** El apoderado toca el mapa o escribe una dirección
  ("Av. México 1234", "Casas Viejas"): el sitio la ubica en el mapa y le dice
  **cuántos tíos pasan por ahí**, ordenados por cercanía.
- **Zonas de trabajo.** Cada tío tiene su zona dibujada con su color, como un
  área amplia alrededor de sus paradas. La excepción es el Tío Diego, que
  recorre todo el Cajón del Maipo y se dibuja como un corredor siguiendo la ruta.
- **Ficha con foto, número, teléfono, patente y ruta completa.** La patente se
  puede copiar y tiene enlaces directos al registro del MTT y a Fiscalización.
  Además, WhatsApp directo con mensaje ya escrito y el número visible para llamar.
- **Afiche con QR** para el portón del colegio o el grupo de WhatsApp.

Cubre cuatro comunas: Puente Alto, La Florida, San José de Maipo y La Pintana.

Los transportistas están **numerados del 1 al 12** y el sitio los muestra en
ese orden.

---

## 2. Ver la página en este computador

Doble clic en **`ver-local.cmd`**. Abre el navegador y deja un servidor local
andando mientras la ventana esté abierta (el mapa necesita internet).

También sirve abrir `index.html` con doble clic.

---

## 3. Publicar

### Opción A — GitHub Pages (recomendada)

1. Entrar a <https://github.com> con la cuenta de Gmail.
2. Crear un repositorio **público**, por ejemplo `transporte-las-vizcachas`.
3. En el repositorio: **Add file → Upload files** y arrastrar **el contenido**
   de esta carpeta (`index.html`, `qr.html`, `datos`, `assets`, `.nojekyll`).
4. **Settings → Pages** → *Source*: **Deploy from a branch**, rama **main**,
   carpeta **/(root)** → Save.
5. En 1 o 2 minutos queda en:
   `https://TU-USUARIO.github.io/transporte-las-vizcachas/`

### Opción B — Netlify Drop

1. Entrar a <https://app.netlify.com/drop>.
2. Arrastrar la carpeta completa.
3. Queda publicada al instante en una dirección tipo `https://algo.netlify.app`.
4. Crear cuenta (gratis) para conservarla y poder actualizarla.

> Las dos opciones pueden convivir: GitHub como respaldo y Netlify como
> dirección principal. El sitio es el mismo.

### Dominio propio (opcional)

Se puede comprar algo como `transportecec.cl` (unos $10.000–15.000 al año) y
apuntarlo a Netlify o GitHub Pages. No es necesario para que el QR funcione.

---

## 4. El QR

El QR se genera solo, sin servicios externos:

1. Publicar el sitio.
2. Abrir `https://.../qr.html`.
3. El afiche aparece con el QR de esa misma dirección.
4. **Imprimir o guardar PDF** (A4) o **Descargar QR en PNG** (1600 px).

**Antes de imprimir:** escanear el QR con el teléfono y confirmar que abre la
página.

Si el sitio cambia de dirección, se puede fijar la nueva en `datos/datos.js`:

```js
urlPublica: "https://cec-vizcachas.github.io/transporte-las-vizcachas",
```

Si queda vacío, el QR usa la dirección desde donde se abrió `qr.html`.

---

## 5. Cómo editar los datos

Todo está en `datos/datos.js`, con cualquier editor de texto.

### Agregar o cambiar una parada

Las paradas están en `lugares`:

```js
{ id: "lasnieves", nombre: "Las Nieves", area: "norte",
  lat: -33.57576, lng: -70.56005 },
```

- `id`: nombre corto sin espacios (sirve para referenciarla).
- Para obtener coordenadas: clic derecho en Google Maps sobre el punto →
  "¿Qué hay aquí?" → copiar los dos números (el primero es la latitud).

### Cambiar la ruta de un tío

```js
{
  numero: 2,
  id: "ximena",
  nombre: "Tía Ximena",
  foto: "assets/img/tios/ximena.jpg",
  color: "#0D69B0",
  telefono: "+56 9 7516 5510",
  whatsapp: "56975165510",
  patente: "VFYY13",
  paradas: ["ciudaddeleste", "diegoportales", "mexico", "sancarlos", "plazaviva", "troncallastorres"]
}
```

- `numero`: el orden en que aparece (1 al 12).
- `patente`: 4 letras y 2 números, sin puntos ni espacios (ej. `KHLB39`).
  Si queda vacía, la ficha muestra "Por confirmar".
- `paradas`: en orden, los ids de la lista de `lugares`.
- El **corredor de color** se calcula solo: una franja de 450 m a cada lado
  de la línea que une sus paradas, en el orden de la lista.
- `whatsapp`: número completo sin "+" ni espacios.
- Si no hay teléfono todavía, dejar `telefono: ""` y `whatsapp: ""`: la tarjeta
  muestra "Teléfono por confirmar".
- Si no hay ruta todavía, dejar `paradas: []`.

### Cambiar una foto

Reemplazar el archivo en `assets/img/tios/` manteniendo el nombre
(`ximena.jpg`, `mario.jpg`, etc.). Ideal: vertical, 700 px de ancho, menos de
300 KB.

---

## 6. Privacidad

- La página es **pública**: cualquiera con el enlace ve nombres, fotos y
  teléfonos.
- En las fotos se ven las **patentes** de los furgones. Si prefieren, se pueden
  tapar antes de publicar.
- No se publican datos de niños ni direcciones.

---

## 7. Pendientes

- [ ] Patente del Tío Mario y del Tío Diego.
- [ ] Confirmar "Av. El Cerro" (ruta de la Tía Anita): no lo encontramos en el mapa.
- [ ] Confirmar "La Victoria" en el Cajón del Maipo (coordenada aproximada).
- [ ] Revisar con cada tío que su ruta esté completa.
- [ ] Probar el QR impreso con dos teléfonos.

---

## 8. Créditos técnicos

- Mapa: [Leaflet](https://leafletjs.com) 1.9.4.
- Calles: [OpenStreetMap](https://www.openstreetmap.org/copyright).
- QR: [qrcode.js](https://github.com/davidshimjs/qrcodejs) (MIT).
- Búsqueda de direcciones: [Photon](https://photon.komoot.io) y
  [Nominatim](https://nominatim.org) (OpenStreetMap).
- Tipografía: la del sistema.
