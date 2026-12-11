export type Role = 'aluno' | 'professor' | 'admin' | 'treino'
export type Level = 'Iniciante' | 'Intermediário' | 'Avançado'
export type PlanPeriod = 'mensal' | 'trimestral' | 'anual'
export type SubscriptionStatus = 'pendente' | 'ativa' | 'vencida' | 'cancelada'
export type PaymentStatus = 'pendente' | 'confirmado' | 'vencido' | 'cancelado'

export interface AsaasConfig {
  env: 'sandbox' | 'producao'
  /** Chave informada em tempo de execução. NUNCA coloque chave real no código/Git. */
  apiKey: string
  lastSyncAt: string
  lastSyncMessage: string
}

/** Marca white label de um professor. StayFit60+ é a marca padrão. */
export interface Brand {
  id: string
  slug: string
  name: string
  slogan: string
  audience: string
  color: string
  heroTitle: string
  heroText: string
  safetyWarning: string
  weeklyGoalMin: number
  whatsapp: string
  logoDataUrl: string
  ownerId: string | null
  isDefault: boolean
  asaas: AsaasConfig
  createdAt: string
}

export interface Category { id: string; brandId: string; name: string }

export interface User {
  id: string; brandId: string; name: string; email: string
  passwordHash: string; phone: string; birthDate: string
  role: Role; createdAt: string
}

export interface Lesson {
  id: string; brandId: string; title: string; description: string
  durationMin: number; level: Level; categoryId: string
  /** Id do vídeo guardado no IndexedDB do navegador. */
  videoFileId: string; videoName: string
  /** Legado: link antigo. Não é exibido ao aluno. */
  videoUrl: string; createdAt: string
}

export interface ProgressEntry { userId: string; lessonId: string; completedAt: string }
export interface ProgramDay { brandId: string; dayIndex: number; lessonId: string | null }

export interface Plan {
  id: string; brandId: string; name: string; description: string
  price: number; period: PlanPeriod; benefits: string[]
  active: boolean; createdAt: string
}

export interface Subscription {
  id: string; brandId: string; userId: string; planId: string
  status: SubscriptionStatus; asaasCustomerId: string
  asaasSubscriptionId: string; createdAt: string; updatedAt: string
}

export interface Payment {
  id: string; brandId: string; userId: string; subscriptionId: string
  amount: number; status: PaymentStatus; dueDate: string
  invoiceUrl: string; asaasPaymentId: string
  createdAt: string; updatedAt: string
}

export interface Db {
  brands: Brand[]; categories: Category[]; users: User[]
  lessons: Lesson[]; progress: ProgressEntry[]; program: ProgramDay[]
  plans: Plan[]; subscriptions: Subscription[]; payments: Payment[]
}

export interface Session { userId: string; expiresAt: string }

export const LEVELS: Level[] = ['Iniciante', 'Intermediário', 'Avançado']
export const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
export const WEEKDAYS_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const DEFAULT_BRAND_ID = 'brand-stayfit60'

export const CATEGORY_TEMPLATES: Record<string, string[]> = {
  '60+': ['Força', 'Equilíbrio', 'Flexibilidade', 'Mobilidade'],
  musculacao: ['Peito e tríceps', 'Costas e bíceps', 'Pernas e glúteos', 'Abdômen e core'],
  emagrecimento: ['Cardio leve', 'Força total', 'HIIT adaptado', 'Mobilidade'],
  'pilates-yoga': ['Pilates solo', 'Yoga suave', 'Respiração', 'Postura'],
  em_branco: [],
}
export const CATEGORY_TEMPLATE_LABELS: Record<string, string> = {
  '60+': '60+ (Força, Equilíbrio, Flexibilidade, Mobilidade)',
  musculacao: 'Musculação',
  emagrecimento: 'Emagrecimento',
  'pilates-yoga': 'Pilates / Yoga',
  em_branco: 'Em branco (crio depois)',
}
