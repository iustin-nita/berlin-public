import { FeatureProps } from '../../../types/api';
import { CategoryDef } from '../../../constants/categories';

type RawFeature = {
  id?: string | number;
  geometry?: { type?: string; coordinates?: unknown } | null;
  properties?: Record<string, unknown> | null;
};

/** Trimmed text, or undefined for null, blank and "-" placeholders in the city feeds. */
export function toText(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const text = String(value).trim();
  return text && !/^[-–]+$/.test(text) ? text : undefined;
}

/** Number, or null when missing. The feeds use German decimals ("3,7"). */
export function toNumber(value: unknown): number | null {
  const text = toText(value);
  if (!text) return null;
  const number = Number(text.replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

function toBoolean(value: unknown): boolean | null {
  const text = toText(value)?.toLowerCase();
  return text === 'ja' ? true : text === 'nein' ? false : null;
}

/** The BBQ feed answers in German: "nein" (no fee) or "Pfand" (deposit). */
function toFee(value: unknown): string | undefined {
  const text = toText(value);
  return { nein: 'Free', pfand: 'Deposit' }[text?.toLowerCase() ?? ''] ?? text;
}

/** First web address in a text, or undefined. */
export function toUrl(value: unknown): string | undefined {
  return toText(value)?.match(/https?:\/\/\S+/i)?.[0];
}

const isPosition = (value: unknown): value is [number, number] =>
  Array.isArray(value) && Number.isFinite(value[0]) && Number.isFinite(value[1]);

/**
 * Extract a [lng, lat] point from any GeoJSON geometry type.
 * For Polygon/MultiPolygon, computes a simple centroid from the first ring.
 */
function extractPoint(geometry: RawFeature['geometry']): [number, number] | null {
  const coordinates = geometry?.coordinates;
  if (!Array.isArray(coordinates)) return null;

  if (geometry?.type === 'Point' || geometry?.type === 'MultiPoint') {
    const point: unknown = geometry.type === 'Point' ? coordinates : coordinates[0];
    return isPosition(point) ? [point[0], point[1]] : null;
  }

  const ring: unknown =
    geometry?.type === 'Polygon' ? coordinates[0]
      : geometry?.type === 'MultiPolygon' ? coordinates[0]?.[0]
        : null;
  const points = Array.isArray(ring) ? ring.filter(isPosition) : [];
  if (!points.length) return null;
  const sum = points.reduce(([lng, lat], point) => [lng + point[0], lat + point[1]], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

const TITLE_FIELDS = [
  'standort', 'name', 'bezeichnung', 'bezeichn', 'badegewaes', 'kuehle_raeume',
  'namenr', 'anlage', 'titel', 'objekt', 'adresse',
];

/** Turn a Berlin WFS feature collection into the app's amenities. */
export function parseAmenities(features: RawFeature[], cat: CategoryDef): FeatureProps[] {
  return features.flatMap((feature, index) => {
    const coordinates = extractPoint(feature?.geometry);
    if (!coordinates) return [];

    const props = feature.properties ?? {};
    const district = toText(props.bezirk);
    const titleField = TITLE_FIELDS.find((field) => toText(props[field]));
    const amenity: FeatureProps = {
      id: `${cat.idPrefix}${feature.id ?? index}`,
      title: (titleField && toText(props[titleField])) || cat.label,
      description: district ?? toText(props.bezirkname) ?? toText(props.ortsteil),
      coordinates,
      type: cat.key,
    };

    switch (cat.key) {
      case 'drinking':
        amenity.drinking = {
          district,
          yearBuilt: toNumber(props.baujahr),
          fountainType: toText(props.trinkbrunnenart),
          restrictions: toText(props.einschraenkungen),
          info: toText(props.informationen),
          infoUrl: toUrl(props.informationen) ?? null,
          number: toNumber(props.nummer),
          postalCode: toNumber(props.postleitzahl),
        };
        break;
      case 'toilet':
        amenity.toilet = {
          operator: toText(props.betreiber),
          district,
          hours: toText(props.oeffnungszeiten),
          fee: toNumber(props.nutzungsentgelt),
          payment: toText(props.zahlungsart),
          hasChangingTable: toBoolean(props.wickeltisch),
          barrierFree: toBoolean(props.barrierefrei),
          barrierReduced: toBoolean(props.barrierearm),
        };
        break;
      case 'bathing':
        amenity.bathing = {
          waterQuality: toText(props.eu_einst),
          // From the bathing water profile: blooms seen in past seasons, not a live warning.
          algaeHistory: toBoolean(props.cyano) === true,
          infoUrl: toUrl(props.link),
          district,
        };
        break;
      case 'coolSpace': {
        const access = toText(props.rollstuhlgerechter_zugang)?.toLowerCase();
        amenity.coolSpace = {
          hours: toText(props.oeffnungszeiten),
          wheelchairAccess: !access ? undefined
            : access.includes('nicht') ? 'no'
              : access.includes('eingeschränkt') ? 'limited'
                : 'yes',
          spaceType: toText(props.art) ?? toText(props.typ),
          district,
        };
        break;
      }
      case 'bbq':
        amenity.bbq = {
          address: toText(props.adresse),
          bookingUrl: toUrl(props.buchen),
          fee: toFee(props.gebuehr),
          rulesUrl: toUrl(props.regeln),
          district,
        };
        break;
      case 'bikeRepair':
        amenity.bikeRepair = { district, stationType: toText(props.art) ?? toText(props.typ) };
        break;
      case 'evCharging': {
        const slots = [1, 2, 3, 4];
        const connectors = slots.flatMap((slot) => toText(props[`anschluss_${slot}`]) ?? []);
        const powers = slots.flatMap((slot) => toNumber(props[`ladeleistung_${slot}`]) ?? []);
        amenity.evCharging = {
          connectorTypes: connectors.length ? Array.from(new Set(connectors)).join(', ') : undefined,
          powerKw: powers.length ? Math.max(...powers) : null,
          operator: toText(props.betreiber),
          isPublic: toBoolean(props.oeffentlicher_raum),
          address: toText(props.adresse),
        };
        break;
      }
      case 'playground':
        amenity.playground = {
          area: toNumber(props.katasterfl) || null,
          details: toText(props.namezusatz),
          district: toText(props.bezirkname) ?? district,
        };
        break;
    }
    return [amenity];
  });
}
