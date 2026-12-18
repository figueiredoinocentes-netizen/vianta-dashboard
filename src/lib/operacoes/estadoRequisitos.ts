// Regras de negócio da ficha comercial. Uma viatura só pode ficar disponível
// quando os campos exigidos pelo seu tipo de gestão estiverem preenchidos.
//
// ⚠️ Esta lista está replicada em `netlify/functions/central.js` (guardas do
// servidor). Ao alterar aqui, alterar lá também.
import { normalizeText } from './constants';

export const TIPO_GESTAO_MISTO = 'Venda e Aluguer';
export const ESTADO_MISTO = 'Para Venda e Aluguer';

/** Estados que só podem ser atribuídos com a ficha completa. */
export const ESTADOS_FICHA_OBRIGATORIA = ['Para Venda', 'Para Aluguer', ESTADO_MISTO] as const;

/** Veículos elegíveis na Uber (Lisboa) — para confirmar as categorias TVDE. */
export const URL_VEICULOS_ELEGIVEIS_UBER =
  'https://www.uber.com/pt/pt-pt/eligible-vehicles/?city=lisbon';

/** Campos da ficha que contam para a validação (um `Carro` ou os valores do formulário). */
export type ValoresFicha = {
  tipo_gestao?: unknown;
  combustivel?: unknown;
  combustivel_secundario?: unknown;
  combustivel_principal?: unknown;
  plug_in?: unknown;
  cavalos?: unknown;
  caixa?: unknown;
  bateria_kwh?: unknown;
  autonomia_km?: unknown;
  categorias_tvde?: unknown;
  garantia_viatura?: unknown;
  fotos?: unknown;
  foto_url?: unknown;
  preco_venda?: unknown;
  iva_venda?: unknown;
  credito_120_meses?: unknown;
  credito_60_meses?: unknown;
  credito_48_meses?: unknown;
  valor_aluguer_semanal?: unknown;
  caucao?: unknown;
};

export interface CampoObrigatorio {
  /** Coluna correspondente na tabela `carros`. */
  campo: keyof ValoresFicha;
  /** Etiqueta mostrada ao utilizador. */
  label: string;
  /** Só é exigido quando a viatura é elétrica. */
  apenasEletricos?: boolean;
  /** Oferta em que o campo é necessário; sem valor = comum às duas. */
  oferta?: 'venda' | 'aluguer';
}

/** Campos mínimos da ficha, pela ordem em que são mostrados ao utilizador. */
export const CAMPOS_OBRIGATORIOS: CampoObrigatorio[] = [
  { campo: 'cavalos', label: 'Cavalos (cv)' },
  { campo: 'caixa', label: 'Caixa' },
  { campo: 'bateria_kwh', label: 'Bateria (kWh)', apenasEletricos: true },
  { campo: 'autonomia_km', label: 'Autonomia (km)', apenasEletricos: true },
  { campo: 'categorias_tvde', label: 'Categorias TVDE' },
  { campo: 'fotos', label: 'Fotos da viatura' },
  { campo: 'garantia_viatura', label: 'Garantia viatura', oferta: 'venda' },
  { campo: 'preco_venda', label: 'Preço de venda', oferta: 'venda' },
  { campo: 'iva_venda', label: 'IVA da venda', oferta: 'venda' },
  { campo: 'valor_aluguer_semanal', label: 'Valor do aluguer semanal', oferta: 'aluguer' },
  { campo: 'caucao', label: 'Caução', oferta: 'aluguer' },
];

const preenchido = (v: unknown) => v != null && String(v).trim() !== '';

export const eEletrico = (v: ValoresFicha): boolean =>
  normalizeText(String(v.combustivel ?? '')).includes('eletric');

export const hibridoTemEletrico = (v: ValoresFicha): boolean =>
  [v.combustivel_principal, v.combustivel_secundario].some((combustivel) =>
    normalizeText(String(combustivel ?? '')).includes('eletric'),
  );

export const exigeFicha = (estado: string | null | undefined): boolean =>
  !!estado && (ESTADOS_FICHA_OBRIGATORIA as readonly string[]).includes(estado);

function ofertasExigidas(v: ValoresFicha, estado?: string | null): Set<'venda' | 'aluguer'> {
  const tipo = String(v.tipo_gestao ?? '');
  if (tipo === TIPO_GESTAO_MISTO || estado === ESTADO_MISTO) return new Set(['venda', 'aluguer']);
  if (tipo === 'Venda') return new Set(['venda']);
  if (tipo === 'Aluguer') return new Set(['aluguer']);
  if (estado === 'Para Venda') return new Set(['venda']);
  if (estado === 'Para Aluguer') return new Set(['aluguer']);
  return new Set();
}

