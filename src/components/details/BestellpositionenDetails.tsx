import type { Bestellpositionen, Bestellungen, Artikel } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface BestellpositionenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Bestellpositionen;
  /** N:1-Ziel „Bestellungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  bestellungenList: Bestellungen[];
  /** Klick auf die Bestellungen-Relation → overlay.push auf dessen Detail. */
  onOpenBestellungen?: (record: Bestellungen) => void;
  /** N:1-Ziel „Artikel": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  artikelList: Artikel[];
  /** Klick auf die Artikel-Relation → overlay.push auf dessen Detail. */
  onOpenArtikel?: (record: Artikel) => void;
}

export function BestellpositionenDetails({
  record,
  bestellungenList,
  onOpenBestellungen,
  artikelList,
  onOpenArtikel,
}: BestellpositionenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const bestellungTarget = bestellungenList.find(r => r.record_id === extractRecordId(record.fields.bestellung));
  const artikelTarget = artikelList.find(r => r.record_id === extractRecordId(record.fields.artikel));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('bestellpositionen', 'menge')} value={record.fields.menge} format="text" />
        <RecordField label={fieldLabel('bestellpositionen', 'einzelpreis')} value={record.fields.einzelpreis} format="text" />
        <RecordField label={fieldLabel('bestellpositionen', 'zeilensumme')} value={record.fields.zeilensumme} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('bestellpositionen', 'bestellung')}
          name={bestellungTarget ? (displayNameOf('bestellungen', bestellungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[bestellungTarget?.fields.telefon].filter(Boolean).join(' · ') || undefined}
          onClick={bestellungTarget && onOpenBestellungen ? () => onOpenBestellungen!(bestellungTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('bestellpositionen', 'artikel')}
          name={artikelTarget ? (displayNameOf('artikel', artikelTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={artikelTarget && onOpenArtikel ? () => onOpenArtikel!(artikelTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.BESTELLPOSITIONEN} recordId={record.record_id} readOnly={!perms.canWrite('bestellpositionen')} />
    </>
  );
}
