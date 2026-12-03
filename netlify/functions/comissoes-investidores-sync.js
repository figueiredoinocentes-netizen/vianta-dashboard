// comissoes-investidores-sync — regista no Financeiro a comissão do investidor de cada viatura vendida.
// Viatura de investidor (investidor associado ou proprietário ≠ VIANTA), vendida (estado Vendido) desde
// DESDE, com % do investidor e preço de compra: cria um movimento de custo "Comissão a investidores"
// ligado à viatura, provisório, com o valor = % da margem da viatura (a mesma conta da ficha:
// resumoCarro em src/lib/operacoes/custos.ts e vianta_margem_bruta na BD).
// Quando se paga ao investidor corrige-se o valor nesse movimento e anexa-se o recibo; a ficha, a BD e o
// P&L passam a usar o valor registado. Só cria (um por viatura), nunca altera nem apaga.
// Agendada de hora a hora (netlify.toml).

export const DESDE = '2026-01-01';
export const NATUREZA = 'Comissão a investidores';

/** Aceita "12500", "12.500,50", "300€/semana" … (igual a toNum de custos.ts). */
export function toNum(x) {
  if (x == null) return 0;
  let t = String(x).replace(/[^\d.,-]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}
const semIva = (m) => (m.valor_sem_iva != null ? toNum(m.valor_sem_iva) : toNum(m.valor));
const r2 = (n) => Math.round(n * 100) / 100;

/** Margem da viatura (antes da comissão), igual a resumoCarro: venda − compra − custos (s/ IVA). */
export function margemViatura(carro, movs) {
  const custos = -movs
    .filter((m) => toNum(m.valor) < 0 && m.tipo !== 'Compra' && m.categoria !== NATUREZA)
    .reduce((a, m) => a + semIva(m), 0);
  // A comissão do financiamento é só da Vianta: fica fora da base da comissão do investidor.
  const receitas = movs
    .filter((m) => toNum(m.valor) > 0 && m.categoria !== 'Comissão de financiamento')
    .reduce((a, m) => a + semIva(m), 0);
  const faturasCompra = movs.filter((m) => m.tipo === 'Compra');
  const compra = faturasCompra.length
    ? faturasCompra.reduce((a, m) => a + Math.abs(semIva(m)), 0)
    : toNum(carro.preco_compra);
  const iva = carro.iva_venda == null || carro.iva_venda === '' ? null : Number(carro.iva_venda);
  const venda = iva === 0 || iva === 23 ? r2(toNum(carro.preco_venda) / (1 + iva / 100)) : toNum(carro.preco_venda);
  const temVendaRegistada = movs.some((m) => m.tipo === 'Venda');
  const receitaVenda = temVendaRegistada ? receitas : venda ? Math.max(venda, receitas) : receitas;
  return { margem: receitaVenda - compra - custos, compra };
}

const deInvestidor = (c) => c.investidor_id != null || (!!c.proprietario && c.proprietario !== 'VIANTA');
/** Comissão da venda em valor fixo (€ s/ IVA) da ficha, ou null se é por %. */
const fixaDe = (c) => {
  if (c.comissao_investidor_venda == null || c.comissao_investidor_venda === '') return null;
  const n = toNum(c.comissao_investidor_venda);
  return n >= 0 ? n : null;
};
const pctDe = (c) => {
  if (c.pct_investidor == null || c.pct_investidor === '') return null;
  const n = toNum(c.pct_investidor);
  return n >= 0 && n <= 100 ? n : null;
};

/** Movimentos de comissão a criar (um por viatura que ainda não tem). */
export function comissoesEmFalta(movs, carros, investidores = [], desde = DESDE) {
  const porCarro = new Map();
  for (const m of movs) if (m.carro_id != null) (porCarro.get(m.carro_id) || porCarro.set(m.carro_id, []).get(m.carro_id)).push(m);
  const nomeInvestidor = new Map(investidores.map((i) => [i.id, i.nome]));
  const novos = [];
  for (const c of carros) {
    if (c.estado !== 'Vendido' || c.tipo_gestao !== 'Venda' || !deInvestidor(c)) continue;
    const ms = porCarro.get(c.id) || [];
    if (ms.some((m) => m.categoria === NATUREZA)) continue; // já registada
    const datasVenda = ms.filter((m) => m.tipo === 'Venda').map((m) => String(m.data || '').slice(0, 10)).sort();
    const data = String(c.data_venda || '').slice(0, 10) || datasVenda[0];
    if (!data || data < desde) continue;
    const pct = pctDe(c);
    const fixa = fixaDe(c);
    if (pct == null && fixa == null) continue; // falta a % ou o valor (aviso no P&L)
    const { margem, compra } = margemViatura(c, ms);
    if (!(compra > 0)) continue; // falta o preço de compra (aviso no P&L)
    const comissao = fixa != null ? fixa : Math.round(margem * pct) / 100;
    if (!comissao) continue;
    const investidor = nomeInvestidor.get(c.investidor_id) || (c.proprietario !== 'VIANTA' ? c.proprietario : null) || null;
    novos.push({
      carro_id: c.id,
      data,
      tipo: 'Custo',
      categoria: NATUREZA,
      centro_custo: 'Stand',
      contraparte: investidor,
      descricao: `Comissão do investidor: ${
        fixa != null
          ? 'valor fixo da ficha'
          : `${pct}% de ${margem.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € de margem`
      } (${c.matricula || `viatura ${c.id}`}) — valor provisório, corrigir no pagamento`,
      valor: -comissao,
      valor_sem_iva: -comissao,
      iva: 0,
      estado_validacao: 'provisorio',
    });
  }
  return novos;
}

export async function sincronizar() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY em falta');
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const ler = async (tabela, campos) => {
    const r = await fetch(`${url}/rest/v1/${tabela}?select=${campos}`, { headers });
    if (!r.ok) throw new Error(`Supabase ${tabela} ${r.status}: ${await r.text()}`);
    return r.json();
  };
  const [movs, carros, investidores] = await Promise.all([
    ler('financeiro', 'id,carro_id,data,tipo,categoria,valor,valor_sem_iva'),
    ler('carros', 'id,matricula,estado,tipo_gestao,proprietario,investidor_id,pct_investidor,comissao_investidor_venda,preco_compra,preco_venda,iva_venda,data_venda'),
    ler('investidores', 'id,nome'),
  ]);
  const novos = comissoesEmFalta(movs, carros, investidores);
  if (!novos.length) return [];
  const r = await fetch(`${url}/rest/v1/financeiro`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=representation' },
    body: JSON.stringify(novos),
  });
  if (!r.ok) throw new Error(`Supabase financeiro ${r.status}: ${await r.text()}`);
  return (await r.json()).map((m) => `${m.carro_id}: ${m.valor}`);
}

export const handler = async () => {
  try {
    const criados = await sincronizar();
    console.log(`comissoes-investidores-sync: ${criados.length} comissão(ões) registada(s)`, criados.join(', '));
    return { statusCode: 200, body: JSON.stringify({ ok: true, criados }) };
  } catch (e) {
    console.error('comissoes-investidores-sync falhou:', e);
    return { statusCode: 500, body: JSON.stringify({ error: String((e && e.message) || e) }) };
  }
};
