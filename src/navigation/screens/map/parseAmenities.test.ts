import { CATEGORIES, CategoryKey } from '../../../constants/categories';
import { parseAmenities, toNumber, toText, toUrl } from './parseAmenities';

const parse = (key: CategoryKey, properties: Record<string, unknown>) =>
  parseAmenities([{ id: 'x.1', geometry: { type: 'Point', coordinates: [13.4, 52.5] }, properties }], CATEGORIES[key])[0];

test('reads German decimals and treats missing values as unknown, not zero', () => {
  expect(toNumber('3,7')).toBe(3.7);
  expect(toNumber(0)).toBe(0);
  for (const missing of [null, undefined, '', ' ', '-', 'k.A.']) expect(toNumber(missing)).toBeNull();
});

test('drops blank and placeholder text', () => {
  expect(toText(' Bolzplatz ')).toBe('Bolzplatz');
  expect(toText(' ')).toBeUndefined();
  expect(toText('-')).toBeUndefined();
  expect(toUrl('Link: https://www.bwb.de/de/trinkbrunnen.php  ')).toBe('https://www.bwb.de/de/trinkbrunnen.php');
});

test('shows the highest charging power and each connector once', () => {
  const { evCharging } = parse('evCharging', {
    adresse: 'Behrenstr. 71', oeffentlicher_raum: 'nein',
    anschluss_1: 'AC Typ 2 Steckdose', anschluss_2: 'AC Typ 2 Steckdose',
    ladeleistung_1: '3,7', ladeleistung_2: null,
  });
  expect(evCharging).toMatchObject({ powerKw: 3.7, connectorTypes: 'AC Typ 2 Steckdose', isPublic: false });
});

test('offers BBQ booking only when the feed has a web address', () => {
  expect(parse('bbq', { bezeichn: 'Grillwiese ', buchen: '-' }).bbq?.bookingUrl).toBeUndefined();
  expect(parse('bbq', { buchen: 'https://example.org/book' }).bbq?.bookingUrl).toBe('https://example.org/book');
  expect(parse('bbq', { bezeichn: 'Grillwiese ' }).title).toBe('Grillwiese');
  expect(parse('bbq', { gebuehr: 'nein' }).bbq?.fee).toBe('Free');
  expect(parse('bbq', { gebuehr: '5 €' }).bbq?.fee).toBe('5 €');
  expect(parse('bbq', {}).bbq?.fee).toBeUndefined();
});

test('keeps limited wheelchair access apart from full access', () => {
  const access = (value: unknown) => parse('coolSpace', { rollstuhlgerechter_zugang: value }).coolSpace?.wheelchairAccess;
  expect(access('rollstuhlgerecht')).toBe('yes');
  expect(access('eingeschränkt rollstuhlgerecht')).toBe('limited');
  expect(access('nicht rollstuhlgerecht')).toBe('no');
  expect(access(null)).toBeUndefined();
});

test('reads algae history in any letter case and keeps out-of-order notices', () => {
  expect(parse('bathing', { cyano: 'Ja' }).bathing?.algaeHistory).toBe(true);
  expect(parse('bathing', { cyano: null }).bathing?.algaeHistory).toBe(false);
  expect(parse('drinking', { einschraenkungen: 'zur Zeit wegen Reparatur außer Betrieb' }).drinking?.restrictions)
    .toBe('zur Zeit wegen Reparatur außer Betrieb');
});

test('uses the centre of areas and skips features without a position', () => {
  const area = { type: 'Polygon', coordinates: [[[13, 52], [14, 52], [14, 53], [13, 53]]] };
  const result = parseAmenities([{ id: 1, geometry: area, properties: {} }, { id: 2, geometry: null }], CATEGORIES.playground);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ id: 'play_1', title: 'Playgrounds', coordinates: [13.5, 52.5] });
});
