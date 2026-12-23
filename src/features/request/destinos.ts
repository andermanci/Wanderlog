// Destinos con coordenadas para el globo. Lista propia para no gastar Google en
// una página pública. Si alguien escribe otro sitio se acepta tal cual, y el
// globo sigue girando: no se inventa dónde está.
export interface Destino { nombre: string; pais: string; lat: number; lng: number }

const CRUDO = `
Japón||36.2|138.3;Tokio|Japón|35.68|139.69;Kioto|Japón|35.01|135.77;Osaka|Japón|34.69|135.5;Seúl|Corea del Sur|37.57|126.98
China||35|103;Pekín|China|39.9|116.4;Shanghái|China|31.23|121.47;Hong Kong|China|22.32|114.17;Taipéi|Taiwán|25.03|121.57
Tailandia||15|101;Bangkok|Tailandia|13.76|100.5;Phuket|Tailandia|7.88|98.39;Chiang Mai|Tailandia|18.79|98.98;Vietnam||16|107.8
Hanói|Vietnam|21.03|105.85;Ho Chi Minh|Vietnam|10.82|106.63;Camboya||12.6|105;Siem Riep|Camboya|13.36|103.86;Laos||18|103.8
Bali|Indonesia|-8.41|115.19;Indonesia||-2.5|118;Lombok|Indonesia|-8.65|116.32;Yakarta|Indonesia|-6.2|106.85;Singapur|Singapur|1.35|103.82
Malasia||4.2|102;Kuala Lumpur|Malasia|3.14|101.69;Filipinas||12.9|121.8;Palawan|Filipinas|9.84|118.74;Sri Lanka||7.87|80.77
India||22|79;Delhi|India|28.61|77.21;Jaipur|India|26.91|75.79;Goa|India|15.3|74.12;Nepal||28.39|84.12
Katmandú|Nepal|27.72|85.32;Bután||27.51|90.43;Maldivas||3.2|73.22;Uzbekistán||41.4|64.6;Samarcanda|Uzbekistán|39.65|66.96
Dubái|Emiratos Árabes Unidos|25.2|55.27;Abu Dabi|Emiratos Árabes Unidos|24.45|54.38;Omán||21|57;Jordania||31.2|36.5;Petra|Jordania|30.33|35.44
Turquía||39|35;Estambul|Turquía|41.01|28.98;Capadocia|Turquía|38.64|34.83;Egipto||26.8|30.8;El Cairo|Egipto|30.04|31.24
Luxor|Egipto|25.69|32.64;Marruecos||31.8|-7.1;Marrakech|Marruecos|31.63|-7.99;Fez|Marruecos|34.03|-5;Túnez||34|9.5
Kenia||0.2|37.9;Tanzania||-6.4|34.9;Zanzíbar|Tanzania|-6.16|39.2;Sudáfrica||-30.6|22.9;Ciudad del Cabo|Sudáfrica|-33.92|18.42
Namibia||-22.6|17.1;Botsuana||-22.3|24.7;Madagascar||-18.8|46.9;Mauricio||-20.35|57.55;Seychelles||-4.68|55.49
Cabo Verde||15.1|-23.6;Senegal||14.5|-14.5;Uganda||1.4|32.3;Australia||-25.3|133.8;Sídney|Australia|-33.87|151.21
Melbourne|Australia|-37.81|144.96;Nueva Zelanda||-41.5|172.8;Auckland|Nueva Zelanda|-36.85|174.76;Polinesia Francesa||-17.68|-149.4;Fiyi||-17.7|178
Estados Unidos||39.8|-98.6;Nueva York|Estados Unidos|40.71|-74.01;San Francisco|Estados Unidos|37.77|-122.42;Los Ángeles|Estados Unidos|34.05|-118.24;Las Vegas|Estados Unidos|36.17|-115.14
Miami|Estados Unidos|25.76|-80.19;Orlando|Estados Unidos|28.54|-81.38;Chicago|Estados Unidos|41.88|-87.63;Boston|Estados Unidos|42.36|-71.06;Washington|Estados Unidos|38.91|-77.04
Nueva Orleans|Estados Unidos|29.95|-90.07;Hawái|Estados Unidos|20.8|-156.3;Alaska|Estados Unidos|64.2|-150;Canadá||56|-106;Toronto|Canadá|43.65|-79.38
Montreal|Canadá|45.5|-73.57;Vancouver|Canadá|49.28|-123.12;México||23.6|-102.5;Ciudad de México|México|19.43|-99.13;Riviera Maya|México|20.63|-87.07
Oaxaca|México|17.07|-96.73;Guatemala||15.8|-90.2;Costa Rica||9.75|-83.75;Panamá||8.5|-80;Cuba||21.5|-79
La Habana|Cuba|23.11|-82.37;República Dominicana||18.7|-70.2;Punta Cana|República Dominicana|18.58|-68.4;Puerto Rico||18.2|-66.5;Jamaica||18.1|-77.3
Colombia||4.6|-74.1;Cartagena de Indias|Colombia|10.39|-75.51;Medellín|Colombia|6.24|-75.58;Ecuador||-1.8|-78.2;Islas Galápagos|Ecuador|-0.75|-90.4
Perú||-9.2|-75;Cuzco|Perú|-13.53|-71.97;Machu Picchu|Perú|-13.16|-72.55;Lima|Perú|-12.05|-77.04;Bolivia||-16.3|-63.6
Brasil||-14.2|-51.9;Río de Janeiro|Brasil|-22.91|-43.17;Chile||-33.4|-70.7;Santiago de Chile|Chile|-33.45|-70.67;Atacama|Chile|-22.91|-68.2
Isla de Pascua|Chile|-27.12|-109.35;Argentina||-38.4|-63.6;Buenos Aires|Argentina|-34.6|-58.38;Patagonia|Argentina|-50.34|-72.26;Ushuaia|Argentina|-54.8|-68.3
Iguazú|Argentina|-25.6|-54.57;Uruguay||-32.5|-55.8;Islandia||64.96|-19;Reikiavik|Islandia|64.15|-21.94;Noruega||61.5|9
Oslo|Noruega|59.91|10.75;Fiordos noruegos|Noruega|61.1|6.8;Islas Lofoten|Noruega|68.2|14;Suecia||60.1|16;Estocolmo|Suecia|59.33|18.07
Finlandia||62.5|26;Laponia|Finlandia|66.5|25.73;Helsinki|Finlandia|60.17|24.94;Dinamarca||56|9.5;Copenhague|Dinamarca|55.68|12.57
Irlanda||53.3|-8;Dublín|Irlanda|53.35|-6.26;Reino Unido||54|-2;Londres|Reino Unido|51.51|-0.13;Edimburgo|Reino Unido|55.95|-3.19
Escocia|Reino Unido|56.8|-4.2;Francia||46.6|2.4;París|Francia|48.86|2.35;Niza|Francia|43.7|7.27;Burdeos|Francia|44.84|-0.58
Provenza|Francia|43.9|5.2;Bretaña|Francia|48.2|-2.9;Alsacia|Francia|48.3|7.4;Países Bajos||52.2|5.3;Ámsterdam|Países Bajos|52.37|4.9
Bélgica||50.6|4.6;Bruselas|Bélgica|50.85|4.35;Brujas|Bélgica|51.21|3.22;Alemania||51.2|10.4;Berlín|Alemania|52.52|13.4
Múnich|Alemania|48.14|11.58;Selva Negra|Alemania|48.2|8.2;Suiza||46.8|8.2;Zúrich|Suiza|47.38|8.54;Austria||47.6|14.1
Viena|Austria|48.21|16.37;Salzburgo|Austria|47.81|13.04;Praga|República Checa|50.08|14.44;Budapest|Hungría|47.5|19.04;Polonia||52|19.4
Cracovia|Polonia|50.06|19.94;Varsovia|Polonia|52.23|21.01;Eslovenia||46.1|14.8;Croacia||45.1|15.5;Dubrovnik|Croacia|42.65|18.09
Split|Croacia|43.51|16.44;Montenegro||42.7|19.4;Albania||41.1|20.1;Grecia||39|22;Atenas|Grecia|37.98|23.73
Santorini|Grecia|36.39|25.46;Creta|Grecia|35.24|24.81;Chipre||35.1|33.2;Malta||35.94|14.38;Rumanía||45.9|25
Italia||42.8|12.8;Roma|Italia|41.9|12.5;Florencia|Italia|43.77|11.26;Venecia|Italia|45.44|12.32;Milán|Italia|45.46|9.19
Nápoles|Italia|40.85|14.27;Costa Amalfitana|Italia|40.63|14.6;Sicilia|Italia|37.6|14;Cerdeña|Italia|40.1|9;Dolomitas|Italia|46.41|11.84
Toscana|Italia|43.4|11.1;Portugal||39.6|-8;Lisboa|Portugal|38.72|-9.14;Oporto|Portugal|41.16|-8.63;Algarve|Portugal|37.1|-8.2
Madeira|Portugal|32.76|-16.96;Azores|Portugal|37.74|-25.66;España||40.2|-3.7;Madrid|España|40.42|-3.7;Barcelona|España|41.39|2.17
Bilbao|España|43.26|-2.93;San Sebastián|España|43.32|-1.98;Vitoria|España|42.85|-2.67;Pamplona|España|42.81|-1.65;Santander|España|43.46|-3.81
Asturias|España|43.36|-5.85;Santiago de Compostela|España|42.88|-8.54;A Coruña|España|43.37|-8.4;Zaragoza|España|41.65|-0.88;Valladolid|España|41.65|-4.72
Valencia|España|39.47|-0.38;Alicante|España|38.35|-0.48;Murcia|España|37.99|-1.13;Sevilla|España|37.39|-5.98;Granada|España|37.18|-3.6
Córdoba|España|37.89|-4.78;Málaga|España|36.72|-4.42;Cádiz|España|36.53|-6.29;Mallorca|España|39.6|2.9;Menorca|España|39.95|4.1
Ibiza|España|38.98|1.43;Tenerife|España|28.29|-16.63;Gran Canaria|España|27.96|-15.6;Lanzarote|España|29.05|-13.6`

