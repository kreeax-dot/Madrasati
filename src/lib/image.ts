/**
 * Compression d'image CÔTÉ CLIENT, avant l'upload.
 *
 * Pourquoi côté client et pas sur le serveur
 * ------------------------------------------
 * Une photo de téléphone fait 2 à 5 Mo. Jusqu'ici `uploadToBucket` stockait
 * l'octet brut, donc la même photo était :
 *   • téléversée en entier depuis un mobile algérien (uplink lent),
 *   • stockée en entier (1 Go de quota Storage sur le plan gratuit),
 *   • RE-TÉLÉCHARGÉE en entier à chaque consultation par chaque parent.
 *
 * C'est ce dernier point qui coûte : 150 familles × 20 photos × 3 Mo, c'est
 * 9 Go d'egress par mois pour UNE école, alors que le quota gratuit est de
 * 5 Go. Compresser à la source divise les trois coûts d'un coup, et rend
 * l'upload supportable en 3G.
 *
 * On reste sur l'API Canvas du navigateur : pas de dépendance native
 * (sharp), pas de cold start, et le travail se fait sur l'appareil.
 */

export type CompressOptions = {
  /** Côté le plus long, en pixels. Au-delà, l'image est réduite. */
  maxDimension?: number;
  /** Qualité JPEG/WebP, entre 0 et 1. */
  quality?: number;
  /** Au-delà de cette taille le résultat est retenté plus agressivement. */
  targetBytes?: number;
};

const DEFAULTS: Required<CompressOptions> = {
  // 1600 px suffit largement : l'app affiche au maximum une photo plein
  // écran sur un téléphone, et une galerie en vignettes.
  maxDimension: 1600,
  quality: 0.82,
  targetBytes: 350 * 1024,
};

/** Types qu'on sait recompresser. Le reste passe tel quel. */
const COMPRESSIBLE = /^image\/(jpe?g|png|webp)$/i;

/**
 * Renvoie une version compressée du fichier, ou le fichier d'origine si la
 * compression est impossible ou contre-productive.
 *
 * Ne lève jamais : un échec de compression ne doit pas empêcher l'envoi.
 */
export async function compressImage(
  file: File,
  options: CompressOptions = {},
): Promise<File> {
  const { maxDimension, quality, targetBytes } = { ...DEFAULTS, ...options };

  try {
    if (typeof document === "undefined") return file;
    if (!COMPRESSIBLE.test(file.type)) return file;
    // Déjà léger : recompresser ne ferait que dégrader.
    if (file.size <= targetBytes) return file;

    const bitmap = await loadBitmap(file);
    const { width, height } = fitWithin(
      bitmap.width,
      bitmap.height,
      maxDimension,
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap as CanvasImageSource, 0, 0, width, height);
    if ("close" in bitmap && typeof bitmap.close === "function") bitmap.close();

    // WebP quand le navigateur sait l'encoder (~30 % de moins que JPEG),
    // sinon JPEG. On ne garde jamais le PNG : sur une photo il est énorme.
    const mime = canSupport("image/webp") ? "image/webp" : "image/jpeg";

    let blob = await toBlob(canvas, mime, quality);
    // Une seule passe supplémentaire si on est encore très au-dessus de la
    // cible — inutile d'itérer longtemps, on cherche un ordre de grandeur.
    if (blob && blob.size > targetBytes * 2) {
      const retry = await toBlob(canvas, mime, Math.max(0.5, quality - 0.2));
      if (retry && retry.size < blob.size) blob = retry;
    }

    if (!blob || blob.size >= file.size) return file;

    return new File([blob], renameTo(file.name, mime), {
      type: mime,
      lastModified: Date.now(),
    });
  } catch (err) {
    console.warn("[compressImage] échec, envoi du fichier d'origine:", err);
    return file;
  }
}

/** Taille lisible, pour informer l'utilisateur de ce qui a été gagné. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

// ─── internes ───────────────────────────────────────────────────────────────

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  // createImageBitmap applique l'orientation EXIF et décode hors du thread
  // principal — sans lui, les photos prises en portrait arrivent couchées.
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, {
        imageOrientation: "from-image",
      } as ImageBitmapOptions);
    } catch {
      /* certains navigateurs ignorent l'option : on retombe sur <img> */
    }
  }
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("décodage image impossible"));
    };
    img.src = url;
  });
}

function fitWithin(w: number, h: number, max: number) {
  if (w <= max && h <= max) return { width: w, height: h };
  const ratio = w > h ? max / w : max / h;
  return { width: Math.round(w * ratio), height: Math.round(h * ratio) };
}

function toBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

function canSupport(mime: string): boolean {
  try {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    return c.toDataURL(mime).startsWith(`data:${mime}`);
  } catch {
    return false;
  }
}

function renameTo(name: string, mime: string): string {
  const ext = mime === "image/webp" ? "webp" : "jpg";
  const base = name.replace(/\.[^.]+$/, "") || "photo";
  return `${base}.${ext}`;
}

/**
 * Compresse en place le fichier porté par `field` dans un FormData.
 *
 * Pensé pour les formulaires : on récupère le File, on le remplace par sa
 * version compressée, et le reste du formulaire part inchangé. Si le champ
 * est vide ou non compressible, le FormData n'est pas modifié.
 *
 * Renvoie ce qui a été gagné, pour pouvoir l'afficher à l'utilisateur.
 */
export async function compressFormImage(
  fd: FormData,
  field: string,
  options: CompressOptions = {},
): Promise<{ before: number; after: number } | null> {
  const value = fd.get(field);
  if (!(value instanceof File) || value.size === 0) return null;
  const compressed = await compressImage(value, options);
  if (compressed === value) return null;
  fd.set(field, compressed);
  return { before: value.size, after: compressed.size };
}
