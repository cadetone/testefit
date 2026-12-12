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
export type BrandImageSlot =
  | 'login' | 'homeBand' | 'homeClosing' | 'lesson'
  | 'subscription' | 'programSeal' | 'programEmpty'

export interface BrandImageState {
  /** default = imagem padrão (só a marca padrão tem); custom = enviada; hidden = oculta */
  mode: 'default' | 'custom' | 'hidden'
  /** Id do arquivo no IndexedDB (modo custom). */
  fileId: string
}

export interface Brand {
  id: string
  slug: string
  name: string
  slogan: string
  audience: string
  /** Cor principal da paleta. */
  color: string
  /** Cor secundária; '' = automática (derivada da principal). */
  secondaryColor: string
  /** Fundo do tema claro; '' = automático. */
  lightBg: string
  /** Fundo do tema escuro; '' = automático (quase-preto tingido). */
  darkBg: string
  /** Imagens editáveis por espaço; ausente = padrão. */
  images: Partial<Record<BrandImageSlot, BrandImageState>>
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

/** Espaços de imagem editáveis da marca (antes fixos do StayFit60+). */
export const BRAND_IMAGE_SLOTS: {
  key: BrandImageSlot; label: string; where: string
  defaultSrc: string; alt: string; className: string
}[] = [
  { key: 'login', label: 'Imagem do login', where: 'Fim da tela de login', defaultSrc: '/marca-casal.webp', alt: 'Imagem da marca no login', className: 'brand-band' },
  { key: 'homeBand', label: 'Faixa da tela inicial', where: 'Meio da tela inicial do aluno', defaultSrc: '/marca-mulher-halteres.webp', alt: 'Imagem da marca na tela inicial', className: 'brand-band brand-band--560' },
  { key: 'homeClosing', label: 'Fechamento da tela inicial', where: 'Fim da tela inicial do aluno', defaultSrc: '/marca-corpo-ativo.webp', alt: 'Imagem de incentivo da marca', className: 'brand-band brand-band--small' },
  { key: 'lesson', label: 'Bloco da tela da aula', where: 'Fim da tela da aula', defaultSrc: '/marca-treino-saude.webp', alt: 'Imagem da marca na aula', className: 'brand-band brand-band--small' },
  { key: 'subscription', label: 'Imagem da Assinatura', where: 'Seção Assinatura', defaultSrc: '/marca-bem-estar.webp', alt: 'Imagem da marca na assinatura', className: 'brand-band brand-band--420' },
  { key: 'programSeal', label: 'Selo do Programa', where: 'Ao lado do título Programa', defaultSrc: '/marca-60-movimento.webp', alt: 'Selo da marca', className: 'brand-seal' },
  { key: 'programEmpty', label: 'Programa ainda não montado', where: 'Quando o programa está vazio', defaultSrc: '/marca-movimente-se.webp', alt: 'Imagem da marca no programa', className: 'brand-band brand-band--small' },
]

export interface BrandPalette {
  name: string; color: string; secondaryColor: string; lightBg: string; darkBg: string
}

/** 8 paletas prontas. StayFit60+ usa a Azul. */
export const BRAND_PALETTES: BrandPalette[] = [
  { name: 'Azul', color: '#1d4ed8', secondaryColor: '#0ea5e9', lightBg: '#f4f7ff', darkBg: '#0b0b0f' },
  { name: 'Verde', color: '#15803d', secondaryColor: '#22c55e', lightBg: '#f2fbf4', darkBg: '#07110b' },
  { name: 'Roxo', color: '#7c3aed', secondaryColor: '#c026d3', lightBg: '#f7f2ff', darkBg: '#0f0a1a' },
  { name: 'Vermelho', color: '#b91c1c', secondaryColor: '#f97316', lightBg: '#fff5f2', darkBg: '#160808' },
  { name: 'Laranja', color: '#c2410c', secondaryColor: '#f59e0b', lightBg: '#fff7ed', darkBg: '#171006' },
  { name: 'Rosa', color: '#be185d', secondaryColor: '#f472b6', lightBg: '#fff2f7', darkBg: '#180812' },
  { name: 'Turquesa', color: '#0f766e', secondaryColor: '#06b6d4', lightBg: '#effcfa', darkBg: '#061312' },
  { name: 'Preto e dourado', color: '#111827', secondaryColor: '#b45309', lightBg: '#faf8f2', darkBg: '#0a0a0a' },
]
