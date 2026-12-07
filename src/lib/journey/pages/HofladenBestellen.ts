/**
 * useHofladenBestellenPage — the workings of the public page „hofladen-bestellen“, generated from the plan.
 *
 * Kunden sehen alle Artikel mit Foto, Preis und Einheit. Ausverkaufte Artikel (verfügbare Menge 0) bleiben sichtbar und sind als ausverkauft erkennbar. Der Kunde wählt Artikel und gibt je Artikel eine Menge ein, ein Artikel kann mehrfach als eigene Position hinzukommen. Er sieht sofort die voraussichtliche Summe je Position, wählt den Abholtag (Freitag oder Samstag), gibt Vorname, Nachname, Telefon und optional eine Bemerkung an. Alles kommt als eine Bestellung mit allen Positionen an. Bestellt werden darf nicht mehr als verfügbar ist, das prüft ein Werkzeug bei der Position.
 *
 * A surface draws what this returns and nothing else: it loads no config, makes no port,
 * reads no link and sends nothing itself.
 *
 *   const page = useHofladenBestellenPage();
 *   switch (page.state) { case 'open': …; case 'sent': …; case 'empty': …; … }
 *
 * States: loading · unavailable (not published, or it could not be read — `retry`) ·
 * missing-link (opened without its record, or the record is gone) · empty (nothing to answer
 * right now) · open (the visitor makes the entry) · sent (just sent — `entry.another()`).
 */
import type { JourneyRecord } from '@/lib/journey';
import { usePublicEntry, type PublicEntryView } from '@/lib/journey/usePublicEntry';
import type { EntityKey } from '@/lib/journey/rules';
import type { PublicPageBase } from '@/lib/journey/usePublicPage';
import { frameHeading, frameState, usePageFacts, usePageFrame } from '@/lib/journey/pageFrame';
import { ENTRIES } from '@/config/entries';

export const HofladenBestellenSlug = 'hofladen-bestellen';

export type HofladenBestellenState = 'loading' | 'unavailable' | 'missing-link' | 'empty' | 'open' | 'sent';
export type HofladenBestellenFactKey = never;

export interface HofladenBestellenFact {
  key: HofladenBestellenFactKey;
  /** the field's label in the structure */
  label: string;
  /** the value as text (dates and choices formatted); never empty — an empty field is no fact */
  text: string;
}

export interface HofladenBestellenPage {
  state: HofladenBestellenState;
  /** the link record's name, else the page's own title */
  heading: string;
  /** the page's sentence under the heading (the owner's words, Seitenverwaltung) */
  lead: string;
  /** what the page says about its link record, in the plan's order; only filled fields */
  facts: HofladenBestellenFact[];
  fact(key: HofladenBestellenFactKey): string;
  /** the link record, once read */
  record: JourneyRecord | null;
  /** the entry: the shown record, the visitor's input and send, what was sent, the entries so far */
  entry: PublicEntryView;
  retry(): void;
  base: PublicPageBase;
}

const FACTS: Array<{ key: HofladenBestellenFactKey; label: string }> = [];
const HEAD: EntityKey | null = null;
/** the design's steps: the visitor fields each step asks — [] = one card (checked against the page before the code) */
const STEPS: string[][] = [["abholtag"], ["kunde_vorname", "kunde_nachname", "telefon", "bemerkung"]];
/** the design's last step „Alles richtig?“ before the send */
const REVIEW = true;

export function useHofladenBestellenPage(): HofladenBestellenPage {
  // the frame (base, door, link record, facts), then the page's one section with its send
  const frame = usePageFrame(HofladenBestellenSlug, HEAD);
  const { base, record } = frame;
  const entry = usePublicEntry({ port: base.port, spec: ENTRIES[HofladenBestellenSlug], linkedId: base.linkedId, draftKey: HofladenBestellenSlug, steps: STEPS, review: REVIEW });
  const { facts, fact } = usePageFacts(record, FACTS);
  const state: HofladenBestellenState = frameState(base, frame.head)
    ?? (entry.status === 'loading' ? 'loading'
      : entry.status === 'error' ? 'unavailable'
        : entry.status === 'done' ? 'sent'
          : entry.status === 'empty' ? 'empty' : 'open');
  return {
    state,
    heading: frameHeading(base, record, null),
    lead: base.description,
    facts,
    fact,
    record,
    entry,
    retry: () => { frame.reloadHead(); entry.reload(); },
    base,
  };
}
