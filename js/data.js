// Datos del equipo. Edita este archivo para agregar jugadores y juegos,
// y luego sube (commit + push) los cambios a GitHub.
//
// Formato de entradas pitcheadas (IP): notación de béisbol/softbol,
// donde ".1" = 1 out y ".2" = 2 outs (ej. 4.2 = 4 entradas y 2 outs).

export const TEAM = {
  name: "Caimanes de Villas",
  season: "2026",
  league: "Liga Valle Alto",
  seasonsInLeague: 5, // temporadas jugando en esta liga
  seasonsTotal: 9, // temporadas del equipo en total
  gamesInSeason: 10, // juegos de temporada regular, sin contar playoffs
  leaguePosition: null, // lugar actual en la tabla de posiciones (null = aún no lo tienes)
  leagueTeams: 17, // total de equipos en la liga
};

// Historial de temporadas del equipo, una entrada por temporada (índice 0 =
// temporada 1, hasta SEASONS.length = TEAM.seasonsTotal). El equipo ha
// jugado en 3 ligas distintas a lo largo de su historia. Se usa para
// mostrar el debut de cada jugador en su perfil — ver PLAYERS[].seasons
// abajo (ej. "Debut: 2023 - 2da Temporada - Liga Gaspasa").
export const SEASONS = [
  { year: 2023, league: "Liga Gaspasa" }, // 1
  { year: 2023, league: "Liga Gaspasa" }, // 2
  { year: 2024, league: "Liga RCV" }, // 3
  { year: 2024, league: "Liga RCV" }, // 4
  { year: 2025, league: "Liga Valle Alto" }, // 5
  { year: 2025, league: "Liga Valle Alto" }, // 6
  { year: 2026, league: "Liga Valle Alto" }, // 7
  { year: 2026, league: "Liga Valle Alto" }, // 8
  { year: 2026, league: "Liga Valle Alto" }, // 9 (actual)
];

// La temporada actual — por convención, siempre SEASONS.length ===
// TEAM.seasonsTotal (ver arriba), así que no hace falta un contador aparte.
// Todo lo que es "de esta temporada" (Resumen, Bateo, Pitcheo, Fildeo,
// medallas, PLAYOFFS...) filtra por esto — ver currentSeasonGames() en
// js/stats.js y el campo `season` de cada juego en GAMES, abajo.
export const CURRENT_SEASON = TEAM.seasonsTotal;

