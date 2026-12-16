/* Fetély CRM — acesso ao banco (Supabase). Tabela única crm_docs(col, id, data jsonb).
   Escrita parcial passa pela função crm_doc_merge (mescla profunda e atômica no servidor). */
const CRMDB = (() => {
  const T = 'crm_docs';
  let sb = null;
  const listeners = new Set();
  const err = (e) => Object.assign(new Error(e?.message || 'erro'), { code: e?.code || 'erro' });

  function init(client){ sb = client; }

  async function get(col, id){
    const { data, error } = await sb.from(T).select('data,version').eq('col', col).eq('id', id).maybeSingle();
    if (error) throw err(error);
    return data ? data.data : null;
  }
  async function merge(col, id, patch){
    const { error } = await sb.rpc('crm_doc_merge', { _col: col, _id: id, _patch: patch });
    if (error) throw err(error);
  }
  async function set(col, id, data){
    const { error } = await sb.rpc('crm_doc_set', { _col: col, _id: id, _data: data });
    if (error) throw err(error);
  }
  /** Lê uma coleção inteira, em páginas estáveis de 1000. */
  async function all(col, onPage){
    const out = [];
    for (let from = 0; ; from += 1000){
      const { data, error } = await sb.from(T).select('id,data').eq('col', col).order('id').range(from, from + 999);
      if (error) throw err(error);
      out.push(...data); if (onPage) onPage(data);
      if (data.length < 1000) break;
    }
    return out;
  }
  /** Tempo real: avisa toda inserção/alteração em crm_docs. */
  function listen(fn){ listeners.add(fn); return () => listeners.delete(fn); }
  let canal = null;
  function conecta(onStatus){
    canal = sb.channel('crm_docs')
      .on('postgres_changes', { event: '*', schema: 'public', table: T }, (p) => {
        const row = p.new && p.new.col ? p.new : null; if (!row) return;
        for (const fn of listeners) try { fn(row.col, row.id, row.data); } catch (e) { console.error(e); }
      })
      .subscribe((s) => onStatus && onStatus(s));
  }

  /* Atalho no formato antigo (doc('col/id').get/set/update), usado pelas telas. */
  function doc(path){
    const i = path.indexOf('/'); const col = path.slice(0, i), id = path.slice(i + 1);
    return {
      async get(){ const d = await get(col, id); return { exists: !!d, data: () => d }; },
      set: (d) => set(col, id, d),
      update: (d) => merge(col, id, d),
    };
  }
  return { init, get, merge, set, all, listen, conecta, doc };
})();
