/* Fetély CRM — Conversas (WhatsApp pela API oficial da Meta, em paralelo ao Kommo).
   Lê crm_wa_msgs. Por enquanto só leitura: o envio entra depois que a ligação com a Meta for validada. */
(() => {
  const C = CRM, S = C.S, esc = C.esc;
  const st = { carregado: false, erro: '', msgs: new Map(), porFone: new Map(), sel: null, q: '', filtro: 'todas', fio: [], fioDe: null, fundo: true };
  const sb = () => window.__fetelySupabase;
  const u8 = f => String(f || '').replace(/\D/g, '').slice(-8);
  const TIPO = { image: 'Imagem', audio: 'Áudio', video: 'Vídeo', document: 'Documento', sticker: 'Figurinha', location: 'Localização', contacts: 'Contato', reaction: 'Reação', interactive: 'Resposta', button: 'Resposta', unsupported: 'Mensagem não suportada' };
  const seg = m => Math.floor(new Date(m.ts).getTime() / 1000);
  const hora = t => new Date(t * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = t => { const d = new Date(t * 1000), h = new Date(); const y = new Date(Date.now() - 864e5);
    return d.toDateString() === h.toDateString() ? 'Hoje' : d.toDateString() === y.toDateString() ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }); };
  const quando = t => { const d = new Date(t * 1000); return d.toDateString() === new Date().toDateString() ? hora(t) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };
  const fmtFone = f => { const d = String(f || ''); const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : '+' + d; };
  const texto = m => m.texto || (TIPO[m.tipo] ? `[${TIPO[m.tipo]}]` : '[Mensagem]');

  /* negócio pelo telefone (últimos 8 dígitos); prefere o aberto e mais recente */
  let idxFone = null, idxN = -1;
  function negocioDe(fone) {
    if (!idxFone || idxN !== S.rows.size) { idxFone = new Map(); idxN = S.rows.size;
      for (const r of S.rows.values()) { if (r.z || !r.w) continue; const k = u8(r.w); if (k.length < 8) continue; const a = idxFone.get(k);
        if (!a || (C.aberto(r) && !C.aberto(a)) || (C.aberto(r) === C.aberto(a) && (r.a || 0) > (a.a || 0))) idxFone.set(k, r); } }
    return idxFone.get(u8(fone)) || null;
  }

  function guarda(m) {
    st.msgs.set(m.id, m);
    const c = st.porFone.get(m.fone) || { fone: m.fone, nome: '', ult: null, naoResp: false, n: 0 };
    if (m.nome) c.nome = m.nome;
    if (!c.ult || seg(m) >= seg(c.ult)) { c.ult = m; c.naoResp = m.dir === 'in'; }
    c.n++; st.porFone.set(m.fone, c);
  }
  async function carrega() {
    if (st.carregando) return; st.carregando = true;
    try {
      const { data, error } = await sb().from('crm_wa_msgs').select('id,fone,dir,ts,tipo,texto,nome,origem,status,autor').order('ts', { ascending: false }).limit(4000);
      if (error) throw error;
      for (const m of (data || []).reverse()) guarda(m);
      st.carregado = true;
      sb().channel('crm_wa_msgs').on('postgres_changes', { event: '*', schema: 'public', table: 'crm_wa_msgs' }, p => {
        const m = p.new; if (!m || !m.id) return; const novo = !st.msgs.has(m.id);
        if (novo) guarda(m); else Object.assign(st.msgs.get(m.id), m);
        if (st.sel === m.fone) { const i = st.fio.findIndex(x => x.id === m.id); if (i >= 0) st.fio[i] = m; else { st.fio.push(m); st.fundo = true; } }
        C.schedule();
      }).subscribe();
    } catch (e) { console.error(e); st.erro = (e && e.message) || 'erro'; st.carregado = true; }
    C.schedule();
  }
  async function abre(fone) {
    st.sel = fone; st.fio = [...st.msgs.values()].filter(m => m.fone === fone).sort((a, b) => seg(a) - seg(b)); st.fundo = true; C.schedule();
    if (st.fioDe === fone) return; st.fioDe = fone;
    const { data } = await sb().from('crm_wa_msgs').select('id,fone,dir,ts,tipo,texto,nome,origem,status,autor').eq('fone', fone).order('ts', { ascending: false }).limit(400);
    if (data && st.sel === fone) { for (const m of data) if (!st.msgs.has(m.id)) st.msgs.set(m.id, m); st.fio = data.reverse(); st.fundo = true; C.schedule(); }
  }

  function lista() {
    const q = st.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
    let cs = [...st.porFone.values()].map(c => ({ c, r: negocioDe(c.fone) }));
    if (st.filtro === 'naoresp') cs = cs.filter(x => x.c.naoResp);
    if (st.filtro === 'minhas') cs = cs.filter(x => x.r && S.eu && x.r.r === S.eu);
    if (st.filtro === 'semneg') cs = cs.filter(x => !x.r);
    if (q) cs = cs.filter(x => (x.r && (x.r.n || '').toLowerCase().includes(q)) || (x.c.nome || '').toLowerCase().includes(q) || (qd.length > 2 && x.c.fone.includes(qd)));
    return cs.sort((a, b) => seg(b.c.ult) - seg(a.c.ult));
  }
  const nomeConv = (c, r) => (r && r.n && !/^lead\b/i.test(r.n) ? r.n : c.nome) || fmtFone(c.fone);

  function vLista() {
    const cs = lista(); const F = [['todas', 'Todas'], ['naoresp', 'Aguardando resposta'], ['minhas', 'Minhas'], ['semneg', 'Sem negócio']];
    return `<aside class="cv-lista"><div class="cv-busca"><input type="search" id="cvq" placeholder="Buscar nome ou telefone" value="${esc(st.q)}" data-cvin="q">
        <div class="tabs">${F.map(([k, l]) => `<button class="${st.filtro === k ? 'on' : ''}" data-cv="filtro" data-id="${k}">${l}</button>`).join('')}</div></div>
      <div class="cv-itens">${cs.slice(0, 200).map(({ c, r }) => { const j = r && C.janela(r); const e = r && C.etapa(r.e);
        return `<button class="cv-item ${st.sel === c.fone ? 'on' : ''}" data-cv="abrir" data-id="${esc(c.fone)}"><span class="cv-av">${esc((nomeConv(c, r) || '?').trim().charAt(0).toUpperCase())}</span>
          <span class="cv-meio"><span class="cv-nome">${r ? `<span class="cv-link" data-act="ficha" data-id="${esc(r.id)}" title="Abrir a ficha do cliente">${esc(nomeConv(c, r))}</span>` : esc(nomeConv(c, r))}</span><span class="cv-prev">${c.ult.dir === 'out' ? '<span class="muted">Você: </span>' : ''}${esc(texto(c.ult)).slice(0, 80)}</span>
            <span class="row" style="gap:4px">${e ? `<span class="chip">${esc(e.nome)}</span>` : '<span class="chip warn">sem negócio</span>'}${j ? '<span class="chip bad">janela 24 h</span>' : ''}</span></span>
          <span class="cv-dir"><span class="small muted">${quando(seg(c.ult))}</span>${c.naoResp ? '<span class="cv-ponto" title="Aguardando resposta"></span>' : ''}</span></button>`; }).join('') || '<p class="muted" style="padding:14px">Nenhuma conversa neste filtro.</p>'}
        ${cs.length > 200 ? `<p class="small muted" style="padding:10px 14px">Mostrando as 200 mais recentes de ${C.fmtN(cs.length)}. Use a busca.</p>` : ''}</div></aside>`;
  }
  function vFio() {
    if (!st.sel) return `<section class="cv-fio cv-vazio"><div><h2>Conversas</h2><p class="muted">Escolha uma conversa à esquerda.</p></div></section>`;
    const c = st.porFone.get(st.sel) || { fone: st.sel, nome: '' }; const r = negocioDe(st.sel); let ultDia = '';
    const bolhas = st.fio.map(m => { const t = seg(m); const d = dia(t); const sep = d !== ultDia ? `<div class="cv-dia"><span>${d}</span></div>` : ''; ultDia = d;
      const tick = m.dir === 'out' ? `<span class="cv-tick ${m.status === 'read' ? 'lida' : ''}" title="${esc(m.status || 'enviada')}">${m.status === 'failed' ? '!' : m.status === 'delivered' || m.status === 'read' ? '✓✓' : '✓'}</span>` : '';
      return `${sep}<div class="cv-b ${m.dir}"><div class="cv-txt">${m.texto ? esc(m.texto) : `<i class="muted">${esc(texto(m))}</i>`}</div><div class="cv-meta">${m.dir === 'out' && m.origem === 'app' ? 'pelo celular · ' : m.dir === 'out' && m.origem === 'kommo' && m.autor ? esc(m.autor) + ' · ' : ''}${hora(t)} ${tick}</div></div>`; }).join('');
    return `<section class="cv-fio"><header class="cv-top"><button class="btn sm cv-volta" data-cv="voltar" aria-label="Voltar para a lista">←</button>
        <div style="min-width:0">${r ? `<a href="#" class="cv-link" data-act="ficha" data-id="${esc(r.id)}" title="Abrir a ficha do cliente"><b>${esc(nomeConv(c, r))}</b></a>` : `<a href="#" class="cv-link" data-act="novo" data-n="${esc(c.nome || '')}" data-w="${esc(st.sel)}" title="Criar o negócio deste contato"><b>${esc(nomeConv(c, r))}</b></a>`}<div class="small muted">${esc(fmtFone(st.sel))}${r ? ` · ${esc(C.status(r).nome)}` : ' · sem negócio no CRM'}</div></div>
        <span class="grow"></span>${r ? `<button class="btn sm pri" data-act="ficha" data-id="${esc(r.id)}">Ficha do cliente</button>` : ''}<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${esc(st.sel)}">Abrir no WhatsApp</a>${r ? `<button class="btn sm cv-ficha-btn" data-cv="painel">Negócio</button>` : ''}</header>
      <div class="cv-msgs" id="cvmsgs">${bolhas || '<p class="muted" style="text-align:center;padding:20px">Sem mensagens.</p>'}</div>
      <footer class="cv-comp"><textarea disabled placeholder="O envio pelo CRM será ligado depois do teste com a Meta. Por enquanto, responda pelo WhatsApp ou pelo Kommo."></textarea><button class="btn pri" disabled>Enviar</button></footer></section>`;
  }
  function vPainel() {
    if (!st.sel) return '';
    const r = negocioDe(st.sel); const c = st.porFone.get(st.sel) || {};
    if (!r) return `<aside class="cv-painel ${st.painel ? 'aberto' : ''}"><div class="panel"><h3>Sem negócio no CRM</h3><p class="small muted" style="margin:6px 0">Este telefone ainda não está ligado a nenhum negócio.</p><button class="btn pri" data-act="novo" data-n="${esc(c.nome || '')}" data-w="${esc(st.sel)}">Novo negócio</button></div></aside>`;
    const e = C.etapa(r.e); const p = C.pipelines().find(x => x.id === r.p); const j = C.janela(r); const ck = C.checklist(r); const t = C.temp(r);
    return `<aside class="cv-painel ${st.painel ? 'aberto' : ''}">
      <div class="panel"><div class="eyebrow">${esc(p ? p.nome : '')}</div><h3 style="margin:2px 0 6px"><a href="#" class="cv-link" data-act="ficha" data-id="${esc(r.id)}">${esc(r.n || c.nome || 'Sem nome')}</a></h3>
        <div class="row"><span class="dot t-${t}"></span><span class="small">${t}</span><span class="chip">${esc(e ? e.nome : '')}</span><span class="chip tag">${esc(r.g || 'A definir')}</span>${j ? `<span class="chip bad">janela até ${hora(j)}</span>` : '<span class="chip">fora da janela: só modelo aprovado</span>'}</div>
        <p class="small muted" style="margin:8px 0 0">Responsável: <b>${esc(r.r || '—')}</b>${r.c ? ' · ' + esc(r.c) : ''}</p>
        ${e && e.obj ? `<p class="small" style="margin:8px 0 0"><span class="muted">Objetivo da etapa:</span> ${esc(e.obj)}</p>` : ''}
        ${ck.total ? `<p class="small" style="margin:6px 0 0"><span class="muted">Ficha:</span> ${ck.total - ck.falta.length}/${ck.total}${ck.falta.length ? ' · falta ' + ck.falta.map(x => esc(x.nome)).join(', ') : ' completa'}</p>` : ''}
        <div class="row" style="margin-top:10px"><button class="btn pri sm" data-act="ficha" data-id="${esc(r.id)}">Abrir ficha completa</button>${r.k && r.k.length ? `<a class="btn sm" target="_blank" rel="noopener" href="https://thomer.kommo.com/leads/detail/${esc(r.k[0])}">Kommo</a>` : ''}</div></div>
      <div class="panel"><h3>Próxima tarefa</h3>${r.tk ? `<p style="margin:6px 0 2px"><b>${esc(r.tk.t)}</b></p><p class="small muted">${esc(r.tk.tp || '')} · ${esc(r.tk.d || '')} · <span class="${r.tk.v < C.now() ? 'late' : ''}">${C.fmtDH(r.tk.v)}</span></p><button class="btn sm" style="margin-top:8px" data-act="ficha" data-id="${esc(r.id)}">Concluir na ficha</button>` : `<p class="small ${C.semTarefa(r) ? 'late' : 'muted'}" style="margin-top:6px">${C.semTarefa(r) ? 'Negócio aberto sem tarefa: crie a próxima na ficha.' : 'Sem tarefa individual nesta etapa.'}</p>`}</div>
      ${(() => { const cad = C.cadenciaDe(r); const m = cad && C.modelo((cad.passos[Math.min(r.tq || 0, cad.passos.length - 1)] || {}).modelo); if (!m) return '';
        return `<div class="panel"><h3>Mensagem sugerida</h3><p class="small muted" style="margin:4px 0">${esc(m.nome)}${m.aprovado ? '' : ' · só dentro da janela de 24 h'}</p><div class="msgbox small" id="cvsug">${esc(C.textoModelo(m, r))}</div><button class="btn sm" style="margin-top:8px" data-cv="copiar">Copiar</button></div>`; })()}
    </aside>`;
  }

  function vConversas() {
    if (!st.carregado) { carrega(); return '<div class="panel">Carregando conversas…</div>'; }
    if (st.erro) return `<div class="panel">Não foi possível carregar as conversas (${esc(st.erro)}).</div>`;
    if (!st.porFone.size) return `<div class="top"><div><div class="eyebrow">WhatsApp</div><h1>Conversas</h1></div></div>
      <div class="panel"><h2>Ainda sem mensagens</h2><p style="margin:8px 0">As conversas chegam pelo Kommo: cada mensagem nova aparece aqui em tempo real, ao lado do negócio do cliente, e o histórico entra conforme a importação avança.</p>
      <p class="small muted">Enquanto isso, o atendimento continua pelo WhatsApp e pelo Kommo, e a Fila do dia mostra quem está com a janela de 24 h aberta.</p></div>`;
    return `<div class="cv ${st.sel ? 'tem-sel' : ''}">${vLista()}${vFio()}${vPainel()}</div>`;
  }

  CRM.VIEWS.conversas = vConversas;
  const render0 = CRM.render;
  CRM.render = (f) => { const el = document.getElementById('cvmsgs'); const pos = el ? [el.scrollTop, el.scrollHeight - el.scrollTop - el.clientHeight < 60] : null; const li = document.querySelector('.cv-itens'); const lp = li ? li.scrollTop : 0;
    render0(f); document.body.classList.toggle('rota-conversas', S.route === 'conversas');
    if (S.route !== 'conversas') return; const n = document.getElementById('cvmsgs'); const l2 = document.querySelector('.cv-itens'); if (l2) l2.scrollTop = lp;
    if (n) { if (st.fundo || !pos || pos[1]) n.scrollTop = n.scrollHeight; else n.scrollTop = pos[0]; st.fundo = false; } };

  document.addEventListener('click', ev => { const a = ev.target.closest('[data-cv]'); if (!a) return; const k = a.dataset.cv;
    if (k === 'abrir') { st.painel = false; abre(a.dataset.id); }
    else if (k === 'filtro') { st.filtro = a.dataset.id; CRM.render(true); }
    else if (k === 'voltar') { st.sel = null; st.painel = false; CRM.render(true); }
    else if (k === 'painel') { st.painel = !st.painel; CRM.render(true); }
    else if (k === 'copiar') { const t = document.getElementById('cvsug'); if (t) navigator.clipboard.writeText(t.innerText).then(() => C.toast('Mensagem copiada')).catch(() => C.toast('Não foi possível copiar')); } });
  let tq = null;
  document.addEventListener('input', ev => { if (ev.target.dataset.cvin !== 'q') return; st.q = ev.target.value; clearTimeout(tq); tq = setTimeout(() => CRM.render(true), 200); });
})();
