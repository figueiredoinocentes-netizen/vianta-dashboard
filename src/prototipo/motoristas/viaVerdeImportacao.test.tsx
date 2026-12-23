import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Workbook } from 'exceljs';
import { afterEach, expect, it } from 'vitest';
import { SEMANA, teste } from './dados';
import { Importar } from './Importacoes';
import { arquivos } from './sessao';
import { cabViaVerde } from './viaVerde';

afterEach(cleanup);

it('confirma a semana do aviso e impede a repetição no lote atual ou no arquivo', async () => {
  const livro = new Workbook();
  const folha = livro.addWorksheet('Sheet0');
  folha.addRows([cabViaVerde, ['1', '123', 'AA-11-BB', 'Portagens', '--', '--',
    '01-12-2026 10:00:00', 'Saída A', 'Operador', 1.49]]);
  const buffer = await livro.xlsx.writeBuffer();
  const ficheiro = new File([buffer], 'aviso.xlsx');
  Object.defineProperty(ficheiro, 'arrayBuffer', { value: async () => buffer });
  const antes = teste.consumos.length;
  const {container} = render(<Importar />);
  async function importar() {
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [ficheiro] } });
    fireEvent.click(await screen.findByText('Importar aviso nesta semana'));
  }
  try {
    await importar();
    expect(teste.consumos).toHaveLength(antes + 1);
    expect(teste.consumos[antes]).toMatchObject({ valor: 1.49, fonte: 'Portagens', destino: 'm1' });
    await importar();
    expect(screen.getByRole('status')).toHaveTextContent('já importados');
    const ref = teste.consumos.pop()!.referencia;
    arquivos.push({ inicio: SEMANA.inicio, fim: SEMANA.fim, referenciasViaVerde: [ref] } as typeof arquivos[number]);
    await importar();
    expect(screen.getByRole('status')).toHaveTextContent('já importados');
    expect(teste.consumos).toHaveLength(antes);
  } finally {
    teste.consumos.splice(antes);
    arquivos.splice(0);
  }
});