export const DESTINOS: Destino[] = CRUDO.trim().split(/[;\n]/).map(l => {
  const [nombre, pais, lat, lng] = l.split('|')
  return { nombre, pais, lat: Number(lat), lng: Number(lng) }
})

export const POPULARES = ['Japón', 'Islandia', 'Nueva York', 'Bali', 'Roma', 'Londres', 'Marrakech', 'Costa Rica']

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** El destino que se llama exactamente así (sin mirar tildes ni mayúsculas). */
export function destinoPorNombre(nombre: string): Destino | null {
  const n = norm(nombre)
  return n ? DESTINOS.find(d => norm(d.nombre) === n) ?? null : null
}

export function buscarDestinos(texto: string, max = 6): Destino[] {
  const n = norm(texto)
  if (!n) return []
  const puntos = (d: Destino) => {
    const a = norm(d.nombre)
    if (a === n) return 0
    if (a.startsWith(n)) return 1
    if (a.split(' ').some(p => p.startsWith(n))) return 2
    if (norm(d.pais).startsWith(n)) return 3
    return n.length > 2 && a.includes(n) ? 4 : 9
  }
  return DESTINOS.map(d => ({ d, p: puntos(d) })).filter(x => x.p < 9)
    // A igualdad, primero los que más se piden y luego el nombre más corto.
    .sort((x, y) => x.p - y.p || Number(POPULARES.includes(y.d.nombre)) - Number(POPULARES.includes(x.d.nombre)) || x.d.nombre.length - y.d.nombre.length)
    .slice(0, max).map(x => x.d)
}
