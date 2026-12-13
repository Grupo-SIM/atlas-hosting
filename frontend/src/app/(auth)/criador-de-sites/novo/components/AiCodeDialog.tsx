"use client";

import {
  CODE_LANGUAGES,
  type CodeLanguage,
  codeLanguage,
  type Site,
  siteCode,
} from "@repo/site-builder";
import { Check, Code, Copy, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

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
      <DialogTrigger className="flex h-7 items-center gap-1.5 rounded-[7px] border border-[#2c2c30] px-3 text-[12.5px] hover:bg-[#222225]">
        <Code className="size-[13px]" />
        Código
      </DialogTrigger>
      <DialogContent className="flex h-[min(720px,88dvh)] w-[calc(100%-24px)] max-w-5xl flex-col gap-0 overflow-hidden rounded-xl border-[#2a2a2e] bg-[#1e1e21] p-0 text-[#ededed]">
        {open && <CodeFiles site={site} siteId={siteId} />}
      </DialogContent>
    </Dialog>
  );
}

function CodeFiles({ site, siteId }: { site: Site; siteId: string }) {
  const [language, setLanguage] = useState<CodeLanguage>(codeLanguage(site).id);
  const [path, setPath] = useState("");
  const [copied, setCopied] = useState(false);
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

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-[#2a2a2e] border-b py-3 pr-12 pl-4">
        <div className="mr-auto min-w-0">
          <DialogTitle className="font-medium text-[15px]">
            Código do projeto
          </DialogTitle>
          <DialogDescription className="text-[#8a8a90] text-xs">
            Fica guardado no projeto e acompanha cada alteração. Trocar a
            linguagem não gasta créditos.
          </DialogDescription>
        </div>
        <select
          aria-label="Linguagem do código"
          className="h-8 rounded-[7px] border border-[#2c2c30] bg-[#242428] px-2 text-[13px] outline-none focus:border-[#3a3a40]"
          onChange={e => setLanguage(e.target.value as CodeLanguage)}
          value={language}
        >
          {CODE_LANGUAGES.map(l => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
        <a
          className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[#ededed] px-3 font-medium text-[#141416] text-[12.5px] hover:bg-white"
          download
          href={`/api/site-builder/sites/${siteId}/code?linguagem=${language}`}
        >
          <Download className="size-3.5" />
          Baixar .zip
        </a>
      </div>
      {missing.length > 0 && (
        <p className="border-[#2a2a2e] border-b px-4 py-2 text-[#e6c07b] text-xs">
          {missing.length === 1
            ? "1 bloco adicionado pelo editor não entra no código."
            : `${missing.length} blocos adicionados pelo editor não entram no código.`}{" "}
          Só as seções escritas pela Atlas IA são exportadas.
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <ul className="flex shrink-0 gap-0.5 overflow-auto border-[#2a2a2e] border-b p-2 sm:w-64 sm:flex-col sm:border-r sm:border-b-0">
          {files.map(f => (
            <li key={f.path}>
              <button
                aria-pressed={f === file}
                className={`w-full whitespace-nowrap rounded-md px-2.5 py-1.5 text-left font-mono text-xs sm:whitespace-normal sm:break-all ${f === file ? "bg-[#2c2c30] text-[#ededed]" : "text-[#8a8a90] hover:text-[#d4d4d8]"}`}
                onClick={() => setPath(f.path)}
                type="button"
              >
                {f.path}
              </button>
            </li>
          ))}
        </ul>
        <div className="relative min-h-0 min-w-0 flex-1">
          <pre className="h-full overflow-auto p-4 font-mono text-[#d4d4d8] text-[12px] leading-[1.65]">
            <code>{file.content}</code>
          </pre>
          <button
            aria-label="Copiar arquivo"
            className="absolute top-3 right-4 flex h-7 items-center gap-1.5 rounded-[7px] border border-[#2c2c30] bg-[#242428] px-2.5 text-[12px] hover:bg-[#2c2c30]"
            onClick={() => void copy()}
            type="button"
          >
            {copied ? (
              <Check className="size-3" />
            ) : (
              <Copy className="size-3" />
            )}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>
    </>
  );
}
