// League colour themes (owner's request, 7 Nov 2026): every card, Short, Reel and thumbnail about one competition uses
// that competition's own colour scheme (close to its official brand palette) instead of the generic ScoreBuzz look.
// COLOURS ONLY: never the league's logo, wordmark artwork or proprietary typeface (trademarks); the league name is
// written as plain text. Club crests (ESPN team.logo) stay as before.
// Set "league" on an item in posts.json / shorts.json / videos.json to one of the keys below.
const THEMES = {
  epl:        { name: 'Premier League',   primary: '#37003C', accent: '#00FF85', ink: '#37003C', text: '#37003C', hot: '#E90052', tint: '#F5EEF6' },
  ucl:        { name: 'Champions League', primary: '#0B1446', accent: '#7FD6FF', ink: '#0B1446', text: '#1F3A9E', hot: '#C9D3E6', tint: '#EEF1FA' },
  uel:        { name: 'Europa League',    primary: '#161616', accent: '#F26F21', ink: '#161616', text: '#D9581A', hot: '#F26F21', tint: '#FAF1EA' },
  uecl:       { name: 'Conference League', primary: '#101010', accent: '#19E68C', ink: '#101010', text: '#0E9E5C', hot: '#19E68C', tint: '#ECF8F1' },
  laliga:     { name: 'LaLiga',           primary: '#121212', accent: '#FF4B44', ink: '#FFFFFF', text: '#E0352E', hot: '#FF4B44', tint: '#FBEFEE' },
  seriea:     { name: 'Serie A',          primary: '#0B1F4B', accent: '#00C3E3', ink: '#0B1F4B', text: '#0057B8', hot: '#00C3E3', tint: '#EDF2FA' },
  bundesliga: { name: 'Bundesliga',       primary: '#D20515', accent: '#FFFFFF', ink: '#D20515', text: '#C00012', hot: '#D20515', tint: '#F8EFEF', logo: '#FFFFFF' },
  ligue1:     { name: 'Ligue 1',          primary: '#091C3E', accent: '#DAE025', ink: '#091C3E', text: '#1A3A7A', hot: '#DAE025', tint: '#EEF1F6' },
  mls:        { name: 'MLS',              primary: '#0B0B0B', accent: '#E8E8E8', ink: '#0B0B0B', text: '#1B1B1B', hot: '#A7A9AC', tint: '#F3F3F3' },
  nfl:        { name: 'NFL',              primary: '#013369', accent: '#D50A0A', ink: '#FFFFFF', text: '#013369', hot: '#D50A0A', tint: '#EEF2F8' },
  ncaaf:      { name: 'College Football', primary: '#1B365D', accent: '#F2C14E', ink: '#1B365D', text: '#1B365D', hot: '#F2C14E', tint: '#F1F3F7' },
  nba:        { name: 'NBA',              primary: '#1D428A', accent: '#C8102E', ink: '#FFFFFF', text: '#1D428A', hot: '#C8102E', tint: '#EEF2FA' },
  nhl:        { name: 'NHL',              primary: '#111111', accent: '#A2AAAD', ink: '#111111', text: '#111111', hot: '#A2AAAD', tint: '#F2F3F4' },
  mlb:        { name: 'MLB',              primary: '#041E42', accent: '#BF0D3E', ink: '#FFFFFF', text: '#041E42', hot: '#BF0D3E', tint: '#EEF1F6' },
  ufc:        { name: 'UFC',              primary: '#111111', accent: '#D20A0A', ink: '#FFFFFF', text: '#D20A0A', hot: '#D20A0A', tint: '#F6F0F0' },
  // the free-slot football competitions (28 Nov 2026), colours as on their stream pages
  champ:      { name: 'EFL Championship', primary: '#0B1E4D', accent: '#F5C400', ink: '#0B1E4D', text: '#0B1E4D', hot: '#F5C400', tint: '#EEF1F8' },
  eredivisie: { name: 'Eredivisie',       primary: '#002B5C', accent: '#FF5A6E', ink: '#FFFFFF', text: '#002B5C', hot: '#E4002B', tint: '#EEF2F8' },
  ligamx:     { name: 'Liga MX',          primary: '#0B3D2E', accent: '#FF4D5E', ink: '#FFFFFF', text: '#0B3D2E', hot: '#C8102E', tint: '#EEF5F1' },
  arg:        { name: 'Liga Profesional', primary: '#1B4F9C', accent: '#9CCBF0', ink: '#0B2545', text: '#1B4F9C', hot: '#75AADB', tint: '#EEF3FA' },
  col:        { name: 'Primera A',        primary: '#00338D', accent: '#FCD116', ink: '#00338D', text: '#00338D', hot: '#CE1126', tint: '#EEF1F8' },
  chi:        { name: 'Primera División', primary: '#0039A6', accent: '#FF5A4E', ink: '#FFFFFF', text: '#0039A6', hot: '#D52B1E', tint: '#EEF1F9' },
  aleague:    { name: 'A-League',         primary: '#1A1A1A', accent: '#F26522', ink: '#1A1A1A', text: '#C24E14', hot: '#F26522', tint: '#F6F1EE' },
  ksa:        { name: 'Saudi Pro League', primary: '#0B5D3B', accent: '#C9A227', ink: '#FFFFFF', text: '#0B5D3B', hot: '#C9A227', tint: '#EEF5F1' },
  bol:        { name: 'Bolivian División Profesional', primary: '#007934', accent: '#F9E300', ink: '#FFFFFF', text: '#00662C', hot: '#D52B1E', tint: '#EFF7F1' },
  par:        { name: 'Paraguayan Primera División', primary: '#0038A8', accent: '#D52B1E', ink: '#FFFFFF', text: '#0038A8', hot: '#D52B1E', tint: '#EEF2FA' },
  por:        { name: 'Liga Portugal', primary: '#0A2D6E', accent: '#00C2A8', ink: '#FFFFFF', text: '#0A2D6E', hot: '#00C2A8', tint: '#EEF2F8' },
  esp2:       { name: 'LaLiga2', primary: '#1B1B1B', accent: '#E4002B', ink: '#FFFFFF', text: '#B8001F', hot: '#E4002B', tint: '#F6F0F0' },
  bel:        { name: 'Belgian Pro League', primary: '#111111', accent: '#E30613', ink: '#FFFFFF', text: '#B3050F', hot: '#FDDA24', tint: '#F7F1F1' },
  acle:       { name: 'AFC Champions League', primary: '#0A2A6B', accent: '#F5B700', ink: '#0A2A6B', text: '#0A2A6B', hot: '#F5B700', tint: '#EEF1F8' },
  acl2:       { name: 'AFC Champions League Two', primary: '#0A2A6B', accent: '#F5B700', ink: '#0A2A6B', text: '#0A2A6B', hot: '#F5B700', tint: '#EEF1F8' },
  libertadores: { name: 'Copa Libertadores', primary: '#101010', accent: '#C9A227', ink: '#101010', text: '#8E6F12', hot: '#C9A227', tint: '#F5F3EC' },
  sudamericana: { name: 'Copa Sudamericana', primary: '#0B2545', accent: '#00A3E0', ink: '#0B2545', text: '#0B2545', hot: '#00A3E0', tint: '#EDF3F8' },
  league1:    { name: 'EFL League One', primary: '#0B1E4D', accent: '#E4002B', ink: '#FFFFFF', text: '#0B1E4D', hot: '#E4002B', tint: '#F4F4F4' },
  league2:    { name: 'EFL League Two', primary: '#0B1E4D', accent: '#00A859', ink: '#FFFFFF', text: '#0B1E4D', hot: '#00A859', tint: '#F4F4F4' },
  facup:      { name: 'FA Cup', primary: '#0A1F44', accent: '#D4AF37', ink: '#FFFFFF', text: '#0A1F44', hot: '#D4AF37', tint: '#F4F4F4' },
  eflcup:     { name: 'EFL Cup', primary: '#00843D', accent: '#FFFFFF', ink: '#FFFFFF', text: '#00843D', hot: '#FFFFFF', tint: '#F4F4F4' },
  spl:        { name: 'Scottish Premiership', primary: '#1D2A5C', accent: '#7A2C8A', ink: '#FFFFFF', text: '#1D2A5C', hot: '#7A2C8A', tint: '#F4F4F4' },
  sco2:       { name: 'Scottish Championship', primary: '#1D2A5C', accent: '#00A3E0', ink: '#FFFFFF', text: '#1D2A5C', hot: '#00A3E0', tint: '#F4F4F4' },
  tur:        { name: 'Turkish Süper Lig', primary: '#C8102E', accent: '#FFFFFF', ink: '#FFFFFF', text: '#C8102E', hot: '#FFFFFF', tint: '#F4F4F4' },
  aut:        { name: 'Austrian Bundesliga', primary: '#B4001E', accent: '#FFFFFF', ink: '#FFFFFF', text: '#B4001E', hot: '#FFFFFF', tint: '#F4F4F4' },
  den:        { name: 'Danish Superliga', primary: '#0A2240', accent: '#C8102E', ink: '#FFFFFF', text: '#0A2240', hot: '#C8102E', tint: '#F4F4F4' },
  nor:        { name: 'Norwegian Eliteserien', primary: '#002868', accent: '#EF2B2D', ink: '#FFFFFF', text: '#002868', hot: '#EF2B2D', tint: '#F4F4F4' },
  swe:        { name: 'Swedish Allsvenskan', primary: '#005293', accent: '#FECB00', ink: '#FFFFFF', text: '#005293', hot: '#FECB00', tint: '#F4F4F4' },
  serieb:     { name: 'Serie B', primary: '#1B1B1B', accent: '#00A859', ink: '#FFFFFF', text: '#1B1B1B', hot: '#00A859', tint: '#F4F4F4' },
  bundesliga2:{ name: '2. Bundesliga', primary: '#1B1B1B', accent: '#D20515', ink: '#FFFFFF', text: '#1B1B1B', hot: '#D20515', tint: '#F4F4F4' },
  ligue2:     { name: 'Ligue 2', primary: '#091C3E', accent: '#00C1D5', ink: '#FFFFFF', text: '#091C3E', hot: '#00C1D5', tint: '#F4F4F4' },
  ned2:       { name: 'Dutch Eerste Divisie', primary: '#002B5C', accent: '#F7A600', ink: '#FFFFFF', text: '#002B5C', hot: '#F7A600', tint: '#F4F4F4' },
  jpn:        { name: 'J1 League', primary: '#1B1B1B', accent: '#E60012', ink: '#FFFFFF', text: '#1B1B1B', hot: '#E60012', tint: '#F4F4F4' },
  ecu:        { name: 'LigaPro Ecuador', primary: '#003893', accent: '#FFD100', ink: '#FFFFFF', text: '#003893', hot: '#FFD100', tint: '#F4F4F4' },
  per:        { name: 'Peruvian Liga 1', primary: '#D91023', accent: '#FFFFFF', ink: '#FFFFFF', text: '#D91023', hot: '#FFFFFF', tint: '#F4F4F4' },
  cafcl:      { name: 'CAF Champions League', primary: '#0B3D2E', accent: '#D4AF37', ink: '#FFFFFF', text: '#0B3D2E', hot: '#D4AF37', tint: '#F4F4F4' },
  copadelrey: { name: 'Copa del Rey', primary: '#8B0000', accent: '#F1BF00', ink: '#FFFFFF', text: '#8B0000', hot: '#F1BF00', tint: '#F4F4F4' },
  copabr:     { name: 'Copa do Brasil',   primary: '#0B3D1E', accent: '#FFDF00', ink: '#0B3D1E', text: '#0B3D1E', hot: '#FFDF00', tint: '#EEF5EF' },
  u17wc:      { name: 'FIFA U-17 World Cup', primary: '#0B2E59', accent: '#C9A227', ink: '#0B2E59', text: '#0B2E59', hot: '#C9A227', tint: '#EEF2F8' },
  ligaf:      { name: 'Liga F', primary: '#2B1A5A', accent: '#FF4F6D', ink: '#2B1A5A', text: '#2B1A5A', hot: '#FF4F6D', tint: '#F3F0F8' },
  wsl:        { name: "Women's Super League", primary: '#1D1340', accent: '#00C2B8', ink: '#1D1340', text: '#1D1340', hot: '#00C2B8', tint: '#EFEFF6' },
  gre:        { name: 'Greek Super League', primary: '#0D3B8C', accent: '#4FA3FF', ink: '#0D3B8C', text: '#0D3B8C', hot: '#4FA3FF', tint: '#EEF3FA' },
  coppa:      { name: 'Coppa Italia', primary: '#0B3D91', accent: '#00A859', ink: '#FFFFFF', text: '#0B3D91', hot: '#00A859', tint: '#F4F4F4' },
  pokal:      { name: 'DFB-Pokal', primary: '#1B1B1B', accent: '#D4AF37', ink: '#FFFFFF', text: '#1B1B1B', hot: '#D4AF37', tint: '#F4F4F4' },
  isl:        { name: 'Indian Super League', primary: '#1E1E5C', accent: '#F26522', ink: '#FFFFFF', text: '#1E1E5C', hot: '#F26522', tint: '#F4F4F4' },
  rpl:        { name: 'Russian Premier League', primary: '#1C3F94', accent: '#D52B1E', ink: '#FFFFFF', text: '#1C3F94', hot: '#D52B1E', tint: '#F4F4F4' },
  natl:       { name: 'English National League', primary: '#0B1E4D', accent: '#E4002B', ink: '#FFFFFF', text: '#0B1E4D', hot: '#E4002B', tint: '#F4F4F4' },
  arg2:       { name: 'Primera Nacional', primary: '#6CACE4', accent: '#1B1B1B', ink: '#FFFFFF', text: '#6CACE4', hot: '#1B1B1B', tint: '#F4F4F4' },
  bra:        { name: 'Brasileirão',      primary: '#0B3D1E', accent: '#FFDF00', ink: '#0B3D1E', text: '#0B3D1E', hot: '#FFDF00', tint: '#EEF5EF' },
  f1:         { name: 'Formula 1',        primary: '#15151E', accent: '#E10600', ink: '#FFFFFF', text: '#E10600', hot: '#E10600', tint: '#F6F0F0' },
};
const ALIAS = { 'premier-league': 'epl', 'eng.1': 'epl', 'uefa.champions': 'ucl', 'uefa.europa': 'uel', 'uefa.europa.conf': 'uecl', 'esp.1': 'laliga', 'ita.1': 'seriea', 'ger.1': 'bundesliga', 'fra.1': 'ligue1', 'usa.1': 'mls', 'college-football': 'ncaaf', cfb: 'ncaaf', racing: 'f1', mma: 'ufc' };

