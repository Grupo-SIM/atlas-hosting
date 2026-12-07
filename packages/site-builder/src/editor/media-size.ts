import { useEffect, useState } from "react";

/** Lê as dimensões da mídia (imagem ou vídeo) no navegador; `null` enquanto carrega, `"erro"` se não abrir. */
export function useMediaSize(src: string, isVideo: boolean) {
  const [size, setSize] = useState<{ h: number; w: number } | "erro" | null>(
    null
  );
  useEffect(() => {
    setSize(null);
    if (isVideo) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () =>
        setSize(
          v.videoWidth && v.videoHeight
            ? { h: v.videoHeight, w: v.videoWidth }
            : "erro"
        );
      v.onerror = () => setSize("erro");
      v.src = src;
      return () => {
        v.onloadedmetadata = null;
        v.onerror = null;
        v.src = "";
      };
    }
    const img = new Image();
    img.onload = () =>
      // SVG sem tamanho próprio vem com 0: nesse caso ele se ajusta ao espaço, sem corte a mostrar.
      setSize({ h: img.naturalHeight || 0, w: img.naturalWidth || 0 });
    img.onerror = () => setSize("erro");
    img.src = src;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src, isVideo]);
  return size;
}
