export interface ShotFile {
  filename: string;
  url: string;
}

const maxImageBytes = 20 * 1024 * 1024;
const storedImagePrefix = 'craft-lab-image:';
const imageType = /^image\/(?:png|jpe?g|webp|gif|svg\+xml)$/i;
const imageExtension = /\.(png|jpe?g|webp|gif|svg)$/i;

function fileType(file: File) {
  if (imageType.test(file.type)) return file.type;
  const extension = imageExtension.exec(file.name)?.[1].toLowerCase();
  if (!extension) return null;
  return `image/${extension === 'svg' ? 'svg+xml' : extension === 'jpg' ? 'jpeg' : extension}`;
}

function imageStorage<Result>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<Result>) {
  return new Promise<Result>((resolve, reject) => {
    const open = indexedDB.open('craft-lab-canvas', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('images');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction('images', mode);
      const operation = request(transaction.objectStore('images'));
      transaction.oncomplete = () => { database.close(); resolve(operation.result); };
      transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  });
}

export function isStoredCanvasImage(url: string) {
  return url.startsWith(storedImagePrefix);
}

export function readStoredCanvasImage(url: string): Promise<string | undefined> {
  return imageStorage('readonly', (store) => store.get(url));
}

export function isImageTransfer(transfer: DataTransfer) {
  return Array.from(transfer.items).some((item) => item.kind === 'file' && (!item.type || item.type.startsWith('image/')))
    || Array.from(transfer.files).some((file) => file.type.startsWith('image/') || imageExtension.test(file.name));
}

function readImageData(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function importCanvasImage(slug: string, file: File) {
  const type = fileType(file);
  if (!type || !file.size || file.size > maxImageBytes) throw new Error('Invalid image file');
  const dataUrl = await readImageData(file.slice(0, file.size, type));
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const filename = file.name || `reference.${type.split('/')[1].replace('+xml', '')}`;
  const response = await fetch(`/api/studies/${slug}/shots`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename, dataUrl }),
  }).catch(() => null);
  if (response?.status === 201) {
    const { shot, shots }: { shot: ShotFile; shots: ShotFile[] } = await response.json();
    return { shot, shots, width, height };
  }
  if (response && !response.ok && ![404, 405, 501].includes(response.status)) throw new Error('Image upload failed');
  if (response?.headers.get('Content-Type')?.includes('application/json')) {
    const result = await response.json();
    if (result.code === 'studyMissing') throw new Error('Study directory not found');
  }
  const url = `${storedImagePrefix}${crypto.randomUUID()}`;
  await imageStorage('readwrite', (store) => store.put(dataUrl, url));
  return { shot: { filename, url }, width, height };
}
