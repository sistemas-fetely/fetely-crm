/* Fetély CRM — telas de trabalho. */
(() => {
  const C = CRM, S = C.S, $ = C.$, esc = C.esc;
  const ui = S.ui; Object.assign(ui, { kan:{p:'atacado', tag:'', resp:'', temp:'', sem:false, q:'', lim:{}, ord:C.ls.get('fetely-kan-ord','auto')}, tar:{tab:'Atrasadas', dono:'', p:'', tp:''}, fila:{quem:null, open:null, lim:40, msg:{}, tab:''}, cli:{q:'', seg:'', st:'', p:'', resp:'', ord:'ativ', lim:100}, mk:{balde:'', tag:'', novo:false}, ficha:null, cfg:{tab:'etapas'}, busca:'' });
  const NAV = [['inicio','Início'],['fila','Central do dia'],['conversas','Conversas'],['clientes','Clientes'],['pipelines','Pipelines'],['tarefas','Tarefas'],['cadencias','Cadências'],['marketing','Marketing'],null,['config','Configurações'],['kommo','Integração Kommo'],['sncf','Integração SNCF']];
  const rowsAll = () => [...S.rows.values()].filter(r => !r.z);
  const tempDot = r => `<span class="dot t-${C.temp(r)}" title="${C.temp(r)}"></span>`;
  const chipTag = r => `<span class="chip tag">${esc(r.g||'A definir')}</span>`;
  const chipSeg = r => { const g=C.seg(r); return `<span class="chip seg ${g.cls}" title="${esc(g.full)}">${esc(g.nome)}</span>`; };
  const SAUDE={ok:['em dia','good'],atencao:['hora de recomprar','warn'],risco:['em risco','bad'],critico:['inativo','bad']};
  const linhaCompras = r => { const c=C.compras(r); return c ? `${c.n} pedido${c.n>1?'s':''} · ${C.fmtR(c.t)} · último há ${c.dias} d` : ''; };
  const nomeDe = r => esc(r.n || r.em || 'Sem nome');
  const waLink = r => r.w ? `https://wa.me/${r.w.length<=11?'55':''}${r.w}` : '';
  const kommoLink = r => (r.k&&r.k.length) ? `https://${(S.cfg.kommo&&S.cfg.kommo.subdominio)||'thomer'}.kommo.com/leads/detail/${r.k[0]}` : '';
  const opt = (v, sel, label) => `<option value="${esc(v)}"${v===sel?' selected':''}>${esc(label??v)}</option>`;
  const selPessoas = (sel, extra='') => extra + C.pessoas().map(p => opt(p, sel)).join('');
  const due = t => { const late=t.v<C.now(); return `<span class="${late?'late':''} nowrap">${late?'atrasada · ':''}${C.fmtDH(t.v)}</span>`; };
  const TR = {quente:0, morno:1, frio:2, gelado:3};

  function nav(){ const mine=S.eu; const fim=C.fimDeHoje(); let fila=0, atras=0;
    for (const r of S.rows.values()){ if (r.z) continue; const meu=!mine || r.r===mine || (r.tk&&r.tk.d===mine); if (meu && C.aguardando(r)) fila++; if (!r.tk) continue; if (meu && r.tk.v>=C.now() && r.tk.v<=fim) fila++; if (r.tk.v<C.now()) atras++; }
    $('#nav').innerHTML = NAV.map(n => n ? `<a href="#${n[0]}" class="${S.route===n[0]?'on':''}">${n[1]}${n[0]==='fila'&&fila?`<span class="cnt">${C.fmtN(fila)}</span>`:n[0]==='tarefas'&&atras?`<span class="cnt">${C.fmtN(atras)}</span>`:''}</a>` : '<hr>').join('');
    const eu=$('#eu'); const html = opt('', S.eu, 'Escolha seu nome') + C.pessoas().map(p => opt(p, S.eu)).join(''); if (eu.dataset.h!==html){ eu.innerHTML=html; eu.dataset.h=html; } }

  function estadoVazio(){ if (S.err) return `<div class="panel">O CRM perdeu a conexão com o banco (${esc(S.err)}). Recarregue a página.</div>`;
    if (!S.cfgSeen || S.loaded<C.NCH) return `<div class="panel">Carregando o CRM… ${C.fmtN(S.rows.size)} negócios${S.lento?'<br><span class="muted">Está demorando mais que o normal; os dados podem estar desatualizados.</span>':''}</div>`;
    if (!S.cfg.pipelines) return `<div class="panel"><h2>CRM ainda sem configuração</h2><p class="muted">Os pipelines e os negócios aparecem aqui assim que a carga inicial for feita.</p></div>`;
    return ''; }

  /* ---------------- Início ---------------- */
  function vInicio(){ const rows=rowsAll(); const tags=C.geral().tags||[]; const fim=C.fimDeHoje(), ini=C.now();
    const m={}, tb={}, porDono={}, semP={}, mot={}, parado={}; let abertos=0, quentes=0, atr=0, hoje=0, sem=0;
    for (const r of rows){ const e=C.etapa(r.e); if (!e) continue; const b=e.balde, t=C.temp(r); const g=tags.includes(r.g)?r.g:'A definir';
      (m[b]=m[b]||{})[g]=(m[b][g]||0)+1; (tb[b]=tb[b]||{quente:0,morno:0,frio:0,gelado:0})[t]++;
      if (t==='quente') quentes++; if (C.aberto(r)) abertos++;
      if (r.tk){ const d=porDono[r.tk.d||'—']=porDono[r.tk.d||'—']||{a:0,h:0,s:0}; if (r.tk.v<ini){ d.a++; atr++; } else if (r.tk.v<=fim){ d.h++; hoje++; } else if (r.tk.v<=fim+7*C.DAY) d.s++; }
      if (C.semTarefa(r)){ sem++; semP[r.p]=(semP[r.p]||0)+1; }
      if (r.mp) mot[r.mp]=(mot[r.mp]||0)+1;
      if (e.tipo==='aberta' && !e.lote && r.d){ const k=parado[r.e]=parado[r.e]||{s:0,n:0}; k.s+=(ini-r.d)/C.DAY; k.n++; } }
    const max=Math.max(1,...Object.values(m).flatMap(o=>Object.values(o)));
    const cel=(b,g)=>{ const n=(m[b]||{})[g]||0; const op=n?Math.min(.9,Math.max(.1,Math.sqrt(n/max))):0; return `<td class="c"><span style="background:color-mix(in srgb,var(--brand) ${Math.round(op*100)}%,transparent);${op>.5?'color:var(--brand-ink)':''}">${n||''}</span></td>`; };
    const totB=b=>Object.values(m[b]||{}).reduce((a,x)=>a+x,0);
    const q=ui.busca.trim().toLowerCase(); const achados = q.length>1 ? rows.filter(r => (r.n||'').toLowerCase().includes(q) || (r.em||'').toLowerCase().includes(q) || (r.w||'').includes(q.replace(/\D/g,'')||'§')).slice(0,8) : [];
    const motL=Object.entries(mot).sort((a,b)=>b[1]-a[1]); const motMax=Math.max(1,...motL.map(x=>x[1]));
    return `<div class="top"><div><div class="eyebrow">Visão de gestão</div><h1>Início</h1></div>
      <div class="row"><input type="search" id="busca" placeholder="Buscar nome, loja ou telefone" value="${esc(ui.busca)}" data-in="busca" style="min-width:240px"><button class="btn pri" data-act="novo">Novo negócio</button></div></div>
    ${achados.length?`<div class="panel">${achados.map(r=>`<div class="row" style="padding:4px 0">${tempDot(r)}<a href="#" data-act="ficha" data-id="${esc(r.id)}">${nomeDe(r)}</a>${chipTag(r)}<span class="chip">${esc(C.etapa(r.e)?.nome||'')}</span><span class="muted small">${esc(r.c||'')}</span></div>`).join('')}</div>`:''}
    <div class="grid g4">${[['Negócios',rows.length],['Em aberto',abertos],['Quentes (7 dias)',quentes],['Aguardando resposta',rows.filter(C.aguardando).length,1],['Tarefas atrasadas',atr,1],['Tarefas de hoje',hoje],['Abertos sem próxima ação',sem,1],['Abertos sem responsável',rows.filter(r=>C.aberto(r)&&!r.r).length,1],['Parados na etapa',rows.filter(C.parado).length,1]].map(([l,n,al])=>`<div class="panel"><div class="eyebrow">${l}</div><div class="num"${al&&n?' style="color:var(--bad)"':''}>${C.fmtN(n)}</div></div>`).join('')}</div>
    <div class="panel scroll"><h2>Baldes por segmento</h2><table class="heat" style="min-width:640px;margin-top:8px"><thead><tr><th>Balde</th>${tags.map(t=>`<th style="text-align:center;white-space:normal">${esc(t)}</th>`).join('')}<th class="n">Total</th><th>Temperatura</th></tr></thead><tbody>
      ${C.BALDES.map(b=>{ const t=tb[b]||{quente:0,morno:0,frio:0,gelado:0}; const tt=t.quente+t.morno+t.frio+t.gelado||1; return `<tr><td class="nowrap"><b>${b}</b></td>${tags.map(g=>cel(b,g)).join('')}<td class="n"><b>${C.fmtN(totB(b))}</b></td><td><div class="bar" title="quente ${t.quente} · morno ${t.morno} · frio ${t.frio} · gelado ${t.gelado}">${['quente','morno','frio','gelado'].map(k=>`<i class="t-${k}" style="width:${t[k]/tt*100}%"></i>`).join('')}</div><div class="small muted">${t.quente} quentes · ${t.morno} mornos</div></td></tr>`; }).join('')}</tbody></table></div>
    <div class="grid g2">
      <div class="panel scroll"><h2>Tarefas por responsável</h2><table style="margin-top:6px"><thead><tr><th>Responsável</th><th class="n">Atrasadas</th><th class="n">Hoje</th><th class="n">Próx. 7 dias</th></tr></thead><tbody>${Object.entries(porDono).sort((a,b)=>b[1].a-a[1].a).map(([d,v])=>`<tr><td>${esc(d)}</td><td class="n ${v.a?'late':''}">${v.a}</td><td class="n">${v.h}</td><td class="n">${v.s}</td></tr>`).join('')||'<tr><td colspan="4" class="muted">Nenhuma tarefa aberta.</td></tr>'}</tbody></table>
        <p class="small muted" style="margin:10px 0 0">Abertos sem tarefa: ${C.pipelines().map(p=>`${esc(p.nome)} <b>${semP[p.id]||0}</b>`).join(' · ')}</p></div>
      <div class="panel"><h2>Motivos de perda</h2><div style="margin-top:8px;display:grid;gap:6px">${motL.map(([k,n])=>`<div style="display:grid;grid-template-columns:minmax(0,1fr) 90px 44px;gap:8px;align-items:center"><span>${esc(k)}</span><div class="bar"><i style="width:${n/motMax*100}%;background:var(--accent)"></i></div><span class="right">${C.fmtN(n)}</span></div>`).join('')||'<span class="muted">Nenhuma perda registrada com motivo.</span>'}</div></div>
    </div>
    <div class="panel scroll"><h2>Tempo parado na etapa</h2><p class="small muted" style="margin:2px 0 8px">Média de dias que os negócios abertos estão na etapa atual.</p><table><thead><tr><th>Pipeline</th><th>Etapa</th><th class="n">Negócios</th><th class="n">Dias (média)</th></tr></thead><tbody>${C.etapas().filter(e=>parado[e.id]).map(e=>`<tr><td>${esc(C.pipelines().find(p=>p.id===e.p)?.nome||'')}</td><td>${esc(e.nome)}</td><td class="n">${C.fmtN(parado[e.id].n)}</td><td class="n">${(parado[e.id].s/parado[e.id].n).toFixed(1)}</td></tr>`).join('')}</tbody></table></div>`; }

  /* ---------------- Central do dia (execução) ---------------- */
  const FILAS=[['responder','Responder agora','Cliente escreveu e ainda não teve resposta'],['novos','Novos leads','Chegaram nos últimos 7 dias e ninguém atendeu'],['hoje','Follow-ups de hoje','Tarefas que vencem hoje'],['fechar','Perto de fechar','Seleção, call ou proposta em aberto'],['recompra','Recompra','Clientes que já passaram do ciclo de compra, do maior para o menor'],['vencidas','Vencidas','Tarefas atrasadas, das mais quentes para as mais frias'],['parados','Parados','Sem movimento na etapa além do limite e sem tarefa futura']];
  function filas(quem){ const ini=C.now(), fim=C.fimDeHoje(); const f={responder:[],novos:[],hoje:[],fechar:[],recompra:[],vencidas:[],parados:[]};
    for (const r of S.rows.values()){ if (r.z) continue; const e=C.etapa(r.e); if (!e) continue; if (quem && r.r!==quem && !(r.tk && r.tk.d===quem)) continue;
      const cp=C.compras(r); if (cp && cp.canal==='B2B' ? (cp.saude==='atencao'||cp.saude==='risco') : r.e==='carteira_janela') f.recompra.push(r);
      if (e.tipo!=='aberta') continue;
      const ag=C.aguardando(r); if (ag) f.responder.push(r);
      if (!ag && C.status(r).id==='novo' && (r.cr||r.d||0)>ini-7*C.DAY) f.novos.push(r);
      if (r.tk){ if (r.tk.v<ini) f.vencidas.push(r); else if (r.tk.v<=fim) f.hoje.push(r); }
      if (!e.lote && String(e.balde||'').startsWith('4')) f.fechar.push(r);
      if (C.parado(r) && !(r.tk && r.tk.v>=ini)) f.parados.push(r); }
    f.responder.sort((a,b)=>a.u-b.u); f.novos.sort((a,b)=>(b.cr||b.d||0)-(a.cr||a.d||0)); f.hoje.sort((a,b)=>a.tk.v-b.tk.v);
    f.fechar.sort((a,b)=>(b.v||0)-(a.v||0) || ((a.tk?a.tk.v:9e12)-(b.tk?b.tk.v:9e12))); { const vis=new Set(); f.recompra=f.recompra.sort((a,b)=>((b.cp&&b.cp.t)||0)-((a.cp&&a.cp.t)||0) || (b.a||0)-(a.a||0)).filter(r=>{ const k=String(r.w||r.id).replace(/\D/g,'').slice(-8)||r.id; if (vis.has(k)) return false; vis.add(k); return true; }); }
    f.vencidas.sort((a,b)=>TR[C.temp(a)]-TR[C.temp(b)] || b.tk.v-a.tk.v); f.parados.sort((a,b)=>(a.d||0)-(b.d||0)); return f; }
  function vFila(){ const quem = ui.fila.quem ?? (S.eu||''); const f=filas(quem);
    if (!ui.fila.tab || !f[ui.fila.tab]) ui.fila.tab=(FILAS.find(x=>f[x[0]].length)||FILAS[0])[0];
    const tab=ui.fila.tab; const it=f[tab]; const info=FILAS.find(x=>x[0]===tab);
    return `<div class="top"><div><div class="eyebrow">${new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})}</div><h1>Central do dia</h1></div>
      <div class="row"><label class="f">De quem<select data-ch="filaQuem">${opt('',quem,'Todo o time')}${C.pessoas().map(p=>opt(p,quem)).join('')}${[...new Set(rowsAll().filter(r=>r.tk).map(r=>r.tk.d))].filter(d=>d&&!C.pessoas().includes(d)).map(d=>opt(d,quem)).join('')}</select></label><button class="btn pri" data-act="novo" style="align-self:end">Novo negócio</button></div></div>
    ${!S.eu?'<div class="banner">Escolha seu nome no menu para ver só a sua fila.</div>':''}
    <div class="filas">${FILAS.map(([id,nome])=>`<button class="fila-tile ${id===tab?'on':''} ${f[id].length&&(id==='responder'||id==='vencidas')?'al':''}" data-act="filaTab" data-id="${id}"><span class="num">${C.fmtN(f[id].length)}</span><span>${nome}</span></button>`).join('')}</div>
    <div class="panel"><div class="row" style="justify-content:space-between"><h2>${info[1]}</h2><span class="small muted">${info[2]}</span></div>
      ${it.slice(0,ui.fila.lim).map(r=>filaItem(r)).join('')||'<p class="muted" style="margin:10px 0 0">Nada nesta fila. Boa!</p>'}
      ${it.length>ui.fila.lim?`<div style="padding-top:10px"><button class="btn" data-act="filaMais">Mostrar mais (${C.fmtN(it.length-ui.fila.lim)})</button></div>`:''}</div>`; }
  function filaItem(r){ const e=C.etapa(r.e); const open=ui.fila.open===r.id; const j=C.janela(r); const ag=C.aguardando(r);
    return `<div class="item"><div style="min-width:0"><div class="row">${tempDot(r)}<b><a href="#" data-act="ficha" data-id="${esc(r.id)}" style="color:inherit">${nomeDe(r)}</a></b>${chipSeg(r)}<span class="chip">${esc(e?.nome||'')}</span>${ag?`<span class="chip bad">aguardando há ${C.ha(ag)}</span>`:''}${j?`<span class="chip bad">janela até ${new Date(j*1000).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>`:''}${(r.tq||0)?`<span class="chip warn">toque ${r.tq+1}</span>`:''}${r.v?`<span class="chip">${C.fmtR(r.v)}</span>`:''}</div>
      <div class="small" style="margin-top:3px">${r.tk?`${esc(r.tk.t)} <span class="muted">· ${esc(r.tk.tp||'')} · ${esc(r.tk.d||'')} · </span>${due(r.tk)}`:'<span class="late">sem próxima ação</span>'}${r.r?'':' · <span class="late">sem responsável</span>'}<span class="muted"> · ${C.diasEtapa(r)} d na etapa${r.c?' · '+esc(r.c):''}</span></div>
      ${C.compras(r)?`<div class="small" style="margin-top:2px"><b>${esc(linhaCompras(r))}</b><span class="muted"> · ciclo ${C.compras(r).medido?'médio':'padrão'} de ${C.compras(r).ciclo} d</span></div>`:''}
      ${open?painelAtender(r,j):''}</div>
      <div><button class="btn ${open?'':'pri'} sm" data-act="filaAbrir" data-id="${esc(r.id)}">${open?'Fechar':'Atender'}</button></div></div>`; }
  function painelAtender(r,j){ const txt=ui.fila.msg[r.id]; const wa=waLink(r), kl=kommoLink(r);
    return `<div style="margin-top:8px;display:grid;gap:8px"><div class="msgbox"><div class="row" style="justify-content:space-between"><span class="eyebrow">Mensagem sugerida · ${j?'janela aberta: texto livre':'janela fechada: use um modelo aprovado'}</span><span class="row">${wa?`<a class="btn sm" href="${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`:''}${kl?`<a class="btn sm" href="${esc(kl)}" target="_blank" rel="noopener">Abrir no Kommo</a>`:''}<button class="btn sm" data-act="copiar" data-id="${esc(r.id)}">Copiar</button></span></div>
      <textarea id="msg-${esc(r.id)}" data-in="filaMsg" data-id="${esc(r.id)}" placeholder="${txt===undefined?'Buscando sugestão…':'Sem sugestão para esta etapa. Escreva a mensagem.'}">${esc(txt||'')}</textarea></div>
      ${r.tk?formConcluir(r.id, r.tk.id):proxAcao(r.id)}</div>`; }
  const RES_RAPIDAS=['Enviei mensagem','Enviei o catálogo','Liguei, não atendeu','Pediu retorno depois','Tirei dúvidas'];
  function formConcluir(id, tid){ return `<form data-form="concluir" data-id="${esc(id)}" data-tid="${esc(tid)}" style="display:grid;gap:8px"><div class="f"><span>O que aconteceu (obrigatório)</span><input type="text" name="res" required maxlength="300" placeholder="Ex.: mandei o catálogo, disse que vê à noite"></div>
      <div class="row">${RES_RAPIDAS.map(x=>`<button type="button" class="btn sm ghost" data-act="resRapida" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div class="row"><button class="btn pri" name="desf" value="feito">Fiz, aguardo resposta</button><button class="btn" name="desf" value="respondeu">Cliente respondeu</button><button class="btn" name="desf" value="sem_resposta" title="Conta um toque da cadência">Sem resposta</button></div></form>`; }
  function proxAcao(id){ return `<div class="row"><span class="small muted">Próxima ação:</span>${[['Hoje',2],['Amanhã',24],['Em 3 dias',72],['Em 1 semana',168]].map(([l,h])=>`<button class="btn sm" data-act="tkRapida" data-id="${esc(id)}" data-h="${h}">${l}</button>`).join('')}</div>`; }
  async function sugestao(r){ let t=''; try { const det=await C.getDet(r.id); if (det && det.at && det.at.msg && !(r.tq||0)) t=det.at.msg; } catch(e){}
    if (!t){ const cad=C.cadenciaDe(r); const p=cad && cad.passos[Math.min(r.tq||0, cad.passos.length-1)]; if (p) t=C.textoModelo(C.modelo(p.modelo), r); }
    return t; }

  /* ---------------- Clientes (lista) ---------------- */
  const CLI_ORD=[['ativ','Atividade mais recente'],['msg','Última mensagem do cliente'],['valor','Maior valor'],['compras','Quem mais comprou'],['entrada','Entrada mais recente'],['nome','Nome (A–Z)']];
  function vClientes(){ const k=ui.cli; const rows=rowsAll(); const q=k.q.trim().toLowerCase(), dg=q.replace(/\D/g,'');
    const base=rows.filter(r => (!k.seg||(r.g||'A definir')===k.seg) && (!k.p||r.p===k.p) && (!k.resp||(k.resp==='—'?!r.r:r.r===k.resp)) &&
      (!q || (r.n||'').toLowerCase().includes(q) || (r.em||'').toLowerCase().includes(q) || (r.c||'').toLowerCase().includes(q) || (dg.length>3 && (r.w||'').includes(dg))));
    const cnt={}; for (const r of base){ const s=C.status(r).id; cnt[s]=(cnt[s]||0)+1; }
    const ord={compras:(a,b)=>((b.cp&&b.cp.t)||0)-((a.cp&&a.cp.t)||0), ativ:(a,b)=>(b.a||0)-(a.a||0), msg:(a,b)=>(b.u||0)-(a.u||0), valor:(a,b)=>(b.v||0)-(a.v||0), entrada:(a,b)=>entrada(b)-entrada(a), nome:(a,b)=>String(a.n||'').localeCompare(String(b.n||''),'pt-BR')}[k.ord]||((a,b)=>(b.a||0)-(a.a||0));
    const l=base.filter(r=>!k.st||C.status(r).id===k.st).sort(ord); const resps=[...new Set(rows.map(r=>r.r).filter(Boolean))].sort();
    return `<div class="top"><div><div class="eyebrow">Quem é, em que momento está e o que falta fazer</div><h1>Clientes</h1></div><button class="btn pri" data-act="novo">Novo negócio</button></div>
    <div class="tabs"><button class="${!k.st?'on':''}" data-act="cliSt" data-id="">Todos <span class="small">(${C.fmtN(base.length)})</span></button>${C.STATUS.map(([id,nome])=>`<button class="${k.st===id?'on':''}" data-act="cliSt" data-id="${id}">${nome} <span class="small">(${C.fmtN(cnt[id]||0)})</span></button>`).join('')}</div>
    <div class="panel row"><input type="search" placeholder="Buscar nome, loja, cidade ou telefone" value="${esc(k.q)}" data-in="cliQ" id="cliq" class="grow" style="min-width:200px">
      <select data-ch="cliSeg" aria-label="Segmento">${opt('',k.seg,'Todos os segmentos')}${(C.geral().tags||[]).map(t=>opt(t,k.seg)).join('')}</select>
      <select data-ch="cliP" aria-label="Pipeline">${opt('',k.p,'Todos os pipelines')}${C.pipelines().map(p=>opt(p.id,k.p,p.nome)).join('')}</select>
      <select data-ch="cliResp" aria-label="Responsável">${opt('',k.resp,'Todos os responsáveis')}${opt('—',k.resp,'Sem responsável')}${resps.map(t=>opt(t,k.resp)).join('')}</select>
      <select data-ch="cliOrd" aria-label="Ordenar">${CLI_ORD.map(([v,t])=>opt(v,k.ord,'Ordem: '+t)).join('')}</select></div>
    <div class="panel scroll" style="padding:0"><table class="cli"><thead><tr><th>Cliente</th><th>Segmento</th><th>Status</th><th>Pipeline · etapa</th><th>Responsável</th><th>Cliente falou</th><th>Próxima ação</th><th>Compras</th><th class="n">Valor</th></tr></thead><tbody>
      ${l.slice(0,k.lim).map(r=>{ const e=C.etapa(r.e); const st=C.status(r); const ag=C.aguardando(r); const pp=C.pipelines().find(p=>p.id===r.p);
        return `<tr data-act="ficha" data-id="${esc(r.id)}"><td><div class="row" style="flex-wrap:nowrap">${tempDot(r)}<div style="min-width:0"><b>${nomeDe(r)}</b>${r.em&&r.em!==r.n?`<div class="small muted">${esc(r.em)}</div>`:''}${r.c?`<div class="small muted">${esc(r.c)}</div>`:''}</div></div></td>
          <td>${chipSeg(r)}</td><td><span class="chip st ${st.cls}">${st.nome}</span></td><td><span class="small muted">${esc((pp?.nome||'').split(' · ')[0])}</span><br>${esc(e?.nome||'')}<span class="small muted"> · ${C.diasEtapa(r)} d</span></td>
          <td>${r.r?esc(r.r):'<span class="late small">sem responsável</span>'}</td><td class="nowrap">${r.u?`${C.ha(r.u)}${ag?'<br><span class="late small">aguardando resposta</span>':''}`:'<span class="muted">—</span>'}</td>
          <td>${r.tk?`<span class="small">${esc(r.tk.t)}</span><br><span class="small">${due(r.tk)}</span>`:(C.semTarefa(r)?'<span class="late small">sem próxima ação</span>':'<span class="muted">—</span>')}</td><td class="nowrap">${(()=>{ const c=C.compras(r); return c?`<span class="small"><b>${c.n}</b> · ${C.fmtR(c.t)}</span><br><span class="small muted">há ${c.dias} d</span>`:'<span class="muted">—</span>'; })()}</td><td class="n">${r.v?C.fmtR(r.v):''}</td></tr>`; }).join('')||'<tr><td colspan="9" class="muted" style="padding:14px">Nenhum cliente neste filtro.</td></tr>'}</tbody></table></div>
    ${l.length>k.lim?`<div><button class="btn" data-act="cliMais">Mostrar mais (${C.fmtN(l.length-k.lim)})</button></div>`:''}`; }

  /* ---------------- Pipelines (kanban) ---------------- */
  function filtra(r){ const k=ui.kan; if (k.tag && (r.g||'A definir')!==k.tag) return false; if (k.resp && (r.r||'')!==k.resp) return false; if (k.temp && C.temp(r)!==k.temp) return false; if (k.sem && !C.semTarefa(r)) return false;
    if (k.q){ const q=k.q.toLowerCase(); const dg=q.replace(/\D/g,''); if (!((r.n||'').toLowerCase().includes(q) || (r.em||'').toLowerCase().includes(q) || (dg.length>3 && (r.w||'').includes(dg)))) return false; } return true; }
  function vPipelines(){ const k=ui.kan; const rows=rowsAll(); const cnt={}; for (const r of rows) cnt[r.p]=(cnt[r.p]||0)+1;
    if (!C.pipelines().find(p=>p.id===k.p)) k.p=C.pipelines()[0]?.id; const ets=C.etapasDe(k.p); const by={}; for (const r of rows) if (r.p===k.p && filtra(r)) (by[r.e]=by[r.e]||[]).push(r);
    const resps=[...new Set(rows.map(r=>r.r).filter(Boolean))].sort();
    return `<div class="top"><div><div class="eyebrow">Fluxo de atendimento</div><h1>Pipelines</h1></div><button class="btn pri" data-act="novo">Novo negócio</button></div>
    <div class="tabs">${C.pipelines().map(p=>`<button class="${p.id===k.p?'on':''}" data-act="kanP" data-id="${esc(p.id)}">${esc(p.nome)} <span class="small">(${C.fmtN(cnt[p.id]||0)})</span></button>`).join('')}</div>
    <div class="panel row"><input type="search" placeholder="Buscar nome ou telefone" value="${esc(k.q)}" data-in="kanQ" id="kanq" class="grow" style="min-width:180px">
      <select data-ch="kanTag" aria-label="Tag">${opt('',k.tag,'Todas as tags')}${(C.geral().tags||[]).map(t=>opt(t,k.tag)).join('')}</select>
      <select data-ch="kanResp" aria-label="Responsável">${opt('',k.resp,'Todos os responsáveis')}${resps.map(t=>opt(t,k.resp)).join('')}</select>
      <select data-ch="kanTemp" aria-label="Temperatura">${opt('',k.temp,'Toda temperatura')}${['quente','morno','frio','gelado'].map(t=>opt(t,k.temp)).join('')}</select>
      <select data-ch="kanOrd" aria-label="Ordenar">${ORDENS.map(([v,l])=>opt(v,k.ord,l)).join('')}</select>
      <label class="row"><input type="checkbox" data-ch="kanSem" ${k.sem?'checked':''}> Sem tarefa</label></div>
    <div class="kan">${ets.map(e=>{ const l=(by[e.id]||[]).sort(ordem(k.ord)); const lim=k.lim[e.id]||30; const sem=l.filter(C.semTarefa).length;
      const tot=l.reduce((x,r)=>x+(Number(r.v)||0),0); const esp=l.filter(C.aguardando).length;
      return `<section class="col k-${esc(e.tipo)}" data-drop="${esc(e.id)}"><header><b>${esc(e.nome)}</b><span class="small muted">${C.fmtN(l.length)}${tot?' · '+C.fmtR(tot):''}</span></header><div class="row tight">${e.lote?'<span class="chip" title="Etapa trabalhada em lote pelo Marketing, sem tarefa individual">em lote</span>':''}${esp?`<span class="chip bad">${esp} aguardando resposta</span>`:''}${sem?`<span class="chip bad">${sem} sem próxima ação</span>`:''}</div>
        ${l.slice(0,lim).map(card).join('')}${l.length>lim?`<button class="btn sm" data-act="kanMais" data-id="${esc(e.id)}">Ver mais (${l.length-lim})</button>`:''}</section>`; }).join('')}</div>`; }
  const ORDENS=[['auto','Ordem: prioridade (janela 24 h e tarefa)'],['entrada_desc','Entrada: mais recentes primeiro'],['entrada_asc','Entrada: mais antigos primeiro'],['etapa_desc','Na etapa: chegaram por último'],['etapa_asc','Na etapa: há mais tempo'],['msg_desc','Última mensagem do cliente'],['nome','Nome (A–Z)']];
  const entrada = r => r.cr || r.d || r.a || 0;
  function ordem(o){
    if (o==='entrada_desc') return (a,b)=>entrada(b)-entrada(a);
    if (o==='entrada_asc') return (a,b)=>entrada(a)-entrada(b);
    if (o==='etapa_desc') return (a,b)=>(b.d||0)-(a.d||0);
    if (o==='etapa_asc') return (a,b)=>(a.d||0)-(b.d||0);
    if (o==='msg_desc') return (a,b)=>(b.u||0)-(a.u||0);
    if (o==='nome') return (a,b)=>String(a.n||'').localeCompare(String(b.n||''),'pt-BR');
    return (a,b)=>((C.janela(a)?0:1)-(C.janela(b)?0:1)) || ((a.tk?a.tk.v:9e12)-(b.tk?b.tk.v:9e12)) || ((b.u||b.a||0)-(a.u||a.a||0)); }
  function dataDoCard(r){ const o=ui.kan.ord;
    if (o.startsWith('entrada')) return `entrou em ${C.fmtD(entrada(r))}`;
    if (o.startsWith('etapa')) return `na etapa desde ${C.fmtD(r.d)}`;
    if (o==='msg_desc') return r.u?`cliente escreveu ${C.fmtDH(r.u)}`:'sem mensagem do cliente';
    return ''; }
  function card(r){ const ck=C.checklist(r); const j=C.janela(r); const dt=dataDoCard(r); const ag=C.aguardando(r); const pr=C.parado(r); const sem=C.semTarefa(r); const atr=r.tk&&r.tk.v<C.now();
    const al=ag?'ag':sem?'sem':atr?'atr':pr?'par':''; const emp=r.em&&r.em!==r.n?r.em:''; const feito=ck.total-ck.falta.length;
    return `<article class="card ${al?'al-'+al:''}" draggable="true" data-act="ficha" data-id="${esc(r.id)}">
      <div class="nm">${tempDot(r)}<span class="t">${nomeDe(r)}</span>${r.v?`<span class="val">${C.fmtR(r.v)}</span>`:''}</div>
      ${emp||r.c?`<div class="small muted ell">${[emp,r.c].filter(Boolean).map(esc).join(' · ')}</div>`:''}
      <div class="row tight">${chipSeg(r)}${r.o&&r.o!=='Kommo'?`<span class="chip">${esc(r.o)}</span>`:''}${r.f?'<span class="chip good" title="Preencheu o formulário">form</span>':''}${j?'<span class="chip bad" title="Janela de 24 h aberta: mensagem livre">24 h</span>':''}${(r.tq||0)?`<span class="chip warn" title="Toques sem resposta">toque ${r.tq}</span>`:''}</div>
      ${C.compras(r)?`<div class="small compras s-${C.compras(r).saude}">${esc(linhaCompras(r))}</div>`:''}
      ${ag?`<div class="small late"><b>Aguardando resposta</b> · há ${C.ha(ag)}</div>`:r.tk?`<div class="small ell2"><span class="muted">${esc(r.tk.t)} · </span>${due(r.tk)}</div>`:(sem?'<div class="small late"><b>Sem próxima ação</b></div>':'')}
      ${dt?`<div class="small muted">${esc(dt)}</div>`:''}
      <div class="card-ft">${r.r?`<span class="av" title="Responsável: ${esc(r.r)}">${esc(C.iniciais(r.r))}</span>`:'<span class="av no" title="Sem responsável">?</span>'}<span class="${pr===2?'late':pr?'warnc':''}" title="Dias nesta etapa">${C.diasEtapa(r)} d na etapa</span>${r.u?`<span title="Última mensagem do cliente">cliente há ${C.ha(r.u)}</span>`:''}${ck.total?`<span class="pg ${ck.falta.length?'':'ok'}" title="Dados da etapa preenchidos: ${feito} de ${ck.total}"><i style="width:${Math.round(feito/ck.total*100)}%"></i></span>`:''}</div></article>`; }

  /* ---------------- Ficha do cliente (gaveta) ---------------- */
  async function abrirFicha(id){ const r=S.rows.get(id); if (!r) return; ui.ficha={id, neg:null, det:null, mov:'', conc:null, nova:false, tab:'resumo', msgs:null}; desenhaFicha();
    const [neg,det]=await Promise.all([C.getNeg(id), C.getDet(id)]); if (ui.ficha && ui.ficha.id===id){ ui.ficha.neg=neg; ui.ficha.det=det; desenhaFicha(); } }
  async function carregaMsgs(f){ const r=S.rows.get(f.id); const sb=window.__fetelySupabase; const d=String(r.w||'').replace(/\D/g,''); const cond=[]; if (d.length>=8) cond.push('fone.like.%'+d.slice(-8)); if (r.kc) cond.push('kommo_contato.eq.'+Number(r.kc));
    if (!sb || !cond.length){ f.msgs=[]; desenhaFicha(); return; }
    try { const {data}=await sb.from('crm_wa_msgs').select('id,dir,ts,tipo,texto,origem,autor').or(cond.join(',')).order('ts',{ascending:false}).limit(80); f.msgs=(data||[]).reverse(); } catch(e){ f.msgs=[]; }
    if (ui.ficha===f){ desenhaFicha(); const box=$('#drawer .cv-msgs'); if (box) box.scrollTop=box.scrollHeight; } }
  /* Campo da ficha: opções curtas viram botões de um toque; o resto é campo simples. Tudo salva sozinho. */
  function inputCampo(r, c, miss){ const v=C.valorCampo(r,c); const a=`data-campo="${esc(c.id)}" class="${miss?'miss':''}"`; const o=c.opcoes||[];
    const pills = ops => `<div class="pills ${miss?'miss':''}" data-pill="${esc(c.id)}">${ops.map(x=>`<button type="button" class="${String(v??'')===x?'on':''}" data-pv="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    if (c.tipo==='bool') return pills(['Sim','Não']);
    if (c.tipo==='select'){ const ops=v&&!o.includes(v)?[...o,v]:o; return ops.length<=6 ? pills(ops) : `<select ${a}>${opt('',v??'','—')}${ops.map(x=>opt(x,v)).join('')}</select>`; }
    if (c.tipo==='multi'){ const arr=Array.isArray(v)?v:[]; return `<div class="multi ${miss?'miss':''}" data-multi="${esc(c.id)}">${o.map(x=>`<label><input type="checkbox" value="${esc(x)}" ${arr.includes(x)?'checked':''}>${esc(x)}</label>`).join('')}</div>`; }
    return `<input ${a} type="${c.tipo==='number'?'number':c.tipo==='date'?'date':'text'}" ${c.tipo==='number'?'inputmode="decimal"':''} value="${esc(v??'')}">`; }
  const campoHtml = (r,c,miss) => `<div class="f ${c.tipo==='multi'||(c.tipo==='select'&&(c.opcoes||[]).length>3)?'larga':''}"><span>${esc(c.nome)}${miss?' <b class="late">· falta</b>':''}</span>${inputCampo(r,c,miss)}</div>`;
  const FATOS=['cnpj','onde_vende','volume','frequencia','quando','decisor','linhas','instagram','pedido_num','pedido_valor','reposicao'];
  function desenhaFicha(){ const f=ui.ficha; const el=$('#drawer'); if (!f){ el.hidden=true; el.innerHTML=''; return; } const r=S.rows.get(f.id); if (!r){ el.hidden=true; return; }
    const keepScroll=el.firstElementChild?el.firstElementChild.scrollTop:0;
    const e=C.etapa(r.e); const pip=C.pipelines().find(p=>p.id===r.p); const ck=C.checklist(r); const missIds=new Set(ck.falta.map(c=>c.id)); const neg=f.neg, det=f.det;
    const st=C.status(r), sg=C.seg(r); const lista=C.etapasDe(r.p); const iAt=lista.findIndex(x=>x.id===r.e); const prox=lista.slice(iAt+1).find(x=>x.tipo!=='perdido');
    const ag=C.aguardando(r), pr=C.parado(r), j=C.janela(r); const wa=waLink(r);
    const usados=new Set(); const grupos=[]; for (const et of lista){ const ids=[...(et.obrig||[]),...(et.obrigEntrar||[]),...(et.opc||[])].filter(i=>!usados.has(i)&&C.campo(i)); ids.forEach(i=>usados.add(i)); if (ids.length) grupos.push([et.nome, ids.map(C.campo), et.id===r.e]); }
    const resto=C.campos().filter(c=>!usados.has(c.id) && !C.vazio(C.valorCampo(r,c))); if (resto.length) grupos.push(['Outros dados', resto, false]);
    const abertas=neg?(neg.tarefas||[]).filter(t=>t.status==='aberta').sort((a,b)=>a.v-b.v):[]; if (r.tk && !abertas.find(t=>t.id===r.tk.id)) abertas.unshift({id:r.tk.id,t:r.tk.t,tp:r.tk.tp,d:r.tk.d,v:r.tk.v});
    const feitas=neg?(neg.tarefas||[]).filter(t=>t.status==='feita').sort((a,b)=>b.f-a.f).slice(0,12):[]; const passos=(neg&&neg.passos&&neg.passos[r.e])||[];
    const movE=f.mov?C.etapa(f.mov):null; const chk=f.mov?C.podeMover(r,f.mov):null;
    const alertas=[ag?`Cliente aguardando resposta há ${C.ha(ag)}`:'', !r.r&&C.aberto(r)?'Sem responsável':'', C.semTarefa(r)?'Sem próxima ação':'', r.tk&&r.tk.v<C.now()?'Tarefa atrasada':'', pr?`Parado há ${C.diasEtapa(r)} dias nesta etapa`:''].filter(Boolean);
    const fatos=[['Responsável',r.r||'—'],['Origem',r.o||'—'],['Entrou em',C.fmtD(r.cr||r.d)],['Nesta etapa há',C.diasEtapa(r)+' d'],['Cliente falou',r.u?'há '+C.ha(r.u):'—'],['Respondemos',r.uf?'há '+C.ha(r.uf):'—'],['Valor',r.v?C.fmtR(r.v):'—'],
      ...FATOS.map(C.campo).filter(c=>c && !C.vazio(C.valorCampo(r,c))).map(c=>{ const v=C.valorCampo(r,c); return [c.nome, Array.isArray(v)?v.join(', '):c.tipo==='date'?String(v).split('-').reverse().join('/'):/valor/i.test(c.id)?C.fmtR(v):v]; })];
    const cp=C.compras(r); const pCompras=()=>cp?`<div class="panel"><div class="row" style="justify-content:space-between"><h3>Compras</h3><span class="chip ${SAUDE[cp.saude][1]}">${SAUDE[cp.saude][0]}</span></div><div class="fatos">${[['Pedidos',cp.n],['Total comprado',C.fmtR(cp.t)],['Ticket médio',C.fmtR(cp.ticket)],['Primeiro pedido',C.fmtD(cp.pri)],['Último pedido',C.fmtD(cp.ult)+' · há '+cp.dias+' d'],[cp.medido?'Ciclo médio':'Ciclo padrão',cp.ciclo+' d'],['Posição no ciclo',Math.round(cp.x*100)+'%']].map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div><p class="small muted" style="margin:8px 0 0">Pedidos do SNCF (${esc(cp.canal)}), sem cancelados. Até 100% do ciclo está em dia; até 125%, hora de recomprar; até 150%, em risco; acima disso, inativo.</p></div>`:'';
    const TABS=[['resumo','Resumo'],['dados','Dados do cliente'],['pedidos','Pedidos'],['conversa','Conversa'],['historico','Histórico']];
    const pResumo=()=>`
      <div class="panel"><div class="row" style="justify-content:space-between"><h3>Próxima ação</h3><button class="btn sm" data-act="fichaNova">${f.nova?'Cancelar':'Outra tarefa'}</button></div>
        ${f.nova?`<form data-form="novaTarefa" class="fields" style="margin-top:8px"><label class="f">O que fazer<input name="t" required maxlength="140"></label><label class="f">Tipo<select name="tp">${['WhatsApp','Ligação','E-mail','Follow-up','Interno'].map(x=>opt(x,'WhatsApp')).join('')}</select></label><label class="f">Quem<select name="d">${selPessoas(S.eu||r.r||'')}</select></label><label class="f">Quando<input type="date" name="v" required value="${new Date(Date.now()+864e5).toISOString().slice(0,10)}"></label><div style="align-self:end"><button class="btn pri">Criar</button></div></form>`:''}
        ${abertas.map(t=>`<div class="item"><div style="min-width:0"><b>${esc(t.t)}</b><div class="small muted">${esc(t.tp||'')} · ${esc(t.d||'')} · ${due(t)}</div>${f.conc===t.id?`<div style="margin-top:8px">${formConcluir(r.id,t.id)}</div>`:''}</div><div><button class="btn sm ${f.conc===t.id?'':'pri'}" data-act="fichaConc" data-id="${esc(t.id)}">${f.conc===t.id?'Cancelar':'Concluir'}</button></div></div>`).join('')||(C.semTarefa(r)?`<p class="late small" style="margin:8px 0">Negócio aberto sem próxima ação. Marque quando falar de novo:</p>${proxAcao(r.id)}`:'<p class="muted small" style="margin:8px 0 0">Nenhuma tarefa aberta.</p>')}</div>
      ${ck.falta.length?`<div class="panel guia"><div class="row" style="justify-content:space-between"><h3>Para avançar desta etapa</h3><span class="chip warn">faltam ${ck.falta.length} de ${ck.total}</span></div>${e?.saida?`<p class="small muted" style="margin:4px 0 0">Avança quando: ${esc(e.saida)}</p>`:''}<div class="fields" style="margin-top:10px">${ck.falta.map(c=>campoHtml(r,c,true)).join('')}</div></div>`
        :(prox&&C.aberto(r)?`<div class="panel guia ok"><div class="row" style="justify-content:space-between"><div><h3>Etapa completa</h3><p class="small muted" style="margin:2px 0 0">${ck.total?'Todos os dados desta etapa estão preenchidos.':'Esta etapa não exige dados.'}</p></div><button class="btn pri" data-act="fichaAvancar" data-id="${esc(prox.id)}">Avançar para ${esc(prox.nome)}</button></div></div>`:'')}
      ${(e?.atividades||[]).length?`<div class="panel steps"><h3>Atividades desta etapa</h3>${e.atividades.map((a,i)=>`<label><input type="checkbox" data-passo="${i}" ${passos.includes(i)?'checked':''} ${neg?'':'disabled'}><span>${esc(a)}</span></label>`).join('')}</div>`:''}
      ${pCompras()}
      <div class="panel"><h3>Em resumo</h3><div class="fatos">${fatos.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div></div>
      ${det&&det.at?`<div class="panel"><h3>Leitura do atendimento</h3><p style="margin:6px 0">${esc(det.at.resumo||'')}</p>${det.at.acao?`<p class="small"><b>Próxima ação sugerida:</b> ${esc(det.at.acao)}</p>`:''}${det.at.trava?`<p class="small"><b>Trava:</b> ${esc(det.at.trava)}</p>`:''}${(det.at.sab||[]).length?`<p class="small muted">Sabemos: ${det.at.sab.map(esc).join(' · ')}</p>`:''}${(det.at.ele||[]).length?`<p class="small muted">Ele já viu: ${det.at.ele.map(esc).join(' · ')}</p>`:''}</div>`:''}
      <div class="panel"><h3>Notas</h3><p class="small muted" style="margin:2px 0 6px">Só o que ajuda a vender. Nada de saúde, luto, vida pessoal ou finanças pessoais do cliente.</p><textarea id="notas" ${neg?'':'disabled'}>${esc(neg?neg.notas||'':'')}</textarea></div>`;
    const pDados=()=>`
      <div class="panel"><h3>Contato</h3><div class="fields" style="margin-top:8px">
        <label class="f">Nome<input type="text" data-core="n" value="${esc(r.n||'')}"></label>
        <label class="f">WhatsApp<input type="text" data-core="w" value="${esc(r.w||'')}" inputmode="numeric"></label>
        <label class="f">E-mail<input type="text" data-core="ml" value="${esc(r.ml||'')}"></label>
        <label class="f">Responsável<select data-core="r">${opt('',r.r||'','—')}${C.pessoas().map(p=>opt(p,r.r)).join('')}${r.r&&!C.pessoas().includes(r.r)?opt(r.r,r.r):''}</select></label></div></div>
      <div class="panel"><div class="row" style="justify-content:space-between"><h3>Ficha</h3>${ck.total?`<span class="chip ${ck.falta.length?'warn':'good'}">etapa atual ${ck.total-ck.falta.length}/${ck.total}</span>`:''}</div>
        ${grupos.map(([nome,cs,atual])=>`<div style="margin-top:12px"><div class="eyebrow">${esc(nome)}${atual?' · etapa atual':''}</div><div class="fields" style="margin-top:6px">${cs.map(c=>campoHtml(r,c,atual&&missIds.has(c.id))).join('')}</div></div>`).join('')||'<p class="muted">Sem campos configurados para este pipeline.</p>'}</div>
      ${det&&det.form?`<div class="panel"><h3>Formulário respondido</h3><div class="fatos" style="margin-top:6px">${Object.entries(det.form).filter(([k,v])=>v).map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div></div>`:''}`;
    const pConversa=()=>{ let ult=''; return `<div class="panel" style="padding:0;overflow:hidden"><div class="cv-msgs" style="max-height:60vh;min-height:200px">${f.msgs===null?'<p class="muted small">Carregando a conversa…</p>':(f.msgs.map(m=>{ const t=new Date(m.ts); const dia=t.toLocaleDateString('pt-BR',{day:'2-digit',month:'long'}); const sep=dia!==ult?`<div class="cv-dia"><span>${dia}</span></div>`:''; ult=dia;
        return `${sep}<div class="cv-b ${m.dir}"><div class="cv-txt">${m.texto?esc(m.texto):`<i class="muted">[${esc(m.tipo||'arquivo')}]</i>`}</div><div class="cv-meta">${m.dir==='out'&&m.autor?esc(m.autor)+' · ':''}${t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</div></div>`; }).join('')||'<p class="muted small">Ainda não há mensagens guardadas deste cliente. As conversas entram no CRM a partir de 17/12/2026; o que veio antes continua no Kommo.</p>')}</div></div>
      <div class="row">${wa?`<a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">Responder no WhatsApp</a>`:''}${kommoLink(r)?`<a class="btn" href="${esc(kommoLink(r))}" target="_blank" rel="noopener">Abrir conversa no Kommo</a>`:''}</div>`; };
    const pHist=()=>`
      ${feitas.length?`<div class="panel"><h3>Tarefas concluídas</h3>${feitas.map(t=>`<div class="small" style="padding:5px 0;border-top:1px solid var(--line)"><b>${esc(t.t)}</b> — ${esc(t.res||'')} <span class="muted">· ${esc(t.por||'')} · ${C.fmtDH(t.f)}</span></div>`).join('')}</div>`:''}
      <div class="panel"><h3>Movimentações</h3>${neg?((neg.hist||[]).slice().reverse().slice(0,40).map(h=>`<div class="small" style="padding:5px 0;border-top:1px solid var(--line)"><span class="muted">${C.fmtDH(h.em)} · ${esc(h.por||'')}</span><br>${esc(h.txt)}</div>`).join('')||'<p class="muted small">Sem movimentações no CRM ainda.</p>'):'<p class="muted small">Carregando…</p>'}
        <p class="small muted" style="margin:8px 0 0">Na etapa desde ${C.fmtD(r.d)} · origem: ${esc(r.o||'—')}${r.ko?' · no Kommo: '+esc(r.ko):''}</p></div>`;
    el.hidden=false; el.className='drawer';
    el.innerHTML=`<div role="dialog" aria-label="Ficha do cliente"><div class="row" style="justify-content:space-between"><div class="eyebrow">${esc(pip?.nome||'')}</div><div class="row">${wa?`<a class="btn sm" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>`:''}${(r.k||[]).slice(0,2).map((k,i)=>`<a class="btn sm" href="https://${esc((S.cfg.kommo&&S.cfg.kommo.subdominio)||'thomer')}.kommo.com/leads/detail/${esc(k)}" target="_blank" rel="noopener">Kommo${i?' #'+(i+1):''}</a>`).join('')}<button class="btn sm" data-act="fechaFicha">Fechar</button></div></div>
      <div><h1>${nomeDe(r)}</h1>${(r.em&&r.em!==r.n)||r.c?`<div class="muted" style="margin-top:2px">${[r.em&&r.em!==r.n?r.em:'',r.c].filter(Boolean).map(esc).join(' · ')}</div>`:''}
        <div class="row" style="margin-top:8px"><span class="chip st ${st.cls}">${st.nome}</span>${chipSeg(r)}<span class="chip">${tempDot(r)} ${C.temp(r)}</span>${r.f?'<span class="chip good">preencheu o formulário</span>':''}${j?'<span class="chip bad">janela de 24 h aberta</span>':''}${(r.tq||0)?`<span class="chip warn">toque ${r.tq}</span>`:''}${r.mp?`<span class="chip">perda: ${esc(r.mp)}</span>`:''}</div></div>
      ${alertas.length?`<div class="alerta">${alertas.map(esc).join(' · ')}</div>`:''}
      <div><div class="path">${lista.map((x,i)=>`<button class="${x.id===r.e?'on':(i<iAt&&x.tipo==='aberta'?'done':'')} k-${esc(x.tipo)} ${f.mov===x.id?'sel':''}" data-act="fichaPara" data-id="${esc(x.id)}" ${x.id===r.e?'disabled':''} title="${esc(x.objetivo||x.nome)}">${esc(x.nome)}</button>`).join('')}</div>
        ${e?.objetivo&&!f.mov?`<p class="small muted" style="margin:6px 0 0">Objetivo desta etapa: ${esc(e.objetivo)}</p>`:''}
        ${f.mov?`<div class="panel" style="margin-top:8px"><div class="row" style="justify-content:space-between"><b>Mover para ${esc(C.pipelines().find(p=>p.id===movE.p)?.nome.split(' · ')[0]||'')} · ${esc(movE.nome)}</b><button class="btn sm ghost" data-act="fichaCancelaMov">Cancelar</button></div>
            ${chk&&!chk.ok&&chk.falta?`<p class="small late" style="margin:6px 0">Preencha antes de mover:</p><div class="fields">${chk.falta.map(c=>campoHtml(r,c,true)).join('')}</div>`:''}
            <div class="row" style="margin-top:8px">${movE.tipo==='perdido'?`<select id="motivo" aria-label="Motivo da perda">${opt('','','Motivo da perda…')}${(C.geral().motivos||[]).map(m=>opt(m,r.mp)).join('')}</select>`:''}<button class="btn pri" data-act="fichaMover" ${chk&&!chk.ok?'disabled':''}>Confirmar</button></div></div>`
          :`<div class="row" style="margin-top:8px"><select data-ch="fichaMov" aria-label="Mover para outro pipeline" class="sm">${opt('','','Mover para outro pipeline…')}${C.pipelines().filter(p=>p.id!==r.p).map(p=>`<optgroup label="${esc(p.nome)}">${C.etapasDe(p.id).map(x=>opt(x.id,'',x.nome)).join('')}</optgroup>`).join('')}</select></div>`}</div>
      <div class="tabs">${TABS.map(([id,nome])=>`<button class="${f.tab===id?'on':''}" data-act="fichaTab" data-id="${id}">${nome}</button>`).join('')}</div>
      ${f.tab==='dados'?pDados():f.tab==='pedidos'?(CRM.sncfPainel?CRM.sncfPainel(f,r):''):f.tab==='conversa'?pConversa():f.tab==='historico'?pHist():pResumo()}</div>`;
    if (keepScroll) el.firstElementChild.scrollTop=keepScroll; }

  /* ---------------- Tarefas ---------------- */
  const concl={}; async function carregaConcl(){ const ids=[C.semanaId(C.now()), C.semanaId(C.now()-7*C.DAY)]; const out=[]; for (const id of ids){ try { const s=await S.db.doc('log/tarefas-'+id).get(); if (s.exists) out.push(...Object.values(s.data())); } catch(e){} }
    concl.list=out.filter(x=>x&&x.em>C.now()-7*C.DAY).sort((a,b)=>b.em-a.em); concl.at=Date.now(); C.schedule(); }
  function vTarefas(){ const t=ui.tar; const ini=C.now(), fim=C.fimDeHoje(); const rows=rowsAll(); const semP={}; for (const r of rows) if (C.semTarefa(r)) semP[r.p]=(semP[r.p]||0)+1;
    const com=rows.filter(r=>r.tk && (!t.dono||r.tk.d===t.dono) && (!t.p||r.p===t.p) && (!t.tp||r.tk.tp===t.tp));
    const g={Atrasadas:com.filter(r=>r.tk.v<ini), Hoje:com.filter(r=>r.tk.v>=ini&&r.tk.v<=fim), 'Próximos 7 dias':com.filter(r=>r.tk.v>fim&&r.tk.v<=fim+7*C.DAY)};
    if (t.tab==='Concluídas' && (!concl.at || Date.now()-concl.at>60000)) carregaConcl();
    const donos=[...new Set(rows.filter(r=>r.tk).map(r=>r.tk.d).filter(Boolean))].sort(); const lista=(g[t.tab]||[]).sort((a,b)=>a.tk.v-b.tk.v);
    return `<div class="top"><div><div class="eyebrow">Próxima tarefa de cada negócio</div><h1>Tarefas</h1></div></div>
    <div class="panel"><div class="eyebrow">Negócios abertos sem tarefa</div><div class="row" style="margin-top:6px">${C.pipelines().map(p=>`<button class="btn sm" data-act="verSem" data-id="${esc(p.id)}">${esc(p.nome)} <b class="${semP[p.id]?'late':''}">${semP[p.id]||0}</b></button>`).join('')}</div></div>
    <div class="row" style="justify-content:space-between"><div class="tabs">${['Atrasadas','Hoje','Próximos 7 dias','Concluídas'].map(x=>`<button class="${x===t.tab?'on':''}" data-act="tarTab" data-id="${x}">${x}${g[x]?` <span class="small">(${C.fmtN(g[x].length)})</span>`:''}</button>`).join('')}</div>
      <div class="row"><select data-ch="tarDono" aria-label="Responsável">${opt('',t.dono,'Todos')}${donos.map(d=>opt(d,t.dono)).join('')}</select><select data-ch="tarP" aria-label="Pipeline">${opt('',t.p,'Todos os pipelines')}${C.pipelines().map(p=>opt(p.id,t.p,p.nome)).join('')}</select><select data-ch="tarTp" aria-label="Tipo">${opt('',t.tp,'Todos os tipos')}${['WhatsApp','Ligação','E-mail','Follow-up','Interno'].map(x=>opt(x,t.tp)).join('')}</select></div></div>
    <div class="panel scroll">${t.tab==='Concluídas' ? `<table><thead><tr><th>Quando</th><th>Negócio</th><th>Tarefa</th><th>Resultado</th><th>Quem</th></tr></thead><tbody>${(concl.list||[]).filter(x=>!t.dono||x.d===t.dono).slice(0,200).map(x=>`<tr><td class="nowrap">${C.fmtDH(x.em)}</td><td><a href="#" data-act="ficha" data-id="${esc(x.neg)}">${esc(x.n||'abrir')}</a></td><td>${esc(x.t)}</td><td>${esc(x.res||'')}</td><td>${esc(x.d||'')}</td></tr>`).join('')||`<tr><td colspan="5" class="muted">${concl.at?'Nenhuma tarefa concluída nos últimos 7 dias.':'Carregando…'}</td></tr>`}</tbody></table>`
      : `<table><thead><tr><th>Vence</th><th>Negócio</th><th>Tarefa</th><th>Etapa</th><th>Quem</th></tr></thead><tbody>${lista.slice(0,300).map(r=>`<tr><td>${due(r.tk)}</td><td><span class="row">${tempDot(r)}<a href="#" data-act="ficha" data-id="${esc(r.id)}">${nomeDe(r)}</a></span></td><td>${esc(r.tk.t)} <span class="muted small">· ${esc(r.tk.tp||'')}</span></td><td>${esc(C.etapa(r.e)?.nome||'')}</td><td>${esc(r.tk.d||'')}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">Nada aqui.</td></tr>'}</tbody></table>${lista.length>300?`<p class="small muted">Mostrando 300 de ${C.fmtN(lista.length)}. Use os filtros.</p>`:''}`}</div>`; }

  /* ---------------- Cadências ---------------- */
  function vCadencias(){ const cs=(S.cfg.cadencias?.cadencias)||[]; const rows=rowsAll();
    return `<div class="top"><div><div class="eyebrow">Sequência de toques por etapa</div><h1>Cadências</h1></div>${S.canAdmin?'<a class="btn" href="#config" data-act="cfgTab" data-id="cad">Editar cadências e modelos</a>':''}</div>
    <div class="banner">Cada toque sem resposta avança um passo. Depois do último passo (ou de ${C.regras().toques} toques), o negócio vai para Perdido com o motivo “Sem resposta”.</div>
    ${cs.map(c=>{ const e=C.etapa(c.etapa); const na=rows.filter(r=>r.e===c.etapa && (!c.tag||r.g===c.tag) && C.cadenciaDe(r)===c);
      return `<div class="panel scroll"><div class="row" style="justify-content:space-between"><h2>${esc(c.nome)}</h2><span class="row"><span class="chip">${esc(C.pipelines().find(p=>p.id===e?.p)?.nome||'')} · ${esc(e?.nome||'etapa removida')}</span><span class="chip tag">${esc(c.tag||'Todas as tags')}</span><span class="chip">${C.fmtN(na.length)} negócios</span></span></div>
        <table style="margin-top:8px"><thead><tr><th>Passo</th><th>Dia</th><th>Canal</th><th>Modelo</th><th class="n">Negócios neste passo</th></tr></thead><tbody>${c.passos.map((p,i)=>{ const m=C.modelo(p.modelo); return `<tr><td>${i+1}º toque</td><td>D+${p.dia}</td><td>${esc(p.canal)}</td><td><b>${esc(m?.nome||'—')}</b>${m?` ${m.aprovado?'<span class="chip good">modelo aprovado</span>':'<span class="chip warn">só na janela de 24 h</span>'}<div class="small muted" style="max-width:60ch">${esc(m.texto)}</div>`:''}</td><td class="n">${C.fmtN(na.filter(r=>(r.tq||0)===i).length)}</td></tr>`; }).join('')}</tbody></table></div>`; }).join('')||'<div class="panel muted">Nenhuma cadência configurada.</div>'}`; }

  /* ---------------- Marketing ---------------- */
  function vMarketing(){ const k=ui.mk; const tags=C.geral().tags||[]; const st=['A fazer','Em andamento','Feito','Pausado'];
    const pub=(b,g)=>rowsAll().filter(r=>{ const e=C.etapa(r.e); return e && (!b||e.balde===b) && (!g||(r.g||'A definir')===g); }).length;
    const l=S.mkt.filter(a=>(!k.balde||a.balde===k.balde)&&(!k.tag||!a.tag||a.tag===k.tag)).sort((a,b)=>(a.ordem||0)-(b.ordem||0));
    return `<div class="top"><div><div class="eyebrow">Ações em lote por balde e segmento</div><h1>Marketing</h1></div><button class="btn pri" data-act="mkNovo">${k.novo?'Cancelar':'Nova ação'}</button></div>
    <div class="row"><select data-ch="mkBalde" aria-label="Balde">${opt('',k.balde,'Todos os baldes')}${C.BALDES.map(b=>opt(b,k.balde)).join('')}</select><select data-ch="mkTag" aria-label="Tag">${opt('',k.tag,'Todas as tags')}${tags.map(t=>opt(t,k.tag)).join('')}</select>
      <span class="chip">Público agora neste filtro: <b>${C.fmtN(pub(k.balde,k.tag))}</b></span>${st.map(s=>`<span class="chip">${s} <b>${l.filter(a=>a.status===s).length}</b></span>`).join('')}</div>
    ${k.novo?`<form class="panel fields" data-form="mkNovo"><label class="f">Balde<select name="balde">${C.BALDES.map(b=>opt(b,k.balde||C.BALDES[0])).join('')}</select></label><label class="f">Tag<select name="tag">${opt('',k.tag,'Todas')}${tags.map(t=>opt(t,k.tag)).join('')}</select></label><label class="f" style="grid-column:1/-1">Título<input name="titulo" required maxlength="140"></label><label class="f" style="grid-column:1/-1">Descrição<textarea name="descricao"></textarea></label><label class="f">Canal<input name="canal"></label><label class="f">Responsável<input name="dono"></label><label class="f">Prazo<input type="date" name="prazo"></label><div style="align-self:end"><button class="btn pri">Salvar</button></div></form>`:''}
    ${C.BALDES.map(b=>{ const la=l.filter(a=>a.balde===b); return la.length?`<div class="panel"><div class="eyebrow">${b}</div>${la.map(a=>`<div class="item"><div style="min-width:0"><b>${esc(a.titulo)}</b><div style="white-space:pre-wrap">${esc(a.descricao||'')}</div><div class="small muted">${[a.tag||'Todas as tags',a.canal,a.dono,a.prazo?'prazo '+a.prazo.split('-').reverse().join('/'):'' ].filter(Boolean).map(esc).join(' · ')} · público agora: ${C.fmtN(pub(a.balde,a.tag||''))}</div>
        <textarea data-mkres="${esc(a.id)}" placeholder="Resultado" style="margin-top:6px;min-height:44px">${esc(a.resultado||'')}</textarea></div><div><select data-mkst="${esc(a.id)}" aria-label="Status">${st.map(s=>opt(s,a.status||'A fazer')).join('')}</select></div></div>`).join('')}</div>`:''; }).join('')||'<div class="panel muted">Nenhuma ação para este filtro.</div>'}`; }

  /* ---------------- Integração Kommo ---------------- */
  function vKommo(){ const sy=S.sync; const on=C.escritaKommo(); const comK=rowsAll().filter(r=>r.k&&r.k.length).length;
    return `<div class="top"><div><div class="eyebrow">thomer.kommo.com</div><h1>Integração Kommo</h1></div></div>
    <div class="grid g2"><div class="panel"><h2>Leitura</h2>
        ${(()=>{ const w=sy&&sy.webhook, ro=sy&&sy.rotina; const lin=(t,x,vazio)=>`<p style="margin:6px 0"><b>${t}:</b> ${x?`${C.fmtDH(x.em)}${x.status?` · ${esc(x.status)}`:''}${x.eventos!=null?` · ${C.fmtN(x.eventos)} eventos, ${C.fmtN(x.novos||0)} novos, ${C.fmtN(x.atualizados||0)} atualizados, ${C.fmtN(x.movidos||0)} mudaram de etapa`:''}${x.info?`<br><span class="small muted">${esc(x.info)}</span>`:''}`:`<span class="muted">${vazio}</span>`}</p>`;
          return lin('Tempo real (webhook do Kommo)', w, 'ainda não recebeu nenhum evento')+lin('Conferência a cada 10 min (com token)', ro, 'ainda não rodou'); })()}
        <p class="small muted">${C.fmtN(comK)} negócios ligados a um lead do Kommo.</p>
        ${(sy&&sy.erros||[]).length?`<div class="small late">${sy.erros.slice(0,10).map(esc).join('<br>')}</div>`:''}
        <p class="small muted" style="margin-top:8px">Leads novos, mudanças de etapa e mensagens chegam pelo webhook. A conferência com token completa nome, telefone e e-mail. Nenhuma chave do Kommo fica nesta página, e o texto das mensagens não é guardado.</p></div>
      <div class="panel"><h2>Escrita no Kommo</h2><p style="margin:6px 0"><span class="chip ${on?'good':'warn'}">${on?'Ligada':'Desligada: modo somente leitura'}</span></p>
        <p class="small muted">Com a escrita ligada, cada ação feita aqui (mudar etapa, criar ou concluir tarefa, gravar campo) entra na fila abaixo e a rotina aplica no Kommo, uma vez só. Nada é apagado no Kommo.</p>
        ${S.canAdmin?`<button class="btn" data-act="kommoEscrita" disabled title="Será liberada na fase 2, depois do teste com um lead escolhido pelo Thomer">${on?'Desligar escrita':'Ligar escrita (fase 2)'}</button>`:''}</div></div>
    <div class="panel scroll"><h2>Fila de atualizações para o Kommo</h2><table style="margin-top:6px"><thead><tr><th>Quando</th><th>Quem</th><th>Lead</th><th>O que mudou</th><th>Status</th><th>Resposta</th></tr></thead><tbody>${S.out.map(o=>`<tr><td class="nowrap">${C.fmtDH(o.em)}</td><td>${esc(o.por||'')}</td><td>${esc(o.lead||'')}</td><td>${esc(o.tipo)} <span class="small muted">${esc(JSON.stringify(o.dados||{}).slice(0,120))}</span></td><td><span class="chip ${o.status==='feito'?'good':o.status==='erro'?'bad':'warn'}">${esc(o.status)}</span></td><td class="small">${esc(o.resp||'')}</td></tr>`).join('')||'<tr><td colspan="6" class="muted">Fila vazia. Com a escrita desligada, nada é enviado ao Kommo.</td></tr>'}</tbody></table></div>`; }

  /* ---------------- Novo negócio ---------------- */
  function novoForm(pre={}){ const el=$('#drawer'); el.hidden=false; el.className='drawer'; ui.ficha=null; const tags=(C.geral().tags||[]).filter(t=>t!=='A definir'); const origens=(C.campo('origem')?.opcoes)||['Instagram','Indicação','WhatsApp','Site'];
    el.innerHTML=`<div role="dialog" aria-label="Novo negócio"><div class="row" style="justify-content:space-between"><h1>Novo negócio</h1><button class="btn sm" data-act="fechaFicha">Fechar</button></div>
      <form class="panel" data-form="novo" style="display:grid;gap:14px"><div class="fields"><label class="f">Nome do contato<input name="n" required maxlength="120" autofocus value="${esc(pre.n||'')}"></label><label class="f">WhatsApp (com DDD)<input name="w" inputmode="numeric" placeholder="11999990000" value="${esc(pre.w||'')}"></label><label class="f">Loja ou empresa<input name="em" maxlength="120"></label><label class="f">Cidade / UF<input name="c" maxlength="80"></label></div>
      <div class="f"><span>Segmento</span><div class="multi">${tags.map(t=>`<label><input type="radio" name="g" value="${esc(t)}">${esc(t)}</label>`).join('')}<label><input type="radio" name="g" value="A definir" checked>Ainda não sei</label></div></div>
      <div class="f"><span>Origem</span><div class="multi">${origens.map((t,i)=>`<label><input type="radio" name="o" value="${esc(t)}" ${i?'':'checked'}>${esc(t)}</label>`).join('')}</div></div>
      <div class="fields"><label class="f">Pipeline e etapa<select name="e">${C.pipelines().map(p=>`<optgroup label="${esc(p.nome)}">${C.etapasDe(p.id).filter(x=>x.tipo==='aberta').map(x=>opt(x.id,'entrada',x.nome)).join('')}</optgroup>`).join('')}</select></label><label class="f">Responsável<select name="r">${selPessoas(S.eu, opt('','', '—'))}</select></label></div>
      <div><button class="btn pri">Criar negócio</button></div></form></div>`; }

  /* ---------------- render ---------------- */
  const VIEWS={inicio:vInicio, fila:vFila, clientes:vClientes, pipelines:vPipelines, tarefas:vTarefas, cadencias:vCadencias, marketing:vMarketing, kommo:vKommo, config:()=>CRM.vConfig()};
  CRM.render = (force) => { if (!S.ready) return; nav(); const v=$('#view'); const ae=document.activeElement;
    if (!force && ae && v.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type!=='checkbox' && ae.type!=='search'){ clearTimeout(CRM.render.t); CRM.render.t=setTimeout(()=>CRM.render(), 1500); return; }
    const vz=estadoVazio(); const fn=VIEWS[S.route]||vInicio; const sc=$('.kan')?.scrollLeft; const keep = ae && ae.id && v.contains(ae) ? [ae.id, ae.selectionStart] : null;
    v.innerHTML = vz || fn();
    if (sc) { const k=$('.kan'); if (k) k.scrollLeft=sc; } if (keep){ const n=document.getElementById(keep[0]); if (n){ n.focus(); try{ n.setSelectionRange(keep[1],keep[1]); }catch(e){} } } };
  CRM.abrirFicha = abrirFicha; CRM.desenhaFicha = desenhaFicha; CRM.VIEWS = VIEWS;

  /* ---------------- eventos ---------------- */
  document.addEventListener('click', async ev => { const pv=ev.target.closest('[data-pv]');
    if (pv && ui.ficha){ const box=pv.closest('[data-pill]'); const c=C.campo(box.dataset.pill); if (!c) return; const cur=C.valorCampo(S.rows.get(ui.ficha.id),c); const v=String(cur??'')===pv.dataset.pv?'':pv.dataset.pv; await C.salvarCampo(ui.ficha.id,c,v); if (ui.ficha) desenhaFicha(); return; }
    const a=ev.target.closest('[data-act]'); if (!a){ if (ev.target.classList.contains('drawer')){ ui.ficha=null; $('#drawer').hidden=true; } return; }
    const act=a.dataset.act, id=a.dataset.id; if (a.tagName==='A' && a.getAttribute('href')==='#') ev.preventDefault();
    if (act==='ficha'){ ev.preventDefault(); abrirFicha(id); }
    else if (act==='fechaFicha'){ ui.ficha=null; $('#drawer').hidden=true; CRM.render(true); }
    else if (act==='novo') novoForm({n:a.dataset.n, w:a.dataset.w});
    else if (act==='kanP'){ ui.kan.p=id; CRM.render(true); }
    else if (act==='kanMais'){ ui.kan.lim[id]=(ui.kan.lim[id]||30)+60; CRM.render(true); }
    else if (act==='filaMais'){ ui.fila.lim+=60; CRM.render(true); }
    else if (act==='filaAbrir'){ ui.fila.open = ui.fila.open===id ? null : id; CRM.render(true); if (ui.fila.open && ui.fila.msg[id]===undefined){ const t=await sugestao(S.rows.get(id)); ui.fila.msg[id]=t; const ta=document.getElementById('msg-'+id); if (ta){ ta.value=t; ta.placeholder='Sem sugestão para esta etapa. Escreva a mensagem.'; } } }
    else if (act==='copiar'){ const ta=document.getElementById('msg-'+id); try { await navigator.clipboard.writeText(ta.value); C.toast('Mensagem copiada'); } catch(e){ ta.focus(); ta.select(); C.toast('Selecionei o texto: copie com Ctrl+C'); } }
    else if (act==='tarTab'){ ui.tar.tab=id; CRM.render(true); }
    else if (act==='filaTab'){ ui.fila.tab=id; ui.fila.open=null; ui.fila.lim=40; CRM.render(true); }
    else if (act==='cliSt'){ ui.cli.st=id||''; ui.cli.lim=100; CRM.render(true); }
    else if (act==='cliMais'){ ui.cli.lim+=200; CRM.render(true); }
    else if (act==='resRapida'){ const i=a.closest('form')?.querySelector('input[name=res]'); if (i){ i.value=a.dataset.v; i.focus(); } }
    else if (act==='tkRapida'){ const h=Number(a.dataset.h)||24; await C.criarTarefa(id,{t:'Falar com o cliente', tp:'WhatsApp', v:C.now()+h*3600}); C.toast('Próxima ação marcada'); if (ui.ficha && ui.ficha.id===id){ ui.ficha.neg=await C.getNeg(id); desenhaFicha(); } CRM.render(true); }
    else if (act==='fichaTab'){ const f=ui.ficha; f.tab=id; desenhaFicha(); if (id==='conversa' && f.msgs===null) carregaMsgs(f); if (id==='pedidos' && CRM.sncfCarrega) CRM.sncfCarrega(f); }
    else if (act==='fichaPara'){ const f=ui.ficha; f.mov = f.mov===id ? '' : id; desenhaFicha(); }
    else if (act==='fichaCancelaMov'){ ui.ficha.mov=''; desenhaFicha(); }
    else if (act==='fichaAvancar'){ const f=ui.ficha; const ok=await C.mover(f.id, id, {}); if (ok){ f.mov=''; f.neg=await C.getNeg(f.id); desenhaFicha(); C.toast('Avançou para '+(C.etapa(id)?.nome||'')); CRM.render(true); } }
    else if (act==='verSem'){ ui.kan.p=id; ui.kan.sem=true; location.hash='pipelines'; }
    else if (act==='cfgTab'){ ui.cfg.tab=id; if (S.route==='config') CRM.render(true); }
    else if (act==='mkNovo'){ ui.mk.novo=!ui.mk.novo; CRM.render(true); }
    else if (act==='fichaNova'){ ui.ficha.nova=!ui.ficha.nova; desenhaFicha(); }
    else if (act==='fichaConc'){ ui.ficha.conc = ui.ficha.conc===id ? null : id; desenhaFicha(); }
    else if (act==='fichaMover'){ const f=ui.ficha; const pa=C.etapa(f.mov); const motivo=$('#motivo')?.value||''; if (pa.tipo==='perdido' && !motivo){ C.toast('Escolha o motivo da perda.'); return; }
      const ok=await C.mover(f.id, f.mov, {motivo:motivo||undefined}); if (ok){ f.mov=''; f.neg=await C.getNeg(f.id); desenhaFicha(); C.toast('Etapa atualizada'); CRM.render(true); } }
    else if (CRM.cfgClick) CRM.cfgClick(act, a, ev);
  });
  document.addEventListener('change', async ev => { const t=ev.target; const ch=t.dataset.ch; const f=ui.ficha;
    if (t.id==='eu'){ S.eu=t.value; C.ls.set('fetely-eu', S.eu); ui.fila.quem=null; CRM.render(true); return; }
    if (ch){ const v=t.type==='checkbox'?t.checked:t.value; const map={filaQuem:['fila','quem'],kanTag:['kan','tag'],kanResp:['kan','resp'],kanTemp:['kan','temp'],kanSem:['kan','sem'],tarDono:['tar','dono'],tarP:['tar','p'],tarTp:['tar','tp'],mkBalde:['mk','balde'],mkTag:['mk','tag'],cliSeg:['cli','seg'],cliP:['cli','p'],cliResp:['cli','resp'],cliOrd:['cli','ord']};
      if (ch==='fichaMov'){ f.mov=v; desenhaFicha(); return; } if (ch==='kanOrd'){ ui.kan.ord=v; C.ls.set('fetely-kan-ord', v); CRM.render(true); return; } if (map[ch]){ ui[map[ch][0]][map[ch][1]]=v; CRM.render(true); return; } }
    if (f && t.dataset.core){ let v=t.value.trim(); if (t.dataset.core==='w') v=v.replace(/\D/g,''); await C.saveRow(f.id,{[t.dataset.core]:v}); return; }
    if (f && t.dataset.campo){ const c=C.campo(t.dataset.campo); let v=t.value; if (c.tipo==='number') v=v===''?'':Number(v); await C.salvarCampo(f.id,c,v); desenhaFicha(); return; }
    if (f && t.closest('[data-multi]')){ const box=t.closest('[data-multi]'); const c=C.campo(box.dataset.multi); const v=[...box.querySelectorAll('input:checked')].map(i=>i.value); await C.salvarCampo(f.id,c,v); desenhaFicha(); return; }
    if (f && t.dataset.passo!==undefined && f.neg){ const r=S.rows.get(f.id); const i=Number(t.dataset.passo); const cur=new Set((f.neg.passos||{})[r.e]||[]); t.checked?cur.add(i):cur.delete(i); f.neg.passos=Object.assign({}, f.neg.passos, {[r.e]:[...cur]}); await C.saveNeg(f.id,f.neg); return; }
    if (f && t.id==='notas' && f.neg){ f.neg.notas=t.value; await C.saveNeg(f.id,f.neg); C.toast('Notas salvas'); return; }
    if (t.dataset.mkst){ try{ await S.db.doc('mkt/'+t.dataset.mkst).update({status:t.value}); }catch(e){ C.falha(e); } return; }
    if (t.dataset.mkres){ try{ await S.db.doc('mkt/'+t.dataset.mkres).update({resultado:t.value}); C.toast('Resultado salvo'); }catch(e){ C.falha(e); } return; }
    if (CRM.cfgChange) CRM.cfgChange(t, ev);
  });
  document.addEventListener('input', ev => { const t=ev.target; const k=t.dataset.in; if (!k) return;
    if (k==='busca'){ ui.busca=t.value; clearTimeout(ui.bt); ui.bt=setTimeout(()=>CRM.render(true),250); }
    else if (k==='cliQ'){ ui.cli.q=t.value; ui.cli.lim=100; clearTimeout(ui.bt); ui.bt=setTimeout(()=>CRM.render(true),250); }
    else if (k==='kanQ'){ ui.kan.q=t.value; clearTimeout(ui.bt); ui.bt=setTimeout(()=>CRM.render(true),250); }
    else if (k==='filaMsg'){ ui.fila.msg[t.dataset.id]=t.value; } });
  document.addEventListener('submit', async ev => { const fm=ev.target; const k=fm.dataset.form; if (!k) return; ev.preventDefault(); const d=Object.fromEntries(new FormData(fm).entries()); if (ev.submitter && ev.submitter.name) d[ev.submitter.name]=ev.submitter.value;
    if (k==='concluir'){ const res=(d.res||'').trim(); if (!res){ C.toast('Escreva o que aconteceu.'); return; } await C.concluirTarefa(fm.dataset.id, fm.dataset.tid, res, d.desf||'feito'); C.toast('Tarefa concluída');
      if (ui.ficha && ui.ficha.id===fm.dataset.id){ ui.ficha.conc=null; ui.ficha.neg=await C.getNeg(fm.dataset.id); desenhaFicha(); } ui.fila.open=null; CRM.render(true);
      const r=S.rows.get(fm.dataset.id); if (r && C.semTarefa(r)){ C.toast('Este negócio ficou sem tarefa: crie a próxima.'); if (!ui.ficha){ await abrirFicha(r.id); ui.ficha.nova=true; desenhaFicha(); } } }
    else if (k==='novaTarefa'){ const v=Math.floor(new Date(d.v+'T10:00:00').getTime()/1000); await C.criarTarefa(ui.ficha.id,{t:d.t.trim(),tp:d.tp,d:d.d,v}); ui.ficha.nova=false; ui.ficha.neg=await C.getNeg(ui.ficha.id); desenhaFicha(); }
    else if (k==='novo'){ if (!C.etapa(d.e)) return; const id=await C.novoNegocio(d); C.toast('Negócio criado'); abrirFicha(id); }
    else if (k==='mkNovo'){ const id=C.uid(); try { await S.db.doc('mkt/'+id).set({balde:d.balde, tag:d.tag||null, titulo:d.titulo.trim(), descricao:d.descricao||'', canal:d.canal||'', dono:d.dono||'', prazo:d.prazo||'', status:'A fazer', resultado:'', ordem:Date.now()}); ui.mk.novo=false; C.toast('Ação criada'); } catch(e){ C.falha(e); } }
    else if (CRM.cfgSubmit) CRM.cfgSubmit(k, fm, d);
  });
  /* arrastar cartões */
  let drag=null;
  document.addEventListener('dragstart', ev => { const c=ev.target.closest('.card'); if (c){ drag=c.dataset.id; ev.dataTransfer.effectAllowed='move'; try{ ev.dataTransfer.setData('text/plain',drag); }catch(e){} } });
  document.addEventListener('dragover', ev => { const col=ev.target.closest('[data-drop]'); if (col && drag){ ev.preventDefault(); col.classList.add('over'); } });
  document.addEventListener('dragleave', ev => { const col=ev.target.closest('[data-drop]'); if (col) col.classList.remove('over'); });
  document.addEventListener('drop', async ev => { const col=ev.target.closest('[data-drop]'); if (!col || !drag) return; ev.preventDefault(); col.classList.remove('over'); const id=drag; drag=null; const r=S.rows.get(id); const para=col.dataset.drop; if (!r || r.e===para) return;
    const pa=C.etapa(para); const chk=C.podeMover(r,para);
    if (pa.tipo==='perdido' || !chk.ok){ await abrirFicha(id); ui.ficha.mov=para; desenhaFicha(); if (!chk.ok) C.toast(chk.msg); return; }
    if (await C.mover(id, para)) C.toast('Movido para '+pa.nome); });
  document.addEventListener('keydown', ev => { if (ev.key==='Escape' && !$('#drawer').hidden){ ui.ficha=null; $('#drawer').hidden=true; } });
})();
