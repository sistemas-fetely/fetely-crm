-- Fetély CRM — banco (Supabase próprio da Fetély).
-- Um documento JSON por item: col idx (negócio na lista), det (extras só de leitura), neg (tarefas, histórico, notas),
-- cfg (configurações), mkt (marketing), out (fila para o Kommo), sync (estado da sincronização), sys (chaves internas), log.

CREATE TABLE IF NOT EXISTS public.crm_docs (
  col text NOT NULL,
  id text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version int NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  PRIMARY KEY (col, id)
);
CREATE INDEX IF NOT EXISTS crm_docs_updated ON public.crm_docs (col, updated_at);
CREATE INDEX IF NOT EXISTS crm_docs_idx_data ON public.crm_docs USING gin (data jsonb_path_ops) WHERE col = 'idx';

-- Quem pode usar o CRM: só e-mails cadastrados aqui (além de estar logado).
CREATE TABLE IF NOT EXISTS public.crm_equipe (
  email text PRIMARY KEY,
  nome text NOT NULL,
  admin boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.crm_membro() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.crm_equipe WHERE ativo AND lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
CREATE OR REPLACE FUNCTION public.crm_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.crm_equipe WHERE ativo AND admin AND lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

ALTER TABLE public.crm_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_equipe ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ler" ON public.crm_docs;
DROP POLICY IF EXISTS "inserir" ON public.crm_docs;
DROP POLICY IF EXISTS "editar" ON public.crm_docs;
-- sys guarda chaves internas: só o servidor (service role) lê.
CREATE POLICY "ler" ON public.crm_docs FOR SELECT TO authenticated USING (public.crm_membro() AND col <> 'sys');
CREATE POLICY "inserir" ON public.crm_docs FOR INSERT TO authenticated WITH CHECK (public.crm_membro() AND col <> 'sys' AND (col <> 'cfg' OR public.crm_admin()));
CREATE POLICY "editar" ON public.crm_docs FOR UPDATE TO authenticated USING (public.crm_membro() AND col <> 'sys' AND (col <> 'cfg' OR public.crm_admin())) WITH CHECK (public.crm_membro() AND col <> 'sys' AND (col <> 'cfg' OR public.crm_admin()));
-- Sem DELETE: nada é apagado pelo app.
DROP POLICY IF EXISTS "ler equipe" ON public.crm_equipe;
DROP POLICY IF EXISTS "admin equipe" ON public.crm_equipe;
CREATE POLICY "ler equipe" ON public.crm_equipe FOR SELECT TO authenticated USING (public.crm_membro());
CREATE POLICY "admin equipe" ON public.crm_equipe FOR ALL TO authenticated USING (public.crm_admin()) WITH CHECK (public.crm_admin());

GRANT SELECT, INSERT, UPDATE ON public.crm_docs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_equipe TO authenticated;
GRANT ALL ON public.crm_docs, public.crm_equipe TO service_role;
REVOKE ALL ON public.crm_docs, public.crm_equipe FROM anon;

-- Mescla profunda: objetos combinados chave a chave; qualquer outro valor (null, listas) substitui.
CREATE OR REPLACE FUNCTION public.jsonb_deep_merge(a jsonb, b jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE k text; r jsonb;
BEGIN
  IF a IS NULL OR jsonb_typeof(a) <> 'object' OR b IS NULL OR jsonb_typeof(b) <> 'object' THEN RETURN b; END IF;
  r := a;
  FOR k IN SELECT jsonb_object_keys(b) LOOP
    r := jsonb_set(r, ARRAY[k], public.jsonb_deep_merge(a -> k, b -> k), true);
  END LOOP;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.crm_doc_merge(_col text, _id text, _patch jsonb)
RETURNS int LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  INSERT INTO public.crm_docs (col, id, data, updated_by) VALUES (_col, _id, COALESCE(_patch, '{}'::jsonb), auth.uid())
  ON CONFLICT (col, id) DO UPDATE SET data = public.jsonb_deep_merge(crm_docs.data, EXCLUDED.data),
    version = crm_docs.version + 1, updated_at = now(), updated_by = auth.uid()
  RETURNING version;
$$;
CREATE OR REPLACE FUNCTION public.crm_doc_set(_col text, _id text, _data jsonb)
RETURNS int LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  INSERT INTO public.crm_docs (col, id, data, updated_by) VALUES (_col, _id, COALESCE(_data, '{}'::jsonb), auth.uid())
  ON CONFLICT (col, id) DO UPDATE SET data = EXCLUDED.data,
    version = crm_docs.version + 1, updated_at = now(), updated_by = auth.uid()
  RETURNING version;
$$;
REVOKE EXECUTE ON FUNCTION public.crm_doc_merge(text, text, jsonb) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.crm_doc_set(text, text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.crm_doc_merge(text, text, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_doc_set(text, text, jsonb) TO authenticated, service_role;

-- Tempo real para as telas.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'crm_docs') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_docs;
  END IF;
END $$;

-- Agendamento da conferência com o Kommo (a cada 10 min). A URL e a chave são preenchidas no passo de instalação.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
