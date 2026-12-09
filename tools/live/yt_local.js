// Title + description translations for football streams (owner, 1 Dec 2026: "put titles in the language of the country the
// league is from"). The English title stays the main one (US/UK audience); YouTube shows the translated title and description
// to viewers whose YouTube language matches (videos.update part=localizations, defaultLanguage "en").
// Works on upcoming and live broadcasts of this login's channel whose description has the planner's "Ref: <league>·<event>"
// line and whose league has a home language below. One videos.update (50 quota units) per stream, done once.
// Every translation says "scoreboard" and that it is not match footage, like the English one.
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
const API = 'https://www.googleapis.com/youtube/v3';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const feed = require('./feed');

const LANG = {
  es: ['laliga', 'esp2', 'copadelrey', 'ligamx', 'arg', 'col', 'chi', 'bol', 'par', 'ecu', 'per', 'libertadores', 'sudamericana', 'arg2'],
  pt: ['bra', 'copabr', 'por'], it: ['seriea', 'serieb', 'coppa'], de: ['bundesliga', 'bundesliga2', 'pokal', 'aut'], fr: ['ligue1', 'ligue2'],
  nl: ['eredivisie', 'ned2'], tr: ['tur'], da: ['den'], no: ['nor'], sv: ['swe'], ja: ['jpn'], ar: ['ksa'],
};
const T = {
  es: { title: (h, a, l) => `${h} vs ${a} EN VIVO | ${l} – Marcador en Vivo`, desc: (h, a, l) => `${h} vs ${a} en vivo: marcador en directo de ${l}, con reloj, goles, tarjetas, alineaciones, estadísticas y un rastreador 3D del partido.\n\nEs un marcador en vivo hecho con datos del partido. No muestra imágenes del partido.\n\nResultados en vivo: https://scorebuzz.net` },
  pt: { title: (h, a, l) => `${h} x ${a} AO VIVO | ${l} – Placar ao Vivo`, desc: (h, a, l) => `${h} x ${a} ao vivo: placar em tempo real do ${l}, com relógio, gols, cartões, escalações, estatísticas e um rastreador 3D da partida.\n\nÉ um placar ao vivo feito com dados da partida. Não mostra imagens do jogo.\n\nResultados ao vivo: https://scorebuzz.net` },
  it: { title: (h, a, l) => `${h} - ${a} IN DIRETTA | ${l} – Risultato Live`, desc: (h, a, l) => `${h} - ${a} in diretta: risultato live di ${l}, con cronometro, gol, cartellini, formazioni, statistiche e un tracker 3D della partita.\n\nÈ un tabellone live costruito con i dati della partita. Non mostra immagini della partita.\n\nRisultati live: https://scorebuzz.net` },
  de: { title: (h, a, l) => `${h} gegen ${a} LIVE | ${l} – Live-Spielstand`, desc: (h, a, l) => `${h} gegen ${a} live: Spielstand der ${l} in Echtzeit, mit Spieluhr, Toren, Karten, Aufstellungen, Statistiken und einem 3D-Spieltracker.\n\nDies ist eine Live-Anzeigetafel aus Spieldaten. Es werden keine Spielbilder gezeigt.\n\nLive-Ergebnisse: https://scorebuzz.net` },
  fr: { title: (h, a, l) => `${h} - ${a} EN DIRECT | ${l} – Score en Direct`, desc: (h, a, l) => `${h} - ${a} en direct : score de ${l} en temps réel, avec chrono, buts, cartons, compositions, statistiques et un suivi 3D du match.\n\nC'est un tableau des scores en direct construit à partir des données du match. Il ne montre pas d'images du match.\n\nRésultats en direct : https://scorebuzz.net` },
  nl: { title: (h, a, l) => `${h} - ${a} LIVE | ${l} – Live Uitslag`, desc: (h, a, l) => `${h} - ${a} live: de stand in de ${l} in realtime, met klok, doelpunten, kaarten, opstellingen, statistieken en een 3D-wedstrijdtracker.\n\nDit is een live scorebord op basis van wedstrijddata. Er worden geen wedstrijdbeelden getoond.\n\nLive uitslagen: https://scorebuzz.net` },
  tr: { title: (h, a, l) => `${h} - ${a} CANLI | ${l} – Canlı Skor`, desc: (h, a, l) => `${h} - ${a} canlı: ${l} canlı skor, süre, goller, kartlar, kadrolar, istatistikler ve 3D maç takibi.\n\nBu, maç verilerinden oluşturulan canlı bir skor tabelasıdır. Maç görüntüsü içermez.\n\nCanlı sonuçlar: https://scorebuzz.net` },
  da: { title: (h, a, l) => `${h} - ${a} LIVE | ${l} – Live Resultat`, desc: (h, a, l) => `${h} - ${a} live: stillingen i ${l} i realtid med ur, mål, kort, holdopstillinger, statistik og en 3D-kamptracker.\n\nDette er en live resultattavle lavet ud fra kampdata. Den viser ikke billeder fra kampen.\n\nLive resultater: https://scorebuzz.net` },
  no: { title: (h, a, l) => `${h} - ${a} DIREKTE | ${l} – Live Resultat`, desc: (h, a, l) => `${h} - ${a} direkte: stillingen i ${l} i sanntid med klokke, mål, kort, lagoppstillinger, statistikk og en 3D-kampsporer.\n\nDette er en direkte resultattavle laget av kampdata. Den viser ikke bilder fra kampen.\n\nLive resultater: https://scorebuzz.net` },
  sv: { title: (h, a, l) => `${h} - ${a} LIVE | ${l} – Livescore`, desc: (h, a, l) => `${h} - ${a} live: ställningen i ${l} i realtid med klocka, mål, kort, laguppställningar, statistik och en 3D-matchtracker.\n\nDetta är en live resultattavla byggd på matchdata. Den visar inga bilder från matchen.\n\nLiveresultat: https://scorebuzz.net` },
  ja: { title: (h, a, l) => `${h} 対 ${a} ライブ | ${l} ライブスコア`, desc: (h, a, l) => `${h} 対 ${a}：${l}のライブスコア。時間、ゴール、カード、スタメン、スタッツ、3D試合トラッカー。\n\n試合データから作ったライブスコアボードです。試合映像は含まれません。\n\nライブスコア: https://scorebuzz.net` },
  ar: { title: (h, a, l) => `${h} ضد ${a} مباشر | ${l} – النتيجة المباشرة`, desc: (h, a, l) => `${h} ضد ${a} مباشر: النتيجة المباشرة في ${l} مع الوقت والأهداف والبطاقات والتشكيلات والإحصائيات وتتبع ثلاثي الأبعاد للمباراة.\n\nهذه لوحة نتائج مباشرة مبنية على بيانات المباراة، ولا تعرض لقطات من المباراة.\n\nالنتائج المباشرة: https://scorebuzz.net` },
};
// league names as fans in that country write them
const LOCAL_NAME = { tur: 'Süper Lig', ksa: 'دوري روشن السعودي', jpn: 'J1リーグ', bra: 'Brasileirão', aut: 'Bundesliga', den: 'Superligaen',
  nor: 'Eliteserien', swe: 'Allsvenskan', ned2: 'Keuken Kampioen Divisie', arg: 'Liga Profesional', col: 'Liga Colombiana', chi: 'Primera División de Chile',
  bol: 'División Profesional', par: 'Primera División Paraguaya', ecu: 'LigaPro', per: 'Liga 1', esp2: 'LaLiga 2', por: 'Liga Portugal', copadelrey: 'Copa del Rey',
  coppa: 'Coppa Italia', copabr: 'Copa do Brasil', u17wc: 'FIFA U-17 World Cup', acl2: 'AFC Champions League Two', ligaf: 'Liga F', wsl: "Women's Super League", gre: 'Greek Super League', pokal: 'DFB-Pokal', bundesliga2: '2. Bundesliga', libertadores: 'Copa Libertadores', sudamericana: 'Copa Sudamericana', arg2: 'Primera Nacional' };
