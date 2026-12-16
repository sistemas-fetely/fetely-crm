// @ts-nocheck
// Gerado a partir de _shared/kommo-map.ts e _shared/kommo-sync.ts (mesmo código nas duas funções).
// Regras puras da integração Kommo → CRM novo (crm_docs). Sem acesso a rede ou banco: testável.

/** Pipelines e etapas do Kommo (ids) conhecidos na carga inicial. A sincronização com token atualiza isso. */
export const PIPES_INICIAIS: Record<string, { n: string; s: Record<string, string> }> = {"13867787": {"n": "Leads", "s": {"107007707": "Etapa de leads de entrada", "115192380": "URGENTE - ENTREGA", "107007711": "CONTATO INICIAL", "107655971": "QUALIFICAÇÃO ATACADO", "113893036": "MQL", "107655519": "SITE VAREJO", "107007715": "FORMULÁRIO PREENCHIDO", "110612332": "CATÁLOGO ENVIADO", "108637012": "CALL AGENDADA", "110612336": "B2B FRIO", "107007719": "EM CONTATO", "107686995": "REAGENDAR CALL", "107655527": "FECHADO ATACADO", "108630200": "EM STAND-BY", "108669796": "OUTROS CONTATOS", "110973392": "FECHADO VAREJO", "110973696": "B2C FRIO", "111683832": "Catalogo Enviado SEM formulário preenchido", "112710528": "Parceiro | Representante", "142": "SUPORTE", "143": "FECHADO PERDIDO"}}, "14400412": {"n": "SAC", "s": {"111229516": "Etapa de leads de entrada", "111229520": "Inicial", "111229524": "Solicitação em Andamento", "111229528": "Resolvido", "111234232": "Retornou ao Comercial", "142": "Venda ganha", "143": "Venda perdida"}}, "14075076": {"n": "Shopify", "s": {"108645980": "Etapa de leads de entrada", "108645984": "Interest Expressed", "108645988": "Product Added", "108645992": "Order Unpaid", "108645996": "Order Paid", "108646000": "Order Cancelled", "108646004": "Order Archived", "142": "Order archived", "143": "Order canceled"}}, "14862756": {"n": "Recuperação de carrinho", "s": {"114829124": "Etapa de leads de entrada", "114829132": "Carrinho abandonado", "114829140": "Enviar mensagem", "114829148": "Mensagem enviada", "114844764": "Lembrete 12h", "114844772": "Lembrete enviado", "115126436": "Convertido", "115136556": "Não convertido (cupom expirado)", "142": "Venda ganha", "143": "Venda perdida"}}, "14878172": {"n": "Cashback 2026", "s": {"114947508": "Etapa de leads de entrada", "114947516": "Crédito gerado", "114947524": "Enviar mensagem", "114947532": "Mensagem enviada", "114947612": "Lembrete vencimento", "114947620": "Lembrete enviado", "115138388": "Convertido", "142": "Venda ganha", "143": "Venda perdida"}}};

/** Etapa do Kommo → etapa do CRM (mesma regra da carga inicial). */
export function mapaEtapa(pn: string, sn: string, fechadoHaMuito = false): string {
  const S = (sn || "").trim().toUpperCase();
  if (pn === "Leads") {
    const m: Record<string, string> = {
      "CONTATO INICIAL": "entrada", "ETAPA DE LEADS DE ENTRADA": "entrada", "QUALIFICAÇÃO ATACADO": "qualificacao",
      "CATÁLOGO ENVIADO": "catalogo", "CATALOGO ENVIADO SEM FORMULÁRIO PREENCHIDO": "catalogo", "EM STAND-BY": "catalogo", "B2B FRIO": "catalogo",
      "MQL": "mql", "FORMULÁRIO PREENCHIDO": "mql", "CALL AGENDADA": "selecao", "REAGENDAR CALL": "selecao", "EM CONTATO": "selecao",
      "URGENTE - ENTREGA": "carteira_entrega", "SUPORTE": "sac_aberto", "SITE VAREJO": "varejo_interesse", "B2C FRIO": "varejo_interesse",
      "FECHADO VAREJO": "varejo_entregue", "FECHADO PERDIDO": "reativacao_perdidos", "OUTROS CONTATOS": "reativacao_descartado",
      "PARCEIRO | REPRESENTANTE": "reativacao_descartado",
    };
    if (S === "FECHADO ATACADO") return fechadoHaMuito ? "carteira_janela" : "carteira_pos";
    return m[S] ?? "entrada";
  }
  if (pn === "SAC") return S === "VENDA GANHA" || S === "RESOLVIDO" ? "sac_resolvido" : S.includes("ANDAMENTO") ? "sac_andamento" : "sac_aberto";
  if (pn === "Shopify") return S.includes("INTEREST") ? "varejo_interesse" : S.includes("ADDED") || S.includes("UNPAID") ? "varejo_carrinho" : S === "ORDER PAID" ? "varejo_pago" : S.includes("CANCEL") ? "varejo_perdido" : "varejo_entregue";
  if (pn.startsWith("Recupera")) return S.includes("NÃO CONVERTIDO") || S.includes("PERDIDA") ? "varejo_perdido" : S.includes("CONVERTIDO") || S.includes("GANHA") ? "varejo_pago" : "varejo_carrinho";
  if (pn.startsWith("Cashback")) return "varejo_cashback";
  return "entrada";
}

