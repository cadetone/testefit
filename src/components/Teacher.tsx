import { useEffect, useState } from 'react'
import type { Brand, BrandImageSlot, Db, Lesson, Level, Plan, PlanPeriod, User } from '../types'
import { BRAND_IMAGE_SLOTS, BRAND_PALETTES, CATEGORY_TEMPLATES, CATEGORY_TEMPLATE_LABELS, LEVELS, WEEKDAYS } from '../types'
import { effectiveRole, emptyProgram, slugify } from '../store'
import { formatMoney, uid } from '../utils'
import { MAX_VIDEO_BYTES, saveVideo, validateVideoFile } from '../videoDb'
import { maskKey } from '../asaas'
import { BrandImage, UploadButton, categoryName } from './Shared'
import { applyBrandPalette, derivePalette } from '../theme'
import { deleteBrandImage, saveBrandImage, validateImageFile } from '../imageDb'

interface Props {
  db: Db; brand: Brand; user: User; theme: 'light' | 'dark'
  update: (fn: (db: Db) => Db) => void
  onSwitchBrand: (brandId: string) => void
  onDeleteBrand: (brandId: string) => string
  onDeleteLesson: (lessonId: string) => void
  onTestAsaas: () => Promise<string>
}

export default function Teacher({ db, brand, user, theme, update, onSwitchBrand, onDeleteBrand, onDeleteLesson, onTestAsaas }: Props) {
  const isAdmin = effectiveRole(user) === 'admin'
  const lessons = db.lessons.filter((l) => l.brandId === brand.id)
  const categories = db.categories.filter((c) => c.brandId === brand.id)
  const plans = db.plans.filter((p) => p.brandId === brand.id)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  // Aula
  const [editing, setEditing] = useState<Lesson | null>(null)
  const [title, setTitle] = useState(''); const [description, setDescription] = useState('')
  const [duration, setDuration] = useState(30); const [level, setLevel] = useState<Level>('Iniciante')
  const [categoryId, setCategoryId] = useState('')
  const [videoFile, setVideoFile] = useState<File | null>(null)

  // Marca
  const [brandForm, setBrandForm] = useState<Brand>(brand)
  const [newBrandName, setNewBrandName] = useState('')
  const [template, setTemplate] = useState('60+')
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [newCategory, setNewCategory] = useState('')
  // Arquivos escolhidos nos botões de upload (nome + tamanho no botão).
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [slotFiles, setSlotFiles] = useState<Partial<Record<BrandImageSlot, File | null>>>({})

  // Plano
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null)
  const [planName, setPlanName] = useState(''); const [planDesc, setPlanDesc] = useState('')
  const [planPrice, setPlanPrice] = useState(''); const [planPeriod, setPlanPeriod] = useState<PlanPeriod>('mensal')
  const [planBenefits, setPlanBenefits] = useState(''); const [planActive, setPlanActive] = useState(true)

  // Asaas
  const [asaasKey, setAsaasKey] = useState('')
  const [asaasEnv, setAsaasEnv] = useState<'sandbox' | 'producao'>(brand.asaas.env)

  // Mantém o formulário da marca em sincronia ao trocar de marca.
  const [formBrandId, setFormBrandId] = useState(brand.id)
  if (formBrandId !== brand.id) { setFormBrandId(brand.id); setBrandForm(brand); setAsaasEnv(brand.asaas.env); setDeleteConfirm(''); setLogoFile(null); setSlotFiles({}) }

  // Prévia ao vivo da paleta: veste a tela inteira; sair sem salvar reverte.
  useEffect(() => {
    applyBrandPalette(brandForm, theme)
    return () => applyBrandPalette(brand, theme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandForm.color, brandForm.secondaryColor, brandForm.lightBg, brandForm.darkBg, theme])

  function flash(m: string) { setMsg(m); setError('') }
  function fail(m: string) { setError(m); setMsg('') }

  async function saveLesson(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return fail('Digite o título da aula.')
    const catId = categoryId || categories[0]?.id || ''
    if (!catId) return fail('Crie uma categoria antes de cadastrar a aula.')
    let videoFileId = editing?.videoFileId || ''
    let videoName = editing?.videoName || ''
    if (videoFile) {
      const problem = validateVideoFile(videoFile)
      if (problem) return fail(problem)
      videoFileId = editing?.videoFileId || `video-${uid()}`
      try { await saveVideo(videoFileId, videoFile) } catch { return fail('Não foi possível guardar o vídeo neste navegador. Verifique o espaço disponível.') }
      videoName = videoFile.name
    }
    const lesson: Lesson = {
      id: editing?.id || uid(), brandId: brand.id, title: title.trim(), description: description.trim(),
      durationMin: Math.max(1, duration || 1), level, categoryId: catId,
      videoFileId, videoName, videoUrl: videoFileId ? '' : (editing?.videoUrl || ''),
      createdAt: editing?.createdAt || new Date().toISOString(),
    }
    update((prev) => ({ ...prev, lessons: prev.lessons.some((l) => l.id === lesson.id) ? prev.lessons.map((l) => (l.id === lesson.id ? lesson : l)) : [...prev.lessons, lesson] }))
    setEditing(null); setTitle(''); setDescription(''); setVideoFile(null)
    flash('Aula salva. O vídeo toca dentro do app, sem link externo.')
  }

  function editLesson(l: Lesson) {
    setEditing(l); setTitle(l.title); setDescription(l.description); setDuration(l.durationMin)
    setLevel(l.level); setCategoryId(l.categoryId); setVideoFile(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function moveLesson(id: string, dir: -1 | 1) {
    update((prev) => {
      const brandLessons = prev.lessons.filter((l) => l.brandId === brand.id)
      const idx = brandLessons.findIndex((l) => l.id === id)
      const next = idx + dir
      if (idx < 0 || next < 0 || next >= brandLessons.length) return prev
      const reordered = [...brandLessons]
      const [item] = reordered.splice(idx, 1); reordered.splice(next, 0, item)
      let i = 0
      return { ...prev, lessons: prev.lessons.map((l) => (l.brandId === brand.id ? reordered[i++] : l)) }
    })
  }

  function saveBrand(e: React.FormEvent) {
    e.preventDefault()
    if (!brandForm.name.trim()) return fail('Digite o nome da marca.')
    update((prev) => ({ ...prev, brands: prev.brands.map((b) => (b.id === brand.id ? { ...brandForm, name: brandForm.name.trim(), slug: b.isDefault ? b.slug : slugify(brandForm.name) } : b)) }))
    flash('Marca salva.')
  }

  async function onLogoChange(file: File | null) {
    setLogoFile(file)
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return fail('A logo precisa ter até 2 MB.')
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = reject; r.readAsDataURL(file)
    }).catch(() => '')
    if (dataUrl) setBrandForm({ ...brandForm, logoDataUrl: dataUrl })
  }

  function createBrand(e: React.FormEvent) {
    e.preventDefault()
    if (!newBrandName.trim()) return fail('Digite o nome da nova marca.')
    const id = `brand-${uid()}`
    const cats = (CATEGORY_TEMPLATES[template] || []).map((name) => ({ id: uid(), brandId: id, name }))
    const newBrand: Brand = {
      id, slug: slugify(newBrandName), name: newBrandName.trim(), slogan: '', audience: '',
      color: '#1d4ed8', secondaryColor: '', lightBg: '', darkBg: '', images: {}, heroTitle: `Bem-vindo ao ${newBrandName.trim()}`, heroText: 'Aulas online no seu ritmo, em casa.',
      safetyWarning: 'Antes de começar, consulte um médico. Pare se sentir dor, tontura ou falta de ar.',
      weeklyGoalMin: 150, whatsapp: '', logoDataUrl: '', ownerId: isAdmin ? null : user.id,
      isDefault: false, asaas: { env: 'sandbox', apiKey: '', lastSyncAt: '', lastSyncMessage: '' },
      createdAt: new Date().toISOString(),
    }
    update((prev) => ({
      ...prev,
      brands: [...prev.brands, newBrand],
      categories: [...prev.categories, ...cats],
      program: [...prev.program, ...emptyProgram(id)],
      // Professor que cria a marca passa a trabalhar nela; admin só alterna a visão.
      users: isAdmin ? prev.users : prev.users.map((u) => (u.id === user.id ? { ...u, brandId: id } : u)),
    }))
    setNewBrandName('')
    onSwitchBrand(id)
    flash(`Marca ${newBrand.name} criada. Complete os dados em Minha marca.`)
  }

  function deleteBrand() {
    const problem = onDeleteBrand(brand.id)
    if (problem) fail(problem); else { setDeleteConfirm(''); flash('Marca excluída. Você voltou para a marca padrão.') }
  }

  const derived = derivePalette(brandForm, theme)

  function colorField(
    label: string,
    field: 'color' | 'secondaryColor' | 'lightBg' | 'darkBg',
    resolved: string,
    allowAuto: boolean,
  ) {
    const value = brandForm[field]
    const automatic = allowAuto && !value
    return (
      <div className="color-row" key={field}>
        <div className="field">
          <label>{label}
            <input type="color" value={automatic ? resolved : value} disabled={automatic}
              onChange={(e) => setBrandForm({ ...brandForm, [field]: e.target.value })} />
          </label>
        </div>
        {allowAuto && (
          <label className="auto-toggle">
            <input type="checkbox" checked={automatic}
              onChange={(e) => setBrandForm({ ...brandForm, [field]: e.target.checked ? '' : resolved })} />
            Automática
          </label>
        )}
      </div>
    )
  }

  function slotStatus(slot: BrandImageSlot): string {
    const state = brandForm.images?.[slot]
    if (state?.mode === 'hidden') return 'Oculta — não aparece no app.'
    if (state?.mode === 'custom') return 'Personalizada — imagem enviada por você.'
    return brand.isDefault
      ? 'Padrão — imagem do StayFit60+.'
      : 'Sem imagem — esta marca não mostra imagem do StayFit60+.'
  }

  function setSlotImage(slot: BrandImageSlot, mode: 'default' | 'custom' | 'hidden', fileId: string) {
    const images = { ...(brandForm.images || {}), [slot]: { mode, fileId } }
    setBrandForm({ ...brandForm, images })
    update((prev) => ({ ...prev, brands: prev.brands.map((b) => (b.id === brand.id ? { ...b, images } : b)) }))
  }

  async function onSlotImageChange(slot: BrandImageSlot, file: File | null) {
    setSlotFiles((prev) => ({ ...prev, [slot]: file }))
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) return fail(problem)
    const fileId = `brandimg-${brand.id}-${slot}-${uid()}`
    try { await saveBrandImage(fileId, file) } catch { return fail('Não foi possível guardar a imagem neste navegador. Verifique o espaço disponível.') }
    const old = brandForm.images?.[slot]?.fileId
    if (old && old !== fileId) void deleteBrandImage(old)
    setSlotImage(slot, 'custom', fileId)
    flash('Imagem salva. Ela já aparece no app desta marca.')
  }

  function hideOrShowSlot(slot: BrandImageSlot) {
    setSlotFiles((prev) => ({ ...prev, [slot]: null }))
    const state = brandForm.images?.[slot]
    if (state?.mode === 'hidden') {
      setSlotImage(slot, state.fileId ? 'custom' : 'default', state.fileId || '')
      flash('Imagem visível de novo.')
    } else {
      setSlotImage(slot, 'hidden', state?.fileId || '')
      flash('Imagem oculta neste espaço.')
    }
  }

  function restoreSlotDefault(slot: BrandImageSlot) {
    setSlotFiles((prev) => ({ ...prev, [slot]: null }))
    const old = brandForm.images?.[slot]?.fileId
    if (old) void deleteBrandImage(old)
    setSlotImage(slot, 'default', '')
    flash(brand.isDefault ? 'Imagem padrão restaurada.' : 'Voltou ao padrão: sem imagem nesta marca.')
  }

  function savePlan(e: React.FormEvent) {
    e.preventDefault()
    const price = Number(planPrice.replace(',', '.'))
    if (!planName.trim()) return fail('Digite o nome do plano.')
    if (!price || price <= 0) return fail('Digite um preço válido, ex.: 79 ou 79,90.')
    const plan: Plan = {
      id: editingPlan?.id || uid(), brandId: brand.id, name: planName.trim(),
      description: planDesc.trim(), price, period: planPeriod,
      benefits: planBenefits.split('\n').map((b) => b.trim()).filter(Boolean),
      active: planActive, createdAt: editingPlan?.createdAt || new Date().toISOString(),
    }
    update((prev) => ({ ...prev, plans: prev.plans.some((p) => p.id === plan.id) ? prev.plans.map((p) => (p.id === plan.id ? plan : p)) : [...prev.plans, plan] }))
    setEditingPlan(null); setPlanName(''); setPlanDesc(''); setPlanPrice(''); setPlanBenefits(''); setPlanActive(true)
    flash('Plano salvo.')
  }

  function saveAsaasKey() {
    update((prev) => ({
      ...prev,
      brands: prev.brands.map((b) => (b.id === brand.id
        ? { ...b, asaas: { ...b.asaas, env: asaasEnv, apiKey: asaasKey.trim() || b.asaas.apiKey } } : b)),
    }))
    setAsaasKey('')
    flash('Configuração do Asaas salva neste navegador. Nunca faça commit da chave.')
  }

  async function testAsaas() {
    // Salva antes de testar, para o teste usar a chave recém-colada.
    if (asaasKey.trim() || asaasEnv !== brand.asaas.env) saveAsaasKey()
    try { flash(await onTestAsaas()) } catch (e) { fail(e instanceof Error ? e.message : 'Algo deu errado ao testar a chave.') }
  }

  const brandStudents = db.users.filter((u) => u.brandId === brand.id && u.role === 'aluno')
  const brandTeachers = db.users.filter((u) => u.brandId === brand.id && (u.role === 'professor'))

  return (
    <main>
      <h1>Área do professor</h1>
      <p>Marca atual: <strong>{brand.name}</strong>{isAdmin ? ' (administrador)' : ''}</p>
      {isAdmin && (
        <div className="field"><label>Alternar marca
          <select value={brand.id} onChange={(e) => onSwitchBrand(e.target.value)}>
            {db.brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.isDefault ? ' (padrão)' : ''}</option>)}
          </select></label></div>
      )}
      {msg && <p className="success" role="status">{msg}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <section className="card" aria-label="Aulas">
        <h2>{editing ? 'Editar aula' : 'Nova aula'}</h2>
        <form onSubmit={saveLesson}>
          <div className="field"><label>Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label></div>
          <div className="field"><label>Descrição<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></label></div>
          <div className="field"><label>Duração (minutos)<input type="number" min={1} value={duration} onChange={(e) => setDuration(Number(e.target.value))} /></label></div>
          <div className="field"><label>Nível
            <select value={level} onChange={(e) => setLevel(e.target.value as Level)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label></div>
          <div className="field"><label>Categoria
            <select value={categoryId || categories[0]?.id || ''} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label></div>
          <div className="field">
            <UploadButton
              label="Enviar vídeo da aula"
              hint={`MP4, WebM ou MOV · até ${Math.round(MAX_VIDEO_BYTES / 1024 / 1024)} MB`}
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
              file={videoFile}
              fallbackName={editing?.videoName || undefined}
              onFile={setVideoFile}
            />
            <p className="muted">Sem link do YouTube: o aluno assiste dentro do app. Nesta versão o arquivo fica guardado neste navegador.</p>
          </div>
          <button type="submit" className="btn block">{editing ? 'Salvar aula' : 'Cadastrar aula'}</button>
          {editing && <button type="button" className="btn secondary block" onClick={() => setEditing(null)}>Cancelar edição</button>}
        </form>

        <h3>Aulas de {brand.name} ({lessons.length})</h3>
        {lessons.length === 0 ? <p className="empty">Nenhuma aula ainda.</p> : lessons.map((l, i) => (
          <article className="card" key={l.id}>
            <div className="lesson-title">{l.title}</div>
            <div><span className="badge">{categoryName(db, l)}</span><span className="badge">{l.durationMin} min</span><span className="badge">{l.level}</span>
              <span className="badge">{l.videoFileId ? `Vídeo: ${l.videoName || 'enviado'}` : l.videoUrl ? 'Link antigo — envie o arquivo' : 'Sem vídeo'}</span></div>
            <div className="row">
              <button type="button" className="btn secondary small" onClick={() => editLesson(l)}>Editar</button>
              <button type="button" className="btn secondary small" aria-label="Mover aula para cima" disabled={i === 0} onClick={() => moveLesson(l.id, -1)}>↑</button>
              <button type="button" className="btn secondary small" aria-label="Mover aula para baixo" disabled={i === lessons.length - 1} onClick={() => moveLesson(l.id, 1)}>↓</button>
              <button type="button" className="btn danger small" onClick={() => { if (confirm(`Excluir a aula "${l.title}"?`)) onDeleteLesson(l.id) }}>Excluir</button>
            </div>
          </article>
        ))}
      </section>

      <section className="card" aria-label="Programa da semana">
        <h2>Programa de treino da semana</h2>
        {WEEKDAYS.map((day, i) => {
          const p = db.program.find((x) => x.brandId === brand.id && x.dayIndex === i)
          return (
            <div className="field" key={day}><label>{day}
              <select value={p?.lessonId || ''} onChange={(e) => update((prev) => ({ ...prev, program: prev.program.map((x) => (x.brandId === brand.id && x.dayIndex === i ? { ...x, lessonId: e.target.value || null } : x)) }))}>
                <option value="">Descanso</option>
                {lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
              </select></label></div>
          )
        })}
      </section>

      <section className="card" aria-label="Categorias">
        <h2>Categorias</h2>
        {categories.length === 0
          ? <p className="empty">Nenhuma categoria ainda.</p>
          : (
            <div className="list-stack">
              {categories.map((c) => {
                const count = lessons.filter((l) => l.categoryId === c.id).length
                return (
                  <div className="list-row" key={c.id}>
                    <div className="list-row-main">
                      <span className="list-row-name">{c.name}</span>
                      <span className="list-row-meta">{count} {count === 1 ? 'aula' : 'aulas'}</span>
                    </div>
                    <button type="button" className="btn danger small" aria-label={`Excluir categoria ${c.name}`} onClick={() => {
                      if (lessons.some((l) => l.categoryId === c.id)) return fail('Esta categoria tem aulas. Mova as aulas antes de excluir.')
                      update((prev) => ({ ...prev, categories: prev.categories.filter((x) => x.id !== c.id) }))
                    }}>Excluir</button>
                  </div>
                )
              })}
            </div>
          )}
        <form onSubmit={(e) => { e.preventDefault(); if (!newCategory.trim()) return; update((prev) => ({ ...prev, categories: [...prev.categories, { id: uid(), brandId: brand.id, name: newCategory.trim() }] })); setNewCategory('') }}>
          <div className="field"><label>Nova categoria<input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} /></label></div>
          <button type="submit" className="btn">Adicionar categoria</button>
        </form>
      </section>

      <section className="card" aria-label="Minha marca">
        <h2>Minha marca</h2>
        <form onSubmit={saveBrand}>
          <div className="field"><label>Nome<input value={brandForm.name} onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })} /></label></div>
          <div className="field"><label>Slogan<input value={brandForm.slogan} onChange={(e) => setBrandForm({ ...brandForm, slogan: e.target.value })} /></label></div>
          <div className="field"><label>Público-alvo<input value={brandForm.audience} onChange={(e) => setBrandForm({ ...brandForm, audience: e.target.value })} /></label></div>
          <h3>Paleta de cores</h3>
          <p className="muted">A paleta veste o app inteiro — fundo, cartões, textos, bordas, botões e navegação — nos temas claro e escuro. A prévia é ao vivo; sair sem salvar reverte.</p>
          <div className="palette-grid" role="group" aria-label="Paletas prontas">
            {BRAND_PALETTES.map((palette) => {
              const active = brandForm.color === palette.color
                && brandForm.secondaryColor === palette.secondaryColor
                && brandForm.lightBg === palette.lightBg
                && brandForm.darkBg === palette.darkBg
              return (
                <button type="button" key={palette.name} className={active ? 'palette-btn active' : 'palette-btn'}
                  onClick={() => setBrandForm({ ...brandForm, color: palette.color, secondaryColor: palette.secondaryColor, lightBg: palette.lightBg, darkBg: palette.darkBg })}>
                  <span className="palette-swatches" aria-hidden="true">
                    <span style={{ background: palette.color }} />
                    <span style={{ background: palette.secondaryColor }} />
                    <span style={{ background: palette.lightBg }} />
                    <span style={{ background: palette.darkBg }} />
                  </span>
                  {palette.name}
                </button>
              )
            })}
          </div>
          {colorField('Cor principal', 'color', derived.main, false)}
          {colorField('Cor secundária', 'secondaryColor', derived.secondary, true)}
          {colorField('Fundo do tema claro', 'lightBg', derived.lightBg, true)}
          {colorField('Fundo do tema escuro', 'darkBg', derived.darkBg, true)}
          <div className="field"><label>Título da tela inicial<input value={brandForm.heroTitle} onChange={(e) => setBrandForm({ ...brandForm, heroTitle: e.target.value })} /></label></div>
          <div className="field"><label>Texto da tela inicial<textarea value={brandForm.heroText} onChange={(e) => setBrandForm({ ...brandForm, heroText: e.target.value })} rows={2} /></label></div>
          <div className="field"><label>Aviso de segurança<textarea value={brandForm.safetyWarning} onChange={(e) => setBrandForm({ ...brandForm, safetyWarning: e.target.value })} rows={2} /></label></div>
          <div className="field"><label>Meta semanal (minutos)<input type="number" min={1} value={brandForm.weeklyGoalMin} onChange={(e) => setBrandForm({ ...brandForm, weeklyGoalMin: Number(e.target.value) })} /></label></div>
          <div className="field"><label>WhatsApp (com DDD)<input inputMode="tel" value={brandForm.whatsapp} onChange={(e) => setBrandForm({ ...brandForm, whatsapp: e.target.value })} /></label></div>
          <div className="field">
            <UploadButton
              label="Enviar imagem da logo"
              hint="PNG, JPG, WebP, GIF ou SVG · até 2 MB"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              file={logoFile}
              onFile={onLogoChange}
            />
          </div>
          {brandForm.logoDataUrl && <button type="button" className="btn secondary" onClick={() => { setBrandForm({ ...brandForm, logoDataUrl: '' }); setLogoFile(null) }}>Remover logo enviada</button>}
          <button type="submit" className="btn block">Salvar marca</button>
        </form>

        <h3>Imagens do app</h3>
        <p className="muted">Cada espaço onde entra imagem da marca pode receber a sua imagem, ficar oculto ou voltar ao padrão.
          Nesta versão a imagem enviada fica guardada neste navegador (IndexedDB, até 5 MB).</p>
        {BRAND_IMAGE_SLOTS.map((slot) => {
          const state = brandForm.images?.[slot.key]
          return (
            <div className="image-slot" key={slot.key}>
              <p><strong>{slot.label}</strong><br /><span className="muted">{slot.where}</span></p>
              <p className="slot-status">{slotStatus(slot.key)}</p>
              <BrandImage brand={brandForm} slot={slot.key} />
              <div className="field">
                <UploadButton
                  label="Enviar imagem"
                  ariaLabel={`Enviar imagem para ${slot.label} (PNG, JPG, WebP, GIF ou SVG, até 5 MB)`}
                  hint="PNG, JPG, WebP, GIF ou SVG · até 5 MB"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  file={slotFiles[slot.key] || null}
                  onFile={(file) => onSlotImageChange(slot.key, file)}
                />
              </div>
              <div className="row">
                <button type="button" className="btn secondary" onClick={() => hideOrShowSlot(slot.key)}>
                  {state?.mode === 'hidden' ? 'Mostrar' : 'Ocultar'}
                </button>
                <button type="button" className="btn secondary" onClick={() => restoreSlotDefault(slot.key)}>
                  Voltar à padrão
                </button>
              </div>
            </div>
          )
        })}

        <h3>Criar nova marca</h3>
        <form onSubmit={createBrand}>
          <div className="field"><label>Nome da nova marca<input value={newBrandName} onChange={(e) => setNewBrandName(e.target.value)} /></label></div>
          <div className="field"><label>Modelo de categorias
            <select value={template} onChange={(e) => setTemplate(e.target.value)}>
              {Object.entries(CATEGORY_TEMPLATE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select></label></div>
          <button type="submit" className="btn">Criar marca</button>
        </form>

        <div className="danger-zone">
          <h3>Excluir esta marca</h3>
          {brand.isDefault
            ? <p>A marca padrão ({brand.name}) não pode ser excluída, para proteger aulas, demonstração e progresso existentes.</p>
            : (<>
              <p>Esta marca tem {lessons.length} aula(s), {brandStudents.length} aluno(s) e {brandTeachers.length} professor(es).
                Se houver aulas ou alunos, a exclusão é bloqueada. Marca vazia criada por engano pode ser excluída.</p>
              <div className="field"><label>Digite o nome da marca para confirmar: {brand.name}
                <input value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} /></label></div>
              <button type="button" className="btn danger" disabled={deleteConfirm !== brand.name} onClick={deleteBrand}>Excluir esta marca</button>
            </>)}
        </div>
      </section>

      <section className="card" aria-label="Planos de assinatura">
        <h2>Planos de assinatura</h2>
        <form onSubmit={savePlan}>
          <div className="field"><label>Nome do plano<input value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="Ex.: Essencial" /></label></div>
          <div className="field"><label>Descrição<textarea value={planDesc} onChange={(e) => setPlanDesc(e.target.value)} rows={2} /></label></div>
          <div className="field"><label>Preço (R$)<input inputMode="decimal" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} placeholder="79,90" /></label></div>
          <div className="field"><label>Período
            <select value={planPeriod} onChange={(e) => setPlanPeriod(e.target.value as PlanPeriod)}>
              <option value="mensal">Mensal</option><option value="trimestral">Trimestral</option><option value="anual">Anual</option>
            </select></label></div>
          <div className="field"><label>Benefícios (um por linha)<textarea value={planBenefits} onChange={(e) => setPlanBenefits(e.target.value)} rows={3} /></label></div>
          <div className="field"><label><input type="checkbox" checked={planActive} onChange={(e) => setPlanActive(e.target.checked)} /> Plano ativo (visível para o aluno)</label></div>
          <button type="submit" className="btn block">{editingPlan ? 'Salvar plano' : 'Criar plano'}</button>
          {editingPlan && <button type="button" className="btn secondary block" onClick={() => setEditingPlan(null)}>Cancelar edição</button>}
        </form>
        {plans.length === 0 ? <p className="empty">Nenhum plano ainda.</p> : plans.map((p) => (
          <article className="card" key={p.id}>
            <div className="lesson-title">{p.name} — {formatMoney(String(p.price))}/{p.period} {p.active ? '' : '(inativo)'}</div>
            <p className="muted">{p.description}</p>
            <div className="row">
              <button type="button" className="btn secondary small" onClick={() => { setEditingPlan(p); setPlanName(p.name); setPlanDesc(p.description); setPlanPrice(String(p.price).replace('.', ',')); setPlanPeriod(p.period); setPlanBenefits(p.benefits.join('\n')); setPlanActive(p.active) }}>Editar</button>
              <button type="button" className="btn danger small" onClick={() => { if (confirm(`Excluir o plano "${p.name}"?`)) update((prev) => ({ ...prev, plans: prev.plans.filter((x) => x.id !== p.id) })) }}>Excluir</button>
            </div>
          </article>
        ))}
      </section>

      <section className="card" aria-label="Pagamento Asaas">
        <h2>Pagamento — Asaas</h2>
        <p>Modelado e pronto para sincronizar: basta colar a chave de API do Asaas (sandbox primeiro) e testar.
          Sem a chave, nada é cobrado e o aluno é direcionado ao seu WhatsApp.</p>
        <p className="warning">⚠️ Nesta versão a chave fica só neste navegador, para teste. Nunca faça commit da chave no Git.
          Em produção, as chamadas e o webhook do Asaas devem rodar num backend (ex.: Supabase Edge Function), nunca no front-end publicado.</p>
        <div className="field"><label>Ambiente
          <select value={asaasEnv} onChange={(e) => setAsaasEnv(e.target.value as 'sandbox' | 'producao')}>
            <option value="sandbox">Sandbox (testes, sem cobrança real)</option>
            <option value="producao">Produção (cobrança real)</option>
          </select></label></div>
        <div className="field"><label>Chave de API do Asaas {brand.asaas.apiKey ? `(salva: ${maskKey(brand.asaas.apiKey)})` : '(nenhuma salva)'}
          <input type="password" value={asaasKey} onChange={(e) => setAsaasKey(e.target.value)} placeholder="Cole a chave aqui" autoComplete="off" /></label></div>
        <div className="row">
          <button type="button" className="btn secondary" onClick={saveAsaasKey}>Salvar configuração</button>
          <button type="button" className="btn" onClick={testAsaas}>Testar chave e sincronizar</button>
        </div>
        {brand.asaas.lastSyncMessage && <p className="muted">Última sincronização: {brand.asaas.lastSyncMessage}</p>}
        <h3>Assinaturas e pagamentos</h3>
        {db.subscriptions.filter((s) => s.brandId === brand.id).length === 0
          ? <p className="empty">Nenhuma assinatura ainda.</p>
          : (
            <div className="list-stack">
              {db.subscriptions.filter((s) => s.brandId === brand.id).map((s) => {
                const plan = db.plans.find((p) => p.id === s.planId)
                const student = db.users.find((u) => u.id === s.userId)
                return (
                  <div className="list-row" key={s.id}>
                    <div className="list-row-main">
                      <span className="list-row-name">{student?.name || 'Aluno'}</span>
                      <span className="list-row-meta">{plan?.name || 'Plano'}</span>
                    </div>
                    <span className="badge">{s.status}</span>
                  </div>
                )
              })}
            </div>
          )}
      </section>
    </main>
  )
}