// Roster del equipo.
// number: número de camiseta (null si aún no lo sabes)
// position: posición principal — vacío si aún no la sabes. Códigos válidos:
//   P, C, 1B, 2B, 3B, SS, LF, CF, RF, DH, UTIL,
//   JC (Jugador de Cortesía — solo batea, nunca entra al campo),
//   JD (Jugador Designado — batea, eventualmente puede entrar al campo;
//       normalmente batea en lugar del pitcher).
// Si juega más de una posición, sepáralas con "/" (máximo 3), ej. "2B/SS".
// photo: opcional, ruta o URL a una foto del jugador (ej. "img/players/p1.jpg").
// Si no la tienes, simplemente omite el campo y se muestra un avatar con
// sus iniciales en su lugar.
// walkup: opcional, la canción de entrada (walk-up song) — la que suena
// cuando el jugador va al bat. Se ve en su perfil. Formato:
//   walkup: { title: "Enter Sandman", artist: "Metallica", url: "https://..." }
// `url` es opcional (Spotify, YouTube, Apple Music o lo que sea); si la pones,
// el título se vuelve un link con el icono de esa plataforma. Si no tienes la
// canción de alguien, omite el campo completo y no se muestra nada.
// seasons: opcional, lista de números de temporada (1-8, ver SEASONS
// arriba) en las que el jugador SÍ estuvo en el equipo — no hace falta que
// sean consecutivas, un jugador puede haberse ausentado una o varias
// temporadas y haber regresado después. El debut que se muestra en su
// perfil ("Debut: 2023 - 2da Temporada - Liga Gaspasa") es la más chica de
// la lista. Se genera fácil desde admin.html → "Temporadas por jugador"
// (checkboxes, sin editar esto a mano). Si no lo sabes, omite el campo y no
// se muestra nada (igual que photo/walkup).
export const PLAYERS = [
  { id: "p1", number: 23, name: "Axel Medina", position: "CF/LF/SS", walkup: { title: "Best Song Ever", artist: "One Direction", url: "https://open.spotify.com/track/5T7ZFtCcOgkpjxcuaeZbw0" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p2", number: 7, name: "Carlos Baez", position: "RF/2B/3B", walkup: { title: "Sorry", artist: "Justin Bieber", url: "https://open.spotify.com/track/09CtPGIpYB4BrO8qb1RGsF" }, seasons: [6, 7, 8] },
  { id: "p3", number: 21, name: "Omar Ramirez", position: "2B/CF/RF", walkup: { title: "What Do You Mean?", artist: "Justin Bieber", url: "https://open.spotify.com/track/4B0JvthVoAAuygILe3n4Bs" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p4", number: 33, name: "Carlos Borboa", position: "RF/CF/LF", walkup: { title: "Love Yourself", artist: "Justin Bieber", url: "https://open.spotify.com/track/50kpGaPAhYJ3sGmk6vplg0" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p5", number: 44, name: "Christopher Felix", position: "2B/CF/SS", walkup: { title: "Baby", artist: "Justin Bieber", url: "https://open.spotify.com/track/6epn3r7S14KUqlReYr77hA" }, seasons: [7, 8, 9] },
  { id: "p6", number: 93, name: "Edwyn Pompa", position: "C/LF/CF", walkup: { title: "Boyfriend", artist: "Justin Bieber", url: "https://open.spotify.com/track/3UGIZ8qcrMTwzLbx6Kttqt" }, seasons: [2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p7", number: 55, name: "Francois Cardenas", position: "RF/CF/2B", walkup: { title: "Taste", artist: "Sabrina Carpenter", url: "https://open.spotify.com/track/5G2f63n7IPVPPjfNIGih7Q" }, seasons: [6, 7, 8, 9] },
  { id: "p8", number: 66, name: "Jorge Zazueta", position: "C/3B/1B", walkup: { title: "Steal My Girl", artist: "One Direction", url: "https://open.spotify.com/track/2Bs4jQEGMycglOfWPBqrVG" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p9", number: 17, name: "Carlos Sepulveda", position: "2B/RF/C", walkup: { title: "...Ready For It?", artist: "Taylor Swift", url: "https://open.spotify.com/track/2yLa0QULdQr0qAIvVwN6B5" }, seasons: [7, 8] },
  { id: "p10", number: 4, name: "Enrique Muñoz", position: "LF/CF/3B", walkup: { title: "Off the Wall", artist: "Michael Jackson", url: "https://open.spotify.com/intl-es/track/3zYpRGnnoegSpt3SguSo3W?si=9a3e37cd4c474aaa" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p11", number: 28, name: "Luis Lugo Bastidas", position: "RF/CF/2B", walkup: { title: "bad idea right?", artist: "Olivia Rodrigo", url: "https://open.spotify.com/track/3IX0yuEVvDbnqUwMBB3ouC" }, seasons: [7, 8, 9] },
  { id: "p12", number: 16, name: "Luis Fernando Lugo", position: "1B/2B/3B", walkup: { title: "Blank Space", artist: "Taylor Swift", url: "https://open.spotify.com/track/1u8c2t2Cy7UBoG4ArRcF5g" }, seasons: [3, 4, 5, 6, 7, 8, 9] },
  { id: "p13", number: 29, name: "Luis Pompa", position: "RF/2B/C", walkup: { title: "Bad Blood", artist: "Taylor Swift", url: "https://open.spotify.com/track/0TvQLMecTE8utzoNmvXRbK" }, seasons: [2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p14", number: 10, name: "Ricardo Santoyo", position: "P", walkup: { title: "Feather", artist: "Sabrina Carpenter", url: "https://open.spotify.com/track/2Zo1PcszsT9WQ0ANntJbID" }, seasons: [1, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p15", number: 24, name: "Ricardo Hernández", position: "3B/LF/CF", walkup: { title: "Goteo", artist: "Duki", url: "https://open.spotify.com/intl-es/track/1EoEU4HY57qaITp06TkC6B" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p16", number: 8, name: "Ruben Perez", position: "P", walkup: { title: "Story of My Life", artist: "One Direction", url: "https://open.spotify.com/track/4nVBt6MZDDP6tRVdQTgxJg" }, seasons: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { id: "p17", number: 99, name: "Teddy Sainz", position: "RF/2B/3B", walkup: { title: "brutal", artist: "Olivia Rodrigo", url: "https://open.spotify.com/track/6SRsiMl7w1USE4mFqrOhHC" }, seasons: [1, 8] },
  { id: "p18", number: 26, name: "Javier Urquiza", position: "SS/LF/RF", walkup: { title: "Look What You Made Me Do", artist: "Taylor Swift", url: "https://open.spotify.com/track/1P17dC1amhFzptugyAO7Il" }, seasons: [2, 3, 4, 5, 6, 8, 9] },
  { id: "p19", number: 2, name: "Xico Espinoza", position: "C/3B/SS", walkup: { title: "good 4 u", artist: "Olivia Rodrigo", url: "https://open.spotify.com/track/4ZtFanR9U6ndgddUvNcjcG" }, seasons: [1, 8] },
  { id: "p20", number: 0, name: "Andres Aceves", position: "CF/2B/SS", walkup: { title: "Shake It Off", artist: "Taylor Swift", url: "https://open.spotify.com/track/0cqRj7pUJDkTCEsJkx8snD" }, seasons: [8] },
  { id: "p21", number: "00", name: "Alberto Solis", position: "RF", walkup: { title: "vampire", artist: "Olivia Rodrigo", url: "https://open.spotify.com/track/1kuGVB7EU95pJObxwvfwKS" }, seasons: [7, 9] },
  { id: "p22", number: "00", name: "Giovanni Celis", position: "CF", walkup: { title: "Cruel Summer", artist: "Taylor Swift", url: "https://open.spotify.com/track/1BxfuPKGuaTgP7aM0Bbdwr" }, seasons: [9] },
  { id: "p23", number: "00", name: "Emanuel Ramos", position: "RF", walkup: { title: "Nonsense", artist: "Sabrina Carpenter", url: "https://open.spotify.com/track/6dgUya35uo964z7GZXM07g" }, seasons: [9] },
  { id: "p24", number: 3, name: "Alex Escalante", position: "RF", walkup: { title: "Espresso", artist: "Sabrina Carpenter", url: "https://open.spotify.com/track/2HRqTpkrJO5ggZyyK6NPWz" }, seasons: [9] },
  { id: "p25", number: 11, name: "Fernando Olivas", position: "RF", walkup: { title: "Please Please Please", artist: "Sabrina Carpenter", url: "https://open.spotify.com/track/5N3hjp1WNayUPZrA8kJmJP" }, seasons: [1, 2 , 3, 4 ,5 ,6, 9] },
  { id: "p26", number: 13, name: "Marco Olivas", position: "CF", walkup: { title: "get him back!", artist: "Olivia Rodrigo", url: "https://open.spotify.com/track/2gyxAWHebV7xPYVxqoi86f" }, seasons: [1, 2, 9] },
  { id: "p27", number: null, name: "Jorge Jaramillo", position: "", seasons: [9] },
  { id: "p28", number: null, name: "Luis Nuñez", position: "", seasons: [9] },
];

// Roster de la temporada ACTUAL: los de PLAYERS que traen CURRENT_SEASON en
// su `seasons`. Es lo que usan Roster, Alineación, lineup/, Comparar,
// Playlist y el estado de pago del Admin. Quien ya no juega se queda en
// PLAYERS (sus juegos y su perfil siguen existiendo — Temporadas
// anteriores, links directos), nomás no sale aquí. Al abrir temporada
// nueva, agrega el número nuevo al `seasons` de quien sí siga (o márcalo
// en Admin → Temporadas).
export const ROSTER = PLAYERS.filter((p) => p.seasons?.includes(CURRENT_SEASON));

// Estado de pago de la inscripción — un objeto por temporada (ver
// CURRENT_SEASON arriba), para que "quién pagó la 9" no se mezcle ni
// borre lo que se supo de la 8. Antes vivía en Supabase (tabla
// player_dues, editable desde admin.html) — ahora se controla aquí
// directo, a mano, como el resto de este archivo (getDuesMap/
// getDuesForPlayer en js/db.js ya solo miran la temporada actual). Por
// default TODOS cuentan como pagados; para marcar a alguien como
// pendiente, agrega su id en la temporada que corresponda con `false`
// (ej. "p7": false — no hace falta listar a los que sí pagaron, ya es el
// default). Si ya abonó pero le queda saldo, pon la cantidad que lleva
// (ej. p26: 500 — sale en amarillo; si llega a DUES_FEE cuenta como
// pagado). "saldo" sin cantidad también sirve, pero no suma al total del
// Admin. Al abrir una temporada nueva, agrega una entrada vacía con el
// número nuevo (ver el checklist junto a CURRENT_SEASON) — la anterior se
// queda tal cual, como historial.
//
// DUES_FEE: inscripción completa por jugador (lo que cuenta un `true`).
// GAME_COST: lo que cuesta cada juego. LEAGUE_FEE: inscripción del equipo
// a la liga. Admin → Estado de pago: Restante = recaudado − LEAGUE_FEE −
// juegos jugados × GAME_COST.
export const DUES_FEE = 548;
export const GAME_COST = 650;
export const LEAGUE_FEE = 5000;

// Cuenta para depositar la inscripción — sale en la imagen de Estado de pago
// (Admin) y en el texto que se manda junto con ella al compartir.
export const PAYMENT_ACCOUNT = { bank: "BBVA", name: "JOSE RICARDO HERNANDEZ MEZA", clabe: "012730015765340691" };

export const DUES_PAID = {
  8: {},
  // Todos pendientes al arrancar la temporada — al pagar, borra su línea
  // (o cámbiala a `true`).
  9: {
    p1: true, // Axel Medina
    p3: true, // Omar Ramirez
    p4: true, // Carlos Borboa
    p5: 547.99, // Christopher Felix
    p6: 524, // Edwyn Pompa
    p7: false, // Francois Cardenas
    p8: true, // Jorge Zazueta
    p10: true, // Enrique Muñoz
    p11: true, // Luis Lugo Bastidas
    p12: true, // Luis Fernando Lugo
    p13: false, // Luis Pompa
    p14: true, // Ricardo Santoyo
    p15: false, // Ricardo Hernández
    p16: true, // Ruben Perez
    p18: 300, // Javier Urquiza
    p21: false, // Alberto Solis
    p22: true, // Giovanni Celis
    p23: false, // Emanuel Corrales
    p24: true, // Alex Escalante
    p25: true, // Fernando Olivas
    p26: 500, // Marco Olivas
    p27: false, // Jorge Jaramillo
    p28: false, // Luis Nuñez
  },
};

// Ids de jugadores que se lesionaron durante la temporada — a mano, no hay
// ningún dato de lesiones en GAMES de donde sacarlo solo. Alimenta la
// medalla "Fragile" (ver js/views/jugador.js).
export const INJURED = ["p2", "p7", "p13"]; // p7 Francois Cardenas, p13 Luis Pompa

// Ids de jugadores que administran el equipo (cuenta de coach en Supabase,
// ver COACH_EMAIL en js/auth.js) — a mano, igual que INJURED de arriba.
// Alimenta la medalla "Manager" (ver js/views/jugador.js).
export const MANAGERS = ["p15"];

// Un objeto por juego jugado. Cada línea de bateo/pitcheo/fildeo se
// referencia al jugador con playerId (usa los id de arriba, ej. "p1").
// Si un jugador no participó en algo (ej. no pitcheó ese juego), simplemente
// no aparece en ese arreglo.
//
// `season`: número de temporada (ver SEASONS arriba, no el año — dos
// temporadas pueden caer en el mismo año, ej. 7 y 8 son ambas 2026), igual
// que ya se usa en PLAYERS[].seasons. Todas las vistas de "esta temporada"
// (Resumen, Bateo, Pitcheo, Fildeo, medallas...) filtran GAMES con
// currentSeasonGames() (ver js/stats.js), que solo deja pasar
// `season === CURRENT_SEASON`; GAMES completo (todas las temporadas) solo
// lo usan el detalle de un juego puntual (link directo por id) y
// "Temporadas anteriores" (js/views/temporadas.js). Al abrir una temporada
// nueva:
//   1. Agrega una fila a SEASONS, sube TEAM.seasonsTotal (y
//      seasonsInLeague si sigue en la misma liga) y actualiza
//      TEAM.gamesInSeason al calendario nuevo — con eso CURRENT_SEASON
//      avanza solo, no hace falta tocar más código.
//   2. Copia el STANDINGS de ese momento (la tabla final de la temporada
//      que cierra) a STANDINGS_HISTORY, con esa temporada como llave —
//      si no, se pierde en cuanto pegues la tabla de la temporada nueva.
//   3. Agrega una entrada nueva a DUES_PAID con el número de la temporada
//      nueva (ver DUES_PAID más abajo) — la de la temporada que cierra se
//      queda tal cual, como historial.
//
// `weCloseBatting` NO es una sede: en esta liga no hay local ni visitante,
// todos juegan en el mismo campo. Es solo quién batea al final de cada
// entrada — true si cerramos nosotros, false si cierra el rival, null si
// todavía no se sabe.
//
// Cada línea de `batting` es también el line-up: `order` es el turno al bat
// (1, 2, 3...) y `position` la posición que jugó ese jugador ESE juego (puede
// cambiar de un juego a otro, por eso no se usa la posición fija del roster).
//
// `HR` son los home runs que se van por la barda (home run "puro"). `HRC` son
// los home runs de campo (inside-the-park). Son conteos INDEPENDIENTES, no
// uno subconjunto del otro — un home run es HR o HRC, nunca los dos. El líder
// de home runs se calcula solo con HR; para bases totales (SLG) se suman
// ambos, ya que los dos valen 4 bases.
//
// Criterio de anotación de esta liga: cuando el bateador se embasa por un
// error de fildeo (no por un batazo que el rival no pudo convertir en out
// jugando bien), aquí SÍ se cuenta como hit (H) para el bateador/pitcher,
// a diferencia de la regla oficial de béisbol. El error (E) se sigue
// anotando aparte, normal, en la línea de fildeo del jugador que lo cometió.
//
// El elevado o toque de sacrificio (el bateador sale out a propósito para
// avanzar/anotar a un corredor) NO cuenta como turno al bat (AB), siguiendo
// la regla oficial — aunque sí puede impulsar carrera (RBI) si alguien anota.
//
// `substitutions` es el registro de cambios de jugador durante el juego
// (entra alguien a batear o a jugar campo por otro). No afecta los cálculos
// de stats (esos siempre salen de las líneas en batting/pitching/fielding);
// es solo la bitácora de quién entró por quién, en qué entrada y de qué tipo.
//   inning: entrada en la que ocurrió el cambio
//   type: "bateo" o "campo"
//   playerOut: id del jugador que sale
//   playerIn: id del jugador que entra
//   position: posición que toma el que entra (solo aplica si type es "campo")
//
// export const GAMES = [
//   {
//     id: "g8", // el siguiente consecutivo (hay 7 juegos: g1…g7)
//     season: 8, // ver CURRENT_SEASON, arriba de SEASONS
//     date: "2026-03-01",
//     time: "19:00", // opcional, formato 24h — usado por la medalla "Sleepwalker" (juegos a las 21:00)
//     opponent: "Nombre del rival",
//     weCloseBatting: true,
//     scoreUs: 8,
//     scoreThem: 5,
//     batting: [
//       { playerId: "p1", order: 1, position: "SS", AB: 4, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 1, SB: 0 },
//     ],
//     pitching: [
//       { playerId: "p2", IP: 5.0, H: 4, R: 3, ER: 2, BB: 2, SO: 6, HR: 0, decision: "W" },
//     ],
//     fielding: [
//       { playerId: "p1", PO: 3, A: 2, E: 1 },
//     ],
//     // Cómo lo sacaron, más allá del ponche (SO, que ya cuenta en batting) —
//     // tabla propia porque no todo out es al bat (BO/RO pueden pasar en
//     // las bases o por una regla, sin turno de por medio). Todos opcionales,
//     // se capturan en admin.html. GO = rodado, FO = elevado, LO = línea,
//     // BO = out en base (adelantando, robando, etc.), RO = out de regla
//     // (batear fuera de orden, interferencia, apelación...), SAC = out por
//     // sacrificio (toque o elevado que avanza a un corredor a propósito —
//     // medalla "Kamikaze", ver js/views/jugador.js).
//     outs: [
//       { playerId: "p1", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
//     ],
//     substitutions: [
//       { inning: 5, type: "campo", playerOut: "p1", playerIn: "p3", position: "SS" },
//     ],
//     replayUrl: "https://youtube.com/...", // opcional, link al video del juego
//     vlogUrl: "https://www.youtube.com/watch?v=...", // opcional, vlog del juego
//     //   en YouTube — sale en Multimedia > Caimavlogs y en la página del juego
//     mvp: "p3", // opcional — MVP OFICIAL del juego. Si está, manda sobre
//     //   el voto del equipo en Supabase (mvp_votes) y cierra la votación
//     //   de ese juego; sin él, el MVP sale del voto. Cuenta para el badge
//     //   del juego, el "MVP x N" del perfil y la medalla "Starboy".
//   },
// ];
export const GAMES = [
  {
    id: "g1",
    season: 8,
    date: "2026-06-12",
    time: "21:00",
    opponent: "BNG Agroproductos",
    weCloseBatting: null,
    result: "L",
    scoreUs: 11,
    scoreThem: 21,
    batting: [
      { playerId: "p1", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p5", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p18", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p15", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p13", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p19", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p14", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p16", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p6", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p4", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p7", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p2", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p12", order: 0, position: "", AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p16", IP: 0, H: 0, R: 0, ER: 0, BB: 0, SO: 0, HR: 0, decision: "" },
      { playerId: "p14", IP: 0, H: 0, R: 0, ER: 0, BB: 0, SO: 0, HR: 0, decision: "" },
    ],
    fielding: [
    ],
    outs: [],
    substitutions: [
    ],
  },
  {
    id: "g2",
    season: 8,
    date: "2026-06-25",
    time: "19:00",
    opponent: "Muñekos",
    mvp: "p12", // Luis Fernando Lugo
    weCloseBatting: false,
    scoreUs: 16,
    scoreThem: 17,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p4", order: 2, position: "LF", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p1", order: 3, position: "CF", AB: 4, H: 2, "2B": 2, "3B": 0, HR: 0, RBI: 3, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p19", order: 4, position: "SS", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p12", order: 5, position: "1B", AB: 4, H: 3, "2B": 2, "3B": 0, HR: 1, RBI: 3, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p15", order: 6, position: "3B", AB: 4, H: 1, "2B": 1, "3B": 0, HR: 0, RBI: 2, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p9", order: 7, position: "2B", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 2 },
      { playerId: "p17", order: 8, position: "JD", AB: 4, H: 3, "2B": 0, "3B": 0, HR: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p13", order: 9, position: "RF", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, RBI: 1, R: 2, BB: 1, SO: 0, SB: 1 },
      { playerId: "p2", order: 10, position: "JC", AB: 4, H: 0, "2B": 0, "3B": 0, HR: 0, RBI: 0, R: 0, BB: 0, SO: 2, SB: 0 },
      { playerId: "p3", order: 1, position: "LF", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, RBI: 1, R: 2, BB: 1, SO: 0, SB: 1 },
    ],
    pitching: [
      { playerId: "p14", IP: 4, H: 16, R: 10, ER: 0, BB: 1, SO: 1, HR: 0, decision: "L" },
      { playerId: "p16", IP: 2, H: 10, R: 7, ER: 0, BB: 1, SO: 0, HR: 1, decision: "" },
    ],
    fielding: [
      { playerId: "p6", PO: 1, A: 0, E: 0 },
      { playerId: "p4", PO: 1, A: 0, E: 1 },
      { playerId: "p1", PO: 2, A: 0, E: 0 },
      { playerId: "p19", PO: 0, A: 1, E: 0 },
      { playerId: "p12", PO: 6, A: 0, E: 0 },
      { playerId: "p15", PO: 1, A: 2, E: 2 },
      { playerId: "p9", PO: 1, A: 1, E: 0 },
      { playerId: "p17", PO: 0, A: 0, E: 0 },
      { playerId: "p13", PO: 0, A: 0, E: 1 },
      { playerId: "p2", PO: 0, A: 0, E: 0 },
      { playerId: "p14", PO: 0, A: 1, E: 0 },
      { playerId: "p16", PO: 1, A: 0, E: 0 },
      { playerId: "p3", PO: 1, A: 0, E: 0 },
    ],
    outs: [],
    substitutions: [
      { inning: 4, type: "campo", playerOut: "p6", playerIn: "p3", position: "LF" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/2028259977789373",
  },
  {
    id: "g3",
    season: 8,
    date: "2026-07-10",
    time: "19:00",
    opponent: "Bronx",
    mvp: "p10", // Enrique Muñoz
    weCloseBatting: false,
    scoreUs: 27,
    scoreThem: 12,
    batting: [
      { playerId: "p10", order: 1, position: "LF", AB: 4, H: 4, "2B": 3, "3B": 0, HR: 0, RBI: 7, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p18", order: 2, position: "SS", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p5", order: 3, position: "2B", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, RBI: 2, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p19", order: 4, position: "3B", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 1, RBI: 2, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p12", order: 5, position: "1B", AB: 3, H: 3, "2B": 2, "3B": 0, HR: 1, RBI: 1, R: 4, BB: 1, SO: 0, SB: 3 },
      { playerId: "p7", order: 6, position: "JD", AB: 2, H: 1, "2B": 1, "3B": 0, HR: 0, RBI: 3, R: 4, BB: 2, SO: 0, SB: 2 },
      { playerId: "p15", order: 7, position: "JC", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, RBI: 2, R: 2, BB: 1, SO: 0, SB: 1 },
      { playerId: "p3", order: 8, position: "RF", AB: 2, H: 2, "2B": 0, "3B": 1, HR: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p6", order: 9, position: "C", AB: 2, H: 2, "2B": 1, "3B": 0, HR: 0, RBI: 1, R: 4, BB: 2, SO: 0, SB: 1 },
      { playerId: "p4", order: 10, position: "CF", AB: 4, H: 2, "2B": 1, "3B": 0, HR: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p1", order: 8, position: "SS", AB: 2, H: 2, "2B": 0, "3B": 0, HR: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p2", order: 2, position: "RF", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, RBI: 0, R: 0, BB: 0, SO: 1, SB: 0 },
      { playerId: "p9", order: 3, position: "2B", AB: 2, H: 1, "2B": 1, "3B": 0, HR: 0, RBI: 3, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p17", order: 4, position: "3B", AB: 2, H: 0, "2B": 0, "3B": 0, HR: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p16", IP: 2, H: 5, R: 5, ER: 0, BB: 1, SO: 1, HR: 0, decision: "SV" },
      { playerId: "p14", IP: 3, H: 10, R: 7, ER: 0, BB: 0, SO: 2, HR: 1, decision: "W" },
    ],
    fielding: [
      { playerId: "p6", PO: 4, A: 0, E: 2 },
      { playerId: "p12", PO: 4, A: 0, E: 1 },
      { playerId: "p5", PO: 1, A: 0, E: 2 },
      { playerId: "p18", PO: 0, A: 0, E: 1 },
      { playerId: "p19", PO: 2, A: 1, E: 0 },
      { playerId: "p10", PO: 0, A: 0, E: 1 },
      { playerId: "p4", PO: 0, A: 0, E: 0 },
      { playerId: "p3", PO: 0, A: 0, E: 0 },
      { playerId: "p16", PO: 0, A: 0, E: 1 },
      { playerId: "p9", PO: 1, A: 1, E: 0 },
      { playerId: "p2", PO: 0, A: 0, E: 0 },
      { playerId: "p14", PO: 0, A: 2, E: 1 },
      { playerId: "p1", PO: 1, A: 2, E: 1 },
    ],
    outs: [],
    substitutions: [
      { inning: 3, type: "campo", playerOut: "p5", playerIn: "p9", position: "2B" },
      { inning: 3, type: "campo", playerOut: "p18", playerIn: "p2", position: "RF" },
      { inning: 3, type: "campo", playerOut: "p3", playerIn: "p1", position: "SS" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1781320186374782",
  },
  {
    id: "g4",
    season: 8,
    date: "2026-07-21",
    time: "21:00",
    opponent: "Los Pichichis",
    mvp: "p14", // Ricardo Santoyo
    weCloseBatting: true,
    scoreUs: 17,
    scoreThem: 7,
    batting: [
      { playerId: "p10", order: 1, position: "LF", AB: 5, H: 3, "2B": 1, "3B": 0, HR: 0, RBI: 0, R: 3, BB: 0, SO: 1, SB: 3 },
      { playerId: "p5", order: 2, position: "CF", AB: 5, H: 3, "2B": 0, "3B": 0, HR: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p19", order: 3, position: "SS", AB: 4, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 1, RBI: 3, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p12", order: 4, position: "1B", AB: 4, H: 2, "2B": 1, "3B": 0, HR: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p15", order: 5, position: "3B", AB: 3, H: 3, "2B": 1, "3B": 0, HR: 0, RBI: 2, R: 3, BB: 1, SO: 0, SB: 3 },
      { playerId: "p9", order: 6, position: "2B", AB: 4, H: 2, "2B": 2, "3B": 0, HR: 0, RBI: 3, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p6", order: 7, position: "C", AB: 4, H: 3, "2B": 1, "3B": 0, HR: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p14", order: 8, position: "P", AB: 4, H: 2, "2B": 0, "3B": 1, HR: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p3", order: 9, position: "RF", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 1, RBI: 2, R: 1, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p14", IP: 6, H: 15, R: 7, ER: 0, BB: 0, SO: 4, HR: 0, decision: "W" },
    ],
    fielding: [
      { playerId: "p14", PO: 0, A: 0, E: 0 },
      { playerId: "p6", PO: 5, A: 0, E: 0 },
      { playerId: "p12", PO: 4, A: 0, E: 0 },
      { playerId: "p9", PO: 1, A: 0, E: 2 },
      { playerId: "p19", PO: 1, A: 4, E: 2 },
      { playerId: "p15", PO: 3, A: 0, E: 1 },
      { playerId: "p10", PO: 1, A: 0, E: 0 },
      { playerId: "p5", PO: 2, A: 0, E: 0 },
      { playerId: "p3", PO: 1, A: 0, E: 0 },
    ],
    outs: [],
    substitutions: [
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1036862952326417",
  },
  {
    id: "g5",
    season: 8,
    date: "2026-07-28",
    time: "19:00",
    opponent: "Tamagochis",
    mvp: "p14", // Ricardo Santoyo
    weCloseBatting: true,
    scoreUs: 17,
    scoreThem: 15,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 3 },
      { playerId: "p10", order: 2, position: "LF", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 2 },
      { playerId: "p5", order: 3, position: "2B", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 4 },
      { playerId: "p12", order: 4, position: "1B", AB: 4, H: 3, "2B": 0, "3B": 2, HR: 0, HRC: 0, RBI: 2, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p1", order: 5, position: "CF", AB: 3, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 4, R: 2, BB: 0, SO: 0, SB: 2 },
      { playerId: "p18", order: 6, position: "SS", AB: 4, H: 4, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 2 },
      { playerId: "p15", order: 7, position: "3B", AB: 4, H: 2, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 4, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p4", order: 8, position: "JD", AB: 4, H: 3, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p13", order: 9, position: "RF", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 2 },
      { playerId: "p2", order: 10, position: "JC", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p9", order: 10, position: "JC", AB: 1, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p8", order: 1, position: "C", AB: 1, H: 1, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p3", order: 2, position: "2B", AB: 1, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
    ],
    pitching: [
      { playerId: "p14", IP: 4, H: 17, R: 9, ER: 0, BB: 0, SO: 0, HR: 1, decision: "W" },
      { playerId: "p16", IP: 2, H: 9, R: 6, ER: 0, BB: 1, SO: 0, HR: 0, decision: "SV" },
    ],
    fielding: [
      { playerId: "p14", PO: 1, A: 1, E: 1 },
      { playerId: "p6", PO: 0, A: 0, E: 0 },
      { playerId: "p12", PO: 4, A: 0, E: 0 },
      { playerId: "p5", PO: 1, A: 0, E: 1 },
      { playerId: "p15", PO: 1, A: 0, E: 0 },
      { playerId: "p18", PO: 2, A: 1, E: 0 },
      { playerId: "p10", PO: 2, A: 1, E: 1 },
      { playerId: "p1", PO: 1, A: 0, E: 1 },
      { playerId: "p13", PO: 0, A: 0, E: 0 },
      { playerId: "p3", PO: 3, A: 0, E: 1 },
      { playerId: "p16", PO: 0, A: 1, E: 0 },
      { playerId: "p4", PO: 0, A: 0, E: 1 },
      { playerId: "p8", PO: 0, A: 0, E: 0 },
    ],
    outs: [],
    substitutions: [
      { inning: 5, type: "bateo", playerOut: "p2", playerIn: "p9", position: "JC" },
      { inning: 5, type: "bateo", playerOut: "p6", playerIn: "p8", position: "C" },
      { inning: 5, type: "bateo", playerOut: "p3", playerIn: "p10", position: "2B" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1917285122301122",
  },
  {
    id: "g6",
    season: 8,
    date: "2026-08-14",
    time: "19:00",
    opponent: "Jolinos",
    mvp: "p12", // Luis Fernando Lugo
    weCloseBatting: true,
    scoreUs: 13,
    scoreThem: 16,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 5, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 2 },
      { playerId: "p7", order: 2, position: "LF", AB: 5, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p5", order: 3, position: "SS", AB: 4, H: 4, "2B": 2, "3B": 0, HR: 1, HRC: 0, RBI: 3, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p12", order: 4, position: "1B", AB: 3, H: 3, "2B": 0, "3B": 0, HR: 2, HRC: 0, RBI: 5, R: 3, BB: 0, SO: 0, SB: 2 },
      { playerId: "p20", order: 5, position: "JD", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p4", order: 6, position: "CF", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p15", order: 7, position: "3B", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 2 },
      { playerId: "p13", order: 8, position: "RF", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p8", order: 9, position: "2B", AB: 1, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p11", order: 10, position: "JC", AB: 4, H: 3, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p17", order: 9, position: "2B", AB: 2, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 1 },
    ],
    pitching: [
      { playerId: "p16", IP: 4, H: 7, R: 3, ER: 0, BB: 0, SO: 2, HR: 0, decision: "" },
      { playerId: "p14", IP: 3, H: 14, R: 12, ER: 0, BB: 2, SO: 0, HR: 0, decision: "L" },
      { playerId: "p16", IP: 1, H: 1, R: 1, ER: 0, BB: 0, SO: 0, HR: 0, decision: "" },
    ],
    fielding: [
      { playerId: "p16", PO: 2, A: 0, E: 0 },
      { playerId: "p6", PO: 2, A: 0, E: 0 },
      { playerId: "p12", PO: 5, A: 0, E: 1 },
      { playerId: "p8", PO: 1, A: 0, E: 0 },
      { playerId: "p15", PO: 0, A: 1, E: 1 },
      { playerId: "p5", PO: 0, A: 1, E: 3 },
      { playerId: "p7", PO: 2, A: 0, E: 0 },
      { playerId: "p4", PO: 2, A: 0, E: 2 },
      { playerId: "p13", PO: 2, A: 0, E: 0 },
      { playerId: "p14", PO: 0, A: 0, E: 1 },
      { playerId: "p17", PO: 0, A: 0, E: 2 },
      { playerId: "p20", PO: 0, A: 0, E: 0 },
    ],
    outs: [
      { playerId: "p6", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p7", GO: 0, FO: 5, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p5", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 1 },
      { playerId: "p20", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 1 },
      { playerId: "p4", GO: 1, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p13", GO: 0, FO: 3, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p8", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 1 },
      { playerId: "p11", GO: 1, FO: 0, LO: 0, BO: 1, RO: 0, SAC: 0 },
      { playerId: "p17", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
    ],
    substitutions: [
      { inning: 5, type: "bateo", playerOut: "p8", playerIn: "p17", position: "" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1756467548693744/",
  },
  {
    id: "g7",
    season: 8,
    date: "2026-08-20",
    time: "19:00",
    opponent: "Sox",
    mvp: "p19", // Xico Espinoza
    weCloseBatting: true,
    scoreUs: 10,
    scoreThem: 9,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p10", order: 2, position: "LF", AB: 4, H: 2, "2B": 1, "3B": 1, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p19", order: 3, position: "SS", AB: 4, H: 4, "2B": 2, "3B": 1, HR: 0, HRC: 0, RBI: 2, R: 4, BB: 0, SO: 0, SB: 1 },
      { playerId: "p12", order: 4, position: "1B", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 0, BB: 0, SO: 1, SB: 0 },
      { playerId: "p7", order: 5, position: "RF", AB: 4, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 3, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p3", order: 6, position: "2B", AB: 3, H: 2, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p4", order: 7, position: "CF", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 3 },
      { playerId: "p15", order: 8, position: "3B", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p17", order: 9, position: "JC", AB: 3, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 1, SB: 0 },
      { playerId: "p16", order: 10, position: "JD", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p14", order: 10, position: "JD", AB: 1, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p14", IP: 5, H: 15, R: 9, ER: 0, BB: 0, SO: 1, HR: 1, decision: "" },
      { playerId: "p16", IP: 2, H: 3, R: 0, ER: 0, BB: 0, SO: 1, HR: 0, decision: "W" },
    ],
    fielding: [
      { playerId: "p14", PO: 0, A: 0, E: 0 },
      { playerId: "p6", PO: 3, A: 0, E: 0 },
      { playerId: "p12", PO: 5, A: 1, E: 0 },
      { playerId: "p3", PO: 0, A: 0, E: 1 },
      { playerId: "p15", PO: 2, A: 3, E: 2 },
      { playerId: "p19", PO: 0, A: 3, E: 0 },
      { playerId: "p10", PO: 4, A: 0, E: 0 },
      { playerId: "p4", PO: 3, A: 0, E: 0 },
      { playerId: "p7", PO: 2, A: 0, E: 0 },
      { playerId: "p16", PO: 0, A: 0, E: 0 },
    ],
    outs: [
      { playerId: "p6", GO: 2, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p10", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p19", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 1, LO: 0, BO: 2, RO: 0, SAC: 0 },
      { playerId: "p7", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p3", GO: 0, FO: 1, LO: 0, BO: 1, RO: 0, SAC: 0 },
      { playerId: "p4", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 0, FO: 1, LO: 1, BO: 1, RO: 0, SAC: 0 },
      { playerId: "p17", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p16", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p14", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
    ],
    substitutions: [
      { inning: 6, type: "bateo", playerOut: "p16", playerIn: "p14", position: "JD" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/4013545158944159",
  },
    // Reemplaza el bloque completo del juego "g8" en GAMES por esto:
  {
    id: "g8",
    season: 8,
    date: "2026-08-27",
    time: "21:00",
    opponent: "Rockin' Roll",
    mvp: "p3", // Omar Ramirez
    weCloseBatting: false,
    scoreUs: 2,
    scoreThem: 17,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 2, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p10", order: 2, position: "LF", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p5", order: 3, position: "SS", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p9", order: 4, position: "1B", AB: 1, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p3", order: 5, position: "2B", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p4", order: 6, position: "CF", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p15", order: 7, position: "3B", AB: 1, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 1, SO: 0, SB: 0 },
      { playerId: "p13", order: 8, position: "RF", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p17", order: 9, position: "JD", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p11", order: 10, position: "JC", AB: 1, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p12", order: 4, position: "1B", AB: 1, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p14", IP: 3, H: 19, R: 13, ER: 0, BB: 1, SO: 0, HR: 2, decision: "L" },
      { playerId: "p16", IP: 1, H: 5, R: 4, ER: 0, BB: 0, SO: 0, HR: 0, decision: "" },
    ],
    fielding: [
      { playerId: "p14", PO: 0, A: 0, E: 0 },
      { playerId: "p6", PO: 0, A: 0, E: 0 },
      { playerId: "p9", PO: 0, A: 0, E: 1 },
      { playerId: "p3", PO: 4, A: 0, E: 0 },
      { playerId: "p15", PO: 0, A: 1, E: 3 },
      { playerId: "p5", PO: 2, A: 0, E: 0 },
      { playerId: "p10", PO: 1, A: 0, E: 2 },
      { playerId: "p4", PO: 1, A: 0, E: 0 },
      { playerId: "p13", PO: 0, A: 0, E: 0 },
      { playerId: "p12", PO: 0, A: 0, E: 0 },
    ],
    outs: [
      { playerId: "p6", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p10", GO: 0, FO: 1, LO: 0, BO: 1, RO: 0, SAC: 0 },
      { playerId: "p5", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p9", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p3", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p4", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 0, FO: 0, LO: 0, BO: 1, RO: 1, SAC: 0 },
      { playerId: "p13", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p17", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p11", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
    ],
    substitutions: [
      { inning: 4, type: "bateo", playerOut: "p9", playerIn: "p12", position: "1B" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/2716295835456307/",
  },
        // Reemplaza el bloque completo del juego "g9" en GAMES por esto:
  {
    id: "g9",
    season: 8,
    date: "2026-09-01",
    time: "19:00",
    opponent: "Los Primos",
    mvp: "p5", // Christopher Felix
    weCloseBatting: false,
    scoreUs: 19,
    scoreThem: 17,
    batting: [
      { playerId: "p18", order: 1, position: "SS", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p5", order: 2, position: "CF", AB: 5, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 3, BB: 0, SO: 0, SB: 2 },
      { playerId: "p10", order: 3, position: "LF", AB: 5, H: 3, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 3 },
      { playerId: "p12", order: 4, position: "1B", AB: 5, H: 3, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p3", order: 5, position: "2B", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 2, BB: 1, SO: 0, SB: 2 },
      { playerId: "p8", order: 6, position: "JC", AB: 4, H: 3, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p15", order: 7, position: "3B", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 3, R: 2, BB: 1, SO: 0, SB: 0 },
      { playerId: "p7", order: 8, position: "RF", AB: 1, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p6", order: 9, position: "C", AB: 4, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 3, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p9", order: 10, position: "JD", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p13", order: 8, position: "RF", AB: 3, H: 2, "2B": 1, "3B": 1, HR: 0, HRC: 0, RBI: 2, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p1", order: 1, position: "SS", AB: 2, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p16", IP: 7, H: 26, R: 17, ER: 0, BB: 1, SO: 0, HR: 0, decision: "W" },
    ],
    fielding: [
      { playerId: "p16", PO: 0, A: 0, E: 0 },
      { playerId: "p6", PO: 0, A: 0, E: 0 },
      { playerId: "p12", PO: 1, A: 0, E: 0 },
      { playerId: "p3", PO: 0, A: 0, E: 0 },
      { playerId: "p15", PO: 5, A: 0, E: 3 },
      { playerId: "p18", PO: 0, A: 0, E: 3 },
      { playerId: "p10", PO: 5, A: 2, E: 1 },
      { playerId: "p5", PO: 5, A: 0, E: 1 },
      { playerId: "p7", PO: 1, A: 0, E: 0 },
      { playerId: "p13", PO: 2, A: 0, E: 0 },
      { playerId: "p1", PO: 2, A: 0, E: 1 },
      { playerId: "p9", PO: 0, A: 0, E: 1 },
    ],
    outs: [
      { playerId: "p18", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p5", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p10", GO: 1, FO: 0, LO: 0, BO: 1, RO: 1, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p3", GO: 1, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p8", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p7", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p6", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p9", GO: 2, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p13", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p1", GO: 0, FO: 0, LO: 0, BO: 1, RO: 0, SAC: 0 },
    ],
    substitutions: [
      { inning: 2, type: "bateo", playerOut: "p7", playerIn: "p13", position: "RF" },
      { inning: 4, type: "bateo", playerOut: "p18", playerIn: "p1", position: "SS" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/4588638278067791",
  },
    // Reemplaza el bloque completo del juego "g10" en GAMES por esto:
  {
    id: "g10",
    season: 8,
    date: "2026-09-14",
    time: "21:00",
    opponent: "D Backs",
    mvp: "p5", // Christopher Felix
    weCloseBatting: true,
    scoreUs: 8,
    scoreThem: 7,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 4, H: 1, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p18", order: 2, position: "SS", AB: 4, H: 2, "2B": 0, "3B": 1, HR: 0, HRC: 1, RBI: 3, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p5", order: 3, position: "LF", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 1, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 2 },
      { playerId: "p12", order: 4, position: "1B", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 2, BB: 0, SO: 1, SB: 0 },
      { playerId: "p15", order: 5, position: "3B", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 2 },
      { playerId: "p7", order: 6, position: "JD", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p13", order: 7, position: "RF", AB: 3, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p4", order: 8, position: "CF", AB: 3, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p9", order: 9, position: "2B", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p11", order: 10, position: "JC", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p16", IP: 5, H: 8, R: 6, ER: 0, BB: 0, SO: 0, HR: 2, decision: "" },
      { playerId: "p14", IP: 2, H: 4, R: 1, ER: 0, BB: 1, SO: 0, HR: 0, decision: "W" },
    ],
    fielding: [
      { playerId: "p16", PO: 1, A: 0, E: 0 },
      { playerId: "p15", PO: 1, A: 2, E: 1 },
      { playerId: "p18", PO: 1, A: 2, E: 1 },
      { playerId: "p9", PO: 1, A: 1, E: 1 },
      { playerId: "p12", PO: 3, A: 0, E: 0 },
      { playerId: "p5", PO: 2, A: 0, E: 1 },
      { playerId: "p4", PO: 2, A: 0, E: 1 },
      { playerId: "p13", PO: 1, A: 0, E: 0 },
      { playerId: "p6", PO: 0, A: 0, E: 0 },
    ],
    outs: [
      { playerId: "p6", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p18", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p5", GO: 0, FO: 3, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p7", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p4", GO: 0, FO: 3, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p13", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p9", GO: 0, FO: 5, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p11", GO: 2, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
    ],
    substitutions: [
    ],
  },
  {
    id: "g13",
    season: 9,
    date: "2026-10-27",
    time: "19:00",
    opponent: "Blockreto",
    weCloseBatting: true,
    scoreUs: 20,
    scoreThem: 22,
    batting: [
      { playerId: "p10", order: 1, position: "LF", AB: 5, H: 2, "2B": 1, "3B": 1, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p5", order: 2, position: "2B", AB: 3, H: 2, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p1", order: 3, position: "SS", AB: 5, H: 5, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 5, BB: 0, SO: 0, SB: 3 },
      { playerId: "p12", order: 4, position: "1B", AB: 5, H: 4, "2B": 3, "3B": 0, HR: 1, HRC: 0, RBI: 8, R: 4, BB: 0, SO: 0, SB: 0 },
      { playerId: "p26", order: 5, position: "CF", AB: 5, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 3, R: 2, BB: 0, SO: 0, SB: 1 },
      { playerId: "p15", order: 6, position: "3B", AB: 4, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 1, SO: 0, SB: 3 },
      { playerId: "p7", order: 7, position: "JD", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p4", order: 8, position: "RF", AB: 4, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p24", order: 9, position: "C", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p21", order: 10, position: "JC", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p3", order: 2, position: "2B", AB: 2, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p16", IP: 4, H: 12, R: 4, ER: 0, BB: 0, SO: 2, HR: 0, decision: "" },
      { playerId: "p14", IP: 2.1, H: 13, R: 12, ER: 0, BB: 3, SO: 0, HR: 0, decision: "L" },
      { playerId: "p16", IP: 0.2, H: 3, R: 6, ER: 0, BB: 0, SO: 0, HR: 0, decision: "" },
    ],
    fielding: [
      { playerId: "p16", PO: 0, A: 0, E: 0 },
      { playerId: "p24", PO: 2, A: 0, E: 1 },
      { playerId: "p12", PO: 3, A: 0, E: 1 },
      { playerId: "p5", PO: 3, A: 0, E: 2 },
      { playerId: "p15", PO: 1, A: 0, E: 1 },
      { playerId: "p1", PO: 3, A: 5, E: 4 },
      { playerId: "p10", PO: 2, A: 1, E: 2 },
      { playerId: "p26", PO: 3, A: 0, E: 0 },
      { playerId: "p4", PO: 0, A: 0, E: 0 },
      { playerId: "p3", PO: 2, A: 0, E: 0 },
      { playerId: "p7", PO: 2, A: 0, E: 1 },
    ],
    outs: [
      { playerId: "p10", GO: 2, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p5", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p1", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p26", GO: 2, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 0, FO: 0, LO: 1, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p7", GO: 0, FO: 1, LO: 1, BO: 0, RO: 0, SAC: 1 },
      { playerId: "p4", GO: 2, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p24", GO: 2, FO: 0, LO: 0, BO: 1, RO: 0, SAC: 0 },
      { playerId: "p21", GO: 2, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p3", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
    ],
    substitutions: [
      { inning: 5, type: "bateo", playerOut: "p5", playerIn: "p3", position: "2B" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1361225502573347",
  },
  {
    id: "g14",
    season: 9,
    date: "2026-11-07",
    time: "17:00",
    opponent: "Gallos",
    mvp: "p1",
    weCloseBatting: true,
    scoreUs: 20,
    scoreThem: 13,
    batting: [
      { playerId: "p4", order: 1, position: "CF", AB: 5, H: 3, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p10", order: 2, position: "LF", AB: 5, H: 4, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 4, BB: 0, SO: 0, SB: 1 },
      { playerId: "p1", order: 3, position: "SS", AB: 5, H: 4, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 7, R: 2, BB: 0, SO: 0, SB: 4 },
      { playerId: "p12", order: 4, position: "1B", AB: 5, H: 3, "2B": 0, "3B": 0, HR: 2, HRC: 0, RBI: 5, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p15", order: 5, position: "3B", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p8", order: 6, position: "C", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p7", order: 7, position: "RF", AB: 4, H: 3, "2B": 0, "3B": 2, HR: 0, HRC: 0, RBI: 2, R: 3, BB: 0, SO: 0, SB: 1 },
      { playerId: "p21", order: 8, position: "2B", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p16", order: 9, position: "P", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p14", order: 8, position: "2B", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
    ],
    pitching: [
      { playerId: "p16", IP: 7, H: 17, R: 13, ER: 0, BB: 1, SO: 1, HR: 2, decision: "W" },
    ],
    fielding: [
      { playerId: "p4", PO: 2, A: 0, E: 1 },
      { playerId: "p10", PO: 3, A: 0, E: 0 },
      { playerId: "p1", PO: 6, A: 5, E: 0 },
      { playerId: "p12", PO: 5, A: 1, E: 0 },
      { playerId: "p15", PO: 2, A: 0, E: 1 },
      { playerId: "p8", PO: 1, A: 0, E: 2 },
      { playerId: "p7", PO: 0, A: 0, E: 0 },
      { playerId: "p21", PO: 0, A: 0, E: 0 },
      { playerId: "p16", PO: 1, A: 0, E: 0 },
      { playerId: "p14", PO: 1, A: 1, E: 0 },
    ],
    outs: [
      { playerId: "p4", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p10", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p1", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 1, FO: 1, LO: 1, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p8", GO: 1, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p7", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p21", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p16", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p14", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
    ],
    substitutions: [
      { inning: 4, type: "campo", playerOut: "p21", playerIn: "p14", position: "2B" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1132555746302149/",
    vlogUrl: "https://www.youtube.com/watch?v=j8CNVxhXgMA",
  },
  {
    id: "g15",
    season: 9,
    date: "2026-11-13",
    time: "19:00",
    opponent: "Santara",
    weCloseBatting: true,
    // Venía como 21-15 del admin; las carreras anotadas/impulsadas (15) y las
    // permitidas por el pitcheo (21) dicen 15-21 — confirmado: derrota.
    scoreUs: 15,
    scoreThem: 21,
    batting: [
      { playerId: "p18", order: 1, position: "LF", AB: 5, H: 5, "2B": 0, "3B": 1, HR: 0, HRC: 0, RBI: 1, R: 3, BB: 0, SO: 0, SB: 2 },
      { playerId: "p5", order: 2, position: "2B", AB: 3, H: 1, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 0 },
      { playerId: "p26", order: 3, position: "CF", AB: 4, H: 3, "2B": 1, "3B": 1, HR: 0, HRC: 0, RBI: 1, R: 3, BB: 1, SO: 0, SB: 1 },
      { playerId: "p12", order: 4, position: "1B", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 1, HRC: 0, RBI: 2, R: 2, BB: 1, SO: 1, SB: 1 },
      { playerId: "p1", order: 5, position: "SS", AB: 4, H: 4, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 5, R: 2, BB: 0, SO: 0, SB: 2 },
      { playerId: "p15", order: 6, position: "3B", AB: 4, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p4", order: 7, position: "RF", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p3", order: 8, position: "JD", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 2 },
      { playerId: "p6", order: 9, position: "C", AB: 2, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 1, SB: 0 },
      { playerId: "p25", order: 10, position: "JC", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p10", order: 2, position: "LF", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p24", order: 7, position: "RF", AB: 1, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 1, SB: 0 },
      { playerId: "p8", order: 9, position: "C", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 1 },
      { playerId: "p22", order: 10, position: "JC", AB: 2, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 1 },
    ],
    pitching: [
      { playerId: "p14", IP: 4, H: 14, R: 11, ER: 0, BB: 3, SO: 0, HR: 3, decision: "L" },
      { playerId: "p18", IP: 2, H: 12, R: 10, ER: 0, BB: 2, SO: 0, HR: 1, decision: "" },
      { playerId: "p26", IP: 1, H: 0, R: 0, ER: 0, BB: 0, SO: 0, HR: 0, decision: "" },
    ],
    fielding: [
      { playerId: "p18", PO: 5, A: 0, E: 0 },
      { playerId: "p5", PO: 2, A: 1, E: 2 },
      { playerId: "p26", PO: 3, A: 0, E: 0 },
      { playerId: "p12", PO: 2, A: 0, E: 0 },
      { playerId: "p1", PO: 4, A: 3, E: 0 },
      { playerId: "p15", PO: 1, A: 0, E: 0 },
      { playerId: "p4", PO: 1, A: 0, E: 0 },
      { playerId: "p3", PO: 0, A: 0, E: 0 },
      { playerId: "p6", PO: 0, A: 0, E: 0 },
      { playerId: "p10", PO: 0, A: 0, E: 1 },
      { playerId: "p24", PO: 1, A: 0, E: 1 },
      { playerId: "p8", PO: 0, A: 0, E: 0 },
      { playerId: "p14", PO: 0, A: 0, E: 1 },
    ],
    outs: [
      { playerId: "p18", GO: 0, FO: 0, LO: 0, BO: 1, RO: 0, SAC: 0 },
      { playerId: "p5", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p26", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p1", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 2, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p4", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p3", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p6", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p25", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p10", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p24", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p8", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p22", GO: 1, FO: 0, LO: 0, BO: 0, RO: 1, SAC: 0 },
    ],
    substitutions: [
      { inning: 5, type: "campo", playerOut: "p4", playerIn: "p24", position: "RF" },
      { inning: 5, type: "campo", playerOut: "p6", playerIn: "p8", position: "C" },
      { inning: 5, type: "bateo", playerOut: "p5", playerIn: "p10", position: "LF" },
      { inning: 5, type: "bateo", playerOut: "p25", playerIn: "p22", position: "JC" },
    ],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1829674711577814",
    vlogUrl: "https://www.youtube.com/watch?v=FOXE2CqWP1U",
  },
  {
    id: "g16",
    season: 9,
    date: "2026-12-03",
    time: "19:00",
    opponent: "Gallos",
    weCloseBatting: null,
    scoreUs: 14,
    scoreThem: 8,
    batting: [
      { playerId: "p6", order: 1, position: "C", AB: 4, H: 4, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 4, BB: 0, SO: 0, SB: 4 },
      { playerId: "p10", order: 2, position: "3B", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p1", order: 3, position: "SS", AB: 4, H: 3, "2B": 1, "3B": 2, HR: 0, HRC: 0, RBI: 4, R: 3, BB: 0, SO: 0, SB: 0 },
      { playerId: "p12", order: 4, position: "1B", AB: 3, H: 2, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 4, R: 2, BB: 0, SO: 0, SB: 0 },
      { playerId: "p26", order: 5, position: "CF", AB: 4, H: 3, "2B": 0, "3B": 1, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 2 },
      { playerId: "p15", order: 6, position: "LF", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p4", order: 7, position: "JD", AB: 2, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p7", order: 8, position: "RF", AB: 3, H: 1, "2B": 0, "3B": 1, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
      { playerId: "p3", order: 9, position: "2B", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
      { playerId: "p22", order: 10, position: "JC", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
    ],
    pitching: [
      { playerId: "p27", IP: 7, H: 16, R: 8, ER: 0, BB: 0, SO: 0, HR: 0, decision: "W" },
    ],
    fielding: [
      { playerId: "p6", PO: 1, A: 0, E: 1 },
      { playerId: "p10", PO: 1, A: 1, E: 0 },
      { playerId: "p1", PO: 1, A: 5, E: 2 },
      { playerId: "p12", PO: 8, A: 1, E: 0 },
      { playerId: "p26", PO: 4, A: 0, E: 1 },
      { playerId: "p15", PO: 1, A: 0, E: 2 },
      { playerId: "p4", PO: 0, A: 0, E: 0 },
      { playerId: "p7", PO: 0, A: 0, E: 0 },
      { playerId: "p3", PO: 5, A: 2, E: 1 },
      { playerId: "p27", PO: 0, A: 0, E: 0 },
    ],
    outs: [
      { playerId: "p6", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p10", GO: 2, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p1", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p12", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 1 },
      { playerId: "p26", GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p15", GO: 1, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p4", GO: 2, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 1 },
      { playerId: "p7", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p3", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
      { playerId: "p22", GO: 0, FO: 1, LO: 0, BO: 1, RO: 0, SAC: 0 },
    ],
    substitutions: [],
    replayUrl: "https://www.facebook.com/100044345960156/videos/1712189680502440/",
    mvp: "p26", // Marco Olivas
  },
];

// Juegos de PLAYOFFS — solo temporadas que llegaron a esta fase tienen
// entrada aquí. Van APARTE de GAMES a propósito, para que un juego de
// playoffs nunca se mezcle con las stats/medallas de "esta temporada"
// (currentSeasonGames() en js/stats.js solo mira GAMES) ni con el total de
// TEAM.gamesInSeason (que ya de por sí excluye playoffs, ver arriba).
//
// Un objeto por temporada, con sus rondas — cada ronda es una serie a
// mejor de 3 contra un rival. No hace falta capturar cuántos equipos
// clasificaron ni en qué ronda se entra: nomás vas agregando la ronda que
// se juegue, en el orden en que se juegan. `name` es libre (tú decides
// cómo llamarla: "Cuartos de final", "Semifinal", "Final"...).
// `isFinal: true` en la ronda que sea la final del campeonato: si la
// ganamos (2 juegos), la temporada se marca campeona sola — ver
// playoffStatus()/playoffSeasonStatus() en js/stats.js, nada que declarar
// a mano aparte de esta bandera.
//
// Cada juego de una ronda usa EXACTAMENTE el mismo esquema que un juego de
// GAMES (batting/pitching/fielding/outs/substitutions/scoreUs/scoreThem/
// weCloseBatting/time/replayUrl) — así se reutiliza tal cual el box score y
// la votación de MVP de js/views/juego.js. El `id` de cada juego sigue la
// MISMA secuencia global que los de GAMES (siguiente número disponible,
// ver nextGameId() en js/admin.js) para que nunca choquen entre sí — sí
// lleva su propio `opponent` (igual que en GAMES, aunque se repita el del
// rival de la ronda) para que el detalle del juego (js/views/juego.js) no
// necesite ningún caso especial; no lleva `season` propio, ese lo hereda
// de la entrada de PLAYOFFS en la que vive.
//
// export const PLAYOFFS = [
//   {
//     season: 8,
//     rounds: [
//       {
//         name: "Cuartos de final",
//         opponent: "Nombre del rival",
//         isFinal: false,
//         games: [
//           { id: "g10", date: "2026-09-15", time: "19:00", opponent: "Nombre del rival", weCloseBatting: null, scoreUs: null, scoreThem: null, batting: [], pitching: [], fielding: [], outs: [], substitutions: [] },
//         ],
//       },
//     ],
//   },
// ];
export const PLAYOFFS = [
  {
    season: 8,
    rounds: [
      {
        name: "Cuartos de Final",
        opponent: "Jolinos",
        isFinal: false,
        games: [
          {
            id: "g11",
            date: "2026-10-05",
            time: "19:00",
            opponent: "Jolinos",
            mvp: "p18", // Javier Urquiza
            weCloseBatting: true,
            scoreUs: 5,
            scoreThem: 12,
            batting: [
              { playerId: "p1", order: 1, position: "CF", AB: 4, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
              { playerId: "p18", order: 2, position: "SS", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
              { playerId: "p5", order: 3, position: "LF", AB: 2, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
              { playerId: "p12", order: 4, position: "1B", AB: 3, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 1, SB: 0 },
              { playerId: "p3", order: 5, position: "2B", AB: 3, H: 1, "2B": 0, "3B": 1, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 0 },
              { playerId: "p15", order: 6, position: "3B", AB: 3, H: 1, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
              { playerId: "p6", order: 7, position: "C", AB: 3, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 2 },
              { playerId: "p13", order: 8, position: "RF", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
              { playerId: "p4", order: 9, position: "JD", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 1, BB: 0, SO: 0, SB: 1 },
              { playerId: "p10", order: 10, position: "JC", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 0 },
            ],
            pitching: [
              { playerId: "p16", IP: 5, H: 13, R: 7, ER: 0, BB: 0, SO: 1, HR: 0, decision: "L" },
              { playerId: "p14", IP: 2, H: 9, R: 5, ER: 0, BB: 1, SO: 0, HR: 1, decision: "" },
            ],
            fielding: [
              { playerId: "p16", PO: 0, A: 1, E: 0 },
              { playerId: "p6", PO: 2, A: 0, E: 0 },
              { playerId: "p12", PO: 2, A: 0, E: 1 },
              { playerId: "p3", PO: 1, A: 3, E: 2 },
              { playerId: "p15", PO: 1, A: 0, E: 3 },
              { playerId: "p18", PO: 5, A: 1, E: 0 },
              { playerId: "p5", PO: 4, A: 0, E: 1 },
              { playerId: "p1", PO: 1, A: 0, E: 0 },
              { playerId: "p13", PO: 0, A: 0, E: 1 },
              { playerId: "p4", PO: 2, A: 0, E: 0 },
              { playerId: "p14", PO: 0, A: 0, E: 0 },
            ],
            outs: [
              { playerId: "p1", GO: 0, FO: 4, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p18", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p5", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 1 },
              { playerId: "p12", GO: 0, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p3", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p15", GO: 2, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p6", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p13", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p4", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p10", GO: 1, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
            ],
            substitutions: [],
          },
          {
            id: "g12",
            date: "2026-10-13",
            time: "21:00",
            opponent: "Jolinos",
            mvp: "p5", // Christopher Felix
            weCloseBatting: false,
            scoreUs: 7,
            scoreThem: 10,
            batting: [
              { playerId: "p6", order: 1, position: "C", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 1 },
              { playerId: "p10", order: 2, position: "3B", AB: 4, H: 2, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 2, BB: 0, SO: 0, SB: 2 },
              { playerId: "p1", order: 3, position: "SS", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 0, SO: 0, SB: 1 },
              { playerId: "p5", order: 4, position: "LF", AB: 3, H: 2, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 3, R: 2, BB: 0, SO: 0, SB: 1 },
              { playerId: "p3", order: 5, position: "2B", AB: 3, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 1, BB: 1, SO: 0, SB: 1 },
              { playerId: "p15", order: 6, position: "1B", AB: 4, H: 2, "2B": 2, "3B": 0, HR: 0, HRC: 0, RBI: 2, R: 1, BB: 0, SO: 0, SB: 0 },
              { playerId: "p4", order: 7, position: "CF", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
              { playerId: "p7", order: 8, position: "RF", AB: 3, H: 1, "2B": 1, "3B": 0, HR: 0, HRC: 0, RBI: 1, R: 0, BB: 0, SO: 0, SB: 0 },
              { playerId: "p14", order: 9, position: "JD", AB: 4, H: 1, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 },
            ],
            pitching: [
              { playerId: "p16", IP: 7, H: 15, R: 10, ER: 0, BB: 0, SO: 0, HR: 0, decision: "L" },
            ],
            fielding: [
              { playerId: "p16", PO: 1, A: 0, E: 0 },
              { playerId: "p6", PO: 0, A: 0, E: 2 },
              { playerId: "p15", PO: 3, A: 0, E: 2 },
              { playerId: "p3", PO: 0, A: 0, E: 2 },
              { playerId: "p10", PO: 1, A: 0, E: 1 },
              { playerId: "p1", PO: 3, A: 0, E: 2 },
              { playerId: "p5", PO: 5, A: 0, E: 0 },
              { playerId: "p4", PO: 1, A: 0, E: 2 },
              { playerId: "p7", PO: 3, A: 0, E: 0 },
            ],
            outs: [
              { playerId: "p6", GO: 0, FO: 3, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p10", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p1", GO: 1, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p5", GO: 0, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p3", GO: 1, FO: 1, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p15", GO: 1, FO: 0, LO: 1, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p4", GO: 1, FO: 2, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p7", GO: 2, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
              { playerId: "p14", GO: 3, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 },
            ],
            substitutions: [],
            replayUrl: "https://www.facebook.com/100044345960156/videos/1568873454548015",
          },
        ],
      },
    ],
  },
];

// Próximos juegos (todavía sin jugar, sin marcador).
export const SCHEDULE = [
   // `time` es opcional: si no lo pones, solo se muestra la fecha.
   // { id: "s1", date: "2026-08-20", time: "19:00", opponent: "Softbol Valle Alto" },
   // { id: "s2", date: "2026-09-01", time: "19:00", opponent: "Los Primos" },
  // { id: "s1", date: "2026-09-11", time: "19:00", opponent: "Pendiente" },
  // { id: "s1", date: "2026-10-27", time: "19:00", opponent: "Blockreto" }, // ya se jugó: es g13 en GAMES
  // { id: "s3", date: "2026-11-07", time: "17:00", opponent: "Gallos" }, // ya se jugó: es g14 en GAMES
  // { id: "s4", date: "2026-11-13", time: "19:00", opponent: "Santara" }, // ya se jugó: es g15 en GAMES
  // { id: "s5", date: "2026-12-03", time: "19:00", opponent: "Gallos" }, // ya se jugó: es g16 en GAMES (era SD Padres; se cambió a Gallos)
];

// Tabla de posiciones de la liga. Se copia tal cual la publica la liga: NO se
// calcula desde GAMES, porque ahí solo están nuestros juegos y aquí van los
// equipos de toda la liga. Hay que actualizarla a mano cada vez que la liga la publique.
//   pos: lugar en la tabla (lo decide la liga, con sus propios criterios de
//        desempate, por eso se guarda y no se recalcula)
//   JJ: juegos jugados · JG: ganados · JE: empatados · JP: perdidos
//   CF: carreras a favor · CC: carreras en contra
//   us: true solo en nuestra fila, para resaltarla. Es una bandera explícita
//       y no una comparación contra TEAM.name a propósito: la liga escribe
//       los nombres a su manera y un cambio de su lado dejaría de marcarnos
//       sin que nada avise.
export const STANDINGS = {
  updated: null, // fecha de corte de esta tabla
  teams: [],
};

// Tabla final de temporadas YA CERRADAS — STANDINGS (arriba) siempre es la
// de la temporada actual y se sobreescribe con la nueva en cuanto empieza
// otra, así que si no se guarda aquí ANTES de reemplazarla, se pierde para
// siempre. Cuando cierre la temporada actual (ver el checklist de "abrir
// temporada nueva" junto a CURRENT_SEASON): copia el STANDINGS de arriba
// tal cual a una entrada nueva aquí, con la temporada como llave —
// `js/views/temporadas.js` la usa para mostrar cómo terminó cada
// temporada pasada en la liga.
// export const STANDINGS_HISTORY = {
//   8: { updated: "2026-09-20", teams: [ ...copia de STANDINGS... ] },
// };
export const STANDINGS_HISTORY = {
  8: {
    updated: "2026-10-05", // fecha de corte de esta tabla — final de temporada regular
    teams: [
      { pos: 1, team: "Ni Parientes Somos", JJ: 10, JG: 9, JE: 0, JP: 1, CF: 101, CC: 68 },
      { pos: 2, team: "Caguamigos", JJ: 10, JG: 8, JE: 0, JP: 2, CF: 102, CC: 72 },
      { pos: 3, team: "Jolinos", JJ: 10, JG: 7, JE: 0, JP: 3, CF: 90, CC: 84 },
      { pos: 4, team: "Los Camarones", JJ: 10, JG: 6, JE: 0, JP: 4, CF: 98, CC: 76 },
      { pos: 5, team: "Parkers", JJ: 10, JG: 6, JE: 0, JP: 4, CF: 129, CC: 105 },
      { pos: 6, team: "Caimanes de Villas", JJ: 10, JG: 6, JE: 0, JP: 4, CF: 134, CC: 123, us: true },
      { pos: 7, team: "Gallos", JJ: 10, JG: 6, JE: 0, JP: 4, CF: 134, CC: 131 },
      { pos: 8, team: "Tamagochis", JJ: 10, JG: 5, JE: 0, JP: 5, CF: 111, CC: 111 },
      { pos: 9, team: "Bandidos", JJ: 10, JG: 5, JE: 0, JP: 5, CF: 93, CC: 91 },
      { pos: 10, team: "Padres de San Diego", JJ: 10, JG: 5, JE: 0, JP: 5, CF: 106, CC: 107 },
      { pos: 11, team: "Primos", JJ: 10, JG: 5, JE: 0, JP: 5, CF: 125, CC: 91 },
      { pos: 12, team: "D Backs", JJ: 10, JG: 4, JE: 0, JP: 6, CF: 84, CC: 100 },
      { pos: 13, team: "Rockin Roll", JJ: 10, JG: 4, JE: 0, JP: 6, CF: 113, CC: 112 },
      { pos: 14, team: "Muñekos", JJ: 10, JG: 4, JE: 0, JP: 6, CF: 112, CC: 121 },
      { pos: 15, team: "Bronx", JJ: 10, JG: 3, JE: 0, JP: 7, CF: 86, CC: 161 },
      { pos: 16, team: "Sox", JJ: 10, JG: 3, JE: 0, JP: 7, CF: 88, CC: 101 },
      { pos: 17, team: "Pichichi Blue Jeys", JJ: 10, JG: 1, JE: 0, JP: 9, CF: 52, CC: 114 },
    ],
  },
};

// Patrocinadores — se ven en su propia sección al final de la portada (ver
// js/views/home.js) y en los flyers (js/flyers.js). Cada archivo debe ser un
// PNG transparente con el logo en NEGRO — en tema claro se usa tal cual, y
// en Eclipse/Luna (los dos oscuros) se invierte a blanco solo, sin necesidad
// de guardar dos versiones (ver .home-sponsor-logo en css/styles.css).
// `url` es opcional: sin él, la tarjeta se ve pero no es clicable.
export const SPONSORS = [
  { name: "JRHM.STUDIO", logo: "assets/sponsors/sponsor00.png", url: "https://jrhm.studio/" },
  { name: "Jersey Hub", logo: "assets/sponsors/sponsor002.png", url: "https://www.instagram.com/jerseyhub.cln/" },
  { name: "EJML — Asesor Patrimonial", logo: "assets/sponsors/sponsor005.png", url: "https://www.instagram.com/asesorejml/" },
  { name: "Valpro", logo: "assets/sponsors/sponsor004.png", url: "https://www.instagram.com/valpro.automotriz/" },
  { name: "Jorge Zazueta — Entrenador Personal", logo: "assets/sponsors/sponsor003.png", url: "https://www.instagram.com/jorgezazueta.fit/" },
];
