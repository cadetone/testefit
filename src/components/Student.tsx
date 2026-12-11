import { useMemo, useState } from 'react'
import type { Brand, Db, Plan, User } from '../types'
import { WEEKDAYS, WEEKDAYS_SHORT } from '../types'
import { endOfWeek, formatMoney, startOfWeek, weekdayIndex, whatsappLink } from '../utils'
import { LessonVideo, ProgressRing, SafetyWarning, categoryName } from './Shared'

interface Props {
  db: Db; brand: Brand; user: User
  onComplete: (lessonId: string) => void
  onOpenProgram: () => void
  onSubscribe: (plan: Plan) => Promise<string>
}

const PERIOD_LABEL = { mensal: '/mês', trimestral: '/trimestre', anual: '/ano' }

export default function Student({ db, brand, user, onComplete, onOpenProgram, onSubscribe }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<string>('todas')
  const [subMsg, setSubMsg] = useState('')
  const [subError, setSubError] = useState('')

  const lessons = db.lessons.filter((l) => l.brandId === brand.id)
  const categories = db.categories.filter((c) => c.brandId === brand.id)
  const plans = db.plans.filter((p) => p.brandId === brand.id && p.active)
  const mySubs = db.subscriptions.filter((s) => s.brandId === brand.id && s.userId === user.id)
  const doneIds = new Set(db.progress.filter((p) => p.userId === user.id).map((p) => p.lessonId))
  const doneCount = lessons.filter((l) => doneIds.has(l.id)).length
  const percent = lessons.length === 0 ? 0 : (doneCount / lessons.length) * 100

  const weekMin = useMemo(() => {
    const start = startOfWeek(new Date()); const end = endOfWeek(new Date())
    return db.progress
      .filter((p) => p.userId === user.id && new Date(p.completedAt) >= start && new Date(p.completedAt) <= end)
      .reduce((sum, p) => sum + (lessons.find((l) => l.id === p.lessonId)?.durationMin || 0), 0)
  }, [db.progress, lessons, user.id])

  const todayIdx = weekdayIndex(new Date())
  const todayProgram = db.program.find((p) => p.brandId === brand.id && p.dayIndex === todayIdx)
  const todayLesson = todayProgram?.lessonId ? lessons.find((l) => l.id === todayProgram.lessonId) : null
  const openLesson = openId ? lessons.find((l) => l.id === openId) || null : null
  const visible = filter === 'todas' ? lessons : lessons.filter((l) => l.categoryId === filter)

  async function subscribe(plan: Plan) {
    setSubMsg(''); setSubError('')
    try { setSubMsg(await onSubscribe(plan)) } catch (e) { setSubError(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.') }
  }

  if (openLesson) {
    const done = doneIds.has(openLesson.id)
    return (
      <main>
        <button type="button" className="btn ghost" onClick={() => setOpenId(null)}>← Voltar para as aulas</button>
        <h1>{openLesson.title}</h1>
        <div>
          <span className="badge">{categoryName(db, openLesson)}</span>
          <span className="badge">{openLesson.durationMin} min</span>
          <span className="badge">{openLesson.level}</span>
          {done && <span className="badge done">Feito ✓</span>}
        </div>
        <p>{openLesson.description}</p>
        <SafetyWarning brand={brand} />
        <LessonVideo lesson={openLesson} />
        {!done && <button type="button" className="btn block" onClick={() => onComplete(openLesson.id)}>Terminei esta aula</button>}
        {done && <p className="success">✓ Aula concluída. Muito bem!</p>}
        {brand.isDefault && <img src="/marca-treino-saude.webp" className="brand-band brand-band--small" alt="Treino Funcional, Aulas Online, Mais Saúde" loading="lazy" />}
      </main>
    )
  }

  return (
    <main>
      <div className="hero">
        <h1>Olá, {user.name.split(' ')[0]}</h1>
        <p>{brand.heroText}</p>
        {todayLesson
          ? <button type="button" className="btn" onClick={() => setOpenId(todayLesson.id)}>▶ Assistir agora: {todayLesson.title}</button>
          : <p>Hoje é dia de descanso no programa. Você pode rever uma aula abaixo.</p>}
      </div>
      <SafetyWarning brand={brand} />

      <section className="card" aria-label="Seu progresso">
        <div className="ring-wrap">
          <ProgressRing percent={percent} label={`${doneCount} de ${lessons.length} aulas concluídas`} />
          <p><strong>{doneCount} de {lessons.length} aulas concluídas</strong></p>
        </div>
        <h2>Meta da semana: {brand.weeklyGoalMin} minutos</h2>
        <div className="progress-bar" role="progressbar" aria-valuenow={Math.min(weekMin, brand.weeklyGoalMin)} aria-valuemax={brand.weeklyGoalMin}>
          <div style={{ width: `${Math.min(100, (weekMin / Math.max(1, brand.weeklyGoalMin)) * 100)}%` }} />
        </div>
        <p>{weekMin} de {brand.weeklyGoalMin} minutos feitos de segunda a domingo.</p>
      </section>

      <section className="card" aria-label="Programa da semana">
        <h2>Programa da semana</h2>
        <p>Hoje, {WEEKDAYS[todayIdx]}: <strong>{todayLesson ? todayLesson.title : 'Descanso'}</strong></p>
        <div className="filters">
          {WEEKDAYS_SHORT.map((d, i) => {
            const p = db.program.find((x) => x.brandId === brand.id && x.dayIndex === i)
            const l = p?.lessonId ? lessons.find((x) => x.id === p.lessonId) : null
            return <span key={d} className="badge">{d}: {l ? categoryName(db, l) : 'Descanso'}{i === todayIdx ? ' (hoje)' : ''}</span>
          })}
        </div>
        <button type="button" className="btn secondary" onClick={onOpenProgram}>Ver o calendário do mês →</button>
      </section>

      {brand.isDefault && <img src="/marca-mulher-halteres.webp" className="brand-band brand-band--560" alt="Envelheça com saúde, através do movimento!" loading="lazy" />}

      <h2>Treine o corpo todo, em casa</h2>
      <div className="filters" role="group" aria-label="Filtrar por categoria">
        <button type="button" className={filter === 'todas' ? 'filter-btn active' : 'filter-btn'} onClick={() => setFilter('todas')}>Todas ({lessons.length})</button>
        {categories.map((c) => (
          <button key={c.id} type="button" className={filter === c.id ? 'filter-btn active' : 'filter-btn'} onClick={() => setFilter(c.id)}>
            {c.name} ({lessons.filter((l) => l.categoryId === c.id).length})
          </button>
        ))}
      </div>

      {visible.length === 0
        ? <p className="empty">As aulas ainda estão sendo preparadas pelo professor.</p>
        : visible.map((lesson) => (
          <article className="card" key={lesson.id} id={`lesson-${lesson.id}`}>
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

      <section aria-label="Assinatura">
        <h2>Assinatura</h2>
        {brand.isDefault && <img src="/marca-bem-estar.webp" className="brand-band brand-band--420" alt="Seu bem-estar em primeiro lugar" loading="lazy" />}
        {subMsg && <p className="success" role="status">{subMsg}</p>}
        {subError && <p className="error" role="alert">{subError}</p>}
        {mySubs.length > 0 && (
          <div className="card"><h3>Minhas assinaturas</h3>
            {mySubs.map((s) => {
              const plan = db.plans.find((p) => p.id === s.planId)
              return <p key={s.id}><strong>{plan?.name || 'Plano'}</strong> — {s.status}</p>
            })}
          </div>
        )}
        {plans.length === 0
          ? <p className="empty">Os valores dos planos serão divulgados em breve. Fale com o professor para saber mais.</p>
          : <div className="plan-grid">{plans.map((plan) => (
            <article className="card plan" key={plan.id}>
              <h3>{plan.name}</h3>
              <p className="plan-price">{formatMoney(String(plan.price))}<small>{PERIOD_LABEL[plan.period]}</small></p>
              <p>{plan.description}</p>
              <ul>{plan.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
              <button type="button" className="btn block" onClick={() => subscribe(plan)}>Assinar</button>
            </article>
          ))}</div>}
        {brand.whatsapp && (
          <p><a className="btn secondary" href={whatsappLink(brand.whatsapp, `Olá! Quero saber mais sobre os planos do ${brand.name}.`)} target="_blank" rel="noreferrer">Falar com o professor no WhatsApp</a></p>
        )}
      </section>

      {brand.isDefault && <img src="/marca-corpo-ativo.webp" className="brand-band brand-band--small" alt="Corpo ativo, mente forte, vida melhor!" loading="lazy" />}
    </main>
  )
}
