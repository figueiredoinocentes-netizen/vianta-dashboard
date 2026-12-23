import { useSyncExternalStore } from 'react';
import {
  teste as t,
  SEMANA as s,
  PESSOAS as ps,
  LANCAMENTOS as ls,
  FINANCIAMENTOS as fs,
  DESPESAS as ds,
  GANHOS as gs,
  TURISMO as ts,
  DEFICE_ANTERIOR as def,
  calcular,
  planos,
  porLiquidar,
  dia,
  Calculo,
  r2,
  eur,
} from './dados';
const chave = 'vianta:pr16:v4';
export const ativos = () => ps.filter((p) => p.estado === 'Ativo' || p.estado === 'Em avaliação');
export const estado = (c: Calculo) =>
  t.pagamentos[c.pessoa.id] || (c.aPagar < 0 || c.compensacao ? 'Negativo' : c.aPagar ? 'Pendente' : 'Sem movimento');
export const bloqueado = (id: number) =>
  t.fechada ||
  !!t.pagamentos[id] ||
  !!t.negativos[id] ||
  !!(
    id &&
    t.vinculos.some(
      (v) =>
        v.pessoaId === id &&
        t.carros.some(
          (c) => c.nome === v.carro && c.dono && t.pagamentos[c.dono] && ps.find((p) => p.id === c.dono)?.proteger,
        ),
    )
  );
