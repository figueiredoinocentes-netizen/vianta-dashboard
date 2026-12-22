import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  teste as t,
  SEMANA as s,
  GANHOS,
  DESPESAS,
  DEFICE_ANTERIOR,
  FINANCIAMENTOS,
  PESSOAS,
  calcular,
  prestacao,
  repartir,
  renda,
  totalFin,
  repasseProprietario,
  r2,
} from './dados';
import Viaturas, { conflito } from './Fichas';
import Semana from './Semana';
import Lancamentos from './Lancamentos';
import { Rentabilidade, Desempenho, EquipaTeste } from './Relatorios';
import Regras from './Regras';
import Importacoes, { conciliar, diferencas } from './Importacoes';
import Pessoas from './Pessoas';
import { avancar, arquivos, pendente } from './sessao';
afterEach(cleanup);
describe('Semana de validação', () => {
  it('soma TVDE, Turismo e acertos uma vez', () => expect(calcular(PESSOAS[0]).aPagar).toBe(489.68));
  it('renda proporcional com entrega no dia anterior', () => {
    const v = { ...t.vinculos[0], renda: 355, inicio: '2026-12-01' };
    expect(renda(v)).toBe(304.29);
    expect(conflito({ ...v, id: 100 }, 1, [v])).toBe(true);
    expect(conflito({ ...v, id: 100, inicio: '2026-12-04' }, 1, [{ ...v, fim: '2026-12-03' }])).toBe(false);
  });
  it('reparte sem perder cêntimos', () => expect(repartir(10, [1, 1, 1])).toEqual([3.33, 3.34, 3.33]));
  it('separa juros semanais, compostos e únicos', () => {
    const f = { ...FINANCIAMENTOS[0], capital: 100, jurosPct: 10, prestacoes: 2, pagas: 0 };
    expect(totalFin(f)).toBe(110);
    expect(totalFin({ ...f, metodo: 'Simples' })).toBe(120);
    expect(totalFin({ ...f, metodo: 'Composto' })).toBe(121);
    expect(r2([0, 1, 2].reduce((v, pagas) => v + prestacao({ ...f, pagas, prestacoes: 3 }), 0))).toBe(110);
  });
  it('aplica IVA sobre o repasse sem alterar renda original', () => {
    const p = { ...PESSOAS[11], comissaoVianta: 0, ivaDono: 23 };
    const v = t.vinculos.find((v) => v.pessoaId === 4),
      prev = v.renda;
    try {
      v.renda = 220;
      expect(repasseProprietario(p).total).toBe(270.6);
      expect(calcular(p).aPagar).toBe(270.6);
    } finally {
      v.renda = prev;
    }
  });
  it('exclui gorjetas e não duplica IVA do Slot', () => {
    const p = { ...PESSOAS[1], id: 99, regras: { ...PESSOAS[1].regras, ivaTaxa: 0 } };
    GANHOS[99] = { uber: 188.64, bolt: 0, gorjetas: 0.5, portagensPlataforma: 0, bonusPlataforma: 0 };
    DESPESAS[99] = { combustivel: 0, energia: 0, viaVerde: 3.24 };
    try {
      expect(calcular(p).aPagar).toBe(139.11);
    } finally {
      delete GANHOS[99];
      delete DESPESAS[99];
    }
  });
  for (const Page of [
    Semana,
    Lancamentos,
    Viaturas,
    Rentabilidade,
    Desempenho,
    EquipaTeste,
    Regras,
    Importacoes,
    Pessoas,
  ]) {
    it('abre ' + Page.name, () => {
      render(
        <MemoryRouter>
          <Page />
        </MemoryRouter>,
      );
      expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    });
  }
  it('cria uma despesa financiada e desconta só uma prestação', () => {
    render(
      <MemoryRouter>
        <Lancamentos />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('Novo lançamento'));
    fireEvent.change(screen.getByLabelText(/Categoria ou nova categoria/), { target: { value: 'Oficina' } });
    fireEvent.change(screen.getByLabelText('Valor (€)'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText(/Destinatário/), { target: { value: '1' } });
    fireEvent.click(screen.getByLabelText('Financiado?'));
    fireEvent.click(screen.getByText('Guardar'));
    expect(calcular(PESSOAS[0]).aPagar).toBe(464.68);
  });
  it('recalcula bónus e reflete no extrato', () => {
    render(
      <MemoryRouter>
        <Semana />
      </MemoryRouter>,
    );
    const antes = calcular(PESSOAS[0]).aPagar;
    fireEvent.click(screen.getAllByText('Editar')[0]);
    fireEvent.change(screen.getByLabelText('Bónus (€)'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Motivo no recibo'), { target: { value: 'Teste' } });
    fireEvent.click(screen.getByText('Guardar e recalcular'));
    expect(calcular(PESSOAS[0]).aPagar).toBe(r2(antes + 10));
  });
  it('bloqueia o fecho se houver uma fatura divergente', () => {
    const total = conciliar('Energia').total;
    t.faturas.Energia = r2(total + 0.01);
    expect(diferencas()).toEqual(['Energia']);
    t.faturas.Energia = total;
    expect(diferencas()).toEqual([]);
    delete t.faturas.Energia;
  });
  it('mantém a prestação e o défice separados no aluguer de seis dias', () => {
    const p = {
      ...PESSOAS[0],
      id: 98,
      linhas: ['TVDE'] as ['TVDE'],
      regras: { ...PESSOAS[0].regras, acrescimoCartoes: 0 },
    };
    GANHOS[98] = { uber: 420.68, bolt: 45.81, gorjetas: 7.93, portagensPlataforma: 3.35, bonusPlataforma: 0 };
    DESPESAS[98] = { combustivel: 0, energia: 91.34, viaVerde: 9.34 };
    t.vinculos.push({ ...t.vinculos[0], pessoaId: 98, inicio: '2026-12-01', renda: 355 });
    FINANCIAMENTOS.push({
      ...FINANCIAMENTOS[0],
      pessoaId: 98,
      capital: 247.44,
      prestacoes: 3,
      pagas: 2,
      jurosPct: 0,
    });
    DEFICE_ANTERIOR[98] = 88.09;
    try {
      const c = calcular(p);
      expect(c.base).toBe(455.21);
      expect(c.aPagar).toBe(-136.36);
    } finally {
      delete DEFICE_ANTERIOR[98];
      delete GANHOS[98];
      delete DESPESAS[98];
      t.vinculos.pop();
      FINANCIAMENTOS.pop();
    }
  });
  it('impede pagar enquanto faltam decisões', () => {
    expect(pendente(3)).toBe(true);
    expect(pendente(1)).toBe(false);
  });
  it('não debita um cartão de colaborador no extrato', () => {
    const antes = calcular(PESSOAS[0]).aPagar;
    const x = t.consumos[1];
    x.destino = 'c1';
    expect(calcular(PESSOAS[0]).aPagar).toBe(antes);
    x.destino = 'm1';
    expect(calcular(PESSOAS[0]).aPagar).toBe(r2(antes - 5.04));
    x.destino = 'c2';
  });
  it('arquiva uma única vez e preserva o extrato', () => {
    const c = calcular(PESSOAS[0]);
    const deficit = -calcular(PESSOAS[3]).aPagar;
    t.negativos[4] = 'Transitar';
    t.negativos[10] = 'Financiar';
    const prestacoes = FINANCIAMENTOS.length;
    t.fechada = true;
    avancar();
    avancar();
    expect(calcular(PESSOAS[3]).descontos.find((x) => x.rotulo === 'Défice anterior')?.valor).toBe(deficit);
    expect(FINANCIAMENTOS.length).toBe(prestacoes + 1);
    expect(arquivos[0].decisoes[10]).toBe('Financiar');
    expect(s.inicio).toBe('2026-12-07');
    expect(arquivos).toHaveLength(1);
    expect(arquivos[0].linhas[0].aPagar).toBe(c.aPagar);
    expect(calcular(PESSOAS[0]).aPagar).toBe(-250 - (FINANCIAMENTOS.some((f) => f.motivo === 'Oficina') ? 25 : 0));
  });
});
