/**
 * Fila de publicações por site. Duas publicações do mesmo site ao mesmo tempo (duas pessoas postando, dois posts
 * seguidos) corriam: a que leu o site antes podia terminar depois e trocar a pasta no ar por uma sem o post mais novo
 * — o link dava "página não encontrada" até a próxima publicação. Aqui é uma de cada vez por site. Quem chega durante
 * uma publicação espera a vez; pedidos iguais que chegam enquanto esperam viram uma publicação só, que começa depois
 * da que está rodando e por isso lê o site com tudo o que já foi salvo.
 */
interface Lane<T> {
  /** A última publicação da fila (rodando ou esperando). */
  tail: Promise<unknown>;
  /** A que ainda não começou: um pedido igual entra nela em vez de rodar outra. */
  waiting: { key: string; run: Promise<T> } | null;
}

export type PublishQueue<T> = (
  siteId: string,
  /** Pedidos com a mesma chave (mesmo endereço e servidor) podem virar uma publicação só. */
  key: string,
  task: () => Promise<T>,
  /** Chamado quando o pedido entra na fila (`joined`: entrou numa publicação que já estava esperando). */
  onWait?: (joined: boolean) => void
) => Promise<T>;

export function createPublishQueue<T>(): PublishQueue<T> {
  const lanes = new Map<string, Lane<T>>();
  return (siteId, key, task, onWait) => {
    const busy = lanes.get(siteId);
    if (busy?.waiting?.key === key) {
      onWait?.(true);
      return busy.waiting.run;
    }
    if (busy) onWait?.(false);
    const lane: Lane<T> = busy ?? { tail: Promise.resolve(), waiting: null };
    if (!busy) lanes.set(siteId, lane);
    const waiting = { key, run: null as unknown as Promise<T> };
    const run = lane.tail
      .then(
        () => undefined,
        () => undefined
      )
      .then(() => {
        // Começou: quem chegar agora espera esta terminar (ela já pode ter lido o site).
        if (lane.waiting === waiting) lane.waiting = null;
        return task();
      });
    waiting.run = run;
    lane.waiting = waiting;
    lane.tail = run;
    const done = () => {
      if (lanes.get(siteId) === lane && lane.tail === run) lanes.delete(siteId);
    };
    run.then(done, done);
    return run;
  };
}
