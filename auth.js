/* Fetély CRM — entrada por e-mail (link mágico do Supabase). Só entra quem está cadastrado em crm_equipe. */
(async () => {
  const cfg = window.FETELY_SUPABASE || {};
  const view = document.getElementById('view');
  const side = document.querySelector('.side');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  if (!cfg.url || !cfg.key || !window.supabase) { view.innerHTML = '<div class="panel">Configuração do Supabase ausente (supabase-config.js).</div>'; return; }
  const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

  function telaLogin(msg) {
    side.style.display = 'none'; document.querySelector('.app').style.gridTemplateColumns = 'minmax(0,1fr)';
    view.innerHTML = `<form class="panel login" id="fLogin">
      <div class="eyebrow">Fetély · uso interno</div><h1>CRM e atendimento</h1>
      <p class="muted">Digite seu e-mail da Fetély. Você recebe um link para entrar, sem senha.</p>
      <input type="email" id="lEmail" required placeholder="nome@fetely.com.br" autocomplete="email">
      <button class="btn pri" type="submit">Receber link de acesso</button>
      <p class="small" id="lMsg">${msg ? esc(msg) : ''}</p></form>`;
    document.getElementById('fLogin').addEventListener('submit', async ev => {
      ev.preventDefault();
      const email = document.getElementById('lEmail').value.trim().toLowerCase();
      const out = document.getElementById('lMsg'); out.textContent = 'Enviando…';
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
      out.textContent = error ? 'Não foi possível enviar. Confira se este e-mail tem acesso ao CRM.' : 'Pronto: abra o link que chegou no seu e-mail (veja também a caixa de spam).';
    });
  }

  const { data: { session } } = await sb.auth.getSession();
  if (!session) { telaLogin(); return; }

  const email = (session.user.email || '').toLowerCase();
  const { data: eu } = await sb.from('crm_equipe').select('nome,admin,ativo').eq('email', email).maybeSingle();
  if (!eu || !eu.ativo) { await sb.auth.signOut(); telaLogin('Seu e-mail ainda não tem acesso ao CRM. Peça ao Thomer para cadastrar.'); return; }

  window.__fetelySupabase = sb; window.__fetelyNome = eu.nome; window.__fetelyAdmin = !!eu.admin;
  document.getElementById('sair').addEventListener('click', async ev => { ev.preventDefault(); await sb.auth.signOut(); location.reload(); });
  if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname);
  CRM.start();
})();
