# Hermes: ler a pasta de financiamento do cliente

Pedido do dashboard (ficha da viatura → Custos → Cliente → "Ler pasta de financiamento (Hermes)").
O Hermes lê os documentos do cliente e devolve uma **proposta**. Não escreve nas colunas finais: é o utilizador que confirma no dashboard.

## Fila

Tabela `clientes` (Supabase Central Vianta). Pedidos pendentes: `extracao_estado = 'pedido'`.

Ler: `GET https://vianta-dashboard.netlify.app/.netlify/functions/central?type=clientes` e filtrar `extracao_estado == "pedido"`.
Escrever: `PUT` no mesmo URL, um campo de cada vez: `{"id": <id>, "field": "<coluna>", "value": <valor>}`.

## Passos por pedido

1. `extracao_estado` → `em_curso`.
2. Encontrar a pasta:
   - se `pasta_financiamento` tiver link/ID do Drive, usar essa;
   - senão, procurar em `AQUISIÇÃO/Vendas/Pedidos Financiamento/` a pasta com o nome do cliente (`clientes.nome`). Se houver várias parecidas (ex.: "Bruno Oliveira" e "Bruno Oliveira (1)"), não escolher: marcar como erro e listar as pastas candidatas.
3. Ler o cartão de cidadão ou título de residência, o comprovativo de morada e (para o NIF, se faltar) o IRS ou o comprovativo do NIB.
4. Gravar em `extracao_resultado` (JSON). Só os campos encontrados, sem inventar:
   ```json
   {
     "nome": "Nome completo como no documento",
     "nif": "123456789",
     "morada": "Rua…, 1234-567 Localidade",
     "cc_numero": "12345678 0 ZZ1",
     "data_nascimento": "1990-01-31",
     "email": "…",
     "telefone": "…",
     "pasta_financiamento": "https://drive.google.com/drive/folders/<id>",
     "fontes": { "nif": "Cartão Cidadão X.pdf", "morada": "Comprovativo Morada X.pdf" }
   }
   ```
   `data_nascimento` em AAAA-MM-DD.
5. `extracao_concluida_em` → agora (ISO), `extracao_estado` → `concluido`.
6. Se falhar: `extracao_erro` → motivo (ex.: "pasta não encontrada", "2 pastas candidatas: …"), `extracao_estado` → `erro`.

## Regras

- Documentos de identificação: não guardar cópias, não citar os valores noutros sítios (Telegram, logs, memória). Só o JSON acima.
- A pasta de financiamento prevalece sobre o CRM. O dashboard substitui os campos pelo que o Hermes ler, depois de o utilizador confirmar.
- O Hermes só propõe, não grava nas colunas `nif`, `morada`, etc.
- Frequência sugerida: a cada 1–2 minutos (o dashboard volta a ler o cliente a cada 15 s enquanto o pedido está aberto).
