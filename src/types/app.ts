import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Artikel {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    artikel_name?: string;
    kategorie?: LookupValue;
    einheit?: LookupValue;
    preis?: number;
    foto?: string;
    verfuegbare_menge?: number;
    beschreibung?: string;
  };
}

export interface Bestellungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    kunde_vorname?: string;
    kunde_nachname?: string;
    telefon?: string;
    abholtag?: string; // Format: YYYY-MM-DD oder ISO String
    bemerkung?: string;
    gesamtsumme?: number;
    status?: LookupValue;
  };
}

export interface Bestellpositionen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    bestellung?: RecordUrl; // applookup -> URL zu 'Bestellungen' Record
    artikel?: RecordUrl; // applookup -> URL zu 'Artikel' Record
    menge?: number;
    einzelpreis?: number;
    zeilensumme?: number;
  };
}

export const APP_IDS = {
  ARTIKEL: '6b16e9ad6cea2b279ab1e8fd',
  BESTELLUNGEN: '6b16e9b909505484acc1e4cc',
  BESTELLPOSITIONEN: '6b16e9bec28b5afa2ea2e826',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'artikel': {
    kategorie: [{ key: "eier", get label() { return lookupLabel('artikel', 'kategorie', "eier") ?? "Eier"; } }, { key: "kartoffeln", get label() { return lookupLabel('artikel', 'kategorie', "kartoffeln") ?? "Kartoffeln"; } }, { key: "gemuese", get label() { return lookupLabel('artikel', 'kategorie', "gemuese") ?? "Gemüse"; } }, { key: "honig", get label() { return lookupLabel('artikel', 'kategorie', "honig") ?? "Honig"; } }, { key: "aepfel_most", get label() { return lookupLabel('artikel', 'kategorie', "aepfel_most") ?? "Äpfel und Most"; } }, { key: "sonstiges", get label() { return lookupLabel('artikel', 'kategorie', "sonstiges") ?? "Sonstiges"; } }],
    einheit: [{ key: "stueck", get label() { return lookupLabel('artikel', 'einheit', "stueck") ?? "Stück"; } }, { key: "kg", get label() { return lookupLabel('artikel', 'einheit', "kg") ?? "kg"; } }, { key: "glas", get label() { return lookupLabel('artikel', 'einheit', "glas") ?? "Glas"; } }, { key: "packung_10", get label() { return lookupLabel('artikel', 'einheit', "packung_10") ?? "10er-Packung"; } }],
  },
  'bestellungen': {
    status: [{ key: "neu", get label() { return lookupLabel('bestellungen', 'status', "neu") ?? "Neu"; } }, { key: "gepackt", get label() { return lookupLabel('bestellungen', 'status', "gepackt") ?? "Gepackt"; } }, { key: "abgeholt", get label() { return lookupLabel('bestellungen', 'status', "abgeholt") ?? "Abgeholt"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'artikel': {
    'artikel_name': 'string/text',
    'kategorie': 'lookup/select',
    'einheit': 'lookup/select',
    'preis': 'number',
    'foto': 'file',
    'verfuegbare_menge': 'number',
    'beschreibung': 'string/textarea',
  },
  'bestellungen': {
    'kunde_vorname': 'string/text',
    'kunde_nachname': 'string/text',
    'telefon': 'string/tel',
    'abholtag': 'date/date',
    'bemerkung': 'string/textarea',
    'gesamtsumme': 'number',
    'status': 'lookup/radio',
  },
  'bestellpositionen': {
    'bestellung': 'applookup/select',
    'artikel': 'applookup/select',
    'menge': 'number',
    'einzelpreis': 'number',
    'zeilensumme': 'number',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateArtikel = StripLookup<Artikel['fields']>;
export type CreateBestellungen = StripLookup<Bestellungen['fields']>;
export type CreateBestellpositionen = StripLookup<Bestellpositionen['fields']>;