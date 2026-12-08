/* =====================================================================
   DATOS DEL SITIO  ·  Transporte escolar CEC Las Vizcachas
   ---------------------------------------------------------------------
   Este es el ÚNICO archivo que hay que editar para actualizar nombres,
   teléfonos o rutas. El mapa, las tarjetas y el QR se arman solos desde
   aquí.

   Reglas simples:
   - Los textos van entre "comillas dobles".
   - Cada línea de datos termina con una coma, salvo la última.
   - Las coordenadas son [latitud, longitud] con punto decimal.
   - "paradas" es la lista ordenada de lugares que recorre cada tío.
     Los ids tienen que existir en la lista "lugares".
   ===================================================================== */

window.DATOS = {

  demo: false,

  actualizado: "diciembre 2026",

  /* Dirección pública del sitio, sin "/" al final.
     Si queda vacía, el QR usa la dirección desde donde se abrió la página. */
  urlPublica: "",

  colegio: {
    nombre: "Chilean Eagles College",
    sede: "Las Vizcachas",
    direccion: "Los Castaños, Las Vizcachas, Puente Alto",
    lat: -33.59696,
    lng: -70.52240
  },

  /* Contacto general para apoderados que no encuentran su sector. */
  contacto: {
    nombre: "Tía Ximena",
    rol: "Coordinación de transportistas",
    whatsapp: "56975165510",
    telefono: "+56 9 7516 5510"
  },

  /* ------------------------------------------------------------------
     AGRUPACIONES  ·  para los botones de filtro
     ------------------------------------------------------------------ */
  areas: [
    { id: "norte", nombre: "Norte" },
    { id: "norponiente", nombre: "Norponiente" },
    { id: "centro", nombre: "Centro" },
    { id: "oriente", nombre: "Oriente" },
    { id: "cajon", nombre: "Cajón del Maipo" }
  ],

  /* ------------------------------------------------------------------
     LUGARES  ·  paradas y sectores reales sobre el mapa
     ------------------------------------------------------------------ */
  lugares: [
    /* --- Norte --- */
    { id: "sanjosedelaestrella", nombre: "San José de la Estrella", area: "norte", lat: -33.55382, lng: -70.58656 },
    { id: "diegoportales", nombre: "Diego Portales", area: "norte", lat: -33.55871, lng: -70.55384 },
    { id: "ciudaddeleste", nombre: "Ciudad del Este", area: "norte", lat: -33.56416, lng: -70.54883 },
    { id: "lostoros", nombre: "Los Toros", area: "norte", lat: -33.56700, lng: -70.56600 },
    { id: "lasnieves", nombre: "Las Nieves", area: "norte", lat: -33.57576, lng: -70.56005 },
    { id: "elpenon", nombre: "El Peñón / Pie Andino", area: "norte", lat: -33.57533, lng: -70.53502 },
    { id: "ramonvenegas", nombre: "Ramón Venegas", area: "norte", lat: -33.58350, lng: -70.55550 },
    { id: "parquesanfrancisco", nombre: "Parque San Francisco", area: "norte", lat: -33.58518, lng: -70.56755 },
    { id: "troncalsanfrancisco", nombre: "Troncal San Francisco", area: "norte", lat: -33.58337, lng: -70.56634 },
    { id: "mexico", nombre: "Av. México", area: "norte", lat: -33.58500, lng: -70.56200 },
    { id: "haciendaelpenon", nombre: "Hacienda El Peñón", area: "norte", lat: -33.58792, lng: -70.50960 },
    { id: "pasoalto", nombre: "Paso Alto", area: "norte", lat: -33.58924, lng: -70.53761 },
    { id: "plazaviva", nombre: "Plaza Viva", area: "norte", lat: -33.59259, lng: -70.55017 },
    { id: "haciendaconquistadores", nombre: "Hacienda Los Conquistadores", area: "norte", lat: -33.59734, lng: -70.54897 },
    { id: "troncallastorres", nombre: "Troncal Las Torres", area: "norte", lat: -33.59329, lng: -70.53944 },

    { id: "oviedo", nombre: "Cardenal Oviedo", area: "norte", lat: -33.59759, lng: -70.55073 },
    { id: "mexicopalomo", nombre: "Av. México con Maestro Palomo", area: "norte", lat: -33.58250, lng: -70.56920 },
    { id: "tobalaba", nombre: "Troncal Las Torres con Tobalaba", area: "norte", lat: -33.59300, lng: -70.55550 },
    /* --- Norponiente --- */
    { id: "primavera", nombre: "La Primavera", area: "norponiente", lat: -33.59288, lng: -70.59065 },
    { id: "ciudaddelsol", nombre: "Ciudad del Sol", area: "norponiente", lat: -33.59600, lng: -70.58954 },

    /* --- Centro --- */
    { id: "parquesancarlos", nombre: "Parque San Carlos", area: "centro", lat: -33.59600, lng: -70.58300 },
    { id: "sancarlos", nombre: "San Carlos", area: "centro", lat: -33.59855, lng: -70.58163 },
    { id: "centro", nombre: "Centro de Puente Alto", area: "centro", lat: -33.60952, lng: -70.57584 },
    { id: "germanebbinghaus", nombre: "Germán Ebbinghaus", area: "centro", lat: -33.61628, lng: -70.56800 },

    /* --- Oriente --- */
    { id: "losnaranjos", nombre: "Los Naranjos", area: "oriente", lat: -33.60733, lng: -70.51615 },
    { id: "jardinesdevizcachas", nombre: "Jardines de Vizcachas", area: "oriente", lat: -33.60019, lng: -70.51870 },
    { id: "lasvizcachas", nombre: "Las Vizcachas", area: "oriente", lat: -33.59700, lng: -70.52300 },
    { id: "casasviejas", nombre: "Casas Viejas", area: "oriente", lat: -33.60822, lng: -70.53220 },
    { id: "brisasdelmaipo", nombre: "Brisas del Maipo", area: "oriente", lat: -33.60571, lng: -70.54111 },
    { id: "lomasdelmaipo", nombre: "Lomas del Maipo", area: "oriente", lat: -33.60632, lng: -70.53907 },
    { id: "lomasdeeyzaguirre", nombre: "Lomas de Eyzaguirre", area: "oriente", lat: -33.61264, lng: -70.54075 },

    /* --- Cajón del Maipo --- */
    { id: "laobra", nombre: "La Obra", area: "cajon", lat: -33.59150, lng: -70.48476 },
    { id: "lasvertientes", nombre: "Las Vertientes", area: "cajon", lat: -33.58814, lng: -70.46268 },
    { id: "elcanelo", nombre: "El Canelo", area: "cajon", lat: -33.57795, lng: -70.45366 },
    { id: "elmanzano", nombre: "El Manzano", area: "cajon", lat: -33.58426, lng: -70.39608 },
    { id: "lavictoria", nombre: "La Victoria", area: "cajon", lat: -33.63200, lng: -70.37000 },
    { id: "sjmaipo", nombre: "San José de Maipo", area: "cajon", lat: -33.64040, lng: -70.35278 },
    { id: "guayacan", nombre: "Guayacán", area: "cajon", lat: -33.61841, lng: -70.34846 },
    { id: "lagunillas", nombre: "Camino Lagunillas", area: "cajon", lat: -33.62924, lng: -70.31134 }
  ],

  /* ------------------------------------------------------------------
     TRANSPORTISTAS
     Si todavía no hay teléfono, dejar telefono y whatsapp vacíos: la
     tarjeta muestra "contacto por confirmar".
     ------------------------------------------------------------------ */
  transportistas: [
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
    },
    {
      numero: 1,
      id: "francisco",
      nombre: "Tío Francisco",
      foto: "assets/img/tios/francisco.jpg",
      color: "#E8A400",
      telefono: "+56 9 7671 0899",
      whatsapp: "56976710899",
      patente: "KHLB39",
      paradas: ["lasvertientes", "laobra", "haciendaelpenon"]
    },
    {
      numero: 12,
      id: "mario",
      nombre: "Tío Mario",
      foto: "assets/img/tios/mario.jpg",
      color: "#E23D47",
      telefono: "+56 9 5220 4174",
      whatsapp: "56952204174",
      patente: "HJJX12",
      paradas: ["germanebbinghaus", "lomasdeeyzaguirre", "brisasdelmaipo", "casasviejas", "losnaranjos"]
    },
    {
      numero: 9,
      id: "carito",
      nombre: "Tía Carito",
      foto: "assets/img/tios/carito.jpg",
      color: "#C2185B",
      telefono: "+56 9 5728 3133",
      whatsapp: "56957283133",
      patente: "GXJW51",
      paradas: ["sanjosedelaestrella", "mexico", "lostoros", "troncallastorres"]
    },
    {
      numero: 10,
      id: "diego",
      nombre: "Tío Diego",
      foto: "assets/img/tios/diego.jpg",
      color: "#6A4FA3",
      zona: "corredor",
      telefono: "+56 9 7137 4894",
      whatsapp: "56971374894",
      patente: "KWHW10",
      paradas: ["sjmaipo", "lagunillas", "lavictoria", "guayacan", "elmanzano", "elcanelo", "lasvertientes", "laobra", "lasvizcachas"]
    },
    {
      numero: 7,
      id: "cata",
      nombre: "Tía Cata",
      foto: "assets/img/tios/cata.jpg",
      color: "#E06A2B",
      telefono: "+56 9 8792 7682",
      whatsapp: "56987927682",
      patente: "CJKK32",
      paradas: ["parquesancarlos", "mexico", "lostoros", "elpenon", "lasnieves", "plazaviva", "pasoalto"]
    },
    {
      numero: 11,
      id: "carlos",
      nombre: "Tío Carlos",
      foto: "assets/img/tios/carlos.jpg",
      color: "#2E9E5B",
      telefono: "+56 9 5023 3361",
      whatsapp: "56950233361",
      patente: "LWFS52",
      paradas: ["primavera", "brisasdelmaipo", "lomasdelmaipo", "casasviejas", "jardinesdevizcachas"]
    },
    {
      numero: 4,
      id: "mariela",
      nombre: "Tía Mariela",
      foto: "assets/img/tios/mariela.jpg",
      color: "#17879B",
      telefono: "+56 9 5666 2827",
      whatsapp: "56956662827",
      patente: "LFKB43",
      paradas: ["ciudaddelsol", "lasnieves", "sancarlos", "parquesanfrancisco", "plazaviva", "troncalsanfrancisco", "troncallastorres"]
    },
    {
      numero: 6,
      id: "roberto",
      nombre: "Tío Roberto",
      foto: "assets/img/tios/roberto.jpg",
      color: "#4C63B6",
      telefono: "+56 9 8809 5659",
      whatsapp: "56988095659",
      patente: "HBPB33",
      paradas: ["ciudaddelsol", "elpenon", "ramonvenegas", "plazaviva", "troncallastorres", "haciendaelpenon"]
    },
    {
      numero: 8,
      id: "anita",
      nombre: "Tía Anita",
      foto: "assets/img/tios/anita.jpg",
      color: "#8D6E63",
      telefono: "+56 9 8614 3500",
      whatsapp: "56986143500",
      patente: "KZTV78",
      paradas: ["brisasdelmaipo", "lomasdeeyzaguirre", "troncallastorres", "oviedo", "casasviejas", "sancarlos"]
    },
    {
      numero: 3,
      id: "nilsa",
      nombre: "Tía Nilsa",
      foto: "assets/img/tios/nilsa.jpg",
      color: "#00897B",
      telefono: "+56 9 3541 4708",
      whatsapp: "56935414708",
      patente: "CYRY44",
      paradas: ["plazaviva", "troncalsanfrancisco", "haciendaconquistadores", "elpenon", "mexicopalomo", "tobalaba"]
    },
    {
      numero: 5,
      id: "paola",
      nombre: "Tía Paola",
      foto: "assets/img/tios/paola.jpg",
      color: "#546E7A",
      telefono: "+56 9 6237 4832",
      whatsapp: "56962374832",
      patente: "FFWP32",
      paradas: ["brisasdelmaipo", "lomasdeeyzaguirre", "pasoalto", "sancarlos", "plazaviva", "troncalsanfrancisco", "haciendaconquistadores", "jardinesdevizcachas"]
    }
  ]
};
