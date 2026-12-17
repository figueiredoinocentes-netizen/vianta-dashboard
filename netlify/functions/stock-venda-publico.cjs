// Stock de Venda público — Netlify Function (CommonJS), só leitura.
//
// Fonte do site de compra (viantatdve-compra.netlify.app): devolve as mesmas
// viaturas que o separador "Venda" da página Stock do dashboard, só com os
// campos de montra. Nunca devolver preço de compra, margens, investidor,
// motorista, cliente, observações nem documentos.
//
// ⚠️ Filtro em sincronia com src/lib/operacoes/stockComercial.ts (visivelNoStockComercial, gestão "Venda").

const TIPOS_GESTAO = ['Venda', 'Venda e Aluguer'];
const ESTADOS_VISIVEIS = [
  'Para Venda',
  'Acordo Verbal',
  'Para Aluguer',
  'Para Venda e Aluguer',
  'Em Preparação',
  'Manutenção',
];

const CAMPOS_PUBLICOS = [
  'id',
  'marca',
  'marca_modelo',
  'versao',
  'ano',
  'combustivel',
  'combustivel_principal',
  'combustivel_secundario',
  'plug_in',
  'kms_atuais',
  'estado',
  'tipo_gestao',
  'preco_venda',
  'iva_venda',
  'credito_120_meses',
  'credito_60_meses',
  'credito_48_meses',
  'data_previsao_pronto',
  'cor',
  'caixa',
  'autonomia_km',
  'categorias_tvde',
  'fim_elegibilidade_tvde',
  'garantia_viatura',
  'garantia_bateria',
  'cavalos',
  'bateria_kwh',
  'volume_bagageira',
  'estado_bateria_pct',
  'foto_url',
  'fotos',
];

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Content-Type': 'application/json',
  // Cache curta: alterações no Stock aparecem no site em ~1 minuto.
  'Cache-Control': 'public, max-age=60',
};

const lista = (valores) => `(${valores.map((v) => `"${v}"`).join(',')})`;

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Método não permitido' }) };
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Configuração em falta' }) };

  const query = new URLSearchParams({
    select: CAMPOS_PUBLICOS.join(','),
    tipo_gestao: `in.${lista(TIPOS_GESTAO)}`,
    estado: `in.${lista(ESTADOS_VISIVEIS)}`,
    order: 'id.asc',
  });

  try {
    const res = await fetch(`${url}/rest/v1/carros?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) {
      console.error('Supabase error [stock-venda-publico]:', await res.text());
      return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ error: 'Erro ao aceder à base de dados' }) };
    }
    const carros = await res.json();
    // Defensivo: o filtro de cima já devia garantir isto.
    const visiveis = carros.filter(
      (c) => TIPOS_GESTAO.includes(c.tipo_gestao) && ESTADOS_VISIVEIS.includes(c.estado || ''),
    );
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify(visiveis) };
  } catch (e) {
    console.error('Internal error [stock-venda-publico]:', e);
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Erro interno' }) };
  }
};
