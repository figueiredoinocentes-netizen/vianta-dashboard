# Validação da gestão de motoristas no PR 16

Utilizar apenas dados fictícios. Abrir [Fecho da semana](https://deploy-preview-16--vianta-dashboard.netlify.app/motoristas/semana) e manter o mesmo separador. A simulação usa sessionStorage. Recarregar mantém os dados. Repor simulação elimina os testes do separador.

## Percurso sugerido

1. Abrir Pagamentos e verificar o primeiro extrato. O exemplo de Rui começa em 489,68 €. Adicionar um bónus de 10 € com motivo. A grelha, o recibo e o portal devem mostrar 499,68 €.
2. Em Lançamentos, criar uma despesa de 100 € para o mesmo motorista. Ativar Financiado, escolher quatro prestações sem juros e guardar. O pagamento deve passar para 474,68 €. A despesa original não volta a ser descontada.
3. Criar uma despesa de 600 € dividida entre Frota, Proprietário e Motorista em partes de 20%, 30% e 50%. Esperam-se 120 €, 180 € e 300 €. Anular as três linhas para continuar.
4. Em Veículos e vínculos, validar entrega na segunda e início na terça. Com renda de 355 € e seis dias, o desconto é 304,29 €. Conferir o proprietário em Repasses e os custos em Rentabilidade.
5. Associar as linhas em falta nas Importações. O modelo Excel aceita dados de teste adicionais. Substituir a linha de exemplo antes de importar. Conferir os consumos da equipa em RH → Remunerações. Uma despesa interna não reduz o pagamento do motorista. Para o aviso original Via Verde, escolher o XLSX e confirmar a semana do aviso. A data de saída determina o vínculo ao motorista. Verificar os movimentos sem associação e os cartões da equipa antes do fecho.
6. Aprovar ou rejeitar pedidos e escolher o tratamento de cada negativo. Simular o lote, registar a referência fictícia do comprovativo, fechar e avançar uma semana. Conferir o histórico, a prestação seguinte e os défices. As diferenças de faturas introduzidas têm de estar resolvidas antes do fecho.
7. Validar o ranking em Desempenho. Os exemplos de atividade são sintéticos. Em RH, testar a multiplicação de fechos pela comissão unitária e o bónus. Todos os valores de remuneração começam em zero.

## Limites e decisões a validar

- Não há envio bancário, comunicação externa nem sincronização com dados reais neste fluxo. O CSV é uma prévia do lote, sem IBAN. Os anexos de teste guardam apenas a referência ou o nome do ficheiro.
- O IVA sobre a taxa de Slot começa em zero no exemplo e é independente do IVA das plataformas. Confirmar condições, exclusões, IVA dos proprietários, IRS, base do recibo verde e arredondamentos antes da utilização operacional.
- O plano normal reparte todo o défice por quatro prestações sem juros. Para reproduzir planos históricos de duas ou três prestações fixas, selecionar a opção correspondente. Se sobrar algum cêntimo, o plano passa a «Saldo a conferir» e não há cobrança adicional automática. O adiantamento recuperável usa um prazo definido. Validar a recuperação quando o saldo disponível for insuficiente.
- Confirmar com a equipa regras de comissão, bónus, períodos sem motorista, custos a cargo de proprietários e divisão de receitas em trocas de carro. A rentabilidade reparte ganhos e taxas pelos dias associados.
- A classificação de cobertura descreve o âmbito previsto. Antes de usar dados reais são necessárias autenticação, autorização no servidor, persistência partilhada e validação em paralelo com o Frota360.

## Verificação técnica

Executar npm ci, npx tsc -p tsconfig.app.json, npm test -- src/prototipo e npm run build com o ambiente de desenvolvimento configurado. O ramo é prototipo/gestao-motoristas. Manter o PR 16 em rascunho.

## Conferência fiscal com dados fictícios

Em Clientes motoristas, editar o contrato TVDE e confirmar a base de IRS e IVA da fatura. Os contratos antigos sem seleção mantêm a base ajustada das plataformas. Nos novos, confirmar se se aplica o líquido após despesas e acertos ou o bruto antes de guardar. O IVA da fatura fica a zero até ser configurado.

- Testar um Slot sem ganhos de plataforma e com um crédito manual. O crédito mantém-se integralmente, sem taxa fixa nem IVA da taxa.
- Com ganhos de 130 €, taxa fixa de 20 €, desconto manual de 10 € e sem outras despesas, selecionar o líquido. Sobre 100 €, a retenção de 11,5% deduz 11,50 € e o IVA da fatura de 23% adiciona 23 €. O recibo deve indicar 111,50 €.
- Mudar a base para bruto e verificar se os dois encargos passam a usar 130 €. O IVA da fatura é um crédito nos descontos líquidos e não altera as receitas de plataforma.
- O IVA das plataformas, o IVA da fatura e o IRS usam o valor percentual em euros com duas casas (toFixed). Os extratos de referência têm empates que arredondam em sentidos diferentes. Confirmar o critério com a contabilidade antes de produção.
- Em Pagamentos → Editar, indicar apenas a parte da campanha já incluída nos ganhos que o contrato exclui da base ajustada. Manter a zero quando a campanha entra na base.
- Se o contrato da semana diferir da ficha atual, selecionar a base fiscal semanal e, quando aplicável, substituir a taxa Slot pela renda. A substituição exige uma renda positiva. Registar o motivo. As opções semanais expiram na passagem à semana seguinte.
- Antes de resolver um saldo negativo, conferir a dívida. Após a decisão, verificar a compensação no recibo e o líquido a zero. Só a opção Transitar deve lançar o défice diretamente na semana seguinte.

A validação do simulador não substitui a confirmação das condições de cada contrato. Usar apenas dados fictícios na pré-visualização.