function theme(key) {
  if (!key) return null;
  const k = String(key).toLowerCase();
  return THEMES[k] || THEMES[ALIAS[k]] || null;
}

// Overrides the sport colours (s = { color, ink, text }) with the league's.
function apply(s, t) {
  return t ? { ...s, tag: t.name.toUpperCase(), color: t.accent, ink: t.ink, text: t.text } : s;
}

// Extra CSS appended last inside <style>: league-coloured header/footer bars, page tint, chips and accents.
// Selectors cover make_cards.js, make_shorts.js and make_thumbs.js (unknown ones are harmless).
function css(t) {
  if (!t) return '';
  return `
  /* league theme: ${t.name} */
  body{background:${t.tint}}
  .bar,.fbar,#hbar,#fbar,.hbar{background:${t.primary}}
  #bar{background:${t.hot}}
  .logo b,footer b,.url{color:${t.logo || '#C6F432'}} /* ScoreBuzz lime stays readable on every dark league bar */
  .tag{background:${t.accent};color:${t.ink};box-shadow:0 0 0 3px ${t.primary}}
  .kicker{background:${t.hot};color:${t.hot === '#A7A9AC' || t.hot === '#C9D3E6' || t.hot === '#DAE025' || t.hot === '#00FF85' || t.hot === '#19E68C' || t.hot === '#F2C14E' || t.hot === '#A2AAAD' || t.hot === '#00C3E3' ? t.primary : '#FFFFFF'}}
  .bbadge{background:${t.primary};color:#fff}
  .tb,.bb{background:${t.primary};color:#fff}
  .glow,#glow{background:radial-gradient(ellipse at 85% 15%,${t.hot}26,transparent 50%),radial-gradient(ellipse at 5% 95%,${t.primary}1f,transparent 55%)}
  .burst{background:radial-gradient(circle at 50% 50%,${t.hot}33 0%,${t.primary}12 32%,transparent 56%)}
  .stripe{background:${t.primary};opacity:.1}`;
}

module.exports = { THEMES, theme, apply, css };
