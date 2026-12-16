/* Fetély CRM — Configurações (pipelines, playbook, campos, cadências, regras, responsáveis, mapeamento Kommo). */
(() => {
  const C = CRM, S = C.S, esc = C.esc, ui = S.ui;
  const TABS = [['etapas','Pipelines e etapas','pipelines'],['playbook','Playbook por etapa','pipelines'],['campos','Campos da ficha','campos'],['cad','Cadências e modelos','cadencias'],['geral','Motivos, tags e regras','geral'],['resp','Responsáveis','geral'],['mapa','Mapeamento Kommo','kommo']];
  const clone = o => JSON.parse(JSON.stringify(o ?? {}));
  const D = () => ui.cfg.draft || (ui.cfg.draft = {});
  const doc = k => { const d=D(); if (!d[k]) d[k]=clone(S.cfg[k]); return d[k]; };
  const dirty = () => ui.cfg.dirty || (ui.cfg.dirty = {});
  const get = path => path.split('.').reduce((o,k)=>o==null?o:o[k], D());
  function set(path, v){ const ks=path.split('.'); let o=D(); for (let i=0;i<ks.length-1;i++){ if (o[ks[i]]==null) o[ks[i]] = /^\d+$/.test(ks[i+1]) ? [] : {}; o=o[ks[i]]; } o[ks.at(-1)]=v; dirty()[ks[0]]=true; }
  const opt = (v, sel, label) => `<option value="${esc(v)}"${String(v)===String(sel??'')?' selected':''}>${esc(label??v)}</option>`;
  const inp = (path, attrs='') => `<input type="text" data-cfg="${path}" value="${esc(get(path)??'')}" ${attrs}>`;
  const num = (path, attrs='') => `<input type="number" data-cfg="${path}" data-t="num" value="${esc(get(path)??'')}" style="width:90px" ${attrs}>`;
  const chk = (path, label) => `<label class="row"><input type="checkbox" data-cfg="${path}" data-t="bool" ${get(path)?'checked':''}> ${esc(label)}</label>`;
  const sel = (path, options, attrs='') => `<select data-cfg="${path}" ${attrs}>${options.map(o=>Array.isArray(o)?opt(o[0],get(path),o[1]):opt(o,get(path))).join('')}</select>`;
  const lines = (path, attrs='') => `<textarea data-cfg="${path}" data-t="lines" ${attrs}>${esc((get(path)||[]).join('\n'))}</textarea>`;
  const F = (label, html) => `<label class="f">${esc(label)}${html}</label>`;
  const etOpts = (vazio) => [['',vazio], ...C.pipelines().flatMap(p => doc('pipelines').etapas.filter(e=>e.p===p.id).map(e=>[e.id, p.nome+' · '+e.nome]))];
  const slug = s => (s||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,30) || 'x';
  const idNovo = (base, usados) => { let id=slug(base), i=2; while (usados.includes(id)) id=slug(base)+'_'+(i++); return id; };

  function tEtapas(){ const P=doc('pipelines'); if (!P.pipelines.find(p=>p.id===ui.cfg.p)) ui.cfg.p=P.pipelines[0]?.id; const pi=P.pipelines.findIndex(p=>p.id===ui.cfg.p);
    const cnt={}; for (const r of S.rows.values()) cnt[r.e]=(cnt[r.e]||0)+1;
    return `<div class="tabs">${P.pipelines.map(p=>`<button class="${p.id===ui.cfg.p?'on':''}" data-act="cfgP" data-id="${esc(p.id)}">${esc(p.nome)}</button>`).join('')}<button data-act="cfgAddP">+ Pipeline</button></div>
    <div class="panel"><div class="fields">${F('Nome do pipeline', inp(`pipelines.pipelines.${pi}.nome`))}${F('Para quem / descrição', inp(`pipelines.pipelines.${pi}.desc`))}</div></div>
    <div class="panel scroll"><table style="min-width:760px"><thead><tr><th>Ordem</th><th>Etapa</th><th>Balde</th><th>Tipo</th><th>Ao entrar, vai sozinho para</th><th>Em lote</th><th class="n">Negócios</th><th></th></tr></thead><tbody>
      ${P.etapas.map((e,i)=>e.p!==ui.cfg.p?'':`<tr><td class="nowrap"><button class="btn sm" data-act="cfgUp" data-id="${i}" aria-label="Subir">↑</button> <button class="btn sm" data-act="cfgDown" data-id="${i}" aria-label="Descer">↓</button></td><td>${inp(`pipelines.etapas.${i}.nome`)}</td><td>${sel(`pipelines.etapas.${i}.balde`, C.BALDES)}</td><td>${sel(`pipelines.etapas.${i}.tipo`, [['aberta','Aberta'],['ganho','Ganho'],['perdido','Perdido']])}</td><td>${sel(`pipelines.etapas.${i}.destino`, etOpts('— fica nesta etapa'))}</td><td><input type="checkbox" data-cfg="pipelines.etapas.${i}.lote" data-t="bool" ${e.lote?'checked':''} aria-label="Em lote"></td><td class="n">${C.fmtN(cnt[e.id]||0)}</td><td>${cnt[e.id]?'':`<button class="btn sm" data-act="cfgDelE" data-id="${i}">Remover</button>`}</td></tr>`).join('')}</tbody></table>
      <div class="row" style="margin-top:10px"><button class="btn" data-act="cfgAddE">+ Etapa</button><span class="small muted">“Em lote”: etapa trabalhada por ações de marketing, sem tarefa individual. Só dá para remover etapa sem negócios.</span></div></div>`; }

  function tPlaybook(){ const P=doc('pipelines'); if (!P.etapas.find(e=>e.id===ui.cfg.e)) ui.cfg.e=P.etapas[0]?.id; const i=P.etapas.findIndex(e=>e.id===ui.cfg.e); const e=P.etapas[i]; const cs=doc('campos').campos||[]; const papeis=Object.keys(doc('geral').papeis||{});
    if (!e.tarefa) e.tarefa={titulo:'',tipo:'WhatsApp',horas:24,dono:'@resp'};
    const boxes=(key)=>`<div class="multi">${cs.map(c=>`<label><input type="checkbox" data-cfgset="pipelines.etapas.${i}.${key}" value="${esc(c.id)}" ${(e[key]||[]).includes(c.id)?'checked':''}>${esc(c.nome)}</label>`).join('')}</div>`;
    return `<div class="panel">${F('Etapa', `<select data-ch2="cfgE">${etOpts('').slice(1).map(o=>opt(o[0],ui.cfg.e,o[1])).join('')}</select>`)}</div>
    <div class="panel" style="display:grid;gap:12px"><div class="fields">${F('Objetivo da etapa', inp(`pipelines.etapas.${i}.objetivo`))}${F('Avança quando (critério de saída)', inp(`pipelines.etapas.${i}.saida`))}</div>
      ${F('Atividades (uma por linha; viram passos para marcar na ficha)', lines(`pipelines.etapas.${i}.atividades`,'style="min-height:110px"'))}
      <div><div class="eyebrow">Tarefa criada automaticamente ao entrar</div><div class="fields" style="margin-top:6px">${F('Título (vazio = sem tarefa)', inp(`pipelines.etapas.${i}.tarefa.titulo`))}${F('Tipo', sel(`pipelines.etapas.${i}.tarefa.tipo`, ['WhatsApp','Ligação','E-mail','Follow-up','Interno']))}${F('Prazo em horas', num(`pipelines.etapas.${i}.tarefa.horas`))}${F('Quem faz', sel(`pipelines.etapas.${i}.tarefa.dono`, [['@resp','Responsável do negócio'], ...papeis]))}</div></div>
      <div><div class="eyebrow">Porta de passagem: campos obrigatórios para sair desta etapa</div><div style="margin-top:6px">${boxes('obrig')}</div></div>
      <div><div class="eyebrow">Campos obrigatórios para entrar nesta etapa (ex.: pedido no Ganho)</div><div style="margin-top:6px">${boxes('obrigEntrar')}</div></div>
      <div><div class="eyebrow">Campos opcionais mostrados nesta etapa</div><div style="margin-top:6px">${boxes('opc')}</div></div></div>`; }

  function tCampos(){ const cs=doc('campos').campos; return `<div class="panel">${cs.map((c,i)=>`<div class="cfgrow">${F('Nome', inp(`campos.campos.${i}.nome`))}${F('Tipo', sel(`campos.campos.${i}.tipo`, [['text','Texto'],['select','Lista (uma opção)'],['multi','Lista (várias)'],['number','Número'],['date','Data'],['bool','Sim / Não']]))}<label class="f" style="grid-column:span 2">Opções (separadas por ;)<input type="text" data-cfg="campos.campos.${i}.opcoes" data-t="csv" value="${esc((c.opcoes||[]).join('; '))}"></label><div>${c.core?'<span class="chip">campo do sistema</span>':`<button class="btn sm" data-act="cfgDelC" data-id="${i}">Remover</button>`}</div></div>`).join('')}
      <div style="padding-top:10px"><button class="btn" data-act="cfgAddC">+ Campo</button> <span class="small muted">Quais campos são obrigatórios em cada etapa se define em “Playbook por etapa”.</span></div></div>`; }

  function tCad(){ const K=doc('cadencias'); const ms=K.modelos||[]; const tags=C.geral().tags||[];
    return `<h2>Cadências</h2>${(K.cadencias||[]).map((c,i)=>`<div class="panel"><div class="fields">${F('Nome', inp(`cadencias.cadencias.${i}.nome`))}${F('Etapa', sel(`cadencias.cadencias.${i}.etapa`, etOpts('—')))}${F('Tag', sel(`cadencias.cadencias.${i}.tag`, [['','Todas as tags'], ...tags]))}<div style="align-self:end"><button class="btn sm" data-act="cfgDelCad" data-id="${i}">Remover cadência</button></div></div>
      ${(c.passos||[]).map((p,j)=>`<div class="cfgrow">${F(`${j+1}º toque: dia (D+)`, num(`cadencias.cadencias.${i}.passos.${j}.dia`))}${F('Canal', sel(`cadencias.cadencias.${i}.passos.${j}.canal`, ['WhatsApp','Ligação','E-mail']))}${F('Modelo de mensagem', sel(`cadencias.cadencias.${i}.passos.${j}.modelo`, [['','—'], ...ms.map(m=>[m.id,m.nome])]))}<div><button class="btn sm" data-act="cfgDelPasso" data-id="${i}.${j}">Remover</button></div></div>`).join('')}
      <div style="padding-top:8px"><button class="btn sm" data-act="cfgAddPasso" data-id="${i}">+ Toque</button></div></div>`).join('')}<div><button class="btn" data-act="cfgAddCad">+ Cadência</button></div>
    <h2 style="margin-top:8px">Modelos de mensagem</h2><p class="small muted" style="margin:0">Use {nome}, {cidade} e {empresa}. Marque “aprovado na Meta” só nos modelos que podem ser enviados com a janela de 24 h fechada.</p>
    ${ms.map((m,i)=>`<div class="panel"><div class="fields">${F('Nome', inp(`cadencias.modelos.${i}.nome`))}<div style="align-self:end">${chk(`cadencias.modelos.${i}.aprovado`,'Aprovado na Meta')}</div><div style="align-self:end"><button class="btn sm" data-act="cfgDelM" data-id="${i}">Remover</button></div></div><label class="f" style="margin-top:8px">Texto<textarea data-cfg="cadencias.modelos.${i}.texto">${esc(m.texto||'')}</textarea></label></div>`).join('')}<div><button class="btn" data-act="cfgAddM">+ Modelo</button></div>`; }

  function tGeral(){ doc('geral'); const g=D().geral; g.regras=Object.assign({toques:3,quente:7,morno:30,frio:90,domingo:true,autoVarejo:true}, g.regras||{});
    return `<div class="grid g2"><div class="panel">${F('Motivos de perda (um por linha)', lines('geral.motivos','style="min-height:200px"'))}</div><div class="panel">${F('Tags de segmento (uma por linha)', lines('geral.tags','style="min-height:200px"'))}<p class="small muted">Renomear uma tag não altera os negócios que já a usam.</p></div></div>
    <div class="panel"><h3>Regras</h3><div class="fields" style="margin-top:8px">${F('Toques sem resposta até Perdido', num('geral.regras.toques'))}${F('Quente até (dias)', num('geral.regras.quente'))}${F('Morno até (dias)', num('geral.regras.morno'))}${F('Frio até (dias)', num('geral.regras.frio'))}</div>
      <div style="display:grid;gap:6px;margin-top:10px"><span class="small muted">Sábado nunca recebe prazo: a tarefa passa para o próximo dia de trabalho.</span>${chk('geral.regras.domingo','Domingo também não é dia de trabalho')}${chk('geral.regras.autoVarejo','Mover para o Varejo quando a tag virar Consumidor final ou Revenda sem CNPJ')}</div></div>`; }

  function tResp(){ doc('geral'); const g=D().geral; g.responsaveis=g.responsaveis||[]; g.papeis=g.papeis||{}; g.distribuicao=g.distribuicao||{modo:'manual',entre:[]}; const nomes=g.responsaveis.map(r=>r.nome);
    return `<div class="panel"><h3>Pessoas</h3>${g.responsaveis.map((r,i)=>`<div class="cfgrow">${F('Nome', inp(`geral.responsaveis.${i}.nome`))}<div style="align-self:end">${chk(`geral.responsaveis.${i}.ativo`,'Ativa')}</div><div style="align-self:end"><button class="btn sm" data-act="cfgDelR" data-id="${i}">Remover</button></div></div>`).join('')}<div style="padding-top:8px"><button class="btn" data-act="cfgAddR">+ Pessoa</button></div></div>
    <div class="panel"><h3>Papéis</h3><p class="small muted" style="margin:2px 0 8px">As tarefas automáticas são criadas para o papel; aqui você diz quem responde por ele. Sem pessoa, a tarefa fica no nome do papel.</p><div class="fields">${Object.keys(g.papeis).map(p=>F(p, sel(`geral.papeis.${p}`, [['','— ninguém definido'], ...nomes]))).join('')}</div>
      <form data-form="cfgPapel" class="row" style="margin-top:10px"><input name="papel" placeholder="Novo papel" required maxlength="40"><button class="btn">+ Papel</button></form></div>
    <div class="panel"><h3>Distribuição de leads novos</h3><div class="fields" style="margin-top:6px">${F('Como distribuir', sel('geral.distribuicao.modo', [['manual','Manual: ficam com Pré-vendas até alguém assumir'],['rodizio','Rodízio entre as pessoas abaixo']]))}<label class="f">Pessoas no rodízio (separadas por ;)<input type="text" data-cfg="geral.distribuicao.entre" data-t="csv" value="${esc((g.distribuicao.entre||[]).join('; '))}"></label></div><p class="small muted">A rotina de sincronização usa esta regra ao criar negócios novos vindos do Kommo.</p></div>`; }

  function tMapa(){ const K=doc('kommo'); const nomes=C.pessoas();
    return `<div class="panel scroll"><h3>Etapas do Kommo → etapas do CRM</h3><table style="margin-top:6px;min-width:560px"><thead><tr><th>Pipeline no Kommo</th><th>Etapa no Kommo</th><th>Entra no CRM em</th></tr></thead><tbody>${(K.mapa||[]).map((m,i)=>`<tr><td>${esc(m.kp)}</td><td>${esc(m.ke)}</td><td>${sel(`kommo.mapa.${i}.e`, etOpts('— não importar'))}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel scroll"><h3>Usuários do Kommo → responsáveis</h3><table style="margin-top:6px"><thead><tr><th>No Kommo</th><th>No CRM</th></tr></thead><tbody>${(K.usuarios||[]).map((u,i)=>`<tr><td>${esc(u.nome)}</td><td>${sel(`kommo.usuarios.${i}.resp`, [['','— sem responsável'], ...nomes])}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel"><h3>Campos e tags</h3><p class="small muted">Na fase 2, a tag de segmento vira tag no lead do Kommo e os campos da ficha vão para uma nota no lead. Criar campos personalizados no Kommo faz parte da fase 3 e só acontece com aprovação.</p></div>`; }

  CRM.vConfig = () => { const t=ui.cfg.tab; const key=TABS.find(x=>x[0]===t)[2]; const body={etapas:tEtapas,playbook:tPlaybook,campos:tCampos,cad:tCad,geral:tGeral,resp:tResp,mapa:tMapa}[t]();
    const suj=Object.keys(dirty()).filter(k=>dirty()[k]);
    return `<div class="top"><div><div class="eyebrow">Ajuste sem programar</div><h1>Configurações</h1></div><div class="row">${suj.length?'<span class="chip warn">alterações não salvas</span>':''}<button class="btn" data-act="cfgDesfaz" ${suj.length?'':'disabled'}>Desfazer</button><button class="btn pri" data-act="cfgSalvar" ${suj.length&&S.canAdmin?'':'disabled'}>Salvar</button></div></div>
    ${S.canAdmin?'':'<div class="banner">Só o dono e os editores deste CRM podem salvar configurações. Você pode ver tudo.</div>'}
    <div class="tabs">${TABS.map(x=>`<button class="${x[0]===t?'on':''}" data-act="cfgTab" data-id="${x[0]}">${x[1]}</button>`).join('')}</div>${body}`; };

  CRM.cfgChange = (t) => { const p=t.dataset.cfg; if (t.dataset.ch2==='cfgE'){ ui.cfg.e=t.value; CRM.render(true); return; }
    if (t.dataset.cfgset){ const path=t.dataset.cfgset; const cur=new Set(get(path)||[]); t.checked?cur.add(t.value):cur.delete(t.value); set(path,[...cur]); marca(); return; }
    if (!p) return; let v=t.value; const k=t.dataset.t;
    if (k==='num') v = v==='' ? null : Number(v); else if (k==='bool') v=t.checked; else if (k==='lines') v=v.split('\n').map(s=>s.trim()).filter(Boolean); else if (k==='csv') v=v.split(';').map(s=>s.trim()).filter(Boolean);
    set(p,v); if (t.tagName==='SELECT' || k==='bool') CRM.render(true); else marca(); };
  function marca(){ const b=document.querySelector('[data-act="cfgSalvar"]'); if (b && S.canAdmin) b.disabled=false; const u=document.querySelector('[data-act="cfgDesfaz"]'); if (u) u.disabled=false; }
  CRM.cfgClick = async (act, a) => { const id=a.dataset.id; const P=()=>doc('pipelines'); let redo=true;
    if (act==='cfgP') ui.cfg.p=id;
    else if (act==='cfgAddP'){ const p=P(); const nid=idNovo('pipeline', p.pipelines.map(x=>x.id)); p.pipelines.push({id:nid,nome:'Novo pipeline',desc:''}); p.etapas.push({id:idNovo(nid+'_entrada',p.etapas.map(x=>x.id)),p:nid,nome:'Entrada',balde:C.BALDES[0],tipo:'aberta',destino:'',atividades:[],obrig:[],obrigEntrar:[]}); ui.cfg.p=nid; dirty().pipelines=true; }
    else if (act==='cfgAddE'){ const p=P(); const last=p.etapas.map(e=>e.p).lastIndexOf(ui.cfg.p); p.etapas.splice(last+1,0,{id:idNovo(ui.cfg.p+'_etapa',p.etapas.map(x=>x.id)),p:ui.cfg.p,nome:'Nova etapa',balde:C.BALDES[0],tipo:'aberta',destino:'',atividades:[],obrig:[],obrigEntrar:[]}); dirty().pipelines=true; }
    else if (act==='cfgDelE'){ P().etapas.splice(Number(id),1); dirty().pipelines=true; }
    else if (act==='cfgUp'||act==='cfgDown'){ const es=P().etapas; const i=Number(id); let j=i; do { j+= act==='cfgUp'?-1:1; } while (es[j] && es[j].p!==es[i].p); if (es[j]){ [es[i],es[j]]=[es[j],es[i]]; dirty().pipelines=true; } }
    else if (act==='cfgAddC'){ const c=doc('campos'); c.campos.push({id:idNovo('campo',c.campos.map(x=>x.id)),nome:'Novo campo',tipo:'text',opcoes:[]}); dirty().campos=true; }
    else if (act==='cfgDelC'){ doc('campos').campos.splice(Number(id),1); dirty().campos=true; }
    else if (act==='cfgAddCad'){ const k=doc('cadencias'); (k.cadencias=k.cadencias||[]).push({id:C.uid(),nome:'Nova cadência',etapa:'',tag:'',passos:[{dia:2,canal:'WhatsApp',modelo:''}]}); dirty().cadencias=true; }
    else if (act==='cfgDelCad'){ doc('cadencias').cadencias.splice(Number(id),1); dirty().cadencias=true; }
    else if (act==='cfgAddPasso'){ const c=doc('cadencias').cadencias[Number(id)]; const u=c.passos.at(-1); c.passos.push({dia:(u?u.dia:0)+3,canal:'WhatsApp',modelo:''}); dirty().cadencias=true; }
    else if (act==='cfgDelPasso'){ const [i,j]=id.split('.').map(Number); doc('cadencias').cadencias[i].passos.splice(j,1); dirty().cadencias=true; }
    else if (act==='cfgAddM'){ const k=doc('cadencias'); (k.modelos=k.modelos||[]).push({id:C.uid(),nome:'Novo modelo',texto:'Oi {nome}! ',aprovado:false}); dirty().cadencias=true; }
    else if (act==='cfgDelM'){ doc('cadencias').modelos.splice(Number(id),1); dirty().cadencias=true; }
    else if (act==='cfgAddR'){ doc('geral').responsaveis.push({nome:'',ativo:true}); dirty().geral=true; }
    else if (act==='cfgDelR'){ doc('geral').responsaveis.splice(Number(id),1); dirty().geral=true; }
    else if (act==='cfgDesfaz'){ ui.cfg.draft={}; ui.cfg.dirty={}; }
    else if (act==='cfgSalvar'){ const ks=Object.keys(dirty()).filter(k=>dirty()[k]); try { for (const k of ks){ const d=D()[k]; if (k==='pipelines'){ const ids=new Set(d.etapas.map(e=>e.id)); for (const e of d.etapas){ if (e.destino && !ids.has(e.destino)) e.destino=''; if (e.tarefa && !e.tarefa.titulo) e.tarefa=null; } }
          if (k==='geral') d.responsaveis=d.responsaveis.filter(r=>r.nome&&r.nome.trim());
          await S.db.doc('cfg/'+k).set(d); }
        ui.cfg.draft={}; ui.cfg.dirty={}; C.toast('Configurações salvas'); } catch(e){ C.falha(e); } }
    else redo=false;
    if (redo) CRM.render(true); };
  CRM.cfgSubmit = (k, fm, d) => { if (k==='cfgPapel'){ doc('geral'); const g=D().geral; g.papeis=g.papeis||{}; const nome=d.papel.trim().replace(/[.]/g,''); if (nome && !(nome in g.papeis)){ g.papeis[nome]=''; dirty().geral=true; } CRM.render(true); } };
})();