const langOf = (lg) => Object.keys(LANG).find((k) => LANG[k].includes(lg)) || null;
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);

async function call(token, method, url, body) {
  const r = await fetch(url, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || String(r.status));
  return j;
}
function local(lang, league, home, away) {
  const L = feed.LEAGUES[league] || {}, ln = LOCAL_NAME[league] || L.name || L.label || league;
  let title = T[lang].title(home, away, ln);
  if (title.length > 100) title = T[lang].title(home, away, L.label || ln);
  return { title: cut(title, 100), description: cut(T[lang].desc(home, away, ln), 4900) };
}
if (require.main !== module) { module.exports = { local, langOf }; return; }

(async () => {
  if (process.argv[2] === '--try') { const [lg, h, a] = process.argv.slice(3); const lang = langOf(lg); console.log(lang, lang ? local(lang, lg, h, a) : 'no language'); return; }
  if (!id || !secret || !refresh) { console.log('::error::YouTube secrets are not set'); process.exit(1); }
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) { console.log(`::error::oauth ${t.error}`); process.exit(1); }
  const tok = t.access_token, ids = [];
  for (const st of ['active', 'upcoming']) ids.push(...((await call(tok, 'GET', `${API}/liveBroadcasts?part=id&broadcastStatus=${st}&broadcastType=all&maxResults=50`)).items || []).map((b) => b.id));
  if (!ids.length) return console.log('no upcoming or live broadcasts');
  let done = 0, failed = 0;
  for (let i = 0; i < ids.length; i += 50) {
    const vs = await call(tok, 'GET', `${API}/videos?part=snippet,localizations&id=${ids.slice(i, i + 50).join(',')}`);
    for (const v of vs.items || []) {
      const s = v.snippet || {}, m = /^Ref: ([a-z0-9]+)·(\d+)\s*$/m.exec(s.description || '');
      if (!m) continue;
      const lang = langOf(m[1]); if (!lang) continue;
      if (v.localizations && v.localizations[lang]) { console.log(`has ${lang}    ${v.id}  ${s.title}`); continue; }
      const L = feed.LEAGUES[m[1]]; if (!L) continue;
      let home, away;
      try {
        const sum = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${L.path}/summary?event=${m[2]}`)).json();
        const c = sum.header?.competitions?.[0]?.competitors || [];
        const H = c.find((x) => x.homeAway === 'home'), A = c.find((x) => x.homeAway === 'away');
        home = H?.team?.shortDisplayName || H?.team?.displayName; away = A?.team?.shortDisplayName || A?.team?.displayName;
      } catch (e) { /* ESPN hiccup: next run */ }
      if (!home || !away) { console.log(`::warning::${v.id}: no team names for ${m[1]}·${m[2]}`); continue; }
      const loc = { ...(v.localizations || {}), [lang]: local(lang, m[1], home, away) };
      try {
        await call(tok, 'PUT', `${API}/videos?part=snippet,localizations`, { id: v.id,
          snippet: { title: s.title, description: s.description, categoryId: s.categoryId || '17', tags: s.tags || [], defaultLanguage: 'en', ...(s.defaultAudioLanguage ? { defaultAudioLanguage: s.defaultAudioLanguage } : {}) },
          localizations: loc });
        done++; console.log(`LOCAL ${lang}  ${v.id}  ${loc[lang].title}`);
      } catch (e) { failed++; console.log(`::warning::${v.id}: ${e.message}`); }
    }
  }
  console.log(`translations added: ${done}, failed: ${failed}`);
})().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });
