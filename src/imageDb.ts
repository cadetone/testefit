/**
 * Imagens editáveis da marca ("Imagens do app") guardadas no IndexedDB
 * do navegador — mesmo motivo dos vídeos: localStorage é pequeno e a
 * imagem não deve ir embutida no código/Git.
 *
 * Limitação da versão standalone: a imagem enviada fica só neste
 * navegador/aparelho. Em produção, deve ir para storage (Supabase
 * Storage/S3) com URL pública/assinada por marca.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']

const DB_NAME = 'testefit-images'
const STORE = 'images'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export function validateImageFile(file: File): string {
  const extOk = /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type) && !extOk) return 'Envie uma imagem PNG, JPG, WebP, GIF ou SVG.'
  if (file.size > MAX_IMAGE_BYTES) return 'A imagem passou de 5 MB. Envie uma versão menor.'
  return ''
}

export async function saveBrandImage(fileId: string, file: File): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(file, fileId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function loadBrandImageUrl(fileId: string): Promise<string | null> {
  if (!fileId) return null
  try {
    const db = await openDb()
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(fileId)
      req.onsuccess = () => resolve(req.result as Blob | undefined)
      req.onerror = () => reject(req.error)
    })
    return blob ? URL.createObjectURL(blob) : null
  } catch { return null }
}

export async function deleteBrandImage(fileId: string): Promise<void> {
  if (!fileId) return
  try {
    const db = await openDb()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(fileId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch { /* ignore */ }
}
