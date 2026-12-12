import { useEffect, useState } from 'react'
import type { Brand, BrandImageSlot, Lesson } from '../types'
import { BRAND_IMAGE_SLOTS } from '../types'
import { loadBrandImageUrl } from '../imageDb'
import { loadVideoUrl } from '../videoDb'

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
