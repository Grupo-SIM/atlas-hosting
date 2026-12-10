/**
 * "Mostrar mais" das listas que já trazem o resto no HTML, escondido (feed de notícias, arquivo do Zyrion). No site o
 * `nav-runtime` revela as próximas a cada clique; o editor e a prévia do modal Anúncios desenham o site sem esse script,
 * então fazem o mesmo por aqui — e, com as notícias novas, a coluna da direita cresce e mostra mais espaços de anúncio.
 * Só mexe no DOM (atributo `hidden` das linhas, que o React não volta a escrever enquanto o valor dele não muda).
 */
export const MORE_BUTTON = ".sb-news-more[data-step], .zy-more[data-step]";

/** Cada botão: a caixa da lista e as linhas escondidas dela (iguais às do `nav-runtime`). */
const LISTS: [button: string, list: string, rows: string][] = [
  [".sb-news-more", ".sb-news-feedwrap", ".sb-news-row[hidden]"],
  [".zy-more", "[data-zy-archive]", ".zy-card[hidden]"],
];

/** O botão ainda está na página (some quando a lista acaba). */
export const moreLeft = (button: HTMLElement) =>
  button.style.display !== "none";

/**
 * Um clique no "Mostrar mais": revela as próximas `data-step` linhas e esconde o botão quando não sobra nenhuma.
 * Devolve se revelou alguma.
 */
export function showMore(button: HTMLElement): boolean {
  for (const [btn, list, rows] of LISTS) {
    if (!button.matches(btn)) continue;
    const hidden = [
      ...(button.closest(list)?.querySelectorAll<HTMLElement>(rows) ?? []),
    ];
    const step = Number(button.getAttribute("data-step")) || 3;
    for (const row of hidden.slice(0, step)) row.hidden = false;
    if (hidden.length <= step) button.style.display = "none";
    return hidden.length > 0;
  }
  return false;
}

/** Abre todas as listas de `root` até o fim. Devolve se havia alguma coisa escondida. */
export function showAllMore(root: ParentNode): boolean {
  let any = false;
  for (const button of root.querySelectorAll<HTMLElement>(MORE_BUTTON))
    while (moreLeft(button) && showMore(button)) any = true;
  return any;
}

/**
 * Vai clicando no "Mostrar mais" que vem depois de `target` (o da lista dele, ou o de uma lista de baixo que faz a
 * coluna crescer) até `done()` — o espaço aparecer — ou acabar. `after` roda depois de cada clique (a conta da coluna
 * que continua sobre os blocos de baixo). Devolve `done()`.
 */
export function showMoreUntil(
  root: ParentNode,
  target: Element,
  done: () => boolean,
  after?: () => void
): boolean {
  for (let i = 0; i < 60 && !done(); i++) {
    const button = [...root.querySelectorAll<HTMLElement>(MORE_BUTTON)].find(
      b =>
        moreLeft(b) &&
        Boolean(
          target.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
        )
    );
    if (!(button && showMore(button))) break;
    after?.();
  }
  return done();
}
