/**
 * Bestellung packen — 3-Schritt-Wizard.
 * Steps: 1) Neue Bestellung nach Abholtag wählen → 2) Positionen prüfen und Ware packen → 3) Auf „gepackt“ setzen.
 * Reads: bestellungen (Pick), bestellpositionen, artikel (nur Anzeige). Writes: bestellungen.status (update via Flow-Hook).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconPackage, IconCheck } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldDate, fieldRef, fieldLookup, refFilter, useLiveList } from '@/lib/journey';
import { useBestellungPackenFlow } from '@/lib/journey/flows/BestellungPacken';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

function dayText(iso: string | null): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy');
  } catch {
    return iso;
  }
}

export default function BestellungPackenPage() {
  const [step, setStep] = useState(1);
  const [packed, setPacked] = useState<Record<string, boolean>>({});

  const flow = useBestellungPackenFlow({
    steps: { bestellungen: 1 },
    items: {
      bestellungen: r => {
        const name = `${fieldText(r, 'kunde_vorname')} ${fieldText(r, 'kunde_nachname')}`.trim();
        const sum = fieldNumber(r, 'gesamtsumme');
        const tag = dayText(fieldDate(r, 'abholtag'));
        return {
          id: r.id,
          title: name || tx('Ohne Namen'),
          subtitle: [tag ? tx`Abholung ${tag}` : '', fieldText(r, 'telefon')].filter(Boolean).join(' · '),
          stats: sum != null ? [{ label: tx('Summe'), value: formatCurrency(sum) }] : undefined,
        };
      },
    },
  });

  const bestellId = flow.pick('bestellungen').selectedId ?? null;
  const bestellung = bestellId ? flow.picks.bestellungen.recordOf(bestellId) : undefined;

  const positionen = useLiveList(flow.port, 'bestellpositionen', {
    intervalMs: 0,
    list: { filter: bestellId ? refFilter('bestellung', bestellId) : undefined },
    enabled: Boolean(bestellId),
  });
  const artikel = useLiveList(flow.port, 'artikel', { intervalMs: 0, enabled: Boolean(bestellId) });

  const artikelById = useMemo(() => {
    const m = new Map<string, { name: string; einheit: string }>();
    for (const a of artikel.records) {
      m.set(a.id, { name: fieldText(a, 'artikel_name'), einheit: fieldLookup(a, 'einheit')?.label ?? '' });
    }
    return m;
  }, [artikel.records]);

  const rows = positionen.records.map(p => {
    const a = artikelById.get(fieldRef(p, 'artikel') ?? '');
    return {
      id: p.id,
      name: a?.name || tx('Artikel'),
      einheit: a?.einheit ?? '',
      menge: fieldNumber(p, 'menge'),
      summe: fieldNumber(p, 'zeilensumme'),
    };
  });
  const packedCount = rows.filter(r => packed[r.id]).length;
  const loadingRows = positionen.loading || artikel.loading;

  const customer = bestellung
    ? `${fieldText(bestellung, 'kunde_vorname')} ${fieldText(bestellung, 'kunde_nachname')}`.trim()
    : '';
  const pickupDay = bestellung ? dayText(fieldDate(bestellung, 'abholtag')) : '';

  return (
    <IntentWizardShell
      title={tx('Bestellung packen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine neue Bestellung packen und als bereitliegend markieren.'),
        needs: [tx('Die Ware der Bestellung')],
      }}
    >
      <WizardStep label={tx('Bestellung')} description={tx('Welche neue Bestellung packst du? Sie sind nach Abholtag sortiert.')}>
        <EntitySelectStep
          {...flow.picks.bestellungen.select}
          {...flow.pick('bestellungen')}
          avatar="initials"
          searchPlaceholder={tx('Name oder Telefon …')}
          emptyText={tx('Keine neue Bestellung offen — alles ist gepackt.')}
        />
      </WizardStep>

      <WizardStep label={tx('Packen')} description={tx('Prüfe Artikel und Menge und hake ab, was im Korb liegt.')}>
        {!bestellId ? (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-muted p-3 text-sm overflow-hidden">
              <div className="font-medium text-foreground truncate">{customer}</div>
              <div className="text-muted-foreground">
                {pickupDay ? tx`Abholung am ${pickupDay}` : ''}
                {bestellung && fieldText(bestellung, 'bemerkung') ? ` · ${fieldText(bestellung, 'bemerkung')}` : ''}
              </div>
            </div>

            {loadingRows ? (
              <p className="text-sm text-muted-foreground">{tx('Positionen werden geladen …')}</p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tx('Diese Bestellung hat keine Positionen.')}</p>
            ) : (
              <ul className="space-y-2">
                {rows.map(r => {
                  const on = Boolean(packed[r.id]);
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setPacked(p => ({ ...p, [r.id]: !p[r.id] }))}
                        aria-pressed={on}
                        className={`flex w-full min-w-0 items-center gap-3 rounded-xl border p-3 text-left overflow-hidden ${
                          on ? 'border-green-300 bg-green-50' : 'border-border bg-card'
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            on ? 'bg-green-600 text-white' : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {on ? <IconCheck size={16} /> : <IconPackage size={16} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-foreground">{r.name}</span>
                          <span className="block text-sm text-muted-foreground">
                            {r.menge ?? '?'} {r.einheit}
                          </span>
                        </span>
                        {r.summe != null && (
                          <span className="shrink-0 text-sm text-muted-foreground">{formatCurrency(r.summe)}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prüfen')}>
              {rows.length > 0 && (
                <span className="text-sm text-muted-foreground">{tx`${packedCount} von ${rows.length} gepackt`}</span>
              )}
            </StepNav>
          </div>
        )}
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('Gepackt') }]}
            whatHappensNext={tx('Die Bestellung steht als gepackt in der Liste und liegt zur Abholung bereit.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Bestellung als abgeholt markieren'), href: '#/intents/bestellung-abgeholt' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