/** Tipo do negócio: b (atacado/carteira/reativação), v (varejo), s (SAC). Define o sufixo do id. */
export const tipoDe = (etapa: string): "b" | "v" | "s" => (etapa.startsWith("varejo") ? "v" : etapa.startsWith("sac") ? "s" : "b");
export const sufixo = (t: "b" | "v" | "s") => (t === "b" ? "" : t);

const RANK: Record<"b" | "v" | "s", string[]> = {
  b: ["reativacao_descartado", "reativacao_perdidos", "reativacao_nutricao", "reativacao_perfil", "entrada", "qualificacao", "catalogo", "mql", "selecao", "proposta", "carteira_janela", "carteira_pos", "carteira_entrega", "carteira_faturar"],
  v: ["varejo_perdido", "varejo_entregue", "varejo_pago", "varejo_cashback", "varejo_interesse", "varejo_carrinho"],
  s: ["sac_resolvido", "sac_andamento", "sac_aberto"],
};
const rank = (e: string) => RANK[tipoDe(e)].indexOf(e);

/**
 * Deve o CRM seguir a mudança de etapa feita no Kommo?
 * Segue quando o Kommo avança o negócio, ou quando fecha (ganho/perdido no Kommo), e só se ninguém
 * mexeu na etapa pelo CRM depois do evento. Nunca volta o negócio por causa de uma etapa "anterior" no Kommo.
 */
export function deveSeguir(atual: string, nova: string, opts: { etapaDesde?: number; quando: number; fechamento?: boolean }): boolean {
  if (!nova || atual === nova) return false;
  if (opts.etapaDesde && opts.etapaDesde > opts.quando) return false;
  if (opts.fechamento) return true;
  if (tipoDe(atual) !== tipoDe(nova)) return false;
  return rank(nova) > rank(atual);
}

/** Um cliente que escreve de novo estando parado volta para o funil. */
export function etapaAoResponder(atual: string, tipo: "b" | "v" | "s"): string | null {
  if (["reativacao_perdidos", "reativacao_nutricao", "reativacao_perfil"].includes(atual)) return tipo === "v" ? "varejo_interesse" : "reativacao_reengajou";
  if (atual === "varejo_perdido") return "varejo_interesse";
  return null;
}

/** Converte x-www-form-urlencoded com chaves em colchetes (leads[status][0][id]=1) em objeto. Também aceita JSON. */
export function lerCorpo(texto: string, contentType = ""): Record<string, unknown> {
  const t = (texto || "").trim();
  if (contentType.includes("json") || t.startsWith("{")) {
    try { return JSON.parse(t) as Record<string, unknown>; } catch { /* segue como formulário */ }
  }
  const out: Record<string, unknown> = {};
  for (const par of t.split("&")) {
    if (!par) continue;
    const i = par.indexOf("=");
    const k = decodeURIComponent((i < 0 ? par : par.slice(0, i)).replace(/\+/g, " "));
    const v = i < 0 ? "" : decodeURIComponent(par.slice(i + 1).replace(/\+/g, " "));
    const partes = k.replace(/\]/g, "").split("[");
    let o = out as Record<string, unknown>;
    partes.forEach((p, j) => {
      if (j === partes.length - 1) o[p] = v;
      else { if (typeof o[p] !== "object" || o[p] === null) o[p] = {}; o = o[p] as Record<string, unknown>; }
    });
  }
  return out;
}

type Obj = Record<string, unknown>;
const lista = (x: unknown): Obj[] => (x && typeof x === "object" ? Object.values(x as Obj).filter((v): v is Obj => !!v && typeof v === "object") : []);
const num = (x: unknown) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : 0; };

export type Evento =
  | { tipo: "lead"; lead: number; pipeline: number; status: number; quando: number; nome?: string; resp?: number; preco?: number; contato?: number; novo: boolean; criado?: number }
  | { tipo: "msg"; lead: number; contato: number; quando: number; entrada: boolean; humano: boolean };

