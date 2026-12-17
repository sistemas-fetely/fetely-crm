/* Fetély CRM — núcleo: estado, banco, regras de negócio. */
const CRM = (() => {
  const NCH = 24;
  const BALDES = ['1 · Descoberta','2 · Desejo','3 · Confiança','4 · Conversão','5 · Experiência','6 · Multiplicação','0 · Fora do funil'];
  const S = { db:null, user:null, canWrite:true, canAdmin:false, viewer:'', cfg:{}, rows:new Map(), chunkRows:{}, mkt:[], out:[], sync:null,
    negCache:new Map(), detCache:new Map(), loaded:0, eu:'', route:'inicio', ui:{}, ready:false, err:'' };
  const $ = (s, el=document) => el.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const now = () => Math.floor(Date.now()/1000);
  const DAY = 86400;
  const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
  const chunkOf = id => { let h=0; for (const ch of String(id)) h=(h+ch.charCodeAt(0))%NCH; return 'c'+String(h).padStart(2,'0'); };
  const fmtD = ts => ts ? new Date(ts*1000).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}) : '—';
  const fmtDH = ts => ts ? new Date(ts*1000).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '—';
  const fmtN = n => (n||0).toLocaleString('pt-BR');
  const fmtR = n => n ? 'R$ ' + Number(n).toLocaleString('pt-BR',{maximumFractionDigits:0}) : '—';
  const ls = { get(k,d){ try{ return localStorage.getItem(k) ?? d }catch(e){ return d } }, set(k,v){ try{ localStorage.setItem(k,v) }catch(e){} } };

  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout(toast.t); toast.t=setTimeout(()=>t.hidden=true, 3200); }

  /* ---------- configuração: atalhos ---------- */
  const etapas = () => S.cfg.pipelines?.etapas || [];
  const pipelines = () => S.cfg.pipelines?.pipelines || [];
  const etapa = id => etapas().find(e => e.id===id);
  const etapasDe = p => etapas().filter(e => e.p===p);
  const campos = () => S.cfg.campos?.campos || [];
  const campo = id => campos().find(c => c.id===id);
  const geral = () => S.cfg.geral || {};
  const regras = () => Object.assign({toques:3,quente:7,morno:30,frio:90,domingo:true,autoVarejo:true,parado:10,espera:3,ciclo:60}, geral().regras||{});
  const pessoas = () => (geral().responsaveis||[]).filter(r => r.ativo!==false).map(r => r.nome);
  const escritaKommo = () => !!(geral().kommo && geral().kommo.escrita);

  /* ---------- datas ---------- */
  function ajustaDia(ts){ // sábado (e domingo, se configurado) passam para o próximo dia de trabalho, 9h
    const d = new Date(ts*1000); let moved=false;
    for (let i=0;i<3;i++){ const wd=d.getDay(); if (wd===6 || (wd===0 && regras().domingo)) { d.setDate(d.getDate()+1); moved=true; } else break; }
    if (moved) d.setHours(9,0,0,0);
    return Math.floor(d.getTime()/1000);
  }
  const prazo = (base, horas) => ajustaDia(base + Math.round((horas||0)*3600));
  const fimDeHoje = () => { const d=new Date(); d.setHours(23,59,59,0); return Math.floor(d.getTime()/1000); };
  const inicioDeHoje = () => { const d=new Date(); d.setHours(0,0,0,0); return Math.floor(d.getTime()/1000); };

  /* ---------- leitura de um negócio ---------- */
  function temp(r){ const b = r.u || r.a; if (!b) return 'gelado'; const dd=(now()-b)/DAY, g=regras();
    return dd<=g.quente?'quente':dd<=g.morno?'morno':dd<=g.frio?'frio':'gelado'; }
  function janela(r){ if (!r.u) return null; const fim=r.u+DAY; if (fim<now()) return null; if (r.uf && r.uf>r.u) return null; return fim; }
  const aberto = r => { const e=etapa(r.e); return !!e && e.tipo==='aberta' && !r.z; };
  const semTarefa = r => aberto(r) && !etapa(r.e).lote && !r.tk;
  function valorCampo(r, c){ if (c.core){ const v=r[c.core]; return (c.core==='g' && v==='A definir') ? '' : v; } return (r.x||{})[c.id]; }
  const vazio = v => v===undefined || v===null || v==='' || (Array.isArray(v) && !v.length);
  function faltando(r, ids){ return (ids||[]).map(campo).filter(c => c && vazio(valorCampo(r,c))); }
  function checklist(r){ const e=etapa(r.e); const ob=(e&&e.obrig)||[]; const f=faltando(r,ob); return {total:ob.length, falta:f}; }
  function donoDe(e, r){ const d=(e.tarefa&&e.tarefa.dono)||'@resp'; const pp=geral().papeis||{};
    if (d==='@resp') return r.r || pp['Pré-vendas'] || 'Pré-vendas'; return pp[d] || d; }
  function cadenciaDe(r){ const cs=(S.cfg.cadencias?.cadencias)||[]; return cs.find(c => c.etapa===r.e && c.tag===r.g) || cs.find(c => c.etapa===r.e && !c.tag) || null; }
  const modelo = id => ((S.cfg.cadencias?.modelos)||[]).find(m => m.id===id);
  function textoModelo(m, r){ if (!m) return ''; const nome=(r.n||'').split(' ')[0]; const ok = nome && !/^lead\b/i.test(r.n||'') && !/\d/.test(nome);
    return m.texto.replace(/\{nome\}/g, ok?nome:'').replace(/Oi\s*!/,'Oi!').replace(/Oi ,/,'Oi,').replace(/\{cidade\}/g,(r.c||'').split('/')[0]||'sua cidade').replace(/\{empresa\}/g, r.em||'sua loja').replace(/  +/g,' '); }


  /* ---------- leitura comercial: segmento, status do cliente e alertas ---------- */
  const SEG = {'Lojista (CNPJ)':['Lojista','s-loj'],'Decorador / Cerimonialista':['Decorador','s-dec'],'Revenda sem CNPJ':['Revenda','s-rev'],'Consumidor final (B2C)':['Consumidor','s-b2c'],'Outros':['Outros','s-out']};
  function seg(r){ const g=r.g||'A definir'; const s=SEG[g]; if (s) return {nome:s[0], cls:s[1], full:g}; return g==='A definir' ? {nome:'Sem segmento', cls:'s-nd', full:g} : {nome:g, cls:'s-out', full:g}; }
  /* O status é do cliente (onde ele está na relação com a Fetély), não da negociação. */
  const STATUS = [['novo','Lead novo'],['lead','Lead em contato'],['neg','Em negociação'],['cliente','Cliente ativo'],['recompra','Hora de recomprar'],['risco','Cliente em risco'],['sac','Em atendimento (SAC)'],['reativ','Em reativação'],['inativo','Cliente inativo'],['perdido','Perdido']];
  const stObj = id => ({id, nome:(STATUS.find(x=>x[0]===id)||[id,id])[1], cls:'st-'+id});
  /* Compras reais do cliente (vindas do SNCF, campo cp). Saúde pela régua do ciclo: até 100% ok, até 125% atenção, até 150% risco, acima crítico. */
  function compras(r){ const c=r.cp; if (!c || !c.n) return null; const dias=Math.max(0, Math.floor((now()-c.ult)/DAY));
    const ciclo = c.n>=2 && c.ult>c.pri ? Math.max(15, Math.round((c.ult-c.pri)/DAY/(c.n-1))) : regras().ciclo; const x=dias/ciclo;
    return {n:c.n, t:c.t||0, ult:c.ult, pri:c.pri, canal:c.c||'', dias, ciclo, medido:c.n>=2 && c.ult>c.pri, ticket:(c.t||0)/c.n, x, saude: x<=1?'ok':x<=1.25?'atencao':x<=1.5?'risco':'critico'}; }
  function status(r){ const e=etapa(r.e); if (!e) return stObj('lead'); const b=String(e.balde||'');
    const cp=compras(r); if (cp && cp.canal==='B2B' && !(r.p==='sac' && e.tipo==='aberta')) return stObj({ok:'cliente',atencao:'recompra',risco:'risco',critico:'inativo'}[cp.saude]);
    if (r.p==='sac') return stObj(e.tipo==='aberta'?'sac':'cliente');
    if (r.p==='carteira') return stObj(e.tipo==='perdido'?'inativo':e.id==='carteira_janela'?'recompra':'cliente');
    if (r.p==='reativacao') return stObj(e.tipo==='perdido'?'perdido':e.tipo==='ganho'?'lead':'reativ');
    if (e.tipo==='perdido') return stObj('perdido'); if (e.tipo==='ganho') return stObj('cliente');
    if (b.startsWith('5')||b.startsWith('6')) return stObj('cliente');
    if (b.startsWith('3')||b.startsWith('4')) return stObj('neg');
    return stObj(!r.uf && !(r.tq||0) ? 'novo' : 'lead'); }
  /* Cliente escreveu e ainda não teve resposta (só conta mensagens dos últimos dias). Devolve o horário da mensagem. */
  function aguardando(r){ if (!r.u || !aberto(r)) return 0; if (r.uf && r.uf>=r.u) return 0; if (r.u < now()-regras().espera*DAY) return 0; return r.u; }
  const diasEtapa = r => r.d ? Math.floor((now()-r.d)/DAY) : 0;
  /* Negócio aberto parado na etapa além do limite: 1 = atenção, 2 = crítico. */
  function parado(r){ const e=etapa(r.e); if (!e || e.tipo!=='aberta' || e.lote || r.z) return 0; const d=diasEtapa(r), lim=regras().parado; return d>=lim*2 ? 2 : d>=lim ? 1 : 0; }
  function ha(ts){ if (!ts) return '—'; const s=Math.max(0, now()-ts); if (s<90) return 'agora'; if (s<3600) return Math.round(s/60)+' min'; if (s<DAY) return Math.round(s/3600)+' h'; if (s<14*DAY) return Math.round(s/DAY)+' d'; if (s<60*DAY) return Math.round(s/(7*DAY))+' sem'; return Math.round(s/(30*DAY))+' meses'; }
  const iniciais = n => String(n||'').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();

  /* ---------- banco ---------- */
  const chains = {};
  function serial(path, fn){ const p=(chains[path]||Promise.resolve()).then(fn, fn); chains[path]=p.catch(()=>{}); return p; }
  async function upsert(path, data){ return serial(path, () => S.db.doc(path).update(data)); }
  function falha(e){ console.error(e); const c=e&&e.code;
    toast(c==='42501' ? 'Você não tem permissão para alterar isto.' : 'Não foi possível salvar. Tente de novo.'); }
  function patchLocal(id, patch){ const cur=S.rows.get(id)||{}; const nx=Object.assign({}, cur); for (const [k,v] of Object.entries(patch)){
      if (v && typeof v==='object' && !Array.isArray(v) && k==='x') nx.x=Object.assign({}, cur.x||{}, v); else nx[k]=v; }
    nx.id=id; S.rows.set(id,nx); return nx; }
  async function saveRow(id, patch){ patchLocal(id, patch); schedule();
    try { await serial('idx/'+id, () => CRMDB.merge('idx', id, patch)); } catch(e){ falha(e); } }
  async function getNeg(id){ if (S.negCache.has(id)) return S.negCache.get(id);
    let d={tarefas:[],hist:[],notas:'',passos:{}}; try { const s=await CRMDB.get('neg', id); if (s) d=Object.assign(d, JSON.parse(JSON.stringify(s))); } catch(e){}
    S.negCache.set(id,d); return d; }
  async function saveNeg(id, d){ S.negCache.set(id,d); try { await serial('neg/'+id, () => CRMDB.set('neg', id, d)); } catch(e){ falha(e); } }
  async function getDet(id){ if (!S.detCache.has(id)){ let d=null; try{ d=await CRMDB.get('det', id); }catch(e){} S.detCache.set(id,d); } return S.detCache.get(id); }
  const semanaId = ts => { const d=new Date(ts*1000); const a=new Date(d.getFullYear(),0,1); return d.getFullYear()+'-s'+String(Math.ceil(((d-a)/864e5+a.getDay()+1)/7)).padStart(2,'0'); };
  const mesId = ts => { const d=new Date(ts*1000); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
  function logar(tipo, obj){ const id=uid(); const path = tipo==='tarefa' ? 'log/tarefas-'+semanaId(now()) : 'log/mov-'+mesId(now()); upsert(path, {[id]:obj}).catch(()=>{}); }

  /* ---------- fila de escrita para o Kommo (só quando ligada) ---------- */
  function paraKommo(r, tipo, dados){ if (!escritaKommo() || !(r.k&&r.k.length)) return;
    const id=uid(); CRMDB.set('out', id, {neg:r.id, lead:r.k[0], tipo, dados, por:S.eu||S.viewer||'', em:now(), status:'pendente'}).catch(()=>{}); }

  /* ---------- tarefas ---------- */
  const proxima = ts => ts.filter(t => t.status==='aberta').sort((a,b)=>a.v-b.v)[0] || null;
  const tkDe = t => t ? {id:t.id,t:t.t,v:t.v,d:t.d,tp:t.tp} : null;
  function tarefaDaEtapa(e, r, base){ if (!e || !e.tarefa || !e.tarefa.titulo || e.lote || e.tipo!=='aberta') return null;
    return {id:uid(), t:e.tarefa.titulo, tp:e.tarefa.tipo||'WhatsApp', d:donoDe(e,r), v:prazo(base||now(), e.tarefa.horas||24), status:'aberta', auto:1, e:e.id, c:now()}; }
  async function criarTarefa(id, t){ const r=S.rows.get(id); const d=await getNeg(id);
    const nt={id:uid(), t:t.t, tp:t.tp||'WhatsApp', d:t.d||S.eu||r.r||'', v:ajustaDia(t.v), status:'aberta', e:r.e, c:now()};
    d.tarefas=[...(d.tarefas||[]), nt]; await saveNeg(id,d); await saveRow(id,{tk:tkDe(proxima(d.tarefas))}); paraKommo(S.rows.get(id),'tarefa_criar',{titulo:nt.t,vence:nt.v,tarefa:nt.id}); return nt; }
  /* resultado: 'feito' | 'sem_resposta' | 'respondeu' */
  async function concluirTarefa(id, tid, res, desfecho){ let r=S.rows.get(id); const d=await getNeg(id);
    let ts=(d.tarefas||[]).slice(); let t=ts.find(x=>x.id===tid);
    if (!t && r.tk && r.tk.id===tid){ t={id:r.tk.id,t:r.tk.t,tp:r.tk.tp,d:r.tk.d,v:r.tk.v,status:'aberta',auto:1,e:r.e}; ts.push(t); }
    if (!t) return; t.status='feita'; t.res=res; t.f=now(); t.por=S.eu||S.viewer||'';
    const patch={a:now()}; const e=etapa(r.e);
    if (desfecho==='sem_resposta' || desfecho==='feito') patch.uf=now();
    logar('tarefa',{neg:id,n:r.n||'',t:t.t,d:t.por||t.d,em:t.f,res,e:r.e});
    paraKommo(r,'tarefa_concluir',{tarefa:t.id,titulo:t.t,resultado:res});
    let perder=false;
    if (desfecho==='sem_resposta'){ const tq=(r.tq||0)+1; patch.tq=tq; const cad=cadenciaDe(r); const passos=cad?cad.passos:[];
      if (tq>=regras().toques || (cad && tq>=passos.length)) perder=true;
      else { const p=passos[tq]; const base=r.d||now(); const v=p? Math.max(prazo(base,(p.dia||0)*24), prazo(now(),24)) : prazo(now(),48);
        ts.push({id:uid(), t:`Toque ${tq+1} de ${Math.max(passos.length,regras().toques)}: ${p&&p.canal||'WhatsApp'}`, tp:p&&p.canal||'WhatsApp', d:t.d, v, status:'aberta', auto:1, e:r.e, c:now(), m:p&&p.modelo||null}); } }
    else if (desfecho==='respondeu'){ patch.tq=0; patch.u=now(); }
    d.tarefas=ts; d.hist=[...(d.hist||[]), {em:now(), por:t.por, txt:`Tarefa concluída: ${t.t} — ${res}`}];
    patch.tk=tkDe(proxima(ts)); await saveNeg(id,d); await saveRow(id,patch);
    if (perder){ const lost=etapasDe(r.p).find(x=>x.tipo==='perdido'); if (lost){ await mover(id, lost.id, {motivo:'Sem resposta', por:'Regra dos toques', forcar:true}); toast('Sem resposta após os toques: foi para Perdido.'); } }
    return S.rows.get(id); }

  /* ---------- mudança de etapa (regra única) ---------- */
  function podeMover(r, para){ const de=etapa(r.e), pa=etapa(para); if (!pa) return {ok:false, msg:'Etapa não existe.'};
    let ids=[];
    if (de && de.p===pa.p){ const lista=etapasDe(de.p); const i=lista.indexOf(de), j=lista.indexOf(pa);
      if (j>i && pa.tipo!=='perdido') for (let k=i;k<j;k++) if (lista[k].tipo==='aberta') ids.push(...(lista[k].obrig||[])); }
    ids.push(...(pa.obrigEntrar||[]));
    const f=faltando(r,[...new Set(ids)]); return f.length ? {ok:false, falta:f, msg:'Falta preencher: '+f.map(c=>c.nome).join(', ')} : {ok:true}; }
  async function mover(id, para, o={}){ let r=S.rows.get(id); const de=etapa(r.e), pa=etapa(para); if (!pa || r.e===para) return false;
    if (!o.forcar){ const c=podeMover(r,para); if (!c.ok){ toast(c.msg); return false; } }
    if (pa.tipo==='perdido' && !o.motivo && !r.mp){ toast('Escolha o motivo da perda.'); return false; }
    const por=o.por||S.eu||S.viewer||''; const d=await getNeg(id); const t0=now();
    let ts=(d.tarefas||[]).map(t => (t.status==='aberta' && t.auto) ? Object.assign({},t,{status:'cancelada'}) : t);
    if (r.tk && !ts.find(t=>t.id===r.tk.id)){} // tarefa semeada só no índice: some junto com a troca
    let alvo=pa, txt=`${de?de.nome:'—'} → ${pa.nome}`; let guard=0;
    while (alvo.destino && etapa(alvo.destino) && guard++<3){ const nx=etapa(alvo.destino); txt+=` → ${pipelines().find(p=>p.id===nx.p)?.nome||''} / ${nx.nome}`; alvo=nx; }
    const patch={p:alvo.p, e:alvo.id, d:t0, tq:0, a:t0}; if (o.motivo) patch.mp=o.motivo; if (pa.tipo!=='perdido' && alvo.tipo==='aberta' && !o.motivo && r.mp && alvo.p!=='reativacao') patch.mp=null;
    const prov=Object.assign({},r,patch); const nt=tarefaDaEtapa(alvo, prov, t0); if (nt) ts.push(nt);
    patch.tk=tkDe(proxima(ts));
    d.tarefas=ts; d.hist=[...(d.hist||[]), {em:t0, por, txt:'Etapa: '+txt+(o.motivo?` (motivo: ${o.motivo})`:'')}];
    await saveNeg(id,d); await saveRow(id,patch);
    logar('mov',{neg:id,de:r.e,para:alvo.id,via:pa.id!==alvo.id?pa.id:null,em:t0,dias:r.d?Math.round((t0-r.d)/DAY*10)/10:null,mp:o.motivo||null,por});
    paraKommo(S.rows.get(id),'etapa',{de:r.e,para:alvo.id,via:pa.id,motivo:o.motivo||null});
    return true; }
  async function salvarCampo(id, c, v){ const r=S.rows.get(id); const patch = c.core ? {[c.core]:v} : {x:{[c.id]:v}};
    await saveRow(id, patch); paraKommo(S.rows.get(id),'campo',{campo:c.id,nome:c.nome,valor:v});
    if (c.core==='g' && regras().autoVarejo && r.p==='atacado' && /Consumidor final|sem CNPJ/i.test(v||'')){ const dest=etapasDe('varejo')[0]; if (dest){ await mover(id,dest.id,{por:'Regra de segmentação',forcar:true}); toast('Sem CNPJ ou consumidor final: foi para o Varejo.'); } } }
  async function novoNegocio(f){ const id='n'+uid(); const e=etapa(f.e); const t0=now();
    const r={n:f.n,w:(f.w||'').replace(/\D/g,''),g:f.g||'A definir',p:e.p,e:e.id,r:f.r||S.eu||'',d:t0,a:t0,cr:t0,o:f.o||'Manual',tq:0}; if (f.em) r.em=f.em.trim(); if (f.c) r.c=f.c.trim();
    const nt=tarefaDaEtapa(e,r,t0); if (nt) r.tk=tkDe(nt);
    await saveNeg(id,{tarefas:nt?[nt]:[],hist:[{em:t0,por:S.eu||S.viewer||'',txt:'Negócio criado no CRM'}],notas:'',passos:{}});
    patchLocal(id,r); schedule(); try { await serial('idx/'+id, () => CRMDB.set('idx', id, r)); } catch(e2){ falha(e2); } return id; }

  /* ---------- carga e assinatura ---------- */
  let timer=null; function schedule(){ clearTimeout(timer); timer=setTimeout(()=>CRM.render(), 250); }
  function aplica(col, id, d){
    if (col==='idx'){ if (d && d.e) S.rows.set(id, Object.assign({id}, d)); else S.rows.delete(id); }
    else if (col==='cfg'){ S.cfg[id]=d; S.cfgSeen=(S.cfgSeen||0)+1; }
    else if (col==='mkt'){ const i=S.mkt.findIndex(m=>m.id===id); const m=Object.assign({id}, d); if (i>=0) S.mkt[i]=m; else S.mkt.push(m); }
    else if (col==='out'){ const i=S.out.findIndex(m=>m.id===id); const m=Object.assign({id}, d); if (i>=0) S.out[i]=m; else S.out.unshift(m); S.out.sort((a,b)=>(b.em||0)-(a.em||0)); S.out=S.out.slice(0,100); }
    else if (col==='sync' && id==='estado') S.sync=d;
    else if (col==='neg'){ if (S.negCache.has(id)) S.negCache.set(id, Object.assign({tarefas:[],hist:[],notas:'',passos:{}}, d)); }
    else return;
    schedule(); }
  async function carrega(){
    CRMDB.listen(aplica); CRMDB.conecta(st => { S.online = st==='SUBSCRIBED'; });
    const lento=setTimeout(()=>{ if (!S.ready2){ S.lento=true; schedule(); } }, 10000);
    try {
      const [cfg, mkt, out, sync] = await Promise.all([CRMDB.all('cfg'), CRMDB.all('mkt'), CRMDB.all('out'), CRMDB.get('sync','estado')]);
      for (const r of cfg) S.cfg[r.id]=r.data; S.cfgSeen=cfg.length;
      S.mkt=mkt.map(r=>Object.assign({id:r.id}, r.data)); S.out=out.map(r=>Object.assign({id:r.id}, r.data)).sort((a,b)=>(b.em||0)-(a.em||0)).slice(0,100); S.sync=sync;
      await CRMDB.all('idx', page => { for (const r of page) if (r.data && r.data.e) S.rows.set(r.id, Object.assign({id:r.id}, r.data)); S.loaded=Math.min(NCH, Math.ceil(S.rows.size/300)); schedule(); });
      S.loaded=NCH; S.ready2=true; clearTimeout(lento); schedule();
    } catch(e){ console.error(e); S.err=(e&&e.code)||'erro'; schedule(); } }
  async function start(){ window.addEventListener('hashchange', ()=>{ S.route=(location.hash||'#inicio').slice(1)||'inicio'; CRM.render(); });
    S.route=(location.hash||'#inicio').slice(1)||'inicio'; S.eu=ls.get('fetely-eu','');
    let sb=window.__fetelySupabase; try { if (!sb && window.parent!==window) sb=window.parent.__fetelySupabase; } catch(e){}
    if (!sb){ $('#view').innerHTML='<div class="panel">Abra o CRM pelo endereço do sistema: <a href="/sistema" target="_top">entrar</a>.</div>'; return; }
    CRMDB.init(sb); S.db=CRMDB; S.canWrite=true; S.canAdmin=!!window.__fetelyAdmin; S.viewer=window.__fetelyNome||''; if (!S.eu && window.__fetelyNome){ S.eu=window.__fetelyNome; ls.set('fetely-eu', S.eu); }
    S.ready=true; CRM.render(); carrega(); }

  return { S, $, esc, now, DAY, uid, BALDES, NCH, chunkOf, fmtD, fmtDH, fmtN, fmtR, ls, toast, etapas, pipelines, etapa, etapasDe, campos, campo, geral, regras, pessoas,
    escritaKommo, seg, compras, status, STATUS, aguardando, diasEtapa, parado, ha, iniciais, prazo, ajustaDia, fimDeHoje, inicioDeHoje, temp, janela, aberto, semTarefa, valorCampo, vazio, faltando, checklist, donoDe, cadenciaDe, modelo, textoModelo,
    upsert, saveRow, getNeg, saveNeg, getDet, criarTarefa, concluirTarefa, podeMover, mover, salvarCampo, novoNegocio, schedule, start, falha, render(){}, semanaId, mesId };
})();
