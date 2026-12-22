import { useState } from 'react';
import {
  teste as t,
  SEMANA as s,
  PESSOAS as ps,
  LANCAMENTOS as ls,
  GANHOS as gs,
  DESPESAS as ds,
  eur,
  soma,
  r2,
  pessoa,
} from './dados';
import { useSessao, ativos, guardar, bloqueado } from './sessao';
import { Cabecalho, Tabela, Td, Caixa, SemanaChip } from './ui';
import { Campo as C, Janela, bt, barra, principal, grelha, estilo, num, str } from './Controlos';
const fontes = ['Uber', 'Bolt', 'Pop', 'Combustível', 'Energia', 'Portagens', 'Receita', 'Despesa'];
const chave = {
  Uber: 'uber',
  Bolt: 'bolt',
  Pop: 'pop',
  Combustível: 'combustivel',
  Energia: 'energia',
  Portagens: 'viaVerde',
};
const cab = ['Data', 'Origem', 'ID pessoa (0 frota)', 'Valor', 'Descrição', 'Referência única'];
export async function excel(nome: string, linhas: (string | number)[][]) {
  const { Workbook } = await import('exceljs');
  const wb = new Workbook(),
    ws = wb.addWorksheet('Simulação');
  ws.addRows(linhas);
  ws.columns.forEach((c) => (c.width = 26));
  ws.getRow(1).font = { bold: true };
  const el = document.createElement('a');
  el.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]));
  el.download = nome + '.xlsx';
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
}
export function Importar() {
  const [msg, M] = useState(''),
    [busy, B] = useState(false);
  async function ler(file: File) {
    B(true);
    M('');
    try {
      if (file.size > 2000000) throw Error('Use um modelo de teste até 2 MB.');
      const { Workbook } = await import('exceljs');
      const wb = new Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (
        !ws ||
        ws.rowCount < 2 ||
        ws.rowCount > 1001 ||
        cab.some((v, i) => ws.getRow(1).getCell(i + 1).text !== v)
      )
        throw Error('Utilize o modelo com 1 a 1000 registos.');
      const refs = new Set(t.consumos.map((x) => x.referencia));
      const linhas = Array.from({ length: ws.rowCount - 1 }, (_, i) => {
        const cel = (n: number) => ws.getRow(i + 2).getCell(n);
        const data =
            cel(1).value instanceof Date ? (cel(1).value as Date).toISOString().slice(0, 10) : cel(1).text.trim(),
          fonte = cel(2).text.trim(),
          id = Number(cel(3).text),
          valor = Number(cel(4).text.replace(',', '.')),
          descricao = cel(5).text,
          referencia = cel(6).text.trim();
        const mov = ['Receita', 'Despesa'].includes(fonte);
        if (
          t.fechada ||
          !/^\d{4}-\d\d-\d\d$/.test(data) ||
          data < s.inicio ||
          data > s.fim ||
          !fontes.includes(fonte) ||
          !cel(3).text.trim() ||
          !Number.isInteger(id) ||
          bloqueado(id) ||
          (!(mov && id === 0) &&
            !ativos().some(
              (p) => p.id === id && (mov || (p.tipo !== 'Proprietário' && p.linhas.includes('TVDE'))),
            )) ||
          !(valor > 0 && valor <= 10000000) ||
          r2(valor) !== valor ||
          !referencia ||
          refs.has(referencia)
        )
          throw Error('Linha ' + (i + 2) + ' inválida, liquidada ou repetida. Nenhum registo importado.');
        refs.add(referencia);
        return { data, fonte, id, valor, descricao, referencia, mov };
      });
      guardar('Excel · ' + linhas.length, () => {
        for (const l of linhas) {
          const { data, fonte, id, valor, descricao, referencia, mov } = l;
          if (mov)
            ls.push({
              id: t.sequencia++,
              pessoaId: id,
              data,
              valor: fonte === 'Receita' ? valor : -valor,
              descricao: descricao || fonte,
              estado: 'Aprovado',
              tipo: fonte as 'Receita' | 'Despesa',
              origem: 'Gestor',
            });
          else {
            const reg = ['Uber', 'Bolt', 'Pop'].includes(fonte)
              ? (gs[id] ??= { uber: 0, bolt: 0, bonusPlataforma: 0, gorjetas: 0, portagensPlataforma: 0 })
              : (ds[id] ??= { combustivel: 0, energia: 0, viaVerde: 0 });
            const k = chave[fonte];
            reg[k] = r2((reg[k] || 0) + valor);
          }
          t.consumos.push({ fonte, valor, data, referencia, destino: 'importado' + id });
        }
      });
      M(linhas.length + ' linhas adicionadas aos exemplos.');
    } catch (e) {
      M(e.message);
    } finally {
      B(false);
    }
  }
  return (
    <div className={barra}>
      <button
        className={bt}
        onClick={() => excel('modelo-vianta', [cab, [s.fim, 'Receita', 1, 10, 'Exemplo a substituir', 'EX-001']])}
      >
        Modelo Excel
      </button>
      <label className={bt}>
        {busy ? 'A validar…' : 'Importar Excel'}
        <input
          className="sr-only"
          type="file"
          accept=".xlsx"
          disabled={busy || t.fechada}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) ler(f);
            e.target.value = '';
          }}
        />
      </label>
      <span role="status" className="text-sm">
        {msg}
      </span>
    </div>
  );
}
export function conciliar(f: string) {
  const c = t.consumos.filter((x) => x.fonte === f && !x.destino.startsWith('importado'));
  const por = (k: string) =>
    soma(
      c.filter((x) => (k ? x.destino.startsWith(k) : !x.destino)),
      (x) => x.valor,
    );
  const mot = soma([...Object.values(gs), ...Object.values(ds)], (x) => x[chave[f]] || 0) + por('m');
  const total = r2(mot + por('c') + por('f') + por(''));

  return { mot, por, total };
}
export const diferencas = () =>
  fontes.slice(0, 6).filter((f) => t.faturas[f] !== undefined && r2(t.faturas[f] - conciliar(f).total) !== 0);
