import { useMemo, useState, useEffect } from 'react';
import LeadsListDialog, { rawLeadsToDialog, type LeadsListDialogLead } from '@/components/marketing/LeadsListDialog';
import ConversaoBreakdownDialog from '@/components/dashboard/ConversaoBreakdownDialog';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/dashboard/KPICard';
import { useRawLeads } from '@/hooks/useRawLeads';
import { useLeadMovements } from '@/hooks/useLeadMovements';
import { useConfigStages, getSQLStagesExpanded, expandStagesWithAliases } from '@/hooks/useConfigStages';
import { useSheetData } from '@/hooks/useSheetData';
import { useGHLData } from '@/hooks/useGHLData';
import { useMetaCreativeNames } from '@/hooks/useMetaCreativeNames';
import { useFunnelVisualConfig } from '@/hooks/useFunnelVisualConfig';
import type { RawLead, MarketingPeriod, FilterState, OfferType, SourceMapping } from '@/types/dashboard';
import { usePersistedFilters } from '@/hooks/usePersistedFilters';
import { useSourceMapping, getCanal, getTipo } from '@/hooks/useSourceMapping';
import { Users, TrendingUp, Target, Percent, DollarSign, CalendarIcon } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { startOfWeek, format, parseISO, subDays, startOfMonth, startOfDay, endOfDay } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import PaidTab from '@/components/marketing/paid/PaidTab';

const PERIOD_OPTIONS: { value: MarketingPeriod; label: string }[] = [
  { value: 'week', label: 'Esta semana' },
  { value: 'last_week', label: 'Semana passada' },
  { value: 'month', label: 'Este mês' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: '90d', label: 'Últimos 90 dias' },
  { value: 'all', label: 'Todo o período' },
  { value: 'custom', label: 'Personalizado' },
];

function getDateRange(period: MarketingPeriod, customFrom?: string, customTo?: string): { from: Date; to: Date } {
  const now = new Date();
  const to = endOfDay(now);
  switch (period) {
    case 'week': return { from: startOfWeek(now, { weekStartsOn: 0 }), to };
    case 'last_week': {
      const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 });
      const from = subDays(thisWeekStart, 7);
      const toDate = endOfDay(subDays(thisWeekStart, 1));
      return { from, to: toDate };
    }
    case 'month': return { from: startOfMonth(now), to };
    case '30d': return { from: startOfDay(subDays(now, 30)), to };
    case '90d': return { from: startOfDay(subDays(now, 90)), to };
    case 'all': return { from: new Date(2000, 0, 1), to };
    case 'custom': {
      const from = customFrom ? startOfDay(parseISO(customFrom)) : startOfDay(subDays(now, 30));
      const toDate = customTo ? endOfDay(parseISO(customTo)) : to;
      return { from, to: toDate };
    }
  }
}

function getPreviousRange(period: MarketingPeriod, current: { from: Date; to: Date }): { from: Date; to: Date } {
  const diff = current.to.getTime() - current.from.getTime();
  return { from: new Date(current.from.getTime() - diff), to: new Date(current.from.getTime() - 1) };
}

function filterLeads(leads: RawLead[], period: MarketingPeriod, oferta: string, customFrom?: string, customTo?: string): RawLead[] {
  const range = getDateRange(period, customFrom, customTo);
  return leads.filter((l) => {
    if (oferta !== 'all' && l.oferta !== oferta) return false;
    if (!l.dataRegisto) return period === 'all';
    const d = parseISO(l.dataRegisto);
    return d >= range.from && d <= range.to;
  });
}

// Criativo só existe para leads de Paid Media. Para fontes não pagas (Orgânico/Cliente/DM/etc.)
// sem criativo usamos "N/A" em vez de "Sem atribuição", que fica reservado a gaps reais de
// tracking em leads pagos (ex: um lead de Meta Ads sem ad_id capturado).
// `resolveCreativeName` traduz IDs numéricos do Meta (ad.id, estáveis) para o nome atual do
// anúncio; leads antigas com nomes de texto (pré-migração dos UTMs) passam tal como estão.
function getCriativoLabel(
  lead: RawLead,
  mappings: SourceMapping[],
  resolveCreativeName: (value: string) => string,
): string {
  if (lead.criativo) return resolveCreativeName(lead.criativo);
  const tipo = getTipo(lead.fonte, mappings);
  return tipo === 'Paid Media' ? 'Sem atribuição' : 'N/A';
}