/** Normaliza o corpo de um webhook do Kommo numa lista de eventos que o CRM entende. Texto de mensagem nunca é guardado. */
export function eventosDoWebhook(c: Obj, agora: number): Evento[] {
  const ev: Evento[] = [];
  const leads = (c.leads ?? {}) as Obj;
  for (const [grupo, itens] of Object.entries(leads)) {
    if (grupo === "delete") continue; // nada é apagado no CRM
    for (const l of lista(itens)) {
      const lead = num(l.id); const status = num(l.status_id); const pipeline = num(l.pipeline_id);
      if (!lead) continue;
      ev.push({ tipo: "lead", lead, pipeline, status, quando: num(l.last_modified) || num(l.updated_at) || num(l.date_create) || num(l.created_at) || agora,
        nome: typeof l.name === "string" ? l.name : undefined, resp: num(l.responsible_user_id) || undefined, preco: num(l.price) || undefined, novo: grupo === "add",
        criado: num(l.date_create) || num(l.created_at) || undefined });
    }
  }
  const msgs = [
    ...lista(((c.message ?? {}) as Obj).add).map((m) => ({ m, saida: String(m.type ?? "") === "outgoing" })),
    ...lista(((c.outgoing_message ?? {}) as Obj).add).map((m) => ({ m, saida: true })),
  ];
  for (const { m, saida } of msgs) {
    const tipoEnt = String(m.entity_type ?? m.element_type ?? "");
    const lead = tipoEnt === "lead" || tipoEnt === "leads" || tipoEnt === "2" ? num(m.entity_id ?? m.element_id) : num(m.lead_id);
    const contato = num(m.contact_id) || (tipoEnt === "contact" || tipoEnt === "1" ? num(m.entity_id ?? m.element_id) : 0);
    const autor = (m.author ?? {}) as Obj;
    const entrada = !saida;
    const humano = !/bot|robot|system|automat/i.test(String(autor.type ?? "") + String(autor.name ?? ""));
    if (!lead && !contato) continue;
    ev.push({ tipo: "msg", lead, contato, quando: num(m.created_at) || agora, entrada, humano });
  }
  return ev;
}

/** Só a forma do corpo (chaves), sem valores de texto: serve para conferir o formato real sem guardar conteúdo do cliente. */
export function formaDoCorpo(c: unknown, prof = 0): unknown {
  if (!c || typeof c !== "object" || prof > 5) return typeof c;
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c as Obj).slice(0, 30)) {
    if (/text|message$|body|name|phone|email/i.test(k) && typeof v === "string") { o[k] = "…"; continue; }
    o[k] = typeof v === "object" ? formaDoCorpo(v, prof + 1) : /^(id|.*_id|.*_at|type|entity_type|element_type|subdomain|last_modified)$/.test(k) ? v : typeof v;
  }
  return o;
}

/* ---------- prazos no horário de Brasília (UTC−3, sem horário de verão) ---------- */
const BRT = -3 * 3600;
/** Sábado (e domingo, se configurado) passam para o próximo dia útil às 9h de Brasília. */
export function ajustaDia(ts: number, domingo = true): number {
  let d = new Date((ts + BRT) * 1000); let moveu = false;
  for (let i = 0; i < 3; i++) {
    const wd = d.getUTCDay();
    if (wd === 6 || (wd === 0 && domingo)) { d = new Date(d.getTime() + 86400000); moveu = true; } else break;
  }
  if (moveu) d.setUTCHours(9, 0, 0, 0);
  return Math.floor(d.getTime() / 1000) - BRT;
}
export const prazo = (base: number, horas: number, domingo = true) => ajustaDia(base + Math.round((horas || 0) * 3600), domingo);

export const nomeValido = (n?: string | null) => !!n && !/^[\d\s+()\-]+$/.test(n) && !/^lead\s*#?\d*$/i.test(n.trim());

export function responsavelDe(nomeKommo: string): string {
  const n = nomeKommo || "";
  if (n.includes("Raquel")) return "Raquel";
  if (n.includes("Lia")) return "Lia";
  if (n.includes("Kozasinski")) return "Débora K";
  if (n.includes("bora")) return "Débora";
  if (n.includes("Thomer")) return "Thomer";
  return "";
}

/* ================= sincronização ================= */
// Integração Kommo → CRM novo (crm_docs). Kommo continua só leitura: aqui só há GET no Kommo.
// Entradas: (1) webhook do Kommo (tempo real, não precisa de token); (2) rotina agendada com KOMMO_TOKEN (completa nome,
// telefone e e-mail, e confere o que o webhook possa ter perdido).
import { createClient } from "npm:@supabase/supabase-js@2";
const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

type Row = Record<string, any>;
const NOME_DE_LEAD = /^(lead\b|order\s*\d|pedido\s*#?\d|carrinho abandonado)/i; // linha do índice (col idx), mesmo formato usado pelas telas
type Etapa = { id: string; p: string; nome: string; tipo: string; destino?: string; lote?: boolean; tarefa?: { titulo?: string; tipo?: string; horas?: number; dono?: string } | null };
const db = () => supabaseAdmin;
const agora = () => Math.floor(Date.now() / 1000);
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

async function getDoc<T = any>(col: string, id: string): Promise<T | null> {
  const { data, error } = await db().from("crm_docs").select("data").eq("col", col).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.data as T) ?? null;
}
async function merge(col: string, id: string, patch: unknown) {
  const { error } = await db().rpc("crm_doc_merge", { _col: col, _id: id, _patch: patch as any });
  if (error) throw new Error(error.message);
}
async function setDoc(col: string, id: string, data: unknown) {
  const { error } = await db().rpc("crm_doc_set", { _col: col, _id: id, _data: data as any });
  if (error) throw new Error(error.message);
}

