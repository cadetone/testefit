import type { Brand, Db, Lesson, Role, Session, User } from './types'
import { DEFAULT_BRAND_ID } from './types'
import { hashPassword, startOfWeek, uid } from './utils'

export const DB_KEY = 'testefit_db_v1'
export const SESSION_KEY = 'testefit_session'
export const THEME_KEY = 'testefit-theme'
export const FONT_KEY = 'testefit-font-size'
export const ACTIVE_BRAND_KEY = 'testefit_active_brand'
export const ADMIN_EMAIL = 'admin@admin.com'
export const TREINO_EMAIL = 'treino@treino.com'
export const DEMO_EMAIL = 'demo@stayfit60.com'
export const DEMO_PASSWORD = 'demo123'

export function defaultBrand(): Brand {
  return {
    id: DEFAULT_BRAND_ID, slug: 'stayfit60', name: 'StayFit60+',
    slogan: 'Mais movimento. Mais vida.', audience: 'Pessoas com mais de 60 anos',
    color: '#1d4ed8', secondaryColor: '#0ea5e9', lightBg: '#f4f7ff', darkBg: '#0b0b0f', images: {}, heroTitle: 'Treino funcional em casa, no seu ritmo',
    heroText: 'Aulas online para você se manter ativo, saudável e feliz.',
    safetyWarning: 'Antes de começar, consulte um médico. Faça os exercícios com uma cadeira firme como apoio e pare se sentir dor, tontura ou falta de ar.',
    weeklyGoalMin: 150, whatsapp: '', logoDataUrl: '', ownerId: null,
    isDefault: true,
    asaas: { env: 'sandbox', apiKey: '', lastSyncAt: '', lastSyncMessage: '' },
    createdAt: new Date().toISOString(),
  }
}

const DEMO_CATEGORIES = ['Força', 'Equilíbrio', 'Flexibilidade', 'Mobilidade']
const DEMO_LESSONS: Omit<Lesson, 'createdAt' | 'brandId' | 'categoryId' | 'videoFileId' | 'videoName'>[] = [
  { id: 'demo-forca', title: 'Força para o dia a dia (demonstração)', description: 'Exercícios de força com apoio de cadeira, para subir escadas e carregar as compras com mais segurança.', durationMin: 30, level: 'Iniciante', videoUrl: '' },
  { id: 'demo-equilibrio', title: 'Equilíbrio e estabilidade (demonstração)', description: 'Treino de equilíbrio com apoio firme, para andar com mais confiança e menos risco de queda.', durationMin: 30, level: 'Iniciante', videoUrl: '' },
  { id: 'demo-flexibilidade', title: 'Flexibilidade leve (demonstração)', description: 'Alongamentos suaves para soltar o corpo, ombros e pernas, no seu ritmo.', durationMin: 30, level: 'Iniciante', videoUrl: '' },
  { id: 'demo-mobilidade', title: 'Mobilidade e autonomia (demonstração)', description: 'Movimentos para as articulações, para se levantar, sentar e se virar com mais facilidade.', durationMin: 30, level: 'Iniciante', videoUrl: '' },
]

export function emptyProgram(brandId: string) {
  return [0, 1, 2, 3, 4, 5, 6].map((dayIndex) => ({ brandId, dayIndex, lessonId: null as string | null }))
}

