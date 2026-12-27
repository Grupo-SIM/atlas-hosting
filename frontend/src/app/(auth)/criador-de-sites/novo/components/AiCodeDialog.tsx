"use client";

import {
  CODE_LANGUAGES,
  type CodeLanguage,
  codeLanguage,
  type Site,
  siteCode,
} from "@repo/site-builder";
import {
  Braces,
  Code,
  Download,
  FileCode2,
  FileText,
  Hash,
} from "lucide-react";
import { memo, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "./AiMessageText";
import { highlight, type TokenKind } from "./ai-highlight";

const COLOR: Record<TokenKind, string> = {
  attr: "text-violet-700 dark:text-violet-300",
  comment: "text-muted-foreground italic",
  keyword: "text-pink-700 dark:text-pink-300",
  number: "text-amber-700 dark:text-amber-300",
  string: "text-emerald-700 dark:text-emerald-300",
  tag: "text-sky-700 dark:text-sky-300",
};

function FileIcon({ path }: { path: string }) {
  const Icon = path.endsWith(".css")
    ? Hash
    : path.endsWith(".json")
      ? Braces
      : /\.(md|txt)$/.test(path)
        ? FileText
        : FileCode2;
  return <Icon className="size-4 shrink-0 text-muted-foreground" />;
}

/** Arquivo com cores e número de linha; os números ficam presos à esquerda na rolagem lateral. */
const CodeView = memo(function CodeView({
  content,
  path,
}: {
  content: string;
  path: string;
}) {
  const tokens = useMemo(() => highlight(path, content), [content, path]);
  const lines = content.replace(/\n$/, "").split("\n").length;
  return (
    <section
      aria-label={`Conteúdo de ${path}`}
      className="flex min-h-0 flex-1 items-start overflow-auto font-mono text-[12.5px] leading-[1.7] outline-none"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: área com rolagem, para rolar também pelo teclado
      tabIndex={0}
    >
      <pre
        aria-hidden="true"
        className="sticky left-0 min-h-full shrink-0 select-none bg-[color:var(--ai-modal)] py-4 pr-4 pl-5 text-right text-muted-foreground/60"
      >
        {Array.from({ length: lines }, (_, i) => i + 1).join("\n")}
      </pre>
      <pre className="py-4 pr-8 text-foreground/90">
        <code>
          {tokens.map((token, i) =>
            token.kind ? (
              <span className={COLOR[token.kind]} key={`${i}-${token.kind}`}>
                {token.text}
              </span>
            ) : (
              token.text
            )
          )}
        </code>
      </pre>
    </section>
  );
});

/** Botão "Código": arquivos do projeto na linguagem escolhida, para ver, copiar e baixar. */
export default function AiCodeDialog({
  site,
  siteId,
}: {
  site: Site;
  siteId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger className="flex h-9 items-center gap-1.5 rounded-[9px] border border-border bg-foreground/[0.03] px-3 font-medium text-[13px] hover:bg-accent">
        <Code className="size-[13px]" />
        Código
      </DialogTrigger>
      <DialogContent className="flex h-[min(800px,90dvh)] w-[calc(100%-24px)] max-w-6xl flex-col gap-0 overflow-hidden rounded-2xl border-border bg-card p-0 text-foreground sm:rounded-2xl">
        {open && <CodeFiles site={site} siteId={siteId} />}
      </DialogContent>
    </Dialog>
  );
}

function CodeFiles({ site, siteId }: { site: Site; siteId: string }) {
  const [language, setLanguage] = useState<CodeLanguage>(codeLanguage(site).id);
  const [path, setPath] = useState("");
  const { files, missing } = useMemo(
    () => siteCode(site, language),
    [site, language]
  );
  // O primeiro arquivo que interessa é o da página, não o package.json.
  const file =
    files.find(f => f.path === path) ??
    files.find(f =>
      /(^|\/)(App\.\w+|page\.jsx|app\.component\.ts)$/.test(f.path)
    ) ??
    files.find(f => /(^|\/)index\.(html|php|astro)$/.test(f.path)) ??
    files[0];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5 border-border border-b py-3.5 pr-14 pl-5">
        <div className="mr-auto min-w-0">
          <DialogTitle className="font-medium text-base">
            Código do projeto
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-[13px] text-muted-foreground">
            Fica guardado no projeto e acompanha cada alteração. Trocar a
            linguagem não gasta créditos.
          </DialogDescription>
        </div>
        <Select
          onValueChange={value => setLanguage(value as CodeLanguage)}
          value={language}
        >
          <SelectTrigger
            aria-label="Linguagem do código"
            className="h-9 w-[176px] rounded-[9px] border-border bg-foreground/[0.03] font-medium text-[13px] hover:bg-accent focus:ring-1 focus:ring-offset-0"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {CODE_LANGUAGES.map(l => (
              <SelectItem key={l.id} value={l.id}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <a
          className="flex h-9 items-center gap-1.5 rounded-[9px] bg-foreground px-3.5 font-semibold text-[13px] text-background hover:bg-foreground/90"
          download
          href={`/api/site-builder/sites/${siteId}/code?linguagem=${language}`}
        >
          <Download className="size-3.5" />
          Baixar .zip
        </a>
      </div>
      {missing.length > 0 && (
        <p className="border-border border-b px-4 py-2 text-amber-600 text-xs dark:text-amber-300">
          {missing.length === 1
            ? "1 bloco adicionado pelo editor não entra no código."
            : `${missing.length} blocos adicionados pelo editor não entram no código.`}{" "}
          Só as seções escritas pela Atlas IA são exportadas.
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <ul
          aria-label="Arquivos"
          className="flex shrink-0 gap-1 overflow-auto border-border border-b p-2.5 sm:w-60 sm:flex-col sm:border-r sm:border-b-0"
        >
          {files.map(f => {
            const at = f.path.lastIndexOf("/") + 1;
            return (
              <li key={f.path}>
                <button
                  aria-pressed={f === file}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] ${f === file ? "bg-accent" : "hover:bg-accent/60"}`}
                  onClick={() => setPath(f.path)}
                  title={f.path}
                  type="button"
                >
                  <FileIcon path={f.path} />
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate font-medium">
                      {f.path.slice(at)}
                    </span>
                    {at > 0 && (
                      <span className="truncate text-muted-foreground text-xs">
                        {f.path.slice(0, at - 1)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-border border-b px-5">
            <span className="truncate text-[13px] text-muted-foreground">
              {file.path}
            </span>
            <CopyButton label="Copiar" text={file.content} />
          </div>
          <CodeView
            content={file.content}
            key={`${language}-${file.path}`}
            path={file.path}
          />
        </div>
      </div>
    </>
  );
}