/** Contexto carregado uma vez por chamada. */
export async function contexto() {
  const [pip, geral, sys] = await Promise.all([getDoc("cfg", "pipelines"), getDoc("cfg", "geral"), getDoc("sys", "kommo")]);
  const etapas: Etapa[] = pip?.etapas ?? [];
  const regras = Object.assign({ domingo: true }, geral?.regras ?? {});
  return { etapas, papeis: (geral?.papeis ?? {}) as Record<string, string>, regras, sys: (sys ?? {}) as Row, pipes: (sys?.pipes ?? PIPES_INICIAIS) as typeof PIPES_INICIAIS, usuarios: (sys?.usuarios ?? {}) as Record<string, string> };
}
type Ctx = Awaited<ReturnType<typeof contexto>>;

async function porLead(lead: number): Promise<{ id: string; r: Row }[]> {
  const { data, error } = await db().from("crm_docs").select("id,data").eq("col", "idx").contains("data", { k: [lead] });
  if (error) throw new Error(error.message);
  return (data ?? []).map((x) => ({ id: x.id, r: x.data as Row }));
}
async function porContato(contato: number): Promise<{ id: string; r: Row }[]> {
  const { data, error } = await db().from("crm_docs").select("id,data").eq("col", "idx").contains("data", { kc: contato });
  if (error) throw new Error(error.message);
  return (data ?? []).map((x) => ({ id: x.id, r: x.data as Row }));
}

function tarefaDaEtapa(ctx: Ctx, e: Etapa | undefined, r: Row, base: number) {
  if (!e || !e.tarefa || !e.tarefa.titulo || e.lote || e.tipo !== "aberta") return null;
  const d = e.tarefa.dono || "@resp";
  const dono = d === "@resp" ? r.r || ctx.papeis["Pré-vendas"] || "Pré-vendas" : ctx.papeis[d] || d;
  return { id: uid(), t: e.tarefa.titulo, tp: e.tarefa.tipo || "WhatsApp", d: dono, v: prazo(base, e.tarefa.horas || 24, ctx.regras.domingo), status: "aberta", auto: 1, e: e.id, c: agora() };
}

/** Mesma regra de troca de etapa das telas (segue o destino, cancela tarefas automáticas, cria a tarefa da etapa, registra). */
async function mover(ctx: Ctx, id: string, r: Row, para: string, quando: number, por: string, motivo?: string) {
  const etapa = (x: string) => ctx.etapas.find((e) => e.id === x);
  let alvo = etapa(para); if (!alvo) return false;
  let txt = `${etapa(r.e)?.nome ?? "—"} → ${alvo.nome}`;
  for (let g = 0; alvo.destino && etapa(alvo.destino) && g < 3; g++) {
    const prox = alvo.id === "reativacao_reengajou" && id.endsWith("v") ? etapa("varejo_interesse")! : etapa(alvo.destino)!;
    txt += ` → ${prox.nome}`; alvo = prox;
  }
  const neg = (await getDoc("neg", id)) ?? { tarefas: [], hist: [], notas: "", passos: {} };
  const ts = (neg.tarefas ?? []).map((t: Row) => (t.status === "aberta" && t.auto ? { ...t, status: "cancelada" } : t));
  const patch: Row = { p: alvo.p, e: alvo.id, d: quando, tq: 0, a: Math.max(r.a || 0, quando) };
  if (motivo) patch.mp = motivo;
  const nt = tarefaDaEtapa(ctx, alvo, { ...r, ...patch }, agora());
  if (nt) ts.push(nt);
  const aberta = ts.filter((t: Row) => t.status === "aberta").sort((a: Row, b: Row) => a.v - b.v)[0];
  patch.tk = aberta ? { id: aberta.id, t: aberta.t, v: aberta.v, d: aberta.d, tp: aberta.tp } : null;
  neg.tarefas = ts;
  neg.hist = [...(neg.hist ?? []), { em: agora(), por, txt: "Etapa: " + txt + (motivo ? ` (motivo: ${motivo})` : "") }];
  await setDoc("neg", id, neg);
  await merge("idx", id, patch);
  await merge("log", "mov-" + new Date().toISOString().slice(0, 7), { [uid()]: { neg: id, de: r.e, para: alvo.id, via: para !== alvo.id ? para : null, em: agora(), mp: motivo ?? null, por } });
  Object.assign(r, patch);
  return true;
}

