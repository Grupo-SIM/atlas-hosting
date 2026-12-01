/** `heic-decode` (libheif em WebAssembly) não traz tipos: só o que o upload de imagem usa. */
declare module "heic-decode" {
  interface DecodedHeic {
    /** Pixels RGBA, 4 bytes por pixel, já com a rotação/espelho do arquivo aplicados. */
    data: Uint8ClampedArray;
    height: number;
    width: number;
  }
  /** Decodifica a imagem principal do HEIC/HEIF. */
  function decode(input: {
    buffer: ArrayBuffer | Uint8Array;
  }): Promise<DecodedHeic>;
  export default decode;
}
