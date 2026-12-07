import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconBasket, IconCheck, IconPackage, IconPlus, IconShoppingCartOff, IconPhone } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { Bestellungen, Artikel } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { formatCurrency, lookupKey } from '@/lib/formatters';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { HofladenBestellenQr } from '@/components/widgets/JoinQr';

type StatusFilter = 'neu' | 'gepackt' | null;

const fmtQty = (n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n);

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { artikel, bestellungen, bestellpositionen } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'bestellungen') return undefined;
      return nextStep(top.record as Bestellungen);
    },
  });
  const clock = useClock();
  const todayKey = format(clock, 'yyyy-MM-dd');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(null);
  const [dayFilter, setDayFilter] = useState<string | null>(null);
  const [onlySoldOut, setOnlySoldOut] = useState(false);

  // The status change belongs to the flows (they record who and when) — we only OPEN them.
  function nextStep(b: Bestellungen) {
    const st = lookupKey(b.fields.status) ?? 'neu';
    if (st === 'neu') {
      const go = flowActionFor('bestellungen', 'status', b.record_id, 'gepackt');
      return go ? { label: tx('Als gepackt markieren'), onClick: go } : undefined;
    }
    if (st === 'gepackt') {
      const go = flowActionFor('bestellungen', 'status', b.record_id, 'abgeholt');
      return go ? { label: tx('Als abgeholt markieren'), onClick: go } : undefined;
    }
    return undefined;
  }

  const artikelById = useMemo(() => {
    const m = new Map<string, Artikel>();
    artikel.forEach(a => m.set(a.record_id, a));
    return m;
  }, [artikel]);

  // positions per order
  const positionsByOrder = useMemo(() => {
    const m = new Map<string, { artikelId: string; name: string; unit: string; menge: number; summe: number }[]>();
    bestellpositionen.forEach(p => {
      const oid = extractRecordId(p.fields.bestellung);
      if (!oid) return;
      const aid = extractRecordId(p.fields.artikel) ?? '';
      const a = artikelById.get(aid);
      const menge = p.fields.menge ?? 0;
      const row = {
        artikelId: aid,
        name: a?.fields.artikel_name ?? '—',
        unit: a?.fields.einheit?.label ?? '',
        menge,
        summe: p.fields.zeilensumme ?? (p.fields.einzelpreis ?? a?.fields.preis ?? 0) * menge,
      };
      m.set(oid, [...(m.get(oid) ?? []), row]);
    });
    return m;
  }, [bestellpositionen, artikelById]);

  const personName = (b: Bestellungen) =>
    [b.fields.kunde_vorname, b.fields.kunde_nachname].filter(Boolean).join(' ') || '—';
  const dayKey = (b: Bestellungen) => (b.fields.abholtag ?? '').slice(0, 10);
  const statusOf = (b: Bestellungen) => lookupKey(b.fields.status) ?? 'neu';

  const open = useMemo(
    () => bestellungen.filter(b => statusOf(b) !== 'abgeholt').sort((a, b) => dayKey(a).localeCompare(dayKey(b))),
    [bestellungen],
  );
  const neu = open.filter(b => statusOf(b) === 'neu');
  const gepackt = open.filter(b => statusOf(b) === 'gepackt');
  const overdue = neu.filter(b => dayKey(b) && dayKey(b) < todayKey);
  const soldOut = artikel.filter(a => (a.fields.verfuegbare_menge ?? 0) <= 0);

  const dayLabel = (key: string) => {
    if (!key) return tx('Ohne Abholtag');
    const d = parseISO(key);
    const base = format(d, 'EEEE, d. MMMM', { locale: dateFnsLocale() });
    return key === todayKey ? tx`Heute · ${base}` : base;
  };

  const visible = open.filter(b => (statusFilter ? statusOf(b) === statusFilter : true));
  const days = Array.from(new Set(visible.map(dayKey))).sort();
  const shownDays = dayFilter ? days.filter(d => d === dayFilter) : days;

  const groups = shownDays.map(key => {
    const orders = visible.filter(b => dayKey(b) === key);
    const totals = new Map<string, { name: string; unit: string; menge: number }>();
    orders.filter(o => statusOf(o) === 'neu').forEach(o => {
      (positionsByOrder.get(o.record_id) ?? []).forEach(p => {
        const t = totals.get(p.artikelId) ?? { name: p.name, unit: p.unit, menge: 0 };
        t.menge += p.menge;
        totals.set(p.artikelId, t);
      });
    });
    return { key, orders, totals: Array.from(totals.values()).sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''))) };
  });

  const nextPickup = open.find(b => dayKey(b) >= todayKey);
  const context = (() => {
    if (open.length === 0) return tx`Keine offenen Bestellungen — gerade ist alles abgeholt.`;
    const who = namen(open.map(b => b.fields.kunde_vorname ?? '').filter(Boolean), 3);
    if (neu.length > 0) return tx`${who} warten auf ihre Bestellung — ${countOf('bestellungen', neu.length, appLabel('bestellungen'))} noch zu packen.`;
    return tx`Alles gepackt — ${who} holen noch ab.`;
  })();

  const heroAction = overdue[0] ? nextStep(overdue[0]) : undefined;

  const soldOutItems = (onlySoldOut ? soldOut : [...artikel])
    .sort((a, b) => (a.fields.verfuegbare_menge ?? 0) - (b.fields.verfuegbare_menge ?? 0));

  const orderRow = (b: Bestellungen) => {
    const pos = positionsByOrder.get(b.record_id) ?? [];
    const step = nextStep(b);
    const st = statusOf(b);
    return (
      <li key={b.record_id} className="flex flex-col gap-2 rounded-2xl border border-border p-3 sm:flex-row sm:items-start sm:justify-between">
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => crud.bestellungen.openDetail(b)}>
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="font-medium truncate">{personName(b)}</span>
            <span className={`text-xs font-medium ${st === 'gepackt' ? 'text-emerald-600' : 'text-amber-600'}`}>
              {b.fields.status?.label}
            </span>
          </div>
          <ul className="mt-1 text-sm text-muted-foreground">
            {pos.map((p, i) => (
              <li key={i} className="truncate">{fmtQty(p.menge)} × {p.name} {p.unit ? `(${p.unit})` : ''}</li>
            ))}
            {pos.length === 0 && <li>{tx('Keine Positionen erfasst')}</li>}
          </ul>
          {b.fields.bemerkung && <p className="mt-1 text-sm italic line-clamp-2">„{b.fields.bemerkung}“</p>}
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            {b.fields.telefon && <span className="inline-flex items-center gap-1"><IconPhone size={12} className="shrink-0" />{b.fields.telefon}</span>}
            {b.fields.gesamtsumme != null && <span>{tx('bar bei Abholung')}: <b>{formatCurrency(b.fields.gesamtsumme)}</b></span>}
          </p>
        </button>
        {step && (
          <Button size="sm" variant={st === 'neu' ? 'default' : 'outline'} className="w-full sm:w-auto" onClick={step.onClick}>
            <IconCheck size={16} className="shrink-0" />{st === 'neu' ? tx('Gepackt') : tx('Abgeholt')}
          </Button>
        )}
      </li>
    );
  };

  const primary = (
    <section className="rounded-[27px] bg-card p-5 shadow-lg overflow-hidden space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <IconPackage size={18} className="shrink-0 text-muted-foreground" />{tx('Packliste je Abholtag')}
        </h2>
        <div className="flex flex-wrap gap-2">
          {days.map(d => (
            <Button key={d} size="sm" variant={dayFilter === d ? 'default' : 'outline'} onClick={() => setDayFilter(f => (f === d ? null : d))}>
              {d ? format(parseISO(d), 'EEE d.M.', { locale: dateFnsLocale() }) : tx('Ohne Tag')}
            </Button>
          ))}
        </div>
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {tx('Nichts zu packen. Neue Bestellungen von der Webseite erscheinen hier automatisch.')}
        </p>
      ) : (
        groups.map(g => (
          <div key={g.key} className="space-y-3">
            <h3 className="text-base font-semibold">
              {dayLabel(g.key)}{' '}
              <span className="text-sm font-normal text-muted-foreground">· {countOf('bestellungen', g.orders.length, appLabel('bestellungen'))}</span>
            </h3>
            {g.totals.length > 0 && (
              <div className="rounded-2xl bg-muted/50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tx('Insgesamt zu packen')}</p>
                <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {g.totals.map((t, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span className="truncate">{t.name}</span>
                      <b className="shrink-0">{fmtQty(t.menge)} {t.unit}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ul className="space-y-2">{g.orders.map(orderRow)}</ul>
          </div>
        ))
      )}
    </section>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{context}</p>
        </div>
        {crud.artikel.canWrite && (
          <Button onClick={() => crud.artikel.openCreate({})}>
            <IconPlus size={16} className="shrink-0" />{tx('Neuer Artikel')}
          </Button>
        )}
      </div>
      <DashboardGrid
        variant="split"
        hero={overdue.length > 0 ? (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={heroAction ?? { label: tx('Öffnen'), onClick: () => crud.bestellungen.openDetail(overdue[0]) }}
          >
            <b>{namen(overdue.map(b => b.fields.kunde_vorname ?? ''))}</b> {tx('— Abholtag ist schon vorbei, aber noch nicht gepackt.')}
          </HeroBanner>
        ) : undefined}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Zu packen')} value={neu.length} icon={<IconBasket size={16} />}
              tone={neu.length > 0 ? 'primary' : 'default'}
              onClick={() => setStatusFilter(f => (f === 'neu' ? null : 'neu'))} active={statusFilter === 'neu'}
            />
            <StatStripItem
              title={tx('Wartet auf Abholung')} value={gepackt.length} icon={<IconPackage size={16} />}
              onClick={() => setStatusFilter(f => (f === 'gepackt' ? null : 'gepackt'))} active={statusFilter === 'gepackt'}
            />
            <StatStripItem
              title={tx('Ausverkauft')} value={soldOut.length} icon={<IconShoppingCartOff size={16} />}
              tone={soldOut.length > 0 ? 'warning' : 'default'}
              onClick={() => setOnlySoldOut(v => !v)} active={onlySoldOut}
            />
          </StatStrip>
        }
        aside={
          <>
            <WorkList
              title={tx('Bestand diese Woche')}
              icon={<IconShoppingCartOff size={14} />}
              items={soldOutItems.map(a => {
                const m = a.fields.verfuegbare_menge ?? 0;
                return {
                  id: a.record_id,
                  title: a.fields.artikel_name ?? '—',
                  secondLine: m <= 0
                    ? <span className="font-medium text-destructive">{tx('Ausverkauft')}</span>
                    : <span className="text-muted-foreground">{tx('noch')} {fmtQty(m)} {a.fields.einheit?.label}</span>,
                  action: crud.artikel.canWrite ? { label: tx('Menge'), onClick: () => crud.artikel.openEdit(a) } : undefined,
                };
              })}
              onItemClick={id => { const a = artikelById.get(id); if (a) crud.artikel.openDetail(a); }}
              empty={{ text: tx('Alle Artikel sind vorrätig.') }}
              max={6}
            />
            <section className="rounded-[27px] bg-card p-5 shadow-lg overflow-hidden space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tx('Bestellformular')}</h2>
              <p className="text-sm text-muted-foreground">
                {nextPickup
                  ? tx`Nächster Abholtag mit Bestellung: ${dayLabel(dayKey(nextPickup))}.`
                  : tx('Teile den Link oder QR-Code auf deiner Webseite.')}
              </p>
              <HofladenBestellenQr size={140} />
            </section>
          </>
        }
        primary={primary}
      />
      {crud.surfaces}
    </div>
  );
}
