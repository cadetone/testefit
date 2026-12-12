import { useEffect, useMemo, useState } from 'react'
import Auth from './components/Auth'
import Controls from './components/Controls'
import Program from './components/Program'
import { BrandLogo, LessonVideo, ProgressRing, SafetyWarning, categoryName } from './components/Shared'
import Student from './components/Student'
import Teacher from './components/Teacher'
import {
  ACTIVE_BRAND_KEY, FONT_KEY, THEME_KEY, canTeach, clearSession, effectiveRole,
  loadDb, loadSession, roleLabel, saveDb, saveSession,
} from './store'
import type { Brand, Db, Plan, User } from './types'
import { DEFAULT_BRAND_ID } from './types'
import { createAsaasSubscription, testAsaasKey } from './asaas'
import { deleteVideo } from './videoDb'
import { deleteBrandImage } from './imageDb'
import { applyBrandPalette } from './theme'
import { whatsappLink } from './utils'

type View = 'aulas' | 'programa' | 'professor'

export default function App() {
  const [db, setDb] = useState<Db>(() => loadDb())
  const [user, setUser] = useState<User | null>(() => {
    const s = loadSession()
    if (!s) return null
    return loadDb().users.find((u) => u.id === s.userId) || null
  })
  const [activeBrandId, setActiveBrandId] = useState<string>(() => {
    try { return localStorage.getItem(ACTIVE_BRAND_KEY) || DEFAULT_BRAND_ID } catch { return DEFAULT_BRAND_ID }
  })
  const [view, setView] = useState<View>('aulas')
  const [notice, setNotice] = useState('')
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 'light' } catch { return 'light' }
  })
  const [fontLevel, setFontLevel] = useState<number>(() => {
    try { const v = Number(localStorage.getItem(FONT_KEY)); return Number.isNaN(v) ? 1 : Math.max(0, Math.min(3, v)) } catch { return 1 }
  })

  useEffect(() => { saveDb(db) }, [db])
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem(THEME_KEY, theme) } catch { /* ignore */ }
  }, [theme])
  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', String(fontLevel))
    try { localStorage.setItem(FONT_KEY, String(fontLevel)) } catch { /* ignore */ }
  }, [fontLevel])
  useEffect(() => { try { localStorage.setItem(ACTIVE_BRAND_KEY, activeBrandId) } catch { /* ignore */ } }, [activeBrandId])

  const role = user ? effectiveRole(user) : null
  const isAdmin = role === 'admin'
  // Aluno/professor veem a própria marca; admin alterna; deslogado usa a selecionada.
  const brand: Brand = useMemo(() => {
    const wanted = user && !isAdmin ? user.brandId : activeBrandId
    return db.brands.find((b) => b.id === wanted) || db.brands.find((b) => b.isDefault) || db.brands[0]
  }, [db.brands, user, isAdmin, activeBrandId])

  // Paleta da marca no app inteiro, nos dois temas (paridade com o Muse).
  useEffect(() => {
    if (brand) applyBrandPalette(brand, theme, true)
    document.title = brand ? `${brand.name} · TesteFit` : 'TesteFit'
  }, [brand, theme])

  function update(fn: (db: Db) => Db) {
    if (!canTeach(user)) { setNotice('Apenas o professor pode fazer isso.'); return }
    setNotice('')
    setDb((prev) => fn(prev))
  }

  function login(u: User) {
    setUser(u); saveSession(u.id); setView('aulas'); setNotice('')
    if (effectiveRole(u) !== 'admin') setActiveBrandId(u.brandId)
  }
  function register(u: User) {
    setDb((prev) => ({ ...prev, users: [...prev.users, u] }))
    login(u)
  }
  function logout() { clearSession(); setUser(null); setView('aulas') }

  function completeLesson(lessonId: string) {
    if (!user) return
    const lesson = db.lessons.find((l) => l.id === lessonId)
    if (!lesson || lesson.brandId !== brand.id) { setNotice('Aula não encontrada nesta marca.'); return }
    setDb((prev) => prev.progress.some((p) => p.userId === user.id && p.lessonId === lessonId)
      ? prev
      : { ...prev, progress: [...prev.progress, { userId: user.id, lessonId, completedAt: new Date().toISOString() }] })
  }

  function deleteLesson(lessonId: string) {
    if (!canTeach(user)) return
    const lesson = db.lessons.find((l) => l.id === lessonId)
    if (lesson?.videoFileId) void deleteVideo(lesson.videoFileId)
    setDb((prev) => ({
      ...prev,
      lessons: prev.lessons.filter((l) => l.id !== lessonId),
      progress: prev.progress.filter((p) => p.lessonId !== lessonId),
      program: prev.program.map((p) => (p.lessonId === lessonId ? { ...p, lessonId: null } : p)),
    }))
  }

  /** Retorna mensagem de erro em pt-BR, ou '' se excluiu. */
  function deleteBrand(brandId: string): string {
    if (!canTeach(user)) return 'Apenas o professor pode excluir uma marca.'
    const target = db.brands.find((b) => b.id === brandId)
    if (!target) return 'Marca não encontrada.'
    if (target.isDefault) return 'A marca padrão não pode ser excluída.'
    if (!isAdmin && target.ownerId !== user!.id) return 'Você só pode excluir a sua própria marca.'
    const lessons = db.lessons.filter((l) => l.brandId === brandId)
    const students = db.users.filter((u) => u.brandId === brandId && u.role === 'aluno')
    if (lessons.length > 0 || students.length > 0) {
      return `Não foi possível excluir: esta marca tem ${lessons.length} aula(s) e ${students.length} aluno(s). Exclua/mova as aulas e os alunos antes.`
    }
    lessons.forEach((l) => { if (l.videoFileId) void deleteVideo(l.videoFileId) })
    Object.values(target.images || {}).forEach((img) => { if (img?.fileId) void deleteBrandImage(img.fileId) })
    setDb((prev) => ({
      ...prev,
      brands: prev.brands.filter((b) => b.id !== brandId),
      categories: prev.categories.filter((c) => c.brandId !== brandId),
      program: prev.program.filter((p) => p.brandId !== brandId),
      plans: prev.plans.filter((p) => p.brandId !== brandId),
      subscriptions: prev.subscriptions.filter((s) => s.brandId !== brandId),
      payments: prev.payments.filter((p) => p.brandId !== brandId),
      // Quem estava na marca excluída volta para a marca padrão.
      users: prev.users.map((u) => (u.brandId === brandId ? { ...u, brandId: DEFAULT_BRAND_ID } : u)),
    }))
    if (user && user.brandId === brandId) setUser({ ...user, brandId: DEFAULT_BRAND_ID })
    setActiveBrandId(DEFAULT_BRAND_ID)
    return ''
  }

  async function testAsaas(): Promise<string> {
    // Lê a marca mais recente do localStorage (a chave pode ter acabado de ser salva).
    const fresh = loadDb().brands.find((b) => b.id === brand.id) || brand
    try {
      const message = await testAsaasKey(fresh)
      setDb((prev) => ({ ...prev, brands: prev.brands.map((b) => (b.id === brand.id ? { ...b, asaas: { ...b.asaas, lastSyncAt: new Date().toISOString(), lastSyncMessage: message } } : b)) }))
      return message
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Algo deu errado ao testar a chave.'
      setDb((prev) => ({ ...prev, brands: prev.brands.map((b) => (b.id === brand.id ? { ...b, asaas: { ...b.asaas, lastSyncAt: new Date().toISOString(), lastSyncMessage: message } } : b)) }))
      throw e
    }
  }

  async function subscribe(plan: Plan): Promise<string> {
    if (!user) throw new Error('Entre na sua conta para assinar.')
    if (!brand.asaas.apiKey.trim()) {
      throw new Error(brand.whatsapp
        ? 'O pagamento online ainda não foi ativado. Fale com o professor no WhatsApp para assinar.'
        : 'O pagamento online ainda não foi ativado pelo professor.')
    }
    const { subscription, payment, invoiceUrl } = await createAsaasSubscription(brand, user, plan)
    setDb((prev) => ({ ...prev, subscriptions: [...prev.subscriptions, subscription], payments: [...prev.payments, payment] }))
    return invoiceUrl
      ? `Assinatura criada no Asaas. Abra a fatura para pagar com Pix, boleto ou cartão: ${invoiceUrl}`
      : 'Assinatura criada no Asaas. Você receberá a cobrança para pagar com Pix, boleto ou cartão.'
  }

  const header = (
    <header className="topbar">
      <div className="brand">
        <BrandLogo brand={brand} />
        <small>{brand.slogan || brand.audience || 'TesteFit'}</small>
      </div>
      <Controls theme={theme} onToggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')} fontLevel={fontLevel} onFontChange={setFontLevel} />
    </header>
  )

  if (!user) {
    return (
      <div className="app">
        {header}
        <Auth db={db} brand={brand} onSelectBrand={setActiveBrandId} onLogin={login} onRegister={register} />
      </div>
    )
  }

  if (role === 'treino') {
    return (
      <div className="app app--treino">
        {header}
        <div className="row space">
          <p><strong>Olá, {user.name.split(' ')[0]}</strong> <span className="badge">Treino</span></p>
          <button type="button" className="btn secondary" onClick={logout}>Sair</button>
        </div>
        <TreinoScreen db={db} brand={brand} user={user} onComplete={completeLesson} />
      </div>
    )
  }

  return (
    <div className="app">
      {header}
      <div className="row space">
        <p><strong>Olá, {user.name.split(' ')[0]}</strong> <span className="badge">{role ? roleLabel(role) : ''}</span> <span className="badge">{brand.name}</span></p>
        <button type="button" className="btn secondary" onClick={logout}>Sair</button>
      </div>
      {notice && <p className="error" role="alert">{notice}</p>}

      {view === 'aulas' && <Student db={db} brand={brand} user={user} onComplete={completeLesson} onOpenProgram={() => setView('programa')} onSubscribe={subscribe} />}
      {view === 'programa' && (
        <Program db={db} brand={brand} user={user} onOpenLesson={(lessonId) => {
          setView('aulas')
          setTimeout(() => document.getElementById(`lesson-${lessonId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)
        }} />
      )}
      {view === 'professor' && canTeach(user) && (
        <Teacher db={db} brand={brand} user={user} theme={theme} update={update} onSwitchBrand={setActiveBrandId}
          onDeleteBrand={deleteBrand} onDeleteLesson={deleteLesson} onTestAsaas={testAsaas} />
      )}

      <nav className="bottomnav" aria-label="Menu principal">
        <div className="bottomnav-inner">
          <button type="button" className={view === 'aulas' ? 'active' : ''} onClick={() => setView('aulas')}>🏠 Minhas aulas</button>
          <button type="button" className={view === 'programa' ? 'active' : ''} onClick={() => setView('programa')}>📅 Programa</button>
          {canTeach(user) && (
            <button type="button" className={view === 'professor' ? 'active' : ''} onClick={() => setView('professor')}>👨‍🏫 Área do professor</button>
          )}
        </div>
      </nav>
      {brand.whatsapp && view !== 'professor' && (
        <p className="muted">Dúvidas? <a href={whatsappLink(brand.whatsapp)} target="_blank" rel="noreferrer">Falar com o professor no WhatsApp</a></p>
      )}
    </div>
  )
}

/** Tela exclusiva do usuário "treino": só treino, sem menu, programa ou assinatura. */
function TreinoScreen({ db, brand, user, onComplete }: { db: Db; brand: Brand; user: User; onComplete: (id: string) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const lessons = db.lessons.filter((l) => l.brandId === brand.id)
  const doneIds = new Set(db.progress.filter((p) => p.userId === user.id).map((p) => p.lessonId))
  const doneCount = lessons.filter((l) => doneIds.has(l.id)).length
  const percent = lessons.length === 0 ? 0 : (doneCount / lessons.length) * 100
  const openLesson = openId ? lessons.find((l) => l.id === openId) || null : null

  if (openLesson) {
    return (
      <main>
        <button type="button" className="btn ghost" onClick={() => setOpenId(null)}>← Voltar para os treinos</button>
        <h1>{openLesson.title}</h1>
        <div>
          <span className="badge">{categoryName(db, openLesson)}</span>
          <span className="badge">{openLesson.durationMin} min</span>
          <span className="badge">{openLesson.level}</span>
          {doneIds.has(openLesson.id) && <span className="badge done">Feito ✓</span>}
        </div>
        <p>{openLesson.description}</p>
        <SafetyWarning brand={brand} />
        <LessonVideo lesson={openLesson} />
        {!doneIds.has(openLesson.id)
          ? <button type="button" className="btn block" onClick={() => onComplete(openLesson.id)}>Terminei esta aula</button>
          : <p className="success">✓ Aula concluída. Muito bem!</p>}
      </main>
    )
  }

  return (
    <main>
      <div className="hero"><h1>Seu treino de hoje</h1><p>Escolha uma aula e treine no seu ritmo, em casa.</p></div>
      <SafetyWarning brand={brand} />
      <div className="card"><div className="ring-wrap">
        <ProgressRing percent={percent} label={`${doneCount} de ${lessons.length} aulas concluídas`} />
        <p><strong>{doneCount} de {lessons.length} aulas concluídas</strong></p>
      </div></div>
      <h2>Treinos</h2>
      {lessons.length === 0 ? <p className="empty">As aulas ainda estão sendo preparadas pelo professor.</p> : lessons.map((lesson) => (
        <article className="card" key={lesson.id}>
          <div className="lesson-title">{lesson.title}</div>
          <div>
            <span className="badge">{categoryName(db, lesson)}</span>
            <span className="badge">{lesson.durationMin} min</span>
            <span className="badge">{lesson.level}</span>
            {doneIds.has(lesson.id) && <span className="badge done">Feito ✓</span>}
          </div>
          <p className="muted">{lesson.description}</p>
          <button type="button" className="btn" onClick={() => setOpenId(lesson.id)}>Assistir aula</button>
        </article>
      ))}
    </main>
  )
}