/** Garante marca padrão, categorias, conta demo, 4 aulas, programa seg-sex e 60 min. Idempotente. */
export function ensureSeed(db: Db): Db {
  const now = new Date()
  if (!db.brands.some((b) => b.id === DEFAULT_BRAND_ID)) db.brands.unshift(defaultBrand())
  // Migração: marcas antigas ganham paleta/imagens editáveis sem perder nada.
  db.brands = db.brands.map((b) => ({
    ...b,
    secondaryColor: b.secondaryColor ?? '',
    lightBg: b.lightBg ?? '',
    darkBg: b.darkBg ?? '',
    images: b.images ?? {},
  }))
  DEMO_CATEGORIES.forEach((name, i) => {
    const id = `cat-stayfit60-${i}`
    if (!db.categories.some((c) => c.id === id)) db.categories.push({ id, brandId: DEFAULT_BRAND_ID, name })
  })
  if (!db.program.some((p) => p.brandId === DEFAULT_BRAND_ID)) db.program.push(...emptyProgram(DEFAULT_BRAND_ID))

  let demo = db.users.find((u) => u.email.toLowerCase() === DEMO_EMAIL)
  if (!demo) {
    demo = { id: uid(), brandId: DEFAULT_BRAND_ID, name: 'Aluno demonstração', email: DEMO_EMAIL, passwordHash: hashPassword(DEMO_PASSWORD), phone: '', birthDate: '', role: 'aluno', createdAt: now.toISOString() }
    db.users.push(demo)
  }
  if (!db.users.some((u) => u.email.toLowerCase() === TREINO_EMAIL)) {
    db.users.push({ id: uid(), brandId: DEFAULT_BRAND_ID, name: 'Treino', email: TREINO_EMAIL, passwordHash: hashPassword('treino123'), phone: '', birthDate: '', role: 'treino', createdAt: now.toISOString() })
  }
  DEMO_LESSONS.forEach((l, i) => {
    if (!db.lessons.some((x) => x.id === l.id)) {
      db.lessons.push({ ...l, brandId: DEFAULT_BRAND_ID, categoryId: `cat-stayfit60-${i}`, videoFileId: '', videoName: '', createdAt: now.toISOString() })
    }
  })
  const prog = db.program.filter((p) => p.brandId === DEFAULT_BRAND_ID)
  if (!prog.some((p) => p.lessonId)) {
    const byDay: Record<number, string> = { 0: 'demo-forca', 1: 'demo-equilibrio', 2: 'demo-flexibilidade', 3: 'demo-mobilidade', 4: 'demo-forca' }
    db.program = db.program.map((p) => (p.brandId === DEFAULT_BRAND_ID ? { ...p, lessonId: byDay[p.dayIndex] || null } : p))
  }
  const monday = startOfWeek(now)
  const todayIdx = (now.getDay() + 6) % 7
  const second = new Date(monday); second.setDate(monday.getDate() + (todayIdx === 0 ? 1 : todayIdx))
  ;[{ lessonId: 'demo-forca', date: monday }, { lessonId: 'demo-equilibrio', date: second }].forEach((m) => {
    const d = new Date(m.date); d.setHours(10, 0, 0, 0)
    if (!db.progress.some((p) => p.userId === demo!.id && p.lessonId === m.lessonId)) {
      db.progress.push({ userId: demo!.id, lessonId: m.lessonId, completedAt: d.toISOString() })
    }
  })
  return db
}

function emptyDb(): Db {
  return { brands: [], categories: [], users: [], lessons: [], progress: [], program: [], plans: [], subscriptions: [], payments: [] }
}

export function loadDb(): Db {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) { const db = ensureSeed(emptyDb()); localStorage.setItem(DB_KEY, JSON.stringify(db)); return db }
    const parsed = { ...emptyDb(), ...(JSON.parse(raw) as Db) }
    return ensureSeed(parsed)
  } catch { return ensureSeed(emptyDb()) }
}

export function saveDb(db: Db): void {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)) } catch { /* cheio/indisponível: segue em memória */ }
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    if (new Date(s.expiresAt).getTime() < Date.now()) { localStorage.removeItem(SESSION_KEY); return null }
    return s
  } catch { return null }
}
export function saveSession(userId: string): void {
  const expires = new Date(); expires.setDate(expires.getDate() + 30)
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, expiresAt: expires.toISOString() }))
}
export function clearSession(): void { localStorage.removeItem(SESSION_KEY) }

/** admin@admin.com é sempre Administrador, pelo e-mail. */
export function effectiveRole(user: User): Role {
  return user.email.toLowerCase() === ADMIN_EMAIL ? 'admin' : user.role
}
export function canTeach(user: User | null): boolean {
  if (!user) return false
  const r = effectiveRole(user)
  return r === 'professor' || r === 'admin'
}
export function roleLabel(role: Role): string {
  return role === 'admin' ? 'Administrador' : role === 'professor' ? 'Professor' : role === 'treino' ? 'Treino' : 'Aluno'
}
export function slugify(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'marca'
}
