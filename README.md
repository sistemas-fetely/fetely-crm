# Fetély CRM

CRM e fluxo de atendimento da Fetély, integrado ao Kommo (só leitura).

- **Telas:** HTML/JS puro na raiz (`index.html`, `auth.js`, `db.js`, `core.js`, `views.js`, `config.js`), publicadas pelo GitHub Pages.
- **Banco:** Supabase próprio da Fetély. Estrutura em `supabase/migrations/0001_crm.sql`. Tabela única `crm_docs (col, id, data jsonb)`; escrita parcial por `crm_doc_merge`, troca inteira por `crm_doc_set`; nada é apagado.
- **Acesso:** login por e-mail (link mágico). Só entra quem está em `crm_equipe`; `admin` pode mudar Configurações.
- **Kommo:** funções em `supabase/functions/` — `kommo-webhook` (tempo real) e `kommo-sync` (a cada 10 min via pg_cron, usa o segredo `KOMMO_TOKEN`). Só GET no Kommo. Texto de mensagem do cliente nunca é guardado.

`supabase-config.js` tem só a URL do projeto e a chave pública (anon), que são feitas para ficar no navegador; os dados são protegidos pelas regras do banco.