export default function Importacoes() {
  useSessao();
  const [ed, E] = useState(false);
  const opcoes: [string, string][] = [
    ['', 'Sem associação'],
    ['f', 'Frota'],
    ...ativos()
      .filter((p) => p.tipo !== 'Proprietário' && p.linhas.includes('TVDE'))
      .map((p) => ['m' + p.id, p.nome] as [string, string]),
    ...t.equipa.map((e, i) => ['c' + i, 'Equipa · ' + e.nome] as [string, string]),
  ];
  return (
    <>
      <Cabecalho
        titulo="Importações e conciliação"
        sub="Modelo de teste aditivo. Cada referência só pode entrar uma vez por semana."
      >
        <SemanaChip />
        <button disabled={t.fechada} className={principal} onClick={() => E(true)}>
          Novo consumo
        </button>
      </Cabecalho>
      <Importar />
      <details className="text-sm mb-5">
        <summary className="cursor-pointer">Origens e identificadores do modelo</summary>Data AAAA-MM-DD ·{' '}
        {fontes.join(' / ')} · Para lançamentos use 0 para a Frota. Valores positivos em euros.
        <p>
          {ativos()
            .map((p) => p.id + ' ' + p.nome)
            .join(' · ')}
        </p>
      </details>
      <Caixa titulo="Conciliação · valores sem acréscimos">
        <Tabela
          cab={[
            'Origem',
            'Motoristas',
            'Equipa',
            'Frota',
            'Sem associação',
            'Total',
            'Fatura / extrato',
            'Diferença',
          ]}
        >
          {fontes.slice(0, 6).map((f) => {
            const { mot, total, por } = conciliar(f);
            return (
              <tr key={f}>
                <Td>{f}</Td>
                {[mot, por('c'), por('f'), por(''), total].map((x, i) => (
                  <Td key={i}>{eur(x)}</Td>
                ))}
                <Td>
                  <input
                    aria-label={'Total ' + f}
                    className={estilo + ' w-28'}
                    type="number"
                    step=".01"
                    min={0}
                    defaultValue={t.faturas[f]}
                    disabled={t.fechada}
                    onBlur={(e) => {
                      const v = e.target.value;
                      if (e.target.validity.valid)
                        guardar('Conciliação ' + f, () => {
                          if (v) t.faturas[f] = +v;
                          else delete t.faturas[f];
                        });
                    }}
                  />
                </Td>
                <Td>{t.faturas[f] === undefined ? '—' : eur(t.faturas[f] - total)}</Td>
              </tr>
            );
          })}
        </Tabela>
      </Caixa>
      <Caixa className="mt-4" titulo="Linhas a associar, consumos internos e histórico de importação">
        <Tabela cab={['Data', 'Referência', 'Origem', 'Valor', 'Destino']}>
          {t.consumos.map((x) => (
            <tr key={x.referencia}>
              <Td>{x.data}</Td>
              <Td>{x.referencia}</Td>
              <Td>{x.fonte}</Td>
              <Td>{eur(x.valor)}</Td>
              <Td>
                {x.destino.startsWith('importado') ? (
                  pessoa(+x.destino.slice(9))?.nome || 'Frota'
                ) : (
                  <select
                    className={estilo}
                    aria-label={'Destino ' + x.referencia}
                    disabled={t.fechada || (x.destino.startsWith('m') && bloqueado(+x.destino.slice(1)))}
                    value={x.destino}
                    onChange={(e) =>
                      guardar('Associação ' + x.referencia, () => {
                        x.destino = e.target.value;
                      })
                    }
                  >
                    {opcoes
                      .filter(([k]) => x.fonte !== 'Bolt' || !k || k.startsWith('m'))
                      .map(([k, v]) => (
                        <option key={k} value={k} disabled={k.startsWith('m') && bloqueado(+k.slice(1))}>
                          {v}
                        </option>
                      ))}
                  </select>
                )}
              </Td>
            </tr>
          ))}
        </Tabela>
      </Caixa>
      {ed && (
        <Janela
          titulo="Novo consumo"
          fechar={() => E(false)}
          acao={(f) => {
            const fonte = str(f, 'fonte'),
              referencia = str(f, 'ref'),
              cartao = str(f, 'cartao');
            const i = t.equipa.findIndex(
              (e) => cartao && e[{ Energia: 'energia', Combustível: 'prio', Portagens: 'via' }[fonte]] === cartao,
            );
            if (!referencia || t.consumos.some((x) => x.referencia === referencia))
              throw Error('Referência em falta ou repetida.');
            guardar('Consumo ' + referencia, () =>
              t.consumos.push({
                data: str(f, 'data'),
                fonte,
                referencia,
                valor: num(f, 'valor'),
                destino: i < 0 ? '' : 'c' + i,
              }),
            );
          }}
        >
          <div className={grelha}>
            <C nome="fonte" titulo="Origem" opcoes={fontes.slice(3, 6)} />
            <C nome="ref" titulo="Referência única" obrigatorio />
            <C nome="cartao" titulo="Cartão do colaborador" />
            <C nome="data" tipo="date" min={s.inicio} max={s.fim} valor={s.fim} titulo="Data" obrigatorio />
            <C nome="valor" tipo="number" titulo="Valor" min={0.01} obrigatorio />
          </div>
        </Janela>
      )}
    </>
  );
}