export const arquivos: {
  inicio: string;
  fim: string;
  referenciasViaVerde?: string[];
  linhas: Calculo[];
  estados: Record<number, string>;
  decisoes: Record<number, string>;
  mov: typeof ls;
  atividade: typeof t.atividade;
  carros: typeof t.carros;
  vinculos: typeof t.vinculos;
}[] = [];
const dados = { t, s, ps, ls, fs, ds, gs, ts, def, arquivos };
function restaurar(str: string) {
  const obj = JSON.parse(str);
  if (Object.keys(dados).some((k) => !obj[k])) throw Error('Sessão incompleta');
  for (const [k, v] of Object.entries(dados)) {
    if (Array.isArray(v)) v.splice(0, v.length, ...obj[k]);
    else {
      Object.keys(v).forEach((key) => delete v[key]);
      Object.assign(v, obj[k]);
    }
  }
}
try {
  const str = sessionStorage.getItem(chave);
  if (str) restaurar(str);
} catch {
  console.warn('Sem armazenamento de sessão');
}
let versao = 0;
const ouvintes = new Set<() => void>();
function ouvir(cb: () => void) {
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
}
export function useSessao() {
  return useSyncExternalStore(ouvir, () => versao);
}
export function guardar(msg: string, acao: () => void) {
  const antes = JSON.stringify(dados);
  try {
    acao();
    t.historico.unshift(new Date().toLocaleString('pt-PT') + ' · ' + msg);
    sessionStorage.setItem(chave, JSON.stringify(dados));
  } catch (e) {
    restaurar(antes);
    throw e;
  }
  versao++;
  ouvintes.forEach((cb) => cb());
}
export function reiniciar() {
  if (confirm('Apagar os testes deste separador e voltar aos exemplos?')) {
    sessionStorage.removeItem(chave);
    location.reload();
  }
}
export function pendente(id: number) {
  return (
    (ps.find((p) => p.id === id)?.tipo === 'Proprietário' &&
      t.carros
        .filter((c) => c.dono === id)
        .some((c) =>
          t.vinculos.some(
            (v) =>
              v.carro === c.nome &&
              (ls.some((l) => l.pessoaId === v.pessoaId && l.estado === 'Pedido do motorista') ||
                fs.some((f) => f.pessoaId === v.pessoaId && f.estado === 'Pedido')),
          ),
        )) ||
    ls.some((l) => l.pessoaId === id && l.estado === 'Pedido do motorista') ||
    fs.some((f) => f.pessoaId === id && f.estado === 'Pedido')
  );
}
export function avancar() {
  if (!t.fechada) return;
  guardar('Nova semana', () => {
    const linhas = ativos().map(calcular);
    arquivos.unshift(
      structuredClone({
        inicio: s.inicio,
        fim: s.fim,
        linhas,
        referenciasViaVerde: t.consumos.filter(c => c.referencia.startsWith('VV:')).map(c => c.referencia),
        estados: t.pagamentos,
        decisoes: t.negativos,
        mov: ls.filter((l) => l.data >= s.inicio && l.data <= s.fim),
        atividade: t.atividade,
        carros: t.carros,
        vinculos: t.vinculos,
      }),
    );
    for (const l of ls)
      if (l.data >= s.inicio && l.data <= s.fim && t.pagamentos[l.pessoaId] === 'Pago') l.pago = true;
    for (const k of Object.keys(def)) delete def[k];
    for (const c of linhas) {
      const p = c.pessoa;
      for (const f of planos(p.id)) {
        f.pagas++;
        if (f.pagas >= f.prestacoes && f.modalidade !== 'Contínuo')
          f.estado = porLiquidar(f) > 0 ? 'Saldo a conferir' : 'Concluído';
      }
      p.reserva = r2((p.reserva || 0) + (p.regras.caixa || 0));
      // A decisão liquida o recibo, mas a dívida original continua a ter destino.
      const divida = c.compensacao || -c.aPagar;
      if (divida > 0) {
        const modo = t.negativos[p.id];
        const fixas = modo === 'Financiar em 2' ? 2 : modo === 'Financiar em 3' ? 3 : 0;
        if (modo === 'Financiar' || fixas) {
          fs.push({
            id: t.sequencia++,
            pessoaId: p.id,
            capital: divida,
            motivo: 'Défice ' + s.rotulo,
            jurosPct: 0,
            prestacoes: fixas || 4,
            parcelaFixa: fixas ? Number((divida / fixas).toFixed(2)) : undefined,
            pagas: 0,
            estado: 'Ativo',
          });
        } else if (modo === 'Caução') p.caucao = r2(p.caucao - divida);
        else if (modo !== 'Fechar a zero') def[p.id] = divida;
      }
    }
    for (const rec of [gs, ds]) for (const k of Object.keys(rec)) delete rec[k];
    t.faturas = {};
    for (const p of ps.filter((p) => p.tipo !== 'Proprietário')) {
      const v = t.vinculos.find(
        (v) => v.pessoaId === p.id && (!v.fim || v.fim >= dia(s.inicio, 7)) && v.inicio <= dia(s.fim, 7),
      );
      p.viatura = v?.carro;
      p.regras = { ...p.regras, aluguer: v?.renda || 0 };
    }
    t.carros.forEach((c) => (c.manutencao = 0));
    ts.length = 0;
    t.ajustes = {};
    t.pagamentos = {};
    t.negativos = {};
    t.consumos = [];
    t.atividade = [];
    t.fechada = false;
    t.equipa.forEach((e) => {
      e.fechos = 0;
      e.bonus = 0;
    });
    s.inicio = dia(s.inicio, 7);
    s.fim = dia(s.fim, 7);
    s.rotulo = s.inicio + ' — ' + s.fim;
  });
}
export function csv(nome: string, linhas: (string | number)[][]) {
  const texto = linhas
    .map((l) =>
      l
        .map(
          (v) =>
            '"' + (typeof v === 'string' && /^\s*[=@+-]/.test(v) ? "'" : '') + String(v).replace(/"/g, '""') + '"',
        )
        .join(';'),
    )
    .join('\r\n');
  download(nome + '.csv', '\uFEFF' + texto, 'text/csv');
}
export function download(nome: string, txt: string, tipo = 'text/plain') {
  const el = document.createElement('a');
  el.href = URL.createObjectURL(new Blob([txt], { type: tipo }));
  el.download = nome;
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
}
