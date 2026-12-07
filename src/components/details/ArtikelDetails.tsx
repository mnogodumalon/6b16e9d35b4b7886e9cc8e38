import type { Artikel, Bestellpositionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface ArtikelDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Artikel;
  /** 1:N „Bestellpositionen" (artikel): VOLLE Liste — der Block filtert auf diesen Record. */
  bestellpositionenList: Bestellpositionen[];
  /** Zeilen-Klick → overlay.push auf das Bestellpositionen-Detail (nie der Edit-Dialog). */
  onOpenBestellpositionen: (record: Bestellpositionen) => void;
  /** Kontextuelles „+": öffnet den Bestellpositionen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellpositionen?: () => void;
}

export function ArtikelDetails({
  record,
  bestellpositionenList,
  onOpenBestellpositionen,
  onAddBestellpositionen,
}: ArtikelDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('artikel', 'artikel_name')} value={record.fields.artikel_name} format="text" />
        <RecordField label={fieldLabel('artikel', 'kategorie')} value={record.fields.kategorie} format="pill" />
        <RecordField label={fieldLabel('artikel', 'einheit')} value={record.fields.einheit} format="pill" />
        <RecordField label={fieldLabel('artikel', 'preis')} value={record.fields.preis} format="text" />
        <RecordField label={fieldLabel('artikel', 'foto')} className="md:col-span-2">
          {record.fields.foto ? (
            <MediaThumbnail src={record.fields.foto as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('artikel', 'verfuegbare_menge')} value={record.fields.verfuegbare_menge} format="text" />
        <RecordField label={fieldLabel('artikel', 'beschreibung')} value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('bestellpositionen')}
        items={bestellpositionenList.filter(r => extractRecordId(r.fields.artikel) === record.record_id)}
        map={r => ({ name: displayNameOf('bestellpositionen', r.fields as Record<string, unknown>) || appLabel('bestellpositionen'), meta: undefined })}
        onOpen={onOpenBestellpositionen}
        onAdd={onAddBestellpositionen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.ARTIKEL} recordId={record.record_id} readOnly={!perms.canWrite('artikel')} />
    </>
  );
}
