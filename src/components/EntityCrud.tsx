/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'artikel'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.artikel.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.artikel.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.artikel.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.artikel              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   artikel: artikel_name, kategorie, einheit, preis, foto, verfuegbare_menge, beschreibung  ·  ← bestellpositionen (list + contextual +)
 *   bestellungen: kunde_vorname, kunde_nachname, telefon, abholtag, bemerkung, gesamtsumme, status  ·  ← bestellpositionen (list + contextual +)
 *   bestellpositionen: bestellung, artikel, menge, einzelpreis, zeilensumme  ·  → bestellungen · → artikel
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Artikel, Bestellungen, Bestellpositionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichBestellpositionen } from '@/lib/enrich';
import type { EnrichedBestellpositionen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { ArtikelDialog, type ArtikelDialogDefaults } from '@/components/dialogs/ArtikelDialog';
import { ArtikelDetails } from '@/components/details/ArtikelDetails';
import { BestellungenDialog, type BestellungenDialogDefaults } from '@/components/dialogs/BestellungenDialog';
import { BestellungenDetails } from '@/components/details/BestellungenDetails';
import { BestellpositionenDialog, type BestellpositionenDialogDefaults } from '@/components/dialogs/BestellpositionenDialog';
import { BestellpositionenDetails } from '@/components/details/BestellpositionenDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'artikel'; record: Artikel }
  | { type: 'bestellungen'; record: Bestellungen }
  | { type: 'bestellpositionen'; record: EnrichedBestellpositionen };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  artikel: EntityCrudApi<Artikel, ArtikelDialogDefaults>;
  bestellungen: EntityCrudApi<Bestellungen, BestellungenDialogDefaults>;
  bestellpositionen: EntityCrudApi<Bestellpositionen, BestellpositionenDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { artikel: Artikel[]; bestellungen: Bestellungen[]; bestellpositionen: EnrichedBestellpositionen[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [artikelDialog, setArtikelDialog] = useState<{ defaults?: ArtikelDialogDefaults; editing?: Artikel } | null>(null);
  const [bestellungenDialog, setBestellungenDialog] = useState<{ defaults?: BestellungenDialogDefaults; editing?: Bestellungen } | null>(null);
  const [bestellpositionenDialog, setBestellpositionenDialog] = useState<{ defaults?: BestellpositionenDialogDefaults; editing?: Bestellpositionen } | null>(null);
  const enrichedBestellpositionen = useMemo(() => enrichBestellpositionen(data.bestellpositionen, { bestellungenMap: data.bestellungenMap, artikelMap: data.artikelMap }), [data.bestellpositionen, data.bestellungenMap, data.artikelMap]);

  function detailArtikel(record: Artikel, push = false) {
    const item: OverlayItem = { type: 'artikel', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitArtikel(fields: Artikel['fields']) {
    const editing = artikelDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setArtikel(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateArtikelEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('artikel')} — ${t('crud_updated')}`, async () => {
        data.setArtikel(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateArtikelEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('artikel', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createArtikelEntry(fields);
      undoToast(`${appLabel('artikel')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('artikel', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailBestellungen(record: Bestellungen, push = false) {
    const item: OverlayItem = { type: 'bestellungen', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitBestellungen(fields: Bestellungen['fields']) {
    const editing = bestellungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setBestellungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateBestellungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('bestellungen')} — ${t('crud_updated')}`, async () => {
        data.setBestellungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateBestellungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('bestellungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createBestellungenEntry(fields);
      undoToast(`${appLabel('bestellungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('bestellungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailBestellpositionen(record: Bestellpositionen, push = false) {
    const rec = enrichedBestellpositionen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'bestellpositionen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitBestellpositionen(fields: Bestellpositionen['fields']) {
    const editing = bestellpositionenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setBestellpositionen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateBestellpositionenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('bestellpositionen')} — ${t('crud_updated')}`, async () => {
        data.setBestellpositionen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateBestellpositionenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('bestellpositionen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createBestellpositionenEntry(fields);
      undoToast(`${appLabel('bestellpositionen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('bestellpositionen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <ArtikelDialog
        open={artikelDialog !== null}
        onClose={() => setArtikelDialog(null)}
        onSubmit={submitArtikel}
        defaultValues={artikelDialog?.defaults}
        recordId={artikelDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Artikel']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Artikel']}
      />
      <BestellungenDialog
        open={bestellungenDialog !== null}
        onClose={() => setBestellungenDialog(null)}
        onSubmit={submitBestellungen}
        defaultValues={bestellungenDialog?.defaults}
        recordId={bestellungenDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellungen']}
      />
      <BestellpositionenDialog
        open={bestellpositionenDialog !== null}
        onClose={() => setBestellpositionenDialog(null)}
        onSubmit={submitBestellpositionen}
        defaultValues={bestellpositionenDialog?.defaults}
        recordId={bestellpositionenDialog?.editing?.record_id}
        bestellungenList={data.bestellungen}
        artikelList={data.artikel}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellpositionen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellpositionen']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'artikel') {
            return (
              <>
                <RecordHeader title={displayNameOf('artikel', top.record.fields as Record<string, unknown>) || appLabel('artikel')} subtitle={undefined} />
                <ArtikelDetails
                  record={top.record}
                  bestellpositionenList={data.bestellpositionen}
                  onOpenBestellpositionen={(r) => detailBestellpositionen(r, true)}
                  onAddBestellpositionen={perms.canWrite('bestellpositionen') ? () => setBestellpositionenDialog({ defaults: { artikel: createRecordUrl(APP_IDS.ARTIKEL, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'bestellungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('bestellungen', top.record.fields as Record<string, unknown>) || appLabel('bestellungen')} subtitle={top.record.fields.abholtag ? formatDate(top.record.fields.abholtag) : undefined} />
                <BestellungenDetails
                  record={top.record}
                  bestellpositionenList={data.bestellpositionen}
                  onOpenBestellpositionen={(r) => detailBestellpositionen(r, true)}
                  onAddBestellpositionen={perms.canWrite('bestellpositionen') ? () => setBestellpositionenDialog({ defaults: { bestellung: createRecordUrl(APP_IDS.BESTELLUNGEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'bestellpositionen') {
            return (
              <>
                <RecordHeader title={displayNameOf('bestellpositionen', top.record.fields as Record<string, unknown>) || appLabel('bestellpositionen')} subtitle={undefined} />
                <BestellpositionenDetails
                  record={top.record}
                  bestellungenList={data.bestellungen}
                  onOpenBestellungen={(r) => detailBestellungen(r, true)}
                  artikelList={data.artikel}
                  onOpenArtikel={(r) => detailArtikel(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'artikel') return perms.canWrite('artikel');
          if (top.type === 'bestellungen') return perms.canWrite('bestellungen');
          if (top.type === 'bestellpositionen') return perms.canWrite('bestellpositionen');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'artikel') setArtikelDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'bestellungen') setBestellungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'bestellpositionen') setBestellpositionenDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    artikel: {
      openCreate: (defaults?: ArtikelDialogDefaults) => (perms.canWrite('artikel') ? setArtikelDialog({ defaults }) : refuse()),
      openEdit: (record: Artikel) => (perms.canWrite('artikel') ? setArtikelDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Artikel) => detailArtikel(record, false),
      canWrite: perms.canWrite('artikel'),
    },
    bestellungen: {
      openCreate: (defaults?: BestellungenDialogDefaults) => (perms.canWrite('bestellungen') ? setBestellungenDialog({ defaults }) : refuse()),
      openEdit: (record: Bestellungen) => (perms.canWrite('bestellungen') ? setBestellungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Bestellungen) => detailBestellungen(record, false),
      canWrite: perms.canWrite('bestellungen'),
    },
    bestellpositionen: {
      openCreate: (defaults?: BestellpositionenDialogDefaults) => (perms.canWrite('bestellpositionen') ? setBestellpositionenDialog({ defaults }) : refuse()),
      openEdit: (record: Bestellpositionen) => (perms.canWrite('bestellpositionen') ? setBestellpositionenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Bestellpositionen) => detailBestellpositionen(record, false),
      canWrite: perms.canWrite('bestellpositionen'),
    },
    enriched: { artikel: data.artikel, bestellungen: data.bestellungen, bestellpositionen: enrichedBestellpositionen },
  };
}