/** Campos exigidos para a viatura/tipo indicado (bateria/autonomia só nos elétricos). */
export function camposObrigatorios(v: ValoresFicha, estado?: string | null): CampoObrigatorio[] {
  const eletrico = eEletrico(v);
  const ofertas = ofertasExigidas(v, estado);
  if (!ofertas.size) return [];
  const campos = CAMPOS_OBRIGATORIOS.filter(
    (c) =>
      (!c.apenasEletricos || eletrico) &&
      (!c.oferta || ofertas.has(c.oferta)),
  );
  if (ofertas.size && normalizeText(String(v.combustivel ?? '')).includes('hibrid')) {
    campos.push(
      { campo: 'combustivel_principal', label: 'Combustível híbrido 1' },
      { campo: 'combustivel_secundario', label: 'Combustível híbrido 2' },
    );
    if (hibridoTemEletrico(v)) campos.push({ campo: 'plug_in', label: 'Plug-in (Sim/Não)' });
  }
  return campos;
}

/** Campos da ficha ainda por preencher. Pode ser usada no Stock mesmo antes de mudar o estado. */
export function camposEmFalta(v: ValoresFicha, estado?: string | null): CampoObrigatorio[] {
  return camposObrigatorios(v, estado).filter((c) => {
    if (c.campo === 'combustivel_secundario') {
      return !preenchido(v.combustivel_secundario) || String(v.combustivel_secundario) === String(v.combustivel_principal);
    }
    if (c.campo === 'fotos') {
      return !(Array.isArray(v.fotos) && v.fotos.some(preenchido)) && !preenchido(v.foto_url);
    }
    return !preenchido(v[c.campo]);
  });
}

/** O que falta para a viatura poder assumir `estado` (lista vazia = pode passar). */
export function faltamParaEstado(
  v: ValoresFicha,
  estado: string | null | undefined,
): CampoObrigatorio[] {
  return exigeFicha(estado) ? camposEmFalta(v, estado) : [];
}

/** Mensagem única para os avisos (toasts). */
export function mensagemCamposEmFalta(faltam: CampoObrigatorio[], estado: string): string {
  return `Para passar a «${estado}» falta preencher: ${faltam.map((f) => f.label).join(', ')}.`;
}

/**
 * Tipos de gestão com que cada estado disponível é compatível. Evita, por exemplo,
 * uma viatura de gestão «Venda» em «Para Aluguer», que aparece no Stock de Venda
 * com o selo de aluguer. Estados fora desta lista não têm restrição.
 * ⚠️ Replicado em `netlify/functions/central.js` (GESTAO_POR_ESTADO).
 */
// Gestão mista só pode estar em «Para Venda e Aluguer»: as propostas e os contratos
// filtram pelo estado, e um misto em «Para Venda» desaparecia das propostas de aluguer.
export const GESTAO_POR_ESTADO: Record<string, readonly string[]> = {
  'Para Venda': ['Venda'],
  'Para Aluguer': ['Aluguer', 'Slot'],
  [ESTADO_MISTO]: [TIPO_GESTAO_MISTO],
};

/** O estado pode ser escolhido para este tipo de gestão (estados sem restrição: sempre). */
export const estadoCombinaComGestao = (tipoGestao: string | null | undefined, estado: string) =>
  erroEstadoGestao(tipoGestao, estado) === null;

/**
 * Ao mudar o tipo de gestão, um estado disponível que deixe de combinar passa ao
 * estado disponível desse tipo (ex.: «Para Venda» → «Para Venda e Aluguer»).
 */
export function estadoAjustadoAGestao(tipoGestao: string, estado: string): string {
  if (!GESTAO_POR_ESTADO[estado] || estadoCombinaComGestao(tipoGestao, estado)) return estado;
  if (tipoGestao === TIPO_GESTAO_MISTO) return ESTADO_MISTO;
  if (tipoGestao === 'Venda') return 'Para Venda';
  if (tipoGestao === 'Aluguer' || tipoGestao === 'Slot') return 'Para Aluguer';
  return estado;
}

/** Mensagem de erro quando o estado não combina com o tipo de gestão; `null` quando combina. */
export function erroEstadoGestao(
  tipoGestao: string | null | undefined,
  estado: string | null | undefined,
): string | null {
  const permitidos = estado ? GESTAO_POR_ESTADO[estado] : undefined;
  if (!permitidos || permitidos.includes(String(tipoGestao ?? ''))) return null;
  const tipo = tipoGestao ? `«${tipoGestao}»` : 'vazio';
  return `«${estado}» não combina com o tipo de gestão ${tipo}. Use o tipo de gestão ${permitidos
    .map((t) => `«${t}»`)
    .join(' ou ')}, ou escolha outro estado.`;
}
