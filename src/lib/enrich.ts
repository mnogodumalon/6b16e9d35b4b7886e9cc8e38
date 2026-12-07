import type { EnrichedBestellpositionen } from '@/types/enriched';
import type { Artikel, Bestellpositionen, Bestellungen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface BestellpositionenMaps {
  bestellungenMap: Map<string, Bestellungen>;
  artikelMap: Map<string, Artikel>;
}

export function enrichBestellpositionen(
  bestellpositionen: Bestellpositionen[],
  maps: BestellpositionenMaps
): EnrichedBestellpositionen[] {
  return bestellpositionen.map(r => ({
    ...r,
    bestellungName: resolveDisplay(r.fields.bestellung, maps.bestellungenMap, 'kunde_vorname'),
    artikelName: resolveDisplay(r.fields.artikel, maps.artikelMap, 'artikel_name'),
  }));
}
