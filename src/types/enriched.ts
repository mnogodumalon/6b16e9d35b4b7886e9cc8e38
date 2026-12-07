import type { Bestellpositionen } from './app';

export type EnrichedBestellpositionen = Bestellpositionen & {
  bestellungName: string;
  artikelName: string;
};
