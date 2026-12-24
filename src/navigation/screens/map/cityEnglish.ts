/**
 * English for the fixed German values in the city's feeds. Names, addresses and
 * anything unknown stay in German: a half translated text would be worse.
 * The app keeps the German originals and translates only what it shows.
 */

const VALUES: Record<string, string> = {
  // Drinking fountains: notices and types
  'zur zeit wegen reparatur außer betrieb': 'Out of service for repair',
  'wegen baumaßnahme der db ag außer betrieb': 'Out of service due to construction work by DB AG',
  'wegen baumaßnahme der nbb außer betrieb': 'Out of service due to construction work by NBB',
  'brunnen für jogger': 'Fountain for joggers',
  // Toilets: payment and operators
  bar: 'Cash',
  bargeld: 'Cash',
  'karte/app': 'Card or app',
  'bar/karte': 'Cash or card',
  'bargeld/karte': 'Cash or card',
  'bar/karte/paypal': 'Cash, card or PayPal',
  bezirk: 'District',
  pächter: 'Leaseholder',
};

const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

/** English for a fixed value, or the value itself. */
export function valueInEnglish(value: string): string {
  return VALUES[normalize(value)] ?? value;
}

// Longer phrases that word by word would come out wrong.
const PHRASES: Record<string, string> = {
  '24h': '24 hours',
  'winterschließzeit bei temperaturen unter 4 bis 5 grad minus oder langanhaltenden frost':
    'Closed in winter below about -4 to -5 °C or in long frost',
  'mit schlüssel während trauerfeiern': 'With a key during funerals',
  'während öffnungszeiten friedhof': 'During cemetery opening hours',
  'während der öffnungszeiten des friedhofs': 'During cemetery opening hours',
  'während der öffnungszeiten der gartenanlage': 'During the opening hours of the gardens',
  'während der öffnungszeiten des kiosks': 'during kiosk opening hours',
  'öffnungszeiten tempelhofer feld': 'Opening hours of Tempelhofer Feld',
  'öffnungszeiten des bürgeramts': 'opening hours of the citizens’ office',
  'öffnungszeiten des parks': 'Opening hours of the park',
  'öffnungszeiten biergarten': 'Opening hours of the beer garden',
  'öffnungszeiten pächter': 'Opening hours of the leaseholder',
  'öffnungszeiten restaurant': 'Opening hours of the restaurant',
  'bei öffnung des kiosks': 'When the kiosk is open',
  'bei öffnung des restaurants': 'When the restaurant is open',
  'bei öffnung der bar': 'When the bar is open',
  'nur während betriebsablauf': 'Only during working hours',
  'türen offen': 'Doors open',
  'über die weihnachtszeit geschlossen': 'Closed over Christmas',
  'bei veranstaltungen (termine werden über website vom olympiastadion abgerufen)':
    'During events (dates on the Olympiastadion website)',
  'bei veranstaltungen (e-mail verteiler des veranstalters)': 'During events (dates from the organiser)',
  'anlagen öffnen ca. 2h vor veranstaltungen': 'Opens about 2 hours before events',
  'öffnung ca. 4h vor veranstaltungsbeginn': 'Opens about 4 hours before events,',
  'personalbesetzung 2h vor beginn': 'staffed from 2 hours before',
  'schließung ca. 1h nach veranstaltungsende': 'Closes about 1 hour after events',
};

const WORDS: Record<string, string> = {
  mo: 'Mon', di: 'Tue', mi: 'Wed', do: 'Thu', fr: 'Fri', sa: 'Sat', so: 'Sun', we: 'Sat-Sun',
  montag: 'Monday', dienstag: 'Tuesday', mittwoch: 'Wednesday', donnerstag: 'Thursday',
  freitag: 'Friday', samstag: 'Saturday', sonntag: 'Sunday',
  januar: 'January', februar: 'February', märz: 'March', april: 'April', mai: 'May', juni: 'June', juli: 'July',
  august: 'August', september: 'September', oktober: 'October', november: 'November', dezember: 'December',
  sept: 'Sept', okt: 'Oct', nov: 'Nov', dez: 'Dec',
  frühling: 'Spring', sommer: 'Summer', herbst: 'Autumn', winter: 'Winter',
  täglich: 'Daily', tgl: 'Daily', ganzjährig: 'All year', geschlossen: 'Closed', zusätzlich: 'also',
  feiertag: 'public holidays', feiertage: 'public holidays', und: 'and', bis: 'to',
  // "Uhr" (o'clock), with the two spellings the feed contains by mistake
  uhr: '', uhe: '', uh: '',
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const TOKEN = new RegExp(
  [
    ...Object.keys(PHRASES).sort((a, b) => b.length - a.length).map(escape),
    '\\d{3,}|\\d{1,2}\\.\\d{1,2}\\.', // a year or a date (01.06.), which is no time of day
    '\\d{1,2}[.:]\\d{1,2}', // 7.30, 12:0
    '\\d{1,2}h?', // 8, 8h
    '[a-zäöüß]+\\.?',
  ].join('|'),
  'gi'
);

/** Opening hours or a season in English, or the text itself when any word is unknown. */
export function hoursInEnglish(text: string): string {
  let understood = true;
  const english = text.replace(TOKEN, (match) => {
    const phrase = PHRASES[normalize(match)];
    if (phrase !== undefined) return phrase;
    const time = match.match(/^(\d{1,2})(?:[.:](\d{1,2}))?h?$/i);
    if (time && Number(time[1]) <= 24) return `${time[1]}:${(time[2] ?? '').padEnd(2, '0')}`;
    const word = WORDS[match.toLowerCase().replace(/\.$/, '')];
    if (word === undefined) understood = false;
    return word ?? match;
  });
  if (!understood) return text;
  return english
    .replace(/(\d) ?[-–] ?(?=\d)/g, '$1-')
    .replace(/,(?=\S)/g, ', ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?(\n) ?/g, '$1')
    .replace(/ (?=[,;:)]|$)/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
