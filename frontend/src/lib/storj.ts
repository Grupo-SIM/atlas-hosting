import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";
import { imageFileKind, storedImageExt } from "@/lib/site-builder/image-format";

const ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID;
const SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY;
const GARANT_ACCESS = process.env.AWS_ACCESS_GRANT;
const ENDPOINT = process.env.AWS_S3_ENDPOINT;
const BUCKET = process.env.AWS_BUCKET_NAME;
const REGION = process.env.AWS_REGION || "US1";

const s3Client = new S3Client({
  credentials: {
    accessKeyId: ACCESS_KEY_ID || "",
    secretAccessKey: SECRET_ACCESS_KEY || "",
  },
  endpoint: ENDPOINT,
  forcePathStyle: true,
  region: REGION,
});

export async function uploadProfilePicture(
  file: Buffer | ArrayBuffer,
  fileName: string
) {
  if (!ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !BUCKET || !ENDPOINT) {
    throw new Error("Configurações do Storj incompletas no .env");
  }

  const buffer = file instanceof ArrayBuffer ? Buffer.from(file) : file;

  // Processamento de imagem com Sharp
  const processedBuffer = await sharp(buffer)
    .resize(400, 400, {
      fit: "cover",
      position: "center",
    })
    .webp({ quality: 80 })
    .toBuffer();

  const key = `avatars/${uuidv4()}.webp`;

  const upload = new Upload({
    client: s3Client,
    params: {
      Body: processedBuffer,
      Bucket: BUCKET,
      ContentType: "image/webp",
      Key: key,
    },
  });

  await upload.done();
  return key;
}

export function getStorjUrl(key: string | null) {
  if (!key) return null;
  if (key.startsWith("http")) return key;

  return `https://link.storjshare.io/s/${GARANT_ACCESS}/${BUCKET}/${key}?wrap=0`;
}

export async function deleteFile(key: string) {
  if (!key) return;

  try {
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: BUCKET,
        Key: key,
      })
    );
  } catch (error) {
    console.error("Erro ao deletar arquivo no Storj:", error);
  }
}

/** Reduz para no máximo 1600px de largura e converte para WebP. */
const toSiteWebp = (input: Buffer) =>
  // `density` só vale para SVG: logos vetoriais pequenos saem nítidos em vez de uma bitmap de poucos pixels.
  sharp(input, { density: 192 })
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

/** HEIC/HEIF (iPhone, Mac) para JPEG: o `sharp` do servidor não decodifica HEVC. Carregado só quando precisa. */
async function heifToJpeg(input: Buffer): Promise<Buffer> {
  const { default: convert } = await import("heic-convert");
  // Os tipos do pacote pedem `ArrayBuffer`, mas o conversor percorre os bytes: precisa de `Uint8Array`/`Buffer`
  // (com um `ArrayBuffer` puro ele falha). Testado com uma foto HEIC real do iPhone.
  const bytes = new Uint8Array(input) as unknown as ArrayBuffer;
  return Buffer.from(
    await convert({ buffer: bytes, format: "JPEG", quality: 0.92 })
  );
}

/**
 * O que é gravado de uma imagem do Criador de Sites: GIF como veio (com a animação); HEIC/HEIF convertida; o resto
 * reduzido e em WebP. Separado do envio para dar para testar sem o armazenamento.
 */
export async function prepareSiteImage(
  buffer: Buffer
): Promise<{ body: Buffer; contentType: string; ext: "gif" | "webp" }> {
  const kind = imageFileKind(buffer);
  if (kind === "gif") {
    // Confere que é um GIF de verdade (o `sharp` lê o cabeçalho) e grava o arquivo original.
    await sharp(buffer, { animated: true }).metadata();
    return {
      body: buffer,
      contentType: "image/gif",
      ext: storedImageExt(kind),
    };
  }
  // Alguns HEIF (com AV1) o `sharp` lê direto; o do iPhone (HEVC) passa pelo conversor.
  const body =
    kind === "heif"
      ? await toSiteWebp(buffer).catch(async () =>
          toSiteWebp(await heifToJpeg(buffer))
        )
      : await toSiteWebp(buffer);
  return { body, contentType: "image/webp", ext: storedImageExt(kind) };
}

/**
 * Imagem de site do Criador de Sites: reduz para no máximo 1600px de largura e grava em WebP. HEIC/HEIF (fotos do
 * iPhone e do Mac) é convertida antes; GIF é gravado como veio, para não perder a animação. `key` escolhe onde
 * gravar (como na pasta da biblioteca da conta), terminada na extensão de `storedImageExt` (`.gif` ou `.webp`);
 * sem ela, vai para a pasta geral.
 */