function variation(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

// Convert marketing period to FilterState for useSheetData
function toSheetFilterState(period: MarketingPeriod, oferta: string, customFrom?: string, customTo?: string): FilterState {
  const offerTypes: OfferType[] = oferta === 'all'
    ? []
    : [oferta.toLowerCase() as OfferType];

  const now = new Date();

  switch (period) {
    case 'week': {
      const from = startOfWeek(now, { weekStartsOn: 0 });
      return {
        period: 'custom',
        offerTypes,
        source: 'todos',
        customDateFrom: format(from, 'yyyy-MM-dd'),
        customDateTo: format(now, 'yyyy-MM-dd'),
      };
    }
    case 'last_week': {
      const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 });
      const from = subDays(thisWeekStart, 7);
      const toDate = subDays(thisWeekStart, 1);
      return {
        period: 'custom',
        offerTypes,
        source: 'todos',
        customDateFrom: format(from, 'yyyy-MM-dd'),
        customDateTo: format(toDate, 'yyyy-MM-dd'),
      };
    }
    case 'month': {
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      return { period: 'month', offerTypes, source: 'todos', selectedMonth: monthKey };
    }
    case '30d':
      return { period: '30d', offerTypes, source: 'todos' };
    case '90d':
      return { period: '90d', offerTypes, source: 'todos' };
    case 'all':
      return { period: 'all', offerTypes, source: 'todos' };
    case 'custom':
      return {
        period: 'custom',
        offerTypes,
        source: 'todos',
        customDateFrom: customFrom,
        customDateTo: customTo,
      };
  }
}

// Safe division helper
function safeDivide(numerator: number, denominator: number): number | null {
  return denominator > 0 ? numerator / denominator : null;
}

function formatCurrency(value: number | null): string {
  if (value === null) return '—';
  return `€${value.toFixed(0)}`;
}

function formatRatio(value: number | null): string {
  if (value === null) return '—';
  return value.toFixed(1);
}