/** Cria um negócio novo vindo do Kommo, já com a tarefa da etapa. */
async function criar(ctx: Ctx, id: string, base: Row, e: string, quando: number) {
  const et = ctx.etapas.find((x) => x.id === e);
  const r: Row = { n: base.n || `Lead ${base.k?.[0] ?? ""}`.trim(), p: et?.p ?? "atacado", e, g: tipoDe(e) === "v" ? "Consumidor final (B2C)" : "A definir",
    r: base.r || "", w: base.w || "", d: quando, a: quando, k: base.k ?? [], o: "Kommo", ko: base.ko || "", tq: 0, cr: base.cr || quando };
  if (base.kc) r.kc = base.kc;
  if (base.ml) r.ml = base.ml;
  if (base.v) r.v = base.v;
  const nt = tarefaDaEtapa(ctx, et, r, agora());
  if (nt) r.tk = { id: nt.id, t: nt.t, v: nt.v, d: nt.d, tp: nt.tp };
  await setDoc("neg", id, { tarefas: nt ? [nt] : [], hist: [{ em: agora(), por: "Kommo", txt: `Negócio criado a partir do Kommo (${r.ko || "lead " + (r.k[0] ?? "")})` }], notas: "", passos: {} });
  await setDoc("idx", id, r);
  return r;
}

export type Resumo = { eventos: number; novos: number; atualizados: number; movidos: number; ignorados: number; erros: string[] };
const resumo = (): Resumo => ({ eventos: 0, novos: 0, atualizados: 0, movidos: 0, ignorados: 0, erros: [] });

/** Aplica um lead do Kommo (vindo do webhook ou da leitura com token). */
export async function aplicarLead(ctx: Ctx, ev: Extract<Evento, { tipo: "lead" }> & { contatoInfo?: { n?: string; w?: string; ml?: string } }, out: Resumo) {
  const pipe = ctx.pipes[String(ev.pipeline)];
  const pn = pipe?.n ?? ""; const sn = pipe?.s?.[String(ev.status)] ?? "";
  if (!pn || !sn) { out.ignorados++; return; }
  const fechadoHaMuito = agora() - ev.quando > 60 * 86400;
  const nova = mapaEtapa(pn, sn, fechadoHaMuito);
  const t = tipoDe(nova);
  const ko = `${pn} / ${sn}`;
  const achados = await porLead(ev.lead);
  let alvo = achados.find((x) => tipoDe(x.r.e) === t && !x.r.z) ?? null;
  // negócio provisório (criado pelo webhook) que ficou no tipo errado: o lead mudou de atacado para varejo ou SAC no Kommo
  for (const x of achados) if (x.id.startsWith("l") && !x.r.z && tipoDe(x.r.e) !== t && (x.r.k ?? []).length <= 1 && !x.r.tq) {
    await merge("idx", x.id, { z: 1, mesclado: alvo?.id ?? `${ev.contato ? "k" + ev.contato : "l" + ev.lead}${sufixo(t)}` });
    x.r.z = 1;
  }
  if (ev.contato) {
    const doContato = (await porContato(ev.contato)).find((x) => tipoDe(x.r.e) === t && !x.r.z && x.id !== alvo?.id) ?? null;
    if (!alvo) alvo = doContato;
    else if (doContato && alvo.id.startsWith("l")) {
      // o webhook criou o negócio antes de saber o contato: junta no negócio da pessoa (nada é apagado, o provisório fica arquivado)
      await merge("idx", alvo.id, { z: 1, mesclado: doContato.id });
      await merge("idx", doContato.id, { k: [ev.lead, ...(doContato.r.k ?? []).filter((x: number) => x !== ev.lead)].slice(0, 6) });
      doContato.r.k = [ev.lead, ...(doContato.r.k ?? [])];
      alvo = doContato;
    }
  }
  const resp = ev.resp ? responsavelDe(ctx.usuarios[String(ev.resp)] ?? "") : "";
  const info = ev.contatoInfo ?? {};
  if (!alvo) {
    // negócio novo para esta pessoa e tipo (atacado / varejo / SAC)
    const irmao = achados[0]?.id;
    const baseId = ev.contato ? `k${ev.contato}` : irmao ? irmao.replace(/[vs]$/, "") : `l${ev.lead}`;
    const id = baseId + sufixo(t);
    const nome = nomeValido(info.n) ? info.n : nomeValido(ev.nome) ? ev.nome : "";
    await criar(ctx, id, { n: nome, k: [ev.lead], kc: ev.contato || undefined, ko, r: resp, w: info.w, ml: info.ml, v: ev.preco, cr: ev.criado }, nova, ev.quando);
    out.novos++; return;
  }
  const { id, r } = alvo;
  const patch: Row = {};
  if (!(r.k ?? []).includes(ev.lead)) patch.k = [ev.lead, ...(r.k ?? [])].slice(0, 6);
  if (r.ko !== ko) patch.ko = ko;
  if (ev.contato && !r.kc) patch.kc = ev.contato;
  const nomeProvisorio = !nomeValido(r.n) || NOME_DE_LEAD.test(r.n || "");
  if (nomeProvisorio && nomeValido(info.n) && info.n !== r.n) patch.n = info.n;
  else if (!nomeValido(r.n) && nomeValido(ev.nome)) patch.n = ev.nome;
  if (!r.w && info.w) patch.w = info.w;
  if (!r.ml && info.ml) patch.ml = info.ml;
  if (!r.r && resp) patch.r = resp;
  if (ev.criado && (!r.cr || ev.criado < r.cr)) patch.cr = ev.criado;
  if (ev.quando > (r.a || 0)) patch.a = ev.quando;
  if (Object.keys(patch).length) { await merge("idx", id, patch); Object.assign(r, patch); out.atualizados++; }
  const fechamento = ev.status === 142 || ev.status === 143;
  if (!r.z && deveSeguir(r.e, nova, { etapaDesde: r.d, quando: ev.quando, fechamento })) {
    const lost = ctx.etapas.find((e) => e.id === nova)?.tipo === "perdido" || nova === "reativacao_perdidos" || nova === "varejo_perdido";
    await mover(ctx, id, r, nova, ev.quando, "Kommo", lost && fechamento ? "Outro" : undefined);
    out.movidos++;
  }
}

