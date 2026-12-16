# Regras do projeto (Fetély CRM)

- Kommo é só leitura até a fase 2 aprovada pelo Thomer. Nunca mudar pipelines, etapas ou campos do Kommo sem aprovação.
- Nunca registrar dados de saúde, luto, vida pessoal ou finanças pessoais do cliente; sem CPF/CNPJ em notas.
- Nada é apagado: sem DELETE em crm_docs.
- Regra de mudança de etapa é única (core.js `mover` nas telas; `mover` nas funções do Kommo) e precisa continuar igual nos dois lugares.
- As funções `kommo-webhook` e `kommo-sync` compartilham o mesmo código base; ao mudar um, mude os dois.
- Antes de publicar: conferir sintaxe (node/esbuild) e abrir as telas.
