import type { Post, Site } from "./index.js";

/**
 * Várias pessoas editam os posts do mesmo site ao mesmo tempo (o dono e as subcontas "só posts", cada uma com o
 * editor aberto). O editor manda o site inteiro ao salvar; se o servidor gravasse a lista de posts como veio, um
 * editor aberto há horas apagaria os posts que os outros criaram depois — o post sai do ar na próxima publicação.
 *
 * Por isso o salvamento é por post: o editor diz quais posts conhecia (os do último estado sincronizado com o servidor)
 * e quais alterou desde então. Só esses ele grava ou apaga; o resto continua como está no banco.
 */
export interface PostsSync {
  /** Posts que o editor alterou (ou criou) desde a última sincronização. */
  alterados: string[];
  /** Ids dos posts do último estado sincronizado: post que sumiu e estava aqui foi excluído por este editor. */
  conhecidos: string[];
  /**
   * Posts que a pessoa excluiu neste editor (ação dela: excluir, desfazer a criação). Com esta lista, só eles saem do
   * banco: post conhecido que não veio por outro motivo (estado do editor atrasado em relação ao salvo) fica onde
   * estava e volta ao editor como "dos outros". Sem ela (editor de antes), vale `conhecidos` como antes.
   */
  excluidos?: string[];
}

const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * O que o editor manda junto ao salvar: comparação do estado atual com o último salvo. `deleted`: posts que a pessoa
 * excluiu neste editor; com ele, só esses vão em `excluidos` (os que sumiram por outro motivo não são apagados).
 */
export function postsSync(
  base: Site,
  current: Site,
  deleted?: ReadonlySet<string>
): PostsSync {
  const antes = new Map(base.posts.map(p => [p.id, p]));
  const agora = new Set(current.posts.map(p => p.id));
  return {
    alterados: current.posts
      .filter(p => {
        const b = antes.get(p.id);
        return !b || !same(b, p);
      })
      .map(p => p.id),
    conhecidos: base.posts.map(p => p.id),
    ...(deleted
      ? {
          excluidos: base.posts
            .filter(p => !agora.has(p.id) && deleted.has(p.id))
            .map(p => p.id),
        }
      : {}),
  };
}

/** Ids que saíram de `before` para `after` e os que entraram (para registrar exclusões feitas pela pessoa). */
export function postIdsDiff(
  before: Site,
  after: Site
): { added: string[]; removed: string[] } {
  if (before.posts === after.posts) return { added: [], removed: [] };
  const a = new Set(before.posts.map(p => p.id));
  const b = new Set(after.posts.map(p => p.id));
  return {
    added: [...b].filter(id => !a.has(id)),
    removed: [...a].filter(id => !b.has(id)),
  };
}

export interface PostsMerge {
  /** Posts que vieram do banco e diferem do que o editor mandou (novos ou editados por outra pessoa). */
  deles: Post[];
  posts: Post[];
  /** Posts que o editor mandou sem mexer, mas que outra pessoa excluiu. */
  removidos: string[];
}

/**
 * Junta os posts do editor com os do banco. Sem `sync` (editor de antes desta regra), nada que está no banco é
 * apagado e o editor vence nos posts que mandou — o mesmo que antes, menos a perda dos posts dos outros.
 */
export function mergePosts(
  stored: Post[],
  incoming: Post[],
  sync?: PostsSync
): PostsMerge {
  const noBanco = new Map(stored.map(p => [p.id, p]));
  const enviados = new Set(incoming.map(p => p.id));
  const conhecidos = new Set(sync ? sync.conhecidos : enviados);
  const alterados = new Set(sync ? sync.alterados : enviados);
  const deles: Post[] = [];
  const removidos: string[] = [];

  const meus = incoming.flatMap(p => {
    const banco = noBanco.get(p.id);
    // Post da Produção de Conteúdo reenviado depois que o editor o carregou: vale o mais novo.
    if (banco?.origem && banco.origem.em > (p.origem?.em ?? "")) {
      if (!same(banco, p)) deles.push(banco);
      return [banco];
    }
    if (alterados.has(p.id) || !conhecidos.has(p.id)) return [p];
    if (!banco) {
      removidos.push(p.id);
      return [];
    }
    if (!same(banco, p)) deles.push(banco);
    return [banco];
  });

  // Criados por outra pessoa depois que este editor sincronizou: entram no topo, como post novo.
  const novos = stored.filter(
    p => !enviados.has(p.id) && !conhecidos.has(p.id)
  );
  const posts = [...novos, ...meus];
  // Conhecido, não veio e não está nos excluídos (editor que manda `excluidos`): não foi a pessoa que apagou — fica no
  // lugar em que estava e volta ao editor.
  const excluidos = sync?.excluidos ? new Set(sync.excluidos) : null;
  const mantidos = excluidos
    ? stored.filter(
        p => !enviados.has(p.id) && conhecidos.has(p.id) && !excluidos.has(p.id)
      )
    : [];
  if (mantidos.length) {
    const ordem = new Map(stored.map((p, i) => [p.id, i]));
    for (const p of mantidos) {
      const at = ordem.get(p.id) ?? 0;
      const depois = posts.findIndex(q => (ordem.get(q.id) ?? -1) > at);
      posts.splice(depois < 0 ? posts.length : depois, 0, p);
    }
  }
  deles.unshift(...novos, ...mantidos);
  return { deles, posts, removidos };
}
