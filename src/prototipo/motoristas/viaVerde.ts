import type { Consumo, Vinculo } from './dados';

export const cabViaVerde = [
  'Contrato', 'Nr Equipamento', 'Matrícula', 'Tipo de Evento', 'Data Entrada',
  'Barreira Entrada', 'Data Saída', 'Barreira Saída', 'Operador Saída', 'Valor Transação',
];

type Contexto = {
  fim: string;
  vinculos: Pick<Vinculo, 'carro' | 'pessoaId' | 'inicio' | 'fim'>[];
  equipa: { via: string }[];
  permiteMotorista: (id: number) => boolean;
};

const normalizar = (valor: string) => valor.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function lerViaVerde(filas: string[][], contexto: Contexto): Consumo[] {
  const referencias = new Set<string>();
  return filas.map((fila, i) => {
    const [contrato, equipamento, matricula, evento, entrada, barreiraEntrada,
      saida, barreiraSaida, operador, montante] = fila.map(c => c.trim());
    const placa = normalizar(matricula);
    const tag = normalizar(equipamento);
    const partes = /^(\d{2})-(\d{2})-(\d{4}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(saida);
    const data = partes ? partes[3] + '-' + partes[2] + '-' + partes[1] : '';
    const instante = Date.parse(data);
    const valor = Number(montante.replace(',', '.'));
    if (!contrato || !evento || (!placa && !tag) || !Number.isFinite(instante) ||
        new Date(instante).toISOString().slice(0, 10) !== data || data > contexto.fim ||
        !/^-?\d+(?:[.,]\d{1,2})?$/.test(montante) || !Number.isSafeInteger(Math.round(valor * 100))) {
      throw Error('Linha Via Verde ' + (i + 2) + ' inválida ou posterior à semana selecionada.');
    }
    const referencia = 'VV:' + JSON.stringify([contrato, tag, placa, evento, entrada,
      barreiraEntrada, saida, barreiraSaida, operador, Math.round(valor * 100)]);
    if (referencias.has(referencia)) throw Error('Movimento Via Verde repetido na linha ' + (i + 2) + '.');
    referencias.add(referencia);
    const equipa = contexto.equipa.flatMap((e, indice) => {
      const ids = e.via.split(/[,;\n]+/).map(normalizar).filter(Boolean);
      return ids.some(id => id === tag || id === placa) ? [indice] : [];
    });
    let destino = '';
    if (equipa.length === 1) destino = 'c' + equipa[0];
    else if (!equipa.length && placa) {
      const ids = new Set(contexto.vinculos.filter(v =>
        normalizar(v.carro.split(/\s|·/)[0]) === placa && v.inicio <= data && (!v.fim || v.fim >= data)
      ).map(v => v.pessoaId));
      if (ids.size === 1) {
        const [id] = ids;
        if (contexto.permiteMotorista(id)) destino = 'm' + id;
      }
    }
    return { fonte: 'Portagens', data, valor, referencia, destino,
      descricao: [matricula, equipamento, evento, saida].filter(Boolean).join(' · ') };
  });
}