/** Mensagem de WhatsApp (entrada ou saída). Só datas: o texto do cliente nunca é guardado. */
export async function aplicarMensagem(ctx: Ctx, ev: Extract<Evento, { tipo: "msg" }>, out: Resumo) {
  let achados = ev.lead ? await porLead(ev.lead) : [];
  if (!achados.length && ev.contato) achados = await porContato(ev.contato);
  if (!achados.length) { out.ignorados++; return; }
  // o negócio mais recente da pessoa recebe a mensagem
  const { id, r } = achados.sort((a, b) => (b.r.a || 0) - (a.r.a || 0))[0];
  if (ev.entrada) {
    if ((r.u || 0) >= ev.quando) return;
    const patch: Row = { u: ev.quando, a: Math.max(r.a || 0, ev.quando) };
    if (r.tq) patch.tq = 0;
    await merge("idx", id, patch); Object.assign(r, patch); out.atualizados++;
    const volta = etapaAoResponder(r.e, id.endsWith("v") ? "v" : id.endsWith("s") ? "s" : "b");
    if (volta && !r.z) { await mover(ctx, id, r, volta, ev.quando, "Cliente respondeu no WhatsApp"); out.movidos++; }
  } else if (ev.humano) {
    if ((r.uf || 0) >= ev.quando) return;
    await merge("idx", id, { uf: ev.quando, a: Math.max(r.a || 0, ev.quando) }); out.atualizados++;
  }
}

export async function aplicarEventos(eventos: Evento[], origem: "webhook" | "rotina", extra: Row = {}) {
  const ctx = await contexto();
  const out = resumo();
  for (const ev of eventos) {
    out.eventos++;
    try { if (ev.tipo === "lead") await aplicarLead(ctx, ev, out); else await aplicarMensagem(ctx, ev, out); }
    catch (e) { out.erros.push((e instanceof Error ? e.message : String(e)).slice(0, 200)); }
  }
  const estado = (await getDoc("sync", "estado")) ?? {};
  const bloco = { em: agora(), eventos: out.eventos, novos: out.novos, atualizados: out.atualizados, movidos: out.movidos, ignorados: out.ignorados, erros: out.erros.slice(0, 5), ...extra };
  await setDoc("sync", "estado", { ...estado, em: agora(), status: out.erros.length ? "com erros" : "ok", [origem]: bloco,
    leads: (estado.leads || 0) + out.eventos, novos: (estado.novos || 0) + out.novos, atualizados: (estado.atualizados || 0) + out.atualizados, erros: out.erros.slice(0, 10) });
  return out;
}

/* ---------------- webhook ---------------- */
export async function chaveWebhook(): Promise<string | null> {
  const s = await getDoc("sys", "kommo");
  return (s?.webhookKey as string) ?? null;
}
export async function chaveRotina(): Promise<string | null> {
  const s = await getDoc("sys", "kommo");
  return (s?.cronKey as string) ?? null;
}
export async function guardarForma(forma: unknown) {
  const s = (await getDoc("sys", "webhook_formas")) ?? { ultimas: [] };
  const ultimas = [{ em: agora(), forma }, ...(s.ultimas ?? [])].slice(0, 20);
  await setDoc("sys", "webhook_formas", { ultimas });
}

/* ---------------- rotina com token (só GET no Kommo) ---------------- */
function kommoCfg() {
  const token = Deno.env.get("KOMMO_TOKEN"); const sub = Deno.env.get("KOMMO_SUBDOMAIN") || "thomer";
  return token ? { token, sub } : null;
}
let ultimaReq = 0;
async function kget<T>(path: string): Promise<T | null> {
  const cfg = kommoCfg(); if (!cfg) throw new Error("Sem KOMMO_TOKEN");
  for (let i = 0; i < 5; i++) {
    const espera = ultimaReq + 160 - Date.now(); if (espera > 0) await new Promise((r) => setTimeout(r, espera)); // até ~6 req/s
    ultimaReq = Date.now();
    const res = await fetch(`https://${cfg.sub}.kommo.com${path}`, { method: "GET", headers: { Authorization: `Bearer ${cfg.token}`, Accept: "application/json" } });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1000 * (i + 1))); continue; }
    if (res.status === 204) return null;
    if (!res.ok) throw new Error(res.status === 401 ? "O Kommo recusou o token (KOMMO_TOKEN inválido ou expirado)." : `Kommo respondeu ${res.status} em ${path.split("?")[0]}`);
    return (await res.json()) as T;
  }
  throw new Error("O Kommo limitou as requisições (429).");
}

