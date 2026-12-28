"use client";

import { ArrowUpRight, Globe2, type LucideIcon, Server } from "lucide-react";
import Link from "next/link";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type OfferModalProps = {
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

const OPTIONS: {
  href: string;
  icon: LucideIcon;
  text: string;
  title: string;
}[] = [
  {
    href: "/domains/search",
    icon: Globe2,
    text: "Encontre o endereço ideal.",
    title: "Ganhar em domínios",
  },
  {
    href: "/vps",
    icon: Server,
    text: "Conheça nossos planos VPS.",
    title: "Ganhar em hospedagem",
  },
];

/** O modal abre fora da landing (portal no body), então as cores dela (`atlas.css`) vão escritas aqui. */
export function OfferModal({ onOpenChange, open }: OfferModalProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[600px] gap-7 overflow-hidden rounded-[28px] border-[#e9f1fb]/10 bg-[#060b16] p-6 text-[#e9f1fb] shadow-[0_40px_120px_-24px_rgba(21,151,240,0.35),inset_0_1px_0_rgba(233,241,251,0.08)] sm:rounded-[28px] sm:p-9 [&>button]:top-5 [&>button]:right-5 [&>button]:flex [&>button]:size-9 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:border [&>button]:border-[#e9f1fb]/10 [&>button]:bg-[#e9f1fb]/5 [&>button]:text-[#e9f1fb]">
        {/* Luz azul que nasce atrás do título, como o globo da página. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 h-80 bg-[radial-gradient(closest-side,rgba(21,151,240,0.38),transparent)]"
        />

        <DialogHeader className="relative space-y-3 pr-10 text-left">
          <DialogTitle className="text-balance font-medium text-[28px] leading-[1.08] tracking-[-0.03em] sm:text-[36px]">
            Ganhe créditos no <span className="text-[#3aa9f5]">Vale Bônus</span>{" "}
            agora
          </DialogTitle>
          <DialogDescription className="text-[#8d98ad] text-[15px]">
            Escolha o que você deseja contratar.
          </DialogDescription>
        </DialogHeader>

        <div className="relative grid gap-3 sm:grid-cols-2">
          {OPTIONS.map(({ href, icon: Icon, text, title }) => (
            <Link
              className="group relative flex items-center gap-4 overflow-hidden rounded-[20px] border border-[#e9f1fb]/10 bg-[#e9f1fb]/[0.03] p-4 outline-none transition duration-300 ease-out hover:border-[#1597f0]/60 hover:bg-[#1597f0]/[0.09] focus-visible:border-[#1597f0] focus-visible:ring-2 focus-visible:ring-[#1597f0]/50 motion-safe:hover:-translate-y-0.5 sm:min-h-[196px] sm:flex-col sm:items-start sm:p-5"
              href={href}
              key={href}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#4b9dff] to-[#1171c9] text-white shadow-[0_10px_28px_-8px_rgba(21,151,240,0.8),inset_0_1px_0_rgba(255,255,255,0.35)]">
                <Icon aria-hidden className="size-[22px]" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1 sm:mt-auto sm:flex-none">
                <span className="block font-medium text-[17px] tracking-[-0.01em]">
                  {title}
                </span>
                <span className="mt-1 block text-[#8d98ad] text-sm">
                  {text}
                </span>
              </span>
              <ArrowUpRight
                aria-hidden
                className="size-5 shrink-0 text-[#5d6a80] transition duration-300 ease-out group-hover:text-[#3aa9f5] motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 sm:absolute sm:top-5 sm:right-5"
              />
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
