import type { Bestellungen, Bestellpositionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface BestellungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Bestellungen;
  /** 1:N „Bestellpositionen" (bestellung): VOLLE Liste — der Block filtert auf diesen Record. */
  bestellpositionenList: Bestellpositionen[];
  /** Zeilen-Klick → overlay.push auf das Bestellpositionen-Detail (nie der Edit-Dialog). */
  onOpenBestellpositionen: (record: Bestellpositionen) => void;
  /** Kontextuelles „+": öffnet den Bestellpositionen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellpositionen?: () => void;
}

export function BestellungenDetails({
  record,
  bestellpositionenList,
  onOpenBestellpositionen,
  onAddBestellpositionen,
}: BestellungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('bestellungen', 'kunde_vorname')} value={record.fields.kunde_vorname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'kunde_nachname')} value={record.fields.kunde_nachname} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'telefon')} value={record.fields.telefon} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'abholtag')} value={record.fields.abholtag} format="date" />
        <RecordField label={fieldLabel('bestellungen', 'bemerkung')} value={record.fields.bemerkung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('bestellungen', 'gesamtsumme')} value={record.fields.gesamtsumme} format="text" />
        <RecordField label={fieldLabel('bestellungen', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('bestellpositionen')}
        items={bestellpositionenList.filter(r => extractRecordId(r.fields.bestellung) === record.record_id)}
        map={r => ({ name: displayNameOf('bestellpositionen', r.fields as Record<string, unknown>) || appLabel('bestellpositionen'), meta: undefined })}
        onOpen={onOpenBestellpositionen}
        onAdd={onAddBestellpositionen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.BESTELLUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('bestellungen')} />
    </>
  );
}
