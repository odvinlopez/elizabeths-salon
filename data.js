// Servicios del salón, en orden. Las portadas están en assets/covers/<icon>.jpg
export const SERVICES = [
 {
  "cat": "Cabello",
  "icon": "caballero",
  "name": "Corte de caballero",
  "desc": "Cortes clásicos y modernos, degradados y perfilado."
 },
 {
  "cat": "Cabello",
  "icon": "dama",
  "name": "Corte de dama",
  "desc": "Cortes en capas, rectos o de tendencia, a la medida de tu estilo.",
  "photo": "dama"
 },
 {
  "cat": "Cabello",
  "icon": "color",
  "name": "Color",
  "desc": "Tintes, mechas, rayitos y retoque de raíz."
 },
 {
  "cat": "Cabello",
  "icon": "base",
  "name": "Base",
  "desc": "Base permanente para lograr ondas y volumen que duran."
 },
 {
  "cat": "Cabello",
  "icon": "secado",
  "name": "Secado de cabello",
  "desc": "Secado y alisado con blower para un acabado pulido."
 },
 {
  "cat": "Peinados y estilos",
  "icon": "quince",
  "name": "Peinados para 15 años",
  "desc": "Peinados de quinceañera: recogidos, semirecogidos y sueltos.",
  "photo": "quince"
 },
 {
  "cat": "Peinados y estilos",
  "icon": "trenzas",
  "name": "Trenzas",
  "desc": "Trenzas de todo estilo, para el día a día o para eventos.",
  "photo": "trenzas"
 },
 {
  "cat": "Peinados y estilos",
  "icon": "colochos",
  "name": "Colochos",
  "desc": "Cuidado y definición de colochos y rizos.",
  "photo": "colochos"
 },
 {
  "cat": "Belleza",
  "icon": "unas",
  "name": "Uñas",
  "desc": "Uñas acrílicas, diseños decorados, manicura y pedicura.",
  "photo": "unas"
 },
 {
  "cat": "Belleza",
  "icon": "pestanas",
  "name": "Pestañas",
  "desc": "Extensiones y realce de pestañas para una mirada definida."
 },
 {
  "cat": "Belleza",
  "icon": "cejas",
  "name": "Cejas",
  "desc": "Diseño y depilación de cejas según la forma de tu rostro."
 }
];

export const WHATSAPP = "12405013540";
export const WHATSAPP_TEXT = "+1 (240) 501-3540";
export const TIKTOK = "samantamg483";

// Dirección del local
export const ADDRESS_TEXT = "4826 Annapolis Rd, Bladensburg, MD 20710";
export const MAPS_URL = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(ADDRESS_TEXT);

// Fotos extra de la galería (además de las de cada servicio)
export const EXTRA_PHOTOS = [
 { "src": "assets/fotos/cumple.jpg", "caption": "Peinado recogido", "alt": "Peinado recogido con rizos sueltos, visto de perfil", "pos": "62% 30%" }
];
