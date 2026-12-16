// @ts-nocheck
// Recebe os eventos do WhatsApp (API oficial da Meta) e guarda as conversas em crm_wa_msgs.
// Só recebe: esta função nunca envia mensagem nem altera nada na conta do WhatsApp.
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const dig = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const ts = (s: unknown) => new Date((Number(s) || Math.floor(Date.now() / 1000)) * 1000).toISOString();

async function sys() { const { data } = await db.from("crm_docs").select("data").eq("col", "sys").eq("id", "kommo").maybeSingle(); return (data?.data ?? {}) as Record<string, any>; }

async function assinaturaOk(req: Request, corpo: string) {
  const segredo = Deno.env.get("WA_APP_SECRET"); if (!segredo) return true; // enquanto o segredo não for cadastrado, vale só o endereço secreto
  const ass = req.headers.get("x-hub-signature-256") ?? "";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(corpo));
  const hex = "sha256=" + [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === ass;
}

function conteudo(m: any): { tipo: string; texto: string | null } {
  const t = m.type ?? "text";
  if (t === "text") return { tipo: t, texto: m.text?.body ?? null };
  if (t === "button") return { tipo: t, texto: m.button?.text ?? null };
  if (t === "interactive") return { tipo: t, texto: m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null };
  if (t === "reaction") return { tipo: t, texto: m.reaction?.emoji ?? null };
  if (t === "location") return { tipo: t, texto: m.location?.name ?? m.location?.address ?? null };
  return { tipo: t, texto: m[t]?.caption ?? null }; // image, audio, video, document, sticker: só a legenda por enquanto
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const s = await sys();
  if (!s.waVerify || url.searchParams.get("k") !== s.waVerify) return new Response("forbidden", { status: 403 });
  if (req.method === "GET") { // verificação do endereço pela Meta
    if (url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === s.waVerify)
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    return new Response("forbidden", { status: 403 });
  }
  const corpo = await req.text();
  if (!(await assinaturaOk(req, corpo))) return new Response("bad signature", { status: 401 });
  let j: any = {}; try { j = JSON.parse(corpo); } catch { return new Response("ok"); }
  const linhas: any[] = []; const status: { id: string; status: string }[] = []; const campos: Record<string, number> = {};
  for (const e of j.entry ?? []) for (const c of e.changes ?? []) {
    const v = c.value ?? {}; campos[c.field] = (campos[c.field] ?? 0) + 1;
    const numero_id = v.metadata?.phone_number_id ?? null;
    const nomes: Record<string, string> = {}; for (const ct of v.contacts ?? []) nomes[dig(ct.wa_id)] = ct.profile?.name ?? "";
    for (const m of v.messages ?? []) { const c2 = conteudo(m); linhas.push({ id: m.id, fone: dig(m.from), dir: "in", ts: ts(m.timestamp), tipo: c2.tipo, texto: c2.texto, nome: nomes[dig(m.from)] || null, origem: "api", numero_id }); }
    for (const m of v.message_echoes ?? []) { const c2 = conteudo(m); linhas.push({ id: m.id, fone: dig(m.to), dir: "out", ts: ts(m.timestamp), tipo: c2.tipo, texto: c2.texto, nome: null, origem: "app", status: "sent", numero_id }); }
    for (const st of v.statuses ?? []) if (st.id && st.status) status.push({ id: st.id, status: st.status });
  }
  try {
    if (linhas.length) await db.from("crm_wa_msgs").upsert(linhas.filter((l) => l.id && l.fone), { onConflict: "id", ignoreDuplicates: true });
    for (const st of status) await db.from("crm_wa_msgs").update({ status: st.status }).eq("id", st.id);
    const est = (await db.from("crm_docs").select("data").eq("col", "sync").eq("id", "whatsapp").maybeSingle()).data?.data ?? {};
    const tot = { ...(est.campos ?? {}) }; for (const [k, n] of Object.entries(campos)) tot[k] = (tot[k] ?? 0) + n;
    await db.rpc("crm_doc_set", { _col: "sync", _id: "whatsapp", _data: { em: Math.floor(Date.now() / 1000), recebidas: (est.recebidas ?? 0) + linhas.filter((l) => l.dir === "in").length, enviadas: (est.enviadas ?? 0) + linhas.filter((l) => l.dir === "out").length, campos: tot } });
  } catch (e) { console.error("whatsapp webhook", e); }
  return new Response("ok", { status: 200 });
});
