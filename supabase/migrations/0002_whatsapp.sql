-- Conversas do WhatsApp (API oficial da Meta, em paralelo ao Kommo). Só leitura para a equipe; quem grava é o servidor.
CREATE TABLE IF NOT EXISTS public.crm_wa_msgs (
  id text PRIMARY KEY,                 -- id da mensagem na Meta (wamid)
  fone text NOT NULL,                  -- telefone do cliente, só dígitos
  dir text NOT NULL CHECK (dir IN ('in','out')),
  ts timestamptz NOT NULL,
  tipo text NOT NULL DEFAULT 'text',
  texto text,
  nome text,                           -- nome do perfil do cliente no WhatsApp
  origem text,                         -- api | app (enviada pelo celular/WhatsApp Web) | crm
  status text,                         -- sent | delivered | read | failed
  numero_id text,                      -- id do número da Fetély que recebeu/enviou
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_wa_msgs_fone_ts ON public.crm_wa_msgs (fone, ts DESC);
CREATE INDEX IF NOT EXISTS crm_wa_msgs_ts ON public.crm_wa_msgs (ts DESC);
ALTER TABLE public.crm_wa_msgs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ler" ON public.crm_wa_msgs;
CREATE POLICY "ler" ON public.crm_wa_msgs FOR SELECT TO authenticated USING (public.crm_membro());
GRANT SELECT ON public.crm_wa_msgs TO authenticated;
GRANT ALL ON public.crm_wa_msgs TO service_role;
REVOKE ALL ON public.crm_wa_msgs FROM anon;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'crm_wa_msgs') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_wa_msgs;
  END IF;
END $$;
