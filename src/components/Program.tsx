import { useMemo, useState } from 'react'
import type { Brand, Db, User } from '../types'
import { WEEKDAYS, WEEKDAYS_SHORT } from '../types'
import { dateKey, sameDay, startOfWeek, weekdayIndex } from '../utils'
import { BrandImage, categoryName } from './Shared'

interface Props { db: Db; brand: Brand; user: User; onOpenLesson: (lessonId: string) => void }

export default function Program({ db, brand, user, onOpenLesson }: Props) {
  const [monthOffset, setMonthOffset] = useState(0)
  const [selected, setSelected] = useState<Date>(new Date())
  const lessons = db.lessons.filter((l) => l.brandId === brand.id)
  const program = db.program.filter((p) => p.brandId === brand.id)
  const hasProgram = program.some((p) => p.lessonId)
  const monday = startOfWeek(new Date())
  const todayIdx = weekdayIndex(new Date())

  const monthDate = useMemo(() => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + monthOffset); return d
  }, [monthOffset])
  const year = monthDate.getFullYear(); const month = monthDate.getMonth()
  const firstDay = new Date(year, month, 1)
  const leadBlanks = weekdayIndex(firstDay)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthName = monthDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  function programLessonFor(date: Date) {
    const p = program.find((x) => x.dayIndex === weekdayIndex(date))
    return p?.lessonId ? lessons.find((l) => l.id === p.lessonId) || null : null
  }
  function doneOn(date: Date) {
    return db.progress.filter((p) => p.userId === user.id && sameDay(new Date(p.completedAt), date))
      .map((p) => lessons.find((l) => l.id === p.lessonId)).filter(Boolean)
  }

  const selectedLesson = programLessonFor(selected)
  const selectedDone = doneOn(selected)

  return (
    <main>
      <div className="row space">
        <h1>Programa</h1>
        <BrandImage brand={brand} slot="programSeal" />
      </div>
      {!hasProgram && (
        <div>
          <p className="empty">O professor ainda não montou o programa da semana.</p>
          <BrandImage brand={brand} slot="programEmpty" />
        </div>
      )}

      <section className="card" aria-label="Semana atual">
        <h2>Esta semana</h2>
        <div className="list-stack">
        {WEEKDAYS.map((day, i) => {
          const date = new Date(monday); date.setDate(monday.getDate() + i)
          const p = program.find((x) => x.dayIndex === i)
          const lesson = p?.lessonId ? lessons.find((l) => l.id === p.lessonId) : null
          const done = lesson ? db.progress.some((x) => x.userId === user.id && x.lessonId === lesson.id && sameDay(new Date(x.completedAt), date)) : false
          return (
            <div className="list-row" key={day}>
              <div className="list-row-main">
                <span className="list-row-name">{day} {date.getDate()}{i === todayIdx ? ' (hoje)' : ''}</span>
                <span className="list-row-meta">{lesson ? `${lesson.title} · ${categoryName(db, lesson)}` : 'Descanso'} {done && <span className="badge done">Feito ✓</span>}</span>
              </div>
              {lesson && <button type="button" className="btn small" onClick={() => onOpenLesson(lesson.id)}>Assistir</button>}
            </div>
          )
        })}
        </div>
      </section>

      <section className="card calendar" aria-label="Calendário do mês">
        <div className="row space">
          <button type="button" className="btn secondary" onClick={() => setMonthOffset(monthOffset - 1)}>← Mês anterior</button>
          <h2 style={{ textTransform: 'capitalize' }}>{monthName}</h2>
          <button type="button" className="btn secondary" onClick={() => setMonthOffset(monthOffset + 1)}>Próximo mês →</button>
        </div>
        <button type="button" className="btn ghost" onClick={() => { setMonthOffset(0); setSelected(new Date()) }}>Hoje</button>
        <div className="cal-grid cal-head">{WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
        <div className="cal-grid">
          {Array.from({ length: leadBlanks }).map((_, i) => <span key={`b${i}`} className="cal-cell empty" />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const date = new Date(year, month, i + 1)
            const hasLesson = !!programLessonFor(date)
            const done = doneOn(date).length > 0
            const cls = ['cal-cell', sameDay(date, new Date()) ? 'today' : '', sameDay(date, selected) ? 'selected' : ''].join(' ')
            return (
              <button type="button" key={dateKey(date)} className={cls} onClick={() => setSelected(date)} aria-label={date.toLocaleDateString('pt-BR')}>
                {i + 1}{done ? ' ✓' : ''}{hasLesson && <span className="dot" />}
              </button>
            )
          })}
        </div>
        <div>
          <h3>{selected.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          <p>Programa: <strong>{selectedLesson ? selectedLesson.title : 'Descanso'}</strong></p>
          <p>Feito neste dia: <strong>{selectedDone.length ? selectedDone.map((l) => l!.title).join(', ') : 'nada ainda'}</strong></p>
          {selectedLesson && <button type="button" className="btn" onClick={() => onOpenLesson(selectedLesson.id)}>Assistir aula do dia</button>}
        </div>
      </section>
    </main>
  )
}