export async function uploadSiteBuilderImage(
  file: Buffer | ArrayBuffer,
  key?: string
) {
  if (!ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !BUCKET || !ENDPOINT) {
    throw new Error("Configurações do Storj incompletas no .env");
  }

  const buffer = file instanceof ArrayBuffer ? Buffer.from(file) : file;
  const image = await prepareSiteImage(buffer);
  const finalKey = key ?? `site-builder/${uuidv4()}.${image.ext}`;

  const upload = new Upload({
    client: s3Client,
    params: {
      Body: image.body,
      Bucket: BUCKET,
      ContentType: image.contentType,
      Key: finalKey,
    },
  });

  await upload.done();
  return finalKey;
}

const FONT_TYPES: Record<string, string> = {
  otf: "font/otf",
  ttf: "font/ttf",
  woff: "font/woff",
  woff2: "font/woff2",
};

/** Fonte de site do Criador de Sites (arquivo cru, sem processamento). Devolve a chave no bucket. */
export async function uploadSiteBuilderFont(
  file: Buffer | ArrayBuffer,
  ext: keyof typeof FONT_TYPES
) {
  if (!ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !BUCKET || !ENDPOINT) {
    throw new Error("Configurações do Storj incompletas no .env");
  }

  const body = file instanceof ArrayBuffer ? Buffer.from(file) : file;
  const key = `site-builder/fonts/${uuidv4()}.${ext}`;
  const upload = new Upload({
    client: s3Client,
    params: {
      Body: body,
      Bucket: BUCKET,
      ContentType: FONT_TYPES[ext],
      Key: key,
    },
  });

  await upload.done();
  return key;
}

const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
};

/** Vídeo de anúncio do Criador de Sites (arquivo cru). Devolve a chave no bucket; a extensão fica na chave. */
export async function uploadSiteBuilderVideo(
  file: Buffer | ArrayBuffer,
  ext: keyof typeof VIDEO_TYPES,
  /** Onde gravar (na pasta da biblioteca da conta, terminada em `.${ext}`); sem ela, vai para a pasta geral. */
  key = `site-builder/ads/${uuidv4()}.${ext}`
) {
  if (!ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !BUCKET || !ENDPOINT) {
    throw new Error("Configurações do Storj incompletas no .env");
  }

  const body = file instanceof ArrayBuffer ? Buffer.from(file) : file;
  const upload = new Upload({
    client: s3Client,
    params: {
      Body: body,
      Bucket: BUCKET,
      ContentType: VIDEO_TYPES[ext],
      Key: key,
    },
  });

  await upload.done();
  return key;
}

/** Arquivos de uma pasta do bucket (até `max`), com tamanho e data. */
export async function listFiles(
  prefix: string,
  max = 2000
): Promise<{ key: string; lastModified?: Date; size: number }[]> {
  if (!ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !BUCKET || !ENDPOINT) {
    throw new Error("Configurações do Storj incompletas no .env");
  }
  const out: { key: string; lastModified?: Date; size: number }[] = [];
  let token: string | undefined;
  do {
    const page = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        ContinuationToken: token,
        MaxKeys: 1000,
        Prefix: prefix,
      })
    );
    for (const o of page.Contents ?? []) {
      if (o.Key)
        out.push({
          key: o.Key,
          lastModified: o.LastModified,
          size: o.Size ?? 0,
        });
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token && out.length < max);
  return out.slice(0, max);
}

/** Apaga o arquivo e avisa se não deu (a biblioteca precisa saber, ao contrário de `deleteFile`). */
export async function removeFile(key: string): Promise<void> {
  await s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

/** Grava um texto (ex.: JSON de um elemento salvo) no bucket. */
export async function putText(
  key: string,
  body: string,
  contentType = "application/json"
): Promise<void> {
  if (!ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !BUCKET || !ENDPOINT) {
    throw new Error("Configurações do Storj incompletas no .env");
  }
  await s3Client.send(
    new PutObjectCommand({
      Body: body,
      Bucket: BUCKET,
      ContentType: contentType,
      Key: key,
    })
  );
}

/** Lê um arquivo de texto do bucket. */
export async function getText(key: string): Promise<string> {
  const out = await s3Client.send(
    new GetObjectCommand({ Bucket: BUCKET, Key: key })
  );
  return (await out.Body?.transformToString("utf-8")) ?? "";
}
