/* Fetély CRM — ligação com o SNCF (pedidos, produtos, frete e rastreio).
   Só leitura no SNCF, feita com o login de cada pessoa no próprio SNCF: o CRM enxerga exatamente o que a pessoa já pode ver lá.
   Nenhuma senha é guardada pelo CRM; a sessão fica só neste navegador. */
(() => {
  const C = CRM, S = C.S, $ = C.$, esc = C.esc;
  const URL_SNCF = 'https://vaxzorhqzvsnkutrlvfr.supabase.co';
  const KEY_SNCF = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZheHpvcmhxenZzbmt1dHJsdmZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2MDM5MzEsImV4cCI6MjA5MTE3OTkzMX0.swcTnDGewlzfN_a2EIHOcy59T55Xs1rmmH8B_1rmi7s'; // chave pública do site do SNCF
  const st = { sb:null, user:null, pronto:false, msg:'', sync:null };
  const dig = v => String(v ?? '').replace(/\D/g, '');
  const f8 = v => { const d = dig(String(v ?? '').split('/')[0]); return d.length >= 10 ? d.slice(-8) : ''; };
  const dia = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
  const seg = d => d ? Math.floor(new Date(String(d).slice(0, 10) + 'T12:00:00').getTime() / 1000) : 0;

  function cli(){ if (!st.sb && window.supabase) st.sb = window.supabase.createClient(URL_SNCF, KEY_SNCF, { auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:false, storageKey:'fetely-sncf-auth' } }); return st.sb; }
  async function sessao(){ const sb = cli(); if (!sb) return null; try { const { data } = await sb.auth.getSession(); st.user = data.session ? data.session.user : null; } catch(e){ st.user = null; } st.pronto = true; return st.user; }

  const ESTAGIO = { entregue:['Entregue','good'], em_transporte:['Em transporte','warn'], em_separacao:['Em separação','warn'], pre_separacao:['Pré-separação','warn'], pre_faturamento:['Pré-faturamento','warn'], faturado:['Faturado','warn'], aguardando_pagamento:['Aguardando pagamento','bad'], aguardando_pagamento_marketplace:['Aguardando pagamento','bad'], cancelado:['Cancelado',''], recuperacao_venda:['Recuperação de venda','bad'] };
  const VIA = { shopify:'Loja online (Shopify)', marketplace:'Marketplace', manual:'Venda direta', api:'Order Pro (atacado)' };
  const FRETE = { CIF_ABSORVIDO:'Frete por conta da Fetély', CIF_REPASSADO:'Frete cobrado do cliente', FOB_CLIENTE:'Frete por conta do cliente (FOB)' };
  const RAST = { entregue:['Entregue','good'], em_transito:['Em trânsito','warn'], etiqueta:['Etiqueta gerada',''], excecao:['Problema na entrega','bad'], devolucao:['Devolução','bad'], aguardando_retirada:['Aguardando retirada','warn'] };

  /* ---------- pedidos de um cliente ---------- */
  async function buscar(r){ const sb = cli(); const cond = []; const k = f8(r.w);
    if (k){ cond.push('telefone.ilike.%' + k + '%'); cond.push('telefone.ilike.%' + k.slice(0,4) + '-' + k.slice(4) + '%'); }
    const ml = String(r.ml || '').trim().toLowerCase(); if (/^[^\s,()"]+@[^\s,()"]+$/.test(ml)) cond.push('email.ilike.' + ml);
    if (!cond.length) return { parceiros:[], pedidos:[], itens:[], rast:[], tiktok:[] };
    const p = await sb.from('parceiros_comerciais').select('id,nome_fantasia,razao_social,cidade,uf,segmento,tipo_pessoa,nivel_programa').or(cond.join(',')).limit(10);
    if (p.error) throw p.error; const ids = (p.data || []).map(x => x.id); if (!ids.length) return { parceiros:[], pedidos:[], itens:[], rast:[], tiktok:[] };
    const q = await sb.from('pedidos').select('id,id_externo,parceiro_id,data_pedido,valor_liquido,valor_bruto,desconto_pct,valor_frete,frete_tipo,canal,origem,recebido_via,estagio,nf_numero,nf_data,data_entrega_prevista,entregue_em,despachado_em,forma_solicitada,condicao_solicitada,vendedor,cancelado_motivo').in('parceiro_id', ids).in('canal', ['B2B','B2C']).order('data_pedido', { ascending:false }).limit(80);
    if (q.error) throw q.error; const pids = (q.data || []).map(x => x.id);
    const vazio = { data:[] };
    const [it, ra, tk] = pids.length ? await Promise.all([
      sb.from('pedido_itens').select('pedido_id,sku,descricao,quantidade,valor_unitario,subtotal,ordem').in('pedido_id', pids).order('ordem').limit(1000),
      sb.from('pedido_rastreamento').select('pedido_id,codigo_rastreio,servico,status_atual,estado_canonico,entregue,previsao_entrega,data_ultima_atualizacao').in('pedido_id', pids).limit(300),
      sb.from('tiktok_pedido').select('pedido_id,rastreio,transportadora').in('pedido_id', pids).limit(300) ]) : [vazio, vazio, vazio];
    return { parceiros:p.data || [], pedidos:q.data || [], itens:it.data || [], rast:ra.data || [], tiktok:tk.data || [] }; }

  CRM.sncfCarrega = async f => { if (f.sn && f.sn.st === 'ok') return; f.sn = { st:'carregando' }; C.desenhaFicha();
    try { if (!(await sessao())){ f.sn = { st:'login' }; } else { const r = S.rows.get(f.id); f.sn = Object.assign({ st:'ok' }, await buscar(r)); } }
    catch(e){ console.error(e); f.sn = { st:'erro', msg:(e && e.message) || 'erro' }; }
    if (S.ui.ficha === f) C.desenhaFicha(); };

  const formLogin = (onde) => `<form class="panel" data-sncf="login" data-onde="${onde}" style="display:grid;gap:10px;max-width:460px"><h3>Entrar no SNCF</h3>
      <p class="small muted" style="margin:0">Pedidos, produtos, frete e rastreio vêm do SNCF. Entre uma vez com o seu usuário de lá: o CRM mostra só o que você já pode ver no SNCF, e a senha não fica guardada no CRM.</p>
      <label class="f">E-mail do SNCF<input type="email" name="email" required autocomplete="username"></label>
      <label class="f">Senha do SNCF<input type="password" name="senha" required autocomplete="current-password" style="border:1px solid var(--line);background:var(--surface);border-radius:6px;padding:7px 9px"></label>
      <div class="row"><button class="btn pri">Entrar</button><span class="small late">${esc(st.msg)}</span></div></form>`;

  CRM.sncfPainel = (f, r) => { const s = f.sn;
    if (!s || s.st === 'carregando') return '<div class="panel muted">Buscando os pedidos no SNCF…</div>';
    if (s.st === 'login') return formLogin('ficha');
    if (s.st === 'erro') return `<div class="panel"><p class="late">Não consegui ler os pedidos no SNCF (${esc(s.msg)}).</p><p class="small muted">Se o seu usuário do SNCF não tem acesso à tela de pedidos, peça a liberação lá.</p><button class="btn sm" data-sncf="recarregar">Tentar de novo</button></div>`;
    if (!s.pedidos.length) return `<div class="panel"><p class="muted" style="margin:0">${s.parceiros.length ? 'Este cliente está cadastrado no SNCF, mas ainda não tem pedidos.' : 'Não encontrei este cliente no SNCF pelo telefone nem pelo e-mail.'}</p><p class="small muted" style="margin:6px 0 0">A ligação é feita pelo WhatsApp e pelo e-mail do negócio. Confira se estão preenchidos em “Dados do cliente”.</p></div>`;
    const validos = s.pedidos.filter(p => p.estagio !== 'cancelado'); const total = validos.reduce((a, p) => a + (Number(p.valor_liquido) || 0), 0);
    const porPed = {}; for (const i of s.itens) (porPed[i.pedido_id] = porPed[i.pedido_id] || []).push(i);
    const rastPed = {}; for (const x of s.rast) (rastPed[x.pedido_id] = rastPed[x.pedido_id] || []).push(x);
    const tk = new Set(s.tiktok.map(x => x.pedido_id)); const okIds = new Set(validos.map(p => p.id));
    const prod = {}; for (const i of s.itens){ if (!okIds.has(i.pedido_id)) continue; const k = i.descricao || i.sku || '—'; const o = prod[k] = prod[k] || { q:0, v:0, n:0 }; o.q += Number(i.quantidade) || 0; o.v += Number(i.subtotal) || 0; o.n++; }
    const top = Object.entries(prod).sort((a, b) => b[1].v - a[1].v).slice(0, 8);
    const par = s.parceiros[0] || {};
    const via = p => tk.has(p.id) ? 'TikTok Shop' : (VIA[p.recebido_via] || p.recebido_via || p.origem || '');
    return `<div class="panel"><div class="row" style="justify-content:space-between"><h3>${esc(par.nome_fantasia || par.razao_social || 'Cliente no SNCF')}</h3><span class="small muted">${esc([par.cidade, par.uf].filter(Boolean).join('/'))}${par.segmento ? ' · ' + esc(String(par.segmento).replace(/_/g, ' ')) : ''}${par.nivel_programa ? ' · ' + esc(par.nivel_programa) : ''}</span></div>
        <div class="fatos">${[['Pedidos', validos.length], ['Total comprado', C.fmtR(total)], ['Ticket médio', validos.length ? C.fmtR(total / validos.length) : '—'], ['Primeiro pedido', validos.length ? dia(validos[validos.length - 1].data_pedido) : '—'], ['Último pedido', validos.length ? dia(validos[0].data_pedido) : '—'], ['Cancelados', s.pedidos.length - validos.length]].map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div></div>
      ${top.length ? `<div class="panel scroll"><h3>O que mais compra</h3><table style="margin-top:6px"><thead><tr><th>Produto</th><th class="n">Qtd.</th><th class="n">Pedidos</th><th class="n">Valor</th></tr></thead><tbody>${top.map(([k, o]) => `<tr><td>${esc(k)}</td><td class="n">${C.fmtN(o.q)}</td><td class="n">${o.n}</td><td class="n">${C.fmtR(o.v)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="panel"><h3>Pedidos</h3>${s.pedidos.map((p, i) => { const e = ESTAGIO[p.estagio] || [String(p.estagio || '').replace(/_/g, ' '), '']; const its = porPed[p.id] || []; const rs = rastPed[p.id] || [];
        return `<details class="ped" ${i === 0 ? 'open' : ''}><summary><span class="nowrap">${dia(p.data_pedido)}</span><b>${esc(p.id_externo || 'sem número')}</b><span class="chip">${esc(p.canal)}${via(p) ? ' · ' + esc(via(p)) : ''}</span><span class="chip ${e[1]}">${esc(e[0])}</span><span class="val">${C.fmtR(p.valor_liquido)}</span></summary>
          <div class="ped-in">${its.length ? `<table><tbody>${its.map(x => `<tr><td class="n nowrap">${C.fmtN(x.quantidade)} ×</td><td>${esc(x.descricao || x.sku || '')}</td><td class="n nowrap">${C.fmtR(x.subtotal)}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Itens não disponíveis para este pedido.</p>'}
            <div class="fatos">${[['Frete', (FRETE[p.frete_tipo] || p.frete_tipo || '—') + (Number(p.valor_frete) ? ' · ' + C.fmtR(p.valor_frete) : '')], ['Pagamento', [p.forma_solicitada, p.condicao_solicitada].filter(Boolean).join(' · ') || '—'], ['Nota fiscal', p.nf_numero ? p.nf_numero + (p.nf_data ? ' · ' + dia(p.nf_data) : '') : '—'], ['Despachado', dia(p.despachado_em)], ['Previsão de entrega', dia(p.data_entrega_prevista)], ['Entregue', dia(p.entregue_em)], p.vendedor ? ['Vendedor', p.vendedor] : null, p.estagio === 'cancelado' && p.cancelado_motivo ? ['Motivo do cancelamento', p.cancelado_motivo] : null].filter(Boolean).map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
            ${rs.map(x => { const t = RAST[x.estado_canonico] || [x.status_atual || 'Sem atualização', '']; const correios = /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(x.codigo_rastreio || '');
              return `<div class="row small" style="margin-top:8px"><b>Rastreio</b>${correios ? `<a href="https://rastreamento.correios.com.br/app/index.php?objetos=${esc(x.codigo_rastreio)}" target="_blank" rel="noopener">${esc(x.codigo_rastreio)}</a>` : `<span>${esc(x.codigo_rastreio || '—')}</span>`}<button class="btn sm ghost" data-sncf="copiar" data-v="${esc(x.codigo_rastreio || '')}">Copiar</button><span class="muted">${esc(x.servico || '')}</span><span class="chip ${t[1]}">${esc(t[0])}</span>${x.previsao_entrega && !x.entregue ? `<span class="muted">previsão ${dia(x.previsao_entrega)}</span>` : ''}</div>${x.status_atual && RAST[x.estado_canonico] ? `<div class="small muted">${esc(x.status_atual)}${x.data_ultima_atualizacao ? ' · ' + dia(x.data_ultima_atualizacao) : ''}</div>` : ''}`; }).join('')}</div></details>`; }).join('')}
        <p class="small muted" style="margin:10px 0 0">Lido agora do SNCF, com o seu acesso. Mostra até 80 pedidos mais recentes.</p></div>`; };

  /* ---------- sincronização geral: resumo de compras em todos os negócios ---------- */
  async function tudo(tabela, cols, filtro){ const sb = cli(); const out = []; for (let de = 0; de < 20000; de += 1000){ let q = sb.from(tabela).select(cols).order('id').range(de, de + 999); if (filtro) q = filtro(q); const { data, error } = await q; if (error) throw error; out.push(...data); if (data.length < 1000) break; } return out; }
  async function calcular(){ st.sync = { st:'lendo', info:'Lendo pedidos e clientes do SNCF…' }; CRM.render(true);
    const peds = await tudo('pedidos', 'id,parceiro_id,canal,data_pedido,valor_liquido,estagio', q => q.in('canal', ['B2B','B2C']).neq('estagio', 'cancelado').not('parceiro_id', 'is', null));
    const pars = await tudo('parceiros_comerciais', 'id,nome_fantasia,razao_social,telefone,email,cidade,uf,tipo_pessoa', q => q.contains('tipos', ['cliente']));
    const P = new Map(pars.map(p => [p.id, p])); const porFone = new Map();
    for (const p of peds){ const par = P.get(p.parceiro_id); if (!par) continue; const k = f8(par.telefone); if (!k || /^(\d)\1+$/.test(k)) continue; const t = seg(p.data_pedido);
      const o = porFone.get(k) || { n:0, t:0, pri:t, ult:t, b2b:0, par }; o.n++; o.t += Number(p.valor_liquido) || 0; o.pri = Math.min(o.pri, t); if (t >= o.ult){ o.ult = t; } if (p.canal === 'B2B'){ o.b2b++; o.par = par; } porFone.set(k, o); }
    const usados = new Set(); const mudar = [];
    for (const r of S.rows.values()){ const k = f8(r.w); const o = k && porFone.get(k); if (!o) continue; usados.add(k);
      const cp = { c:o.b2b ? 'B2B' : 'B2C', n:o.n, pri:o.pri, ult:o.ult, t:Math.round(o.t) }; const a = r.cp || {};
      if (a.n !== cp.n || a.ult !== cp.ult || a.t !== cp.t || a.c !== cp.c || a.pri !== cp.pri) mudar.push([r.id, cp]); }
    const faltam = [...porFone.entries()].filter(([k, o]) => o.b2b && !usados.has(k)).map(([k, o]) => ({ k, o }));
    st.sync = { st:'pronto', pedidos:peds.length, clientes:porFone.size, ligados:usados.size, mudar, faltam, em:C.now() }; CRM.render(true); }
  async function aplicar(){ const s = st.sync; if (!s || s.st !== 'pronto') return; const n = s.mudar.length; s.st = 'gravando';
    for (let i = 0; i < s.mudar.length; i++){ const [id, cp] = s.mudar[i]; await C.saveRow(id, { cp }); if (i % 25 === 0){ s.info = `Gravando ${i + 1} de ${n}…`; CRM.render(true); } }
    s.mudar = []; s.st = 'pronto'; s.info = ''; C.ls.set('fetely-sncf-sync', String(C.now())); C.toast(n + ' negócios atualizados com as compras do SNCF'); CRM.render(true); }
  async function criar(){ const s = st.sync; if (!s || s.st !== 'pronto' || !s.faltam.length) return; const n = s.faltam.length; s.st = 'gravando'; const t0 = C.now();
    for (let i = 0; i < s.faltam.length; i++){ const { o } = s.faltam[i]; const par = o.par; const id = 'sn' + String(par.id).replace(/-/g, '').slice(0, 14);
      if (!S.rows.has(id)){ const dias = (t0 - o.ult) / C.DAY; const e = dias <= 30 ? 'carteira_pos' : 'carteira_janela';
        const r = { n:par.nome_fantasia || par.razao_social || 'Cliente', em:par.razao_social && par.razao_social !== par.nome_fantasia ? par.razao_social : undefined, w:dig(String(par.telefone || '').split('/')[0]), ml:par.email || undefined, c:[par.cidade, par.uf].filter(Boolean).join('/') || undefined, g:par.tipo_pessoa === 'PJ' ? 'Lojista (CNPJ)' : 'A definir', p:'carteira', e:C.etapa(e) ? e : C.etapasDe('carteira')[0].id, r:'', d:t0, a:o.ult, cr:o.pri, o:'SNCF', tq:0, cp:{ c:'B2B', n:o.n, pri:o.pri, ult:o.ult, t:Math.round(o.t) } };
        Object.keys(r).forEach(k => r[k] === undefined && delete r[k]);
        try { await CRMDB.set('idx', id, r); S.rows.set(id, Object.assign({ id }, r)); await CRMDB.set('neg', id, { tarefas:[], hist:[{ em:t0, por:S.eu || S.viewer || '', txt:'Cliente trazido do SNCF (já comprou no atacado)' }], notas:'', passos:{} }); } catch(e){ C.falha(e); s.st = 'pronto'; CRM.render(true); return; } }
      if (i % 10 === 0){ s.info = `Criando ${i + 1} de ${n}…`; CRM.render(true); } }
    s.faltam = []; s.st = 'pronto'; s.info = ''; C.toast(n + ' clientes criados na Carteira'); CRM.render(true); }

  CRM.VIEWS.sncf = () => { if (!st.pronto){ sessao().then(() => CRM.render(true)); return '<div class="panel">Verificando o acesso ao SNCF…</div>'; }
    const s = st.sync; const ult = Number(C.ls.get('fetely-sncf-sync', '0'));
    return `<div class="top"><div><div class="eyebrow">Pedidos, produtos, frete e rastreio</div><h1>Integração SNCF</h1></div></div>
      ${!st.user ? formLogin('pagina') : `<div class="panel"><div class="row" style="justify-content:space-between"><div><h2>Conectado ao SNCF</h2><p class="small muted" style="margin:2px 0 0">${esc(st.user.email || '')} · só leitura · sessão guardada apenas neste navegador</p></div><button class="btn sm" data-sncf="sair">Sair do SNCF</button></div></div>
      <div class="panel"><h2>Na ficha de cada cliente</h2><p style="margin:6px 0 0">A aba <b>Pedidos</b> busca na hora, no SNCF, os pedidos do cliente (atacado, loja online, TikTok e venda direta), com os produtos, o frete, a nota e o rastreio. A ligação é feita pelo WhatsApp e pelo e-mail.</p></div>
      <div class="panel"><div class="row" style="justify-content:space-between"><div><h2>Resumo de compras nos cartões</h2><p class="small muted" style="margin:2px 0 0">Atualiza em todos os negócios o número de pedidos, o total e a data da última compra (é o que define o status do cliente e a fila de Recompra).${ult ? ' Última atualização neste navegador: ' + C.fmtDH(ult) + '.' : ''}</p></div><button class="btn pri" data-sncf="calcular" ${s && s.st !== 'pronto' ? 'disabled' : ''}>Conferir agora</button></div>
        ${s ? (s.st !== 'pronto' ? `<p style="margin:10px 0 0">${esc(s.info || '')}</p>` : `<div class="fatos">${[['Pedidos lidos', C.fmtN(s.pedidos)], ['Clientes com compra', C.fmtN(s.clientes)], ['Já ligados a um negócio', C.fmtN(s.ligados)], ['Negócios a atualizar', C.fmtN(s.mudar.length)], ['Clientes de atacado sem negócio', C.fmtN(s.faltam.length)]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
          <div class="row" style="margin-top:12px"><button class="btn pri" data-sncf="aplicar" ${s.mudar.length ? '' : 'disabled'}>Atualizar ${C.fmtN(s.mudar.length)} negócios</button>${S.canAdmin ? `<button class="btn" data-sncf="criar" ${s.faltam.length ? '' : 'disabled'}>Criar ${C.fmtN(s.faltam.length)} clientes de atacado na Carteira</button>` : ''}</div>
          ${s.faltam.length ? '<p class="small muted" style="margin:8px 0 0">Os clientes novos entram na Carteira sem tarefa e sem responsável: quem comprou há até 30 dias vai para Pós-entrega; os demais, para Janela de recompra.</p>' : ''}`) : ''}</div>`}`; };

  document.addEventListener('submit', async ev => { const fm = ev.target; if (fm.dataset.sncf !== 'login') return; ev.preventDefault(); const d = new FormData(fm); st.msg = '';
    const { error } = await cli().auth.signInWithPassword({ email:String(d.get('email')).trim().toLowerCase(), password:String(d.get('senha')) });
    if (error){ st.msg = 'E-mail ou senha do SNCF não conferem.'; } await sessao();
    if (fm.dataset.onde === 'ficha' && S.ui.ficha){ S.ui.ficha.sn = null; if (st.user) CRM.sncfCarrega(S.ui.ficha); else { S.ui.ficha.sn = { st:'login' }; C.desenhaFicha(); } } else CRM.render(true); });
  document.addEventListener('click', async ev => { const a = ev.target.closest('[data-sncf]'); if (!a || a.tagName === 'FORM') return; const k = a.dataset.sncf;
    try {
      if (k === 'sair'){ await cli().auth.signOut(); st.user = null; st.sync = null; CRM.render(true); }
      else if (k === 'recarregar' && S.ui.ficha){ S.ui.ficha.sn = null; CRM.sncfCarrega(S.ui.ficha); }
      else if (k === 'copiar'){ try { await navigator.clipboard.writeText(a.dataset.v); C.toast('Código de rastreio copiado'); } catch(e){ C.toast(a.dataset.v); } }
      else if (k === 'calcular') await calcular();
      else if (k === 'aplicar') await aplicar();
      else if (k === 'criar') await criar();
    } catch(e){ console.error(e); st.sync = null; C.toast('Não consegui ler o SNCF: ' + ((e && e.message) || 'erro')); CRM.render(true); } });
})();
