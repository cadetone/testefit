/**
 * Vídeos das aulas guardados no IndexedDB do navegador (não no localStorage,
 * que é pequeno demais para vídeo). Limite: 50 MB por arquivo.
 *
 * Limitação da versão standalone: o vídeo fica só neste navegador/aparelho.
 * Em produção, os arquivos devem ir para um serviço de vídeo (ex.: Cloudflare
 * Stream, Bunny) ou storage (Supabase Storage/S3) com URL assinada.
 */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024
export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']

const DB_NAME = 'testefit-videos'
const STORE = 'videos'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export function validateVideoFile(file: File): string {
  const extOk = /\.(mp4|webm|mov)$/i.test(file.name)
  if (!ACCEPTED_VIDEO_TYPES.includes(file.type) && !extOk) return 'Envie um vídeo MP4, WebM ou MOV.'
  if (file.size > MAX_VIDEO_BYTES) return 'O vídeo passou de 50 MB. Comprima o arquivo ou divida a aula em partes.'
  return ''
}

export async function saveVideo(fileId: string, file: File): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(file, fileId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function loadVideoUrl(fileId: string): Promise<string | null> {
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

export async function deleteVideo(fileId: string): Promise<void> {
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