type KLead = { id: number; created_at?: number; name?: string; price?: number; responsible_user_id?: number; status_id: number; pipeline_id: number; updated_at?: number; _embedded?: { contacts?: { id: number; is_main?: boolean }[] } };
type KContact = { id: number; name?: string; custom_fields_values?: { field_code?: string; values?: { value?: string }[] }[] | null };

/** Uma rodada da rotina: lê o que mudou no Kommo desde a última vez. Limita páginas para caber no tempo de execução. */
export async function rodarRotina(maxPaginas = 6) {
  if (!kommoCfg()) {
    const estado = (await getDoc("sync", "estado")) ?? {};
    await setDoc("sync", "estado", { ...estado, rotina: { em: agora(), status: "sem token", info: "Cadastre KOMMO_TOKEN nos segredos para completar nome, telefone e e-mail." } });
    return { ok: false, motivo: "sem token" };
  }
  const sys = (await getDoc("sys", "kommo")) ?? {};
  // referências: etapas e usuários (atualiza o mapa de ids)
  const p = await kget<{ _embedded: { pipelines: { id: number; name: string; _embedded?: { statuses?: { id: number; name: string }[] } }[] } }>("/api/v4/leads/pipelines");
  const pipes: Record<string, { n: string; s: Record<string, string> }> = {};
  for (const x of p?._embedded.pipelines ?? []) pipes[String(x.id)] = { n: x.name, s: Object.fromEntries((x._embedded?.statuses ?? []).map((s) => [String(s.id), s.name])) };
  const u = await kget<{ _embedded: { users: { id: number; name: string }[] } }>("/api/v4/users?limit=250");
  const usuarios = Object.fromEntries((u?._embedded.users ?? []).map((x) => [String(x.id), x.name]));
  await merge("sys", "kommo", { pipes, usuarios });

  const desde = Number(sys.cursorLeads) || agora() - 2 * 86400;
  const eventos: (Extract<Evento, { tipo: "lead" }> & { contatoInfo?: Row })[] = [];
  let maior = desde; let pagina = 1;
  for (; pagina <= maxPaginas; pagina++) {
    const r = await kget<{ _embedded: { leads: KLead[] } }>(`/api/v4/leads?with=contacts&limit=250&page=${pagina}&order[updated_at]=asc&filter[updated_at][from]=${desde}`);
    const leads = r?._embedded.leads ?? [];
    const cids = [...new Set(leads.map((l) => (l._embedded?.contacts?.find((c) => c.is_main) ?? l._embedded?.contacts?.[0])?.id).filter((x): x is number => !!x))];
    const contatos = new Map<number, KContact>();
    for (let i = 0; i < cids.length; i += 250) {
      const q = cids.slice(i, i + 250).map((id) => `filter[id][]=${id}`).join("&");
      const c = await kget<{ _embedded: { contacts: KContact[] } }>(`/api/v4/contacts?limit=250&${q}`);
      for (const x of c?._embedded.contacts ?? []) contatos.set(x.id, x);
    }
    for (const l of leads) {
      const cid = (l._embedded?.contacts?.find((c) => c.is_main) ?? l._embedded?.contacts?.[0])?.id ?? 0;
      const c = cid ? contatos.get(cid) : undefined;
      const campo = (code: string) => c?.custom_fields_values?.find((f) => f.field_code === code)?.values?.[0]?.value ?? "";
      eventos.push({ tipo: "lead", lead: l.id, pipeline: l.pipeline_id, status: l.status_id, quando: l.updated_at || agora(), nome: l.name, resp: l.responsible_user_id, preco: l.price, contato: cid, novo: false, criado: l.created_at,
        contatoInfo: { n: c?.name, w: campo("PHONE").replace(/\D/g, ""), ml: campo("EMAIL") } });
      maior = Math.max(maior, l.updated_at || 0);
    }
    if (leads.length < 250) break;
  }
  // mensagens: entrada e saída humana desde a última leitura
  const desdeMsg = Number(sys.cursorMsg) || agora() - 2 * 86400;
  let maiorMsg = desdeMsg;
  const msgs: Extract<Evento, { tipo: "msg" }>[] = [];
  for (let pg = 1; pg <= maxPaginas; pg++) {
    const r = await kget<{ _embedded: { events: { type: string; entity_id: number; entity_type: string; created_at: number; created_by: number }[] } }>(
      `/api/v4/events?limit=100&page=${pg}&filter[type][]=incoming_chat_message&filter[type][]=outgoing_chat_message&filter[created_at][from]=${desdeMsg}`);
    const evs = r?._embedded.events ?? [];
    for (const e of evs) {
      const lead = e.entity_type === "lead" ? e.entity_id : 0; const contato = e.entity_type === "contact" ? e.entity_id : 0;
      msgs.push({ tipo: "msg", lead, contato, quando: e.created_at, entrada: e.type === "incoming_chat_message", humano: e.created_by > 0 });
      maiorMsg = Math.max(maiorMsg, e.created_at);
    }
    if (evs.length < 100) break;
  }
  // leads que chegaram pelo webhook sem contato (ainda na entrada do Kommo): busca um a um, até 25 por rodada
  const { data: semNome } = await db().from("crm_docs").select("id,data").eq("col", "idx").like("id", "l%").is("data->z", null).filter("data->>n", "ilike", "lead %").limit(25);
  for (const x of semNome ?? []) {
    const lid = (x.data as Row).k?.[0]; if (!lid || eventos.some((e) => e.lead === lid)) continue;
    try {
      const l = await kget<KLead>(`/api/v4/leads/${lid}?with=contacts`);
      if (!l) continue;
      const cid = (l._embedded?.contacts?.find((c) => c.is_main) ?? l._embedded?.contacts?.[0])?.id ?? 0;
      const c = cid ? await kget<KContact>(`/api/v4/contacts/${cid}`) : null;
      const campo = (code: string) => c?.custom_fields_values?.find((f) => f.field_code === code)?.values?.[0]?.value ?? "";
      eventos.push({ tipo: "lead", lead: l.id, pipeline: l.pipeline_id, status: l.status_id, quando: l.updated_at || agora(), nome: l.name, resp: l.responsible_user_id, preco: l.price, contato: cid, novo: false, criado: l.created_at,
        contatoInfo: { n: c?.name, w: campo("PHONE").replace(/\D/g, ""), ml: campo("EMAIL") } });
    } catch { /* lead ainda não aceito na entrada do Kommo: tenta na próxima rodada */ }
  }
  const out = await aplicarEventos([...eventos, ...msgs.sort((a, b) => a.quando - b.quando)], "rotina", { paginas: pagina });
  await merge("sys", "kommo", { cursorLeads: maior, cursorMsg: maiorMsg });
  // data de entrada (criação do lead no Kommo) para negócios antigos que ainda não têm: até 300 por rodada
  let datas = 0;
  try {
    const { data: semData } = await db().from("crm_docs").select("id,data").eq("col", "idx").is("data->cr", null).not("data->k", "is", null).limit(300);
    const porLeadId = new Map<number, string[]>();
    for (const x of semData ?? []) for (const lid of ((x.data as Row).k ?? []) as number[]) porLeadId.set(lid, [...(porLeadId.get(lid) ?? []), x.id]);
    const ids = [...porLeadId.keys()]; const menor = new Map<string, number>();
    for (let i = 0; i < ids.length; i += 250) {
      const q = ids.slice(i, i + 250).map((id) => `filter[id][]=${id}`).join("&");
      const r = await kget<{ _embedded: { leads: KLead[] } }>(`/api/v4/leads?limit=250&${q}`);
      for (const l of r?._embedded.leads ?? []) for (const nid of porLeadId.get(l.id) ?? []) if (l.created_at) menor.set(nid, Math.min(menor.get(nid) ?? Infinity, l.created_at));
    }
    for (const x of semData ?? []) { const cr = menor.get(x.id) || (x.data as Row).d || agora(); await merge("idx", x.id, { cr }); datas++; }
  } catch (e) { out.erros.push("datas de entrada: " + (e instanceof Error ? e.message : String(e)).slice(0, 150)); }
  return { ok: true, datas, ...out };
}



/* ================= webhook do Kommo ================= */
// Endereço: <projeto>.supabase.co/functions/v1/kommo-webhook?k=<chave em crm_docs sys/kommo.webhookKey>
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok", { status: 200 });
  const k = new URL(req.url).searchParams.get("k") ?? "";
  const chave = await chaveWebhook();
  if (!chave || k !== chave) return new Response("forbidden", { status: 403 });
  const corpo = lerCorpo(await req.text(), req.headers.get("content-type") ?? "");
  const conta = (corpo.account ?? {}) as Record<string, unknown>;
  if (conta.subdomain && conta.subdomain !== (Deno.env.get("KOMMO_SUBDOMAIN") || "thomer")) return new Response("ignored", { status: 200 });
  const eventos = eventosDoWebhook(corpo, Math.floor(Date.now() / 1000));
  try { await guardarForma(formaDoCorpo(corpo)); await aplicarEventos(eventos, "webhook"); }
  catch (e) { console.error("kommo webhook", e); }
  return new Response("ok", { status: 200 });
});
