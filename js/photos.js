import { icon } from './icons.js';

const storeName = 'photos';

function openPhotos() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('medehoru', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function usePhotos(mode, operation) {
  const db = await openPhotos();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const request = operation(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

// 写真は小さくしてから、Blob ではなく ArrayBuffer で保存する（Safari のプライベートな状態でも保存できるように）
async function shrink(file, max = 900) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob || file;
  } catch {
    return file;
  }
}

export async function savePhoto(id, file) {
  try {
    const small = await shrink(file);
    const record = { type: small.type || 'image/jpeg', data: await small.arrayBuffer() };
    await usePhotos('readwrite', (store) => store.put(record, id));
    return true;
  } catch {
    return false;
  }
}

export async function deletePhoto(id) {
  try {
    await usePhotos('readwrite', (store) => store.delete(id));
    return true;
  } catch {
    return false;
  }
}

export function setCardArt(parent, card) {
  parent.insertAdjacentHTML('afterbegin', icon(card.icon));
  if (!card.photo) return;
  const fallback = parent.firstElementChild;
  void showPhoto(fallback, card.id);
}

async function showPhoto(fallback, id) {
  try {
    const photo = await usePhotos('readonly', (store) => store.get(id));
    if (!photo || !fallback.isConnected) return;
    const image = new Image();
    image.className = 'icon card-photo';
    image.alt = '';
    const blob = photo instanceof Blob ? photo : new Blob([photo.data], { type: photo.type });
    const url = URL.createObjectURL(blob);
    image.onload = () => {
      URL.revokeObjectURL(url);
      fallback.replaceWith(image);
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
  } catch {
    // 写真を読み込めないときはアイコンで表示を続ける。
  }
}
