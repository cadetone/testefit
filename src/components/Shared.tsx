import { useEffect, useRef, useState } from 'react'
import type { Brand, BrandImageSlot, Lesson } from '../types'
import { BRAND_IMAGE_SLOTS } from '../types'
import { loadBrandImageUrl } from '../imageDb'
import { loadVideoUrl } from '../videoDb'

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

interface UploadButtonProps {
  /** Texto principal do botão, ex.: "Enviar imagem". */
  label: string
  /** Nome acessível completo, quando o rótulo visível é genérico. */
  ariaLabel?: string
  /** Formatos aceitos e tamanho máximo, ex.: "PNG/JPG até 5 MB". */
  hint: string
  accept: string
  /** Arquivo escolhido (controlado pelo pai, para limpar após salvar). */
  file: File | null
  /** Nome já salvo (ex.: vídeo atual da aula em edição), sem tamanho. */
  fallbackName?: string
  onFile: (file: File | null) => void
}

/**
 * Botão de upload no padrão do app: o input nativo do navegador
 * ("Escolher arquivo / Nenhum arquivo escolhido") fica escondido e quem
 * aparece é um botão grande, com borda tracejada e fundo tingido na cor
 * da marca, ícone de upload em círculo e o nome + tamanho do arquivo
 * escolhido. Funciona nos temas claro e escuro, seguindo a paleta.
 */
export function UploadButton({ label, ariaLabel, hint, accept, file, fallbackName, onFile }: UploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className="upload-btn"
        aria-label={ariaLabel || `${label} (${hint})`}
        onClick={() => inputRef.current?.click()}
      >
        <span className="upload-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4" />
            <path d="m6 10 6-6 6 6" />
            <path d="M4 20h16" />
          </svg>
        </span>
        <span className="upload-text">
          <span className="upload-title">{label}</span>
          <span className="upload-hint">{hint}</span>
          {file
            ? <span className="upload-file">{file.name} · {formatFileSize(file.size)}</span>
            : fallbackName
              ? <span className="upload-file">Arquivo atual: {fallbackName}</span>
              : null}
        </span>
      </button>
      <input
        ref={inputRef}
        className="upload-input"
        type="file"
        accept={accept}
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          onFile(e.target.files?.[0] || null)
          // Limpa o input para o mesmo arquivo poder ser escolhido de novo.
          e.target.value = ''
        }}
      />
    </>
  )
}

export function SafetyWarning({ brand }: { brand: Brand }) {
  return <div className="warning" role="note">⚠️ {brand.safetyWarning}</div>
}

export function ProgressRing({ percent, label }: { percent: number; label: string }) {
  const r = 54; const c = 2 * Math.PI * r
  const done = Math.max(0, Math.min(100, percent))
  return (
    <svg className="ring" viewBox="0 0 140 140" role="img" aria-label={label}>
      <circle className="track" cx="70" cy="70" r={r} />
      <circle className="value" cx="70" cy="70" r={r} strokeDasharray={c} strokeDashoffset={c - (c * done) / 100} />
      <text className="ring-text" x="70" y="68">{Math.round(done)}%</text>
      <text className="ring-sub" x="70" y="90">concluído</text>
    </svg>
  )
}

export function BrandLogo({ brand, small }: { brand: Brand; small?: boolean }) {
  if (brand.logoDataUrl) return <img src={brand.logoDataUrl} className={small ? 'brand-logo small' : 'brand-logo'} alt={brand.name} />
  if (brand.isDefault) {
    return (<>
      <img src="/logo-stayfit60.png" className={(small ? 'brand-logo small' : 'brand-logo') + ' brand-logo--light'} alt={`${brand.name} — ${brand.slogan}`} />
      <img src="/logo-stayfit60-dark.png" className={(small ? 'brand-logo small' : 'brand-logo') + ' brand-logo--dark'} alt="" aria-hidden="true" />
    </>)
  }
  return <span className="brand-wordmark">{brand.name}</span>
}

/** Player interno: vídeo enviado pelo professor, sem link externo. */
export function LessonVideo({ lesson }: { lesson: Lesson }) {
  const [url, setUrl] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    let alive = true; let objectUrl: string | null = null
    if (lesson.videoFileId) {
      loadVideoUrl(lesson.videoFileId).then((u) => {
        if (!alive) { if (u) URL.revokeObjectURL(u); return }
        objectUrl = u; setUrl(u); setMissing(!u)
      })
    }
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [lesson.videoFileId])

  if (url) {
    return <div className="video-wrap"><video src={url} controls playsInline title={lesson.title} /></div>
  }
  if (lesson.videoFileId && !missing) return <p className="muted">Carregando vídeo…</p>
  if (lesson.videoUrl) {
    return <p className="warning">Esta aula ainda está com link antigo. O professor precisa enviar o arquivo de vídeo na área do professor para ela tocar dentro do app.</p>
  }
  return <p className="muted">O vídeo desta aula ainda não foi publicado pelo professor.</p>
}

export function categoryName(db: { categories: { id: string; name: string }[] }, lesson: Lesson): string {
  return db.categories.find((c) => c.id === lesson.categoryId)?.name || 'Aula'
}

/**
 * Imagem editável da marca num dos 7 espaços ("Imagens do app").
 * Personalizada vem do IndexedDB; oculta não aparece; padrão só existe
 * para a marca padrão (StayFit60+) — outra marca sem imagem enviada
 * NUNCA mostra imagem do StayFit60+.
 */
export function BrandImage({ brand, slot }: { brand: Brand; slot: BrandImageSlot }) {
  const meta = BRAND_IMAGE_SLOTS.find((x) => x.key === slot)
  const state = brand.images?.[slot]
  const [customUrl, setCustomUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true; let objectUrl: string | null = null
    if (state?.mode === 'custom' && state.fileId) {
      loadBrandImageUrl(state.fileId).then((u) => {
        if (!alive) { if (u) URL.revokeObjectURL(u); return }
        objectUrl = u; setCustomUrl(u)
      })
    } else setCustomUrl(null)
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [state?.mode, state?.fileId])
  if (!meta || state?.mode === 'hidden') return null
  if (state?.mode === 'custom') {
    return customUrl
      ? <img src={customUrl} className={meta.className} alt={meta.alt} loading="lazy" />
      : null
  }
  if (!brand.isDefault) return null
  return <img src={meta.defaultSrc} className={meta.className} alt={meta.alt} loading="lazy" />
}