const Marketing = () => {
  const { data: leads = [], isLoading: leadsLoading } = useRawLeads();
  const { data: movementsData, isLoading: movementsLoading } = useLeadMovements();
  const { opportunities: ghlOpportunities } = useGHLData();
  const { getCreativeName } = useMetaCreativeNames();
  const { data: configs = [], isLoading: configsLoading } = useConfigStages();
  const { config: visualConfig } = useFunnelVisualConfig();
  const MARKETING_DEFAULTS = useMemo(() => ({ period: '30d' as string, oferta: 'all', from: undefined as string | undefined, to: undefined as string | undefined }), []);
  const [persistedFilters, setPersistedFilters] = usePersistedFilters('marketing-filters', MARKETING_DEFAULTS);
  const period = persistedFilters.period as MarketingPeriod;
  const oferta = persistedFilters.oferta;
  const customFrom = persistedFilters.from;
  const customTo = persistedFilters.to;
  const setPeriod = (v: MarketingPeriod) => setPersistedFilters({ period: v });
  const setOferta = (v: string) => setPersistedFilters({ oferta: v });
  const setCustomFrom = (v: string | undefined) => setPersistedFilters({ from: v });
  const setCustomTo = (v: string | undefined) => setPersistedFilters({ to: v });

  const sheetFilters = useMemo(() => toSheetFilterState(period, oferta, customFrom, customTo), [period, oferta, customFrom, customTo]);
  const { data: sheetData } = useSheetData(sheetFilters);

  const [aba, setAba] = useState('visao-geral');
  const isLoading = leadsLoading || movementsLoading || configsLoading;

  // --- Drill-down filters (click on charts/tables to filter) ---
  const [drillFilters, setDrillFilters] = useState<{ canal?: string; adSet?: string; criativo?: string; subcategoria?: string }>({});
  const hasDrill = Object.values(drillFilters).some(Boolean);

  // Reset drill filters when period/oferta change to avoid stale selections
  useEffect(() => { setDrillFilters({}); }, [period, oferta, customFrom, customTo]);

  const uniqueOfertas = useMemo(() => {
    const set = new Set(leads.map((l) => l.oferta).filter(Boolean));
    return Array.from(set).sort();
  }, [leads]);

  const { data: sourceMappings = [] } = useSourceMapping();

  const filteredAll = useMemo(() => filterLeads(leads, period, oferta, customFrom, customTo), [leads, period, oferta, customFrom, customTo]);

  const filtered = useMemo(() => {
    if (!hasDrill) return filteredAll;
    return filteredAll.filter((l) => {
      if (drillFilters.adSet && (l.adSet || 'Sem atribuição') !== drillFilters.adSet) return false;
      if (drillFilters.criativo && getCriativoLabel(l, sourceMappings, getCreativeName) !== drillFilters.criativo) return false;
      if (drillFilters.subcategoria && (l.subcategoria || 'Sem atribuição') !== drillFilters.subcategoria) return false;
      if (drillFilters.canal) {
        const raw = (l.fonte || '').trim();
        const canal = raw ? getCanal(raw, sourceMappings) : 'Sem atribuição';
        if (canal !== drillFilters.canal) return false;
      }
      return true;
    });
  }, [filteredAll, drillFilters, hasDrill, sourceMappings, getCreativeName]);

  const previousFiltered = useMemo(() => {
    const range = getDateRange(period, customFrom, customTo);
    const prev = getPreviousRange(period, range);
    return leads.filter((l) => {
      if (oferta !== 'all' && l.oferta !== oferta) return false;
      if (!l.dataRegisto) return false;
      const d = parseISO(l.dataRegisto);
      return d >= prev.from && d <= prev.to;
    });
  }, [leads, period, oferta, customFrom, customTo]);

  // --- Quality KPIs from movements ---
  const qualityMetrics = useMemo(() => {
    const movements = movementsData?.movements ?? [];
    const range = getDateRange(period, customFrom, customTo);

    // Determine relevant pipelines
    const pipelines = oferta === 'all'
      ? [...new Set(configs.map(c => c.pipeline_name))]
      : [oferta];

    // Filter ALL-TIME movements by relevant pipeline (do NOT filter by period yet)
    const relevantMovementsAllTime = movements.filter(m =>
      pipelines.some(p => m.pipeline.toLowerCase() === p.toLowerCase())
    );

    // SQL & Fechado stage sets, expanded with aliases from funnel_visual_config
    // (the visual funnel is the canonical source of truth for current/historical stages)
    const expandedSql = new Set<string>(
      pipelines.flatMap(p => getSQLStagesExpanded(p, configs, visualConfig))
    );
    const expandedFecho = new Set<string>(
      pipelines.flatMap(p => expandStagesWithAliases(['Fechado'], p, visualConfig))
    );

    // Count unique leads with any SQL/Fechado movement WITHIN the selected date range.
    // Aligned with PipelineFunnelCard logic: stage matched after trim, filter by movement date.
    const inRange = (d: Date) => period === 'all' || (d >= range.from && d <= range.to);

    const sqlLeads = new Set<string>();
    const sqlStageByLead = new Map<string, string>();
    const fechoLeads = new Set<string>();
    const fechoDateByLead = new Map<string, string>();
    const fechoIdByLead = new Map<string, string>();

    // SQL "any-time": leads que alguma vez (sem filtro de data) atingiram uma stage SQL
    // nas pipelines relevantes — usado para calcular SQLs de leads registadas no período.
    const sqlLeadsAnyTime = new Set<string>();

    // Quando há drill-down activo, restringimos os nomes considerados aos que
    // estão em `filtered` (já filtrado por canal/adSet/criativo/subcategoria).
    const drilledNames = hasDrill ? new Set(filtered.map(l => l.nome).filter(Boolean)) : null;
    const passesDrill = (nome: string) => !drilledNames || drilledNames.has(nome);

    for (const m of relevantMovementsAllTime) {
      const stage = m.stage.trim();
      if (expandedSql.has(stage) && passesDrill(m.nome)) sqlLeadsAnyTime.add(m.nome);

      if (!m.date) continue;
      const d = new Date(m.date);
      if (isNaN(d.getTime())) continue;
      if (!inRange(d)) continue;
      if (!passesDrill(m.nome)) continue;
      if (expandedSql.has(stage)) {
        sqlLeads.add(m.nome);
        if (!sqlStageByLead.has(m.nome)) sqlStageByLead.set(m.nome, stage);
      }
      if (expandedFecho.has(stage)) {
        fechoLeads.add(m.nome);
        // Keep the earliest fecho movement per lead (first time it closed)
        const existing = fechoDateByLead.get(m.nome);
        if (!existing || d < new Date(existing)) {
          fechoDateByLead.set(m.nome, m.date);
          fechoIdByLead.set(m.nome, m.id);
        }
      }
    }

    // SQLs de leads cujo registo (RAW_LEADS) caiu no período/oferta seleccionados
    const leadsDoPeriodoNomes = new Set(filtered.map(l => l.nome).filter(Boolean));
    let sqlsDeLeadsDoPeriodo = 0;
    leadsDoPeriodoNomes.forEach((nome) => {
      if (sqlLeadsAnyTime.has(nome)) sqlsDeLeadsDoPeriodo += 1;
    });

    return {
      sqls: sqlLeads.size,
      fechos: fechoLeads.size,
      sqlLeadNames: sqlLeads,
      sqlStageByLead,
      sqlsDeLeadsDoPeriodo,
      fechoLeadNames: fechoLeads,
      fechoDateByLead,
      fechoIdByLead,
      expandedSql,
      relevantMovementsAllTime,
    };
  }, [movementsData, configs, period, oferta, visualConfig, filtered, hasDrill]);

  // Investment from sheetData — marketing-only: Ads + Referências (exclui custo comercial)
  const investmentBreakdown = sheetData?.investmentBreakdown;
  const investimento = investmentBreakdown
    ? investmentBreakdown.adsTotal + investmentBreakdown.referenciasTotal
    : null;
  const semInvestimento = investimento === null || investimento === 0;

  const totalLeads = filtered.length;
  const totalVariation = variation(filtered.length, previousFiltered.length);
  const { sqls, fechos, sqlsDeLeadsDoPeriodo } = qualityMetrics;
  // "MQL" agora é definido como o total de leads captados (RAW_LEADS) no período/oferta.
  const mqls = totalLeads;

  const taxaLeadSQL = safeDivide(sqls, totalLeads);
  const custoLead = semInvestimento ? null : safeDivide(investimento!, totalLeads);
  const custoSQL = semInvestimento ? null : safeDivide(investimento!, sqls);
  const cpa = semInvestimento ? null : safeDivide(investimento!, fechos);

  // --- Funil de marketing (escada de métricas: context/funil-e-metricas-tvde.md) ---
  // Leads e SQL iguais aos cards. Etapas de crédito só na Compra; cada uma conta as leads com
  // movimento no período nessa etapa ou numa mais à frente (quem salta etapas não some do funil).
  const funil = useMemo(() => {
    const range = getDateRange(period, customFrom, customTo);
    const inRange = (d: Date) => period === 'all' || (d >= range.from && d <= range.to);
    const pipelines = oferta === 'all' ? [...new Set(configs.map(c => c.pipeline_name))] : [oferta];
    const compra = oferta.toLowerCase() === 'compra';
    const drilled = hasDrill ? new Set(filtered.map(l => l.nome).filter(Boolean)) : null;
    const cadeia = compra
      ? ['Pré Aprovação Submetida', 'Crédito Aprovado', 'Financiamento Emitido', 'Fechado']
      : ['Fechado'];
    const nivelPorStage = new Map<string, number>();
    cadeia.forEach((st, i) => {
      pipelines.flatMap(pl => expandStagesWithAliases([st], pl, visualConfig)).forEach(x => nivelPorStage.set(x, i));
    });
    const nivelMax = new Map<string, number>();
    for (const m of qualityMetrics.relevantMovementsAllTime) {
      const n = nivelPorStage.get(m.stage.trim());
      if (n === undefined || !m.date) continue;
      const d = new Date(m.date);
      if (isNaN(d.getTime()) || !inRange(d)) continue;
      if (drilled && !drilled.has(m.nome)) continue;
      nivelMax.set(m.nome, Math.max(nivelMax.get(m.nome) ?? -1, n));
    }
    const atingiu = (i: number) => [...nivelMax.values()].filter(v => v >= i).length;
    const rotulos: Record<string, string> = {
      'Pré Aprovação Submetida': 'Pré-aprovações submetidas',
      'Crédito Aprovado': 'Créditos aprovados',
      'Financiamento Emitido': 'Financiamentos emitidos',
      'Fechado': 'Fechos',
    };
    return [
      { label: 'Leads', valor: totalLeads },
      { label: 'SQL (leads qualificadas)', valor: sqls },
      ...cadeia.map((st, i) => ({ label: rotulos[st], valor: atingiu(i) })),
    ];
  }, [qualityMetrics.relevantMovementsAllTime, configs, visualConfig, oferta, period, customFrom, customTo, hasDrill, filtered, totalLeads, sqls]);
  const sqlsFecho = safeDivide(sqls, fechos);


  // Pre-compute a map of lead name → creative/fonte/dataRegisto for efficient lookup
  // Use ALL leads (not just filtered) to ensure conversions from any period/offer are matched
  const nameToCreativoMap = useMemo(() => {
    const map = new Map<string, string>();
    leads.forEach(lead => {
      if (lead.nome) {
        map.set(lead.nome, getCriativoLabel(lead, sourceMappings, getCreativeName));
      }
    });
    return map;
  }, [leads, sourceMappings, getCreativeName]);

  const nameToLeadMap = useMemo(() => {
    const map = new Map<string, RawLead>();
    leads.forEach(lead => {
      if (lead.nome) map.set(lead.nome, lead);
    });
    return map;
  }, [leads]);

  // Ticket (monetaryValue) por lead, via GHL — casamos primeiro por id (RAW_EVENTS.id === GHL contactId),
  // com fallback por nome (case-insensitive) quando o id não bate.
  const ghlByContactId = useMemo(() => {
    const map = new Map<string, number>();
    ghlOpportunities.forEach(o => {
      if (o.contactId) map.set(o.contactId, o.monetaryValue);
    });
    return map;
  }, [ghlOpportunities]);

  const ghlByName = useMemo(() => {
    const map = new Map<string, number>();
    ghlOpportunities.forEach(o => {
      const key = o.contactName?.trim().toLowerCase();
      if (key) map.set(key, o.monetaryValue);
    });
    return map;
  }, [ghlOpportunities]);

  // Conversões (Lead → Fecho): derivadas do RAW_EVENTS (dataFecho) em vez da sheet
  // manual "Base de Dados Drivers Fechados". Ticket vem do GHL (única fonte com valor monetário).
  const conversaoBreakdown = useMemo(() => {
    const { fechoLeadNames, fechoDateByLead, fechoIdByLead } = qualityMetrics;

    const conversoes = Array.from(fechoLeadNames).map((nome) => {
      const lead = nameToLeadMap.get(nome);
      const id = fechoIdByLead.get(nome);
      const ticket = (id && ghlByContactId.get(id)) ?? ghlByName.get(nome.trim().toLowerCase()) ?? null;

      return {
        id: id || nome,
        nome,
        ticket,
        dataRegisto: lead?.dataRegisto ?? null,
        dataFecho: fechoDateByLead.get(nome) ?? null,
        fonte: lead?.fonte || 'Sem atribuição',
        criativo: nameToCreativoMap.get(nome) || 'Sem atribuição',
      };
    }).sort((a, b) => {
      const dateA = a.dataFecho ? new Date(a.dataFecho).getTime() : 0;
      const dateB = b.dataFecho ? new Date(b.dataFecho).getTime() : 0;
      return dateB - dateA; // DESC
    });

    const withTicket = conversoes.filter(c => c.ticket !== null) as (typeof conversoes[number] & { ticket: number })[];
    const ticketMedio = withTicket.length ? withTicket.reduce((s, c) => s + c.ticket, 0) / withTicket.length : 0;

    return {
      conversoes,
      totalConversoes: conversoes.length,
      ticketMedio,
    };
  }, [qualityMetrics, nameToLeadMap, nameToCreativoMap, ghlByContactId, ghlByName]);

  // Drill-down dialog (lista de leads contadas num card)
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillKind, setDrillKind] = useState<'mql' | 'sql'>('mql');
  const [showConversaoBreakdown, setShowConversaoBreakdown] = useState(false);

  const mqlLeadsList = useMemo<LeadsListDialogLead[]>(() => rawLeadsToDialog(filtered), [filtered]);

  const sqlLeadsList = useMemo<LeadsListDialogLead[]>(() => {
    const names = qualityMetrics.sqlLeadNames;
    if (!names || names.size === 0) return [];
    const byName = new Map<string, RawLead>();
    for (const l of leads) {
      if (l.nome && !byName.has(l.nome)) byName.set(l.nome, l);
    }
    const list: LeadsListDialogLead[] = [];
    names.forEach((nome) => {
      const raw = byName.get(nome);
      const stage = qualityMetrics.sqlStageByLead.get(nome) ?? '';
      if (raw) {
        list.push({ id: raw.id, nome: raw.nome, oferta: raw.oferta, dataRegisto: raw.dataRegisto, fonte: raw.fonte, stage });
      } else {
        list.push({ id: `sql-missing-${nome}`, nome, oferta: '', dataRegisto: null, fonte: '', missing: true, stage });
      }
    });
    return list;
  }, [qualityMetrics.sqlLeadNames, qualityMetrics.sqlStageByLead, leads]);

  const drillData = drillKind === 'mql'
    ? {
        title: `Leads contadas em "MQL" (${mqlLeadsList.length})`,
        description: 'Fonte: RAW_LEADS — leads captadas no período e oferta seleccionados (data de registo).',
        leads: mqlLeadsList,
      }
    : {
        title: `Leads contadas em "SQL" (${sqlLeadsList.length})`,
        description:
          'Fonte: RAW_EVENTS — leads únicas que tiveram um movimento para uma stage SQL dentro do período.\nOferta/Data/Fonte vêm do cruzamento com RAW_LEADS. Leads antigos podem aparecer sem registo (marcados como "fora de RAW_LEADS").',
        leads: sqlLeadsList,
      };


  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header + Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">Marketing</h1>
            <p className="text-sm text-muted-foreground">{aba === 'paid' ? 'Criação de anúncios: conceitos, anúncios e blocos' : 'Análise de leads e campanhas'}</p>
          </div>
          <div className={cn('flex flex-wrap gap-3 items-center', aba !== 'visao-geral' && 'hidden')}>
            <Select value={period} onValueChange={(v) => setPeriod(v as MarketingPeriod)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {period === 'custom' && (
              <>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-[160px] justify-start text-left font-normal", !customFrom && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customFrom ? format(parseISO(customFrom), 'dd/MM/yyyy') : 'Data início'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={customFrom ? parseISO(customFrom) : undefined}
                      onSelect={(d) => d && setCustomFrom(format(d, 'yyyy-MM-dd'))}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-[160px] justify-start text-left font-normal", !customTo && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customTo ? format(parseISO(customTo), 'dd/MM/yyyy') : 'Data fim'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={customTo ? parseISO(customTo) : undefined}
                      onSelect={(d) => d && setCustomTo(format(d, 'yyyy-MM-dd'))}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </>
            )}
            <Select value={oferta} onValueChange={setOferta}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as ofertas</SelectItem>
                {uniqueOfertas.map((o) => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Tabs value={aba} onValueChange={setAba} className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="visao-geral">Visão Geral</TabsTrigger>
            <TabsTrigger value="paid">Paid</TabsTrigger>
          </TabsList>

          <TabsContent value="visao-geral" className="space-y-6">
        {/* Funil de marketing */}
        <Card className="glass-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium text-foreground">Funil de marketing</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-sm pb-1">
                <span className="w-[190px] shrink-0 text-muted-foreground">Investimento</span>
                <span className="font-semibold text-foreground">{hasDrill ? '—' : semInvestimento ? 'Sem dados' : `€${investimento!.toFixed(0)}`}</span>
              </div>
              {funil.map((e, i) => {
                const topo = Math.max(1, funil[0].valor);
                const largura = Math.max(4, (e.valor / topo) * 100);
                const anterior = i > 0 ? funil[i - 1].valor : null;
                const conv = anterior ? (e.valor / anterior) * 100 : null;
                const custo = !hasDrill && !semInvestimento && e.valor > 0 ? investimento! / e.valor : null;
                return (
                  <div key={e.label} className="flex items-center gap-3 text-sm">
                    <span className="w-[190px] shrink-0 text-muted-foreground">{e.label}</span>
                    <div className="flex-1 min-w-0">
                      <div className="h-7 rounded-md bg-primary/80 flex items-center px-2 text-xs font-semibold text-primary-foreground transition-all" style={{ width: `${largura}%` }}>
                        {e.valor}
                      </div>
                    </div>
                    <span className="w-[70px] shrink-0 text-right text-xs text-muted-foreground" title="Conversão face à etapa anterior">
                      {conv !== null ? `${conv.toFixed(conv < 10 ? 1 : 0)}%` : ''}
                    </span>
                    <span className="w-[90px] shrink-0 text-right text-xs text-muted-foreground" title="Investimento ÷ nº nesta etapa">
                      {custo !== null ? `€${custo.toFixed(custo < 10 ? 2 : 0)}/cada` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground mt-3">
              Conta o que aconteceu no período escolhido. {oferta.toLowerCase() === 'compra' ? 'As etapas de crédito só existem na Compra. ' : 'Escolhe a oferta Compra para ver as etapas de crédito. '}
              Custo por pré-aprovação, crédito ou fecho só é fiável em meses já fechados (2+ meses): o mês em curso ainda está a amadurecer.
            </p>
          </CardContent>
        </Card>

        {/* Quality KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KPICard
            title="MQL"
            value={mqls.toString()}
            variation={totalVariation}
            icon={<Users className="h-4 w-4" />}
            delay={0}
            tooltip={`Marketing Qualified Leads — total de leads captadas no período e oferta seleccionados (RAW_LEADS).\nValor: ${mqls}\n\nClica para ver a lista detalhada.`}
            onClick={() => { setDrillKind('mql'); setDrillOpen(true); }}
          />
          <KPICard
            title="SQL"
            value={sqls.toString()}
            secondaryValue={sqlsDeLeadsDoPeriodo.toString()}
            secondaryLabel="de leads do período"
            icon={<TrendingUp className="h-4 w-4" />}
            delay={0.1}
            tooltip={`SQL no período: ${sqls} — leads que atingiram uma stage SQL dentro do período seleccionado (independentemente de quando foram registadas).\n\nSQL de leads do período: ${sqlsDeLeadsDoPeriodo} — leads cujo registo (RAW_LEADS) caiu neste período e que, em algum momento, atingiram uma stage SQL.\n\nClica para ver a lista detalhada (SQL no período).`}
            onClick={() => { setDrillKind('sql'); setDrillOpen(true); }}
          />
          <KPICard
            title="Taxa Lead → SQL"
            value={taxaLeadSQL !== null ? `${(taxaLeadSQL * 100).toFixed(1)}%` : '—'}
            icon={<Percent className="h-4 w-4" />}
            delay={0.15}
            tooltip={`SQLs ÷ MQLs = ${sqls} ÷ ${mqls} = ${mqls > 0 ? ((sqls / mqls) * 100).toFixed(1) + '%' : '—'}`}
          />
          <KPICard
            title="Investimento"
            value={hasDrill ? '—' : (semInvestimento ? 'Sem dados' : `€${investimento!.toFixed(0)}`)}
            icon={<DollarSign className="h-4 w-4" />}
            delay={0.18}
            tooltip={
              hasDrill
                ? 'Investimento não disponível com filtros de drill-down activos (a granularidade das folhas de investimento não permite separar por fonte / ad set / criativo / subcategoria).'
                : semInvestimento
                  ? 'Sem investimento de Ads nem referências no período/oferta'
                  : `Investimento de marketing no período: €${investimento!.toFixed(0)}\n• Ads: €${investmentBreakdown!.adsTotal.toFixed(0)}\n• Referências: €${investmentBreakdown!.referenciasTotal.toFixed(0)}\nNão inclui custo comercial.`
            }
          />
          <KPICard
            title="Custo por Lead"
            value={hasDrill ? '—' : (semInvestimento ? 'Sem dados' : formatCurrency(custoLead))}
            icon={<DollarSign className="h-4 w-4" />}
            delay={0.2}
            tooltip={hasDrill ? 'Indisponível com filtros de drill-down activos.' : (semInvestimento ? 'Sem dados de investimento para o período' : `Investimento ÷ MQLs = €${investimento!.toFixed(0)} ÷ ${mqls} = ${formatCurrency(custoLead)}`)}
          />
          <KPICard
            title="Custo por SQL"
            value={hasDrill ? '—' : (semInvestimento ? 'Sem dados' : formatCurrency(custoSQL))}
            icon={<DollarSign className="h-4 w-4" />}
            delay={0.25}
            tooltip={hasDrill ? 'Indisponível com filtros de drill-down activos.' : (semInvestimento ? 'Sem dados de investimento para o período' : `Investimento ÷ SQLs = €${investimento!.toFixed(0)} ÷ ${sqls} = ${formatCurrency(custoSQL)}`)}
          />
          <KPICard
            title="CPA"
            value={hasDrill ? '—' : (semInvestimento ? 'Sem dados' : formatCurrency(cpa))}
            icon={<DollarSign className="h-4 w-4" />}
            delay={0.3}
            tooltip={hasDrill ? 'Indisponível com filtros de drill-down activos.' : (semInvestimento ? 'Sem dados de investimento para o período' : `Custo por Aquisição: Investimento ÷ Fechos = €${investimento!.toFixed(0)} ÷ ${fechos} = ${formatCurrency(cpa)}`)}
          />
          <KPICard
            title="SQLs para Fecho"
            value={formatRatio(sqlsFecho)}
            icon={<Target className="h-4 w-4" />}
            delay={0.35}
            tooltip={fechos > 0 ? `SQLs ÷ Fechos = ${sqls} ÷ ${fechos} = ${formatRatio(sqlsFecho)}` : `SQLs ÷ Fechos = ${sqls} ÷ 0 — sem fechos no período`}
          />
          <KPICard
            title="Conversões"
            value={conversaoBreakdown.totalConversoes.toString()}
            secondaryValue={`€${conversaoBreakdown.ticketMedio.toFixed(0)}`}
            secondaryLabel="ticket médio"
            icon={<TrendingUp className="h-4 w-4" />}
            delay={0.4}
            tooltip="Total de leads que passaram de MQL a Fechado (conversão real)"
            onClick={() => setShowConversaoBreakdown(true)}
          />
        </div>
          </TabsContent>

          <TabsContent value="paid">
            <PaidTab />
          </TabsContent>
        </Tabs>
      </div>

      <LeadsListDialog
        open={drillOpen}
        onOpenChange={setDrillOpen}
        title={drillData.title}
        description={drillData.description}
        leads={drillData.leads}
        showStageColumn={drillKind === 'sql'}
      />

      <ConversaoBreakdownDialog
        open={showConversaoBreakdown}
        onOpenChange={setShowConversaoBreakdown}
        breakdown={conversaoBreakdown}
      />
    </DashboardLayout>
  );
};

export default Marketing;
