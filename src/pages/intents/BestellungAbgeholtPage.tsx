/**
 * Bestellung als abgeholt markieren — 3-Schritt-Wizard.
 * Steps: 1) Gepackte Bestellung wählen → 2) Gesamtsumme zur Barzahlung ansehen → 3) Prüfen & auf „abgeholt“ setzen.
 * Reads: bestellungen. Writes: bestellungen (status = abgeholt, via useBestellungAbgeholtFlow).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconCash } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldNumber, fieldLookup } from '@/lib/journey';
import { useBestellungAbgeholtFlow } from '@/lib/journey/flows/BestellungAbgeholt';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

export default function BestellungAbgeholtPage() {
  const [step, setStep] = useState(1);
  const flow = useBestellungAbgeholtFlow({
    steps: { bestellungen: 1 },
    where: { bestellungen: r => fieldLookup(r, 'status')?.key === 'gepackt' },
    items: {
      bestellungen: r => {
        const tag = fieldDate(r, 'abholtag');
        const summe = fieldNumber(r, 'gesamtsumme');
        return {
          id: r.id,
          title: `${fieldText(r, 'kunde_vorname')} ${fieldText(r, 'kunde_nachname')}`.trim(),
          subtitle: [
            tag ? tx`Abholtag ${format(parseISO(tag), 'dd.MM.yyyy')}` : '',
            summe != null ? formatCurrency(summe) : '',
          ].filter(Boolean).join(' · '),
        };
      },
    },
  });

  const selectedId = flow.pick('bestellungen').selectedId as string | undefined;
  const record = selectedId ? flow.picks.bestellungen.recordOf(selectedId) : undefined;
  const summe = record ? fieldNumber(record, 'gesamtsumme') : null;
  const tag = record ? fieldDate(record, 'abholtag') : null;

  return (
    <IntentWizardShell
      title={tx('Bestellung als abgeholt markieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Bei der Abholung die gepackte Bestellung auf „abgeholt“ setzen.'),
        needs: [tx('Name des Kunden')],
      }}
    >
      <WizardStep label={tx('Bestellung')} description={tx('Welche gepackte Bestellung holt der Kunde ab?')}>
        <EntitySelectStep
          {...flow.picks.bestellungen.select}
          {...flow.pick('bestellungen')}
          searchPlaceholder={tx('Nachname, Vorname oder Telefon …')}
          emptyText={tx('Keine gepackte Bestellung vorhanden. Markiere zuerst eine Bestellung als gepackt.')}
        />
      </WizardStep>

      <WizardStep label={tx('Barzahlung')} description={tx('Bezahlt wird bar vor Ort — nenne dem Kunden den Betrag.')} needs={['bestellungen']}>
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 text-center shadow-lg">
            <IconCash size={40} className="mx-auto mb-2 text-muted-foreground" stroke={1.5} />
            <p className="text-sm text-muted-foreground">{tx('Bar zu zahlen')}</p>
            <p className="mt-1 break-words text-4xl font-bold text-foreground">
              {summe != null ? formatCurrency(summe) : '—'}
            </p>
            {record && (
              <p className="mt-3 min-w-0 truncate text-sm text-muted-foreground">
                {`${fieldText(record, 'kunde_vorname')} ${fieldText(record, 'kunde_nachname')}`.trim()}
                {fieldText(record, 'telefon') ? ` · ${fieldText(record, 'telefon')}` : ''}
                {tag ? ` · ${format(parseISO(tag), 'dd.MM.yyyy')}` : ''}
              </p>
            )}
          </div>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Alles bezahlt und übergeben? Dann setze die Bestellung auf „abgeholt“.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'neuer_status', label: tx('Neuer Status'), value: tx('Abgeholt') }]}
            confirmLabel={tx('Als abgeholt markieren')}
            whatHappensNext={tx('Die Bestellung gilt als abgeholt und bezahlt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Weitere Abholung'), onClick: () => flow.reset() },
            { label: tx('Bestellung als gepackt markieren'), href: '#/intents/bestellung-packen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
