import type { Brand, Db, Payment, Plan, Subscription, User } from './types'
import { uid } from './utils'

/**
 * Integração Asaas MODELADA, pronta para sincronizar ao informar a chave.
 *
 * ⚠️ Produção: chamadas reais e o webhook precisam de BACKEND (Supabase Edge
 * Function, servidor Node etc.). A chave de API do Asaas NUNCA deve ir no
 * código front-end publicado — qualquer visitante poderia lê-la. Nesta versão
 * standalone a chave fica só no localStorage deste navegador, para teste em
 * sandbox; não faça commit dela e não publique um build com chave embutida.
 *
 * Fluxo modelado:
 * 1. Professor cola a chave (sandbox primeiro) em Minha marca > Asaas.
 * 2. "Testar chave e sincronizar" valida a chave na API do Asaas.
 * 3. Aluno assina: cria cliente (POST /customers) e assinatura recorrente
 *    (POST /subscriptions, Pix/boleto/cartão na fatura do Asaas).
 * 4. Webhook do Asaas (backend) avisa pagamento confirmado/vencido/cancelado
 *    e applyAsaasWebhook() atualiza assinatura/pagamento no banco.
 */

export function asaasBaseUrl(env: 'sandbox' | 'producao'): string {
  return env === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3'
}

async function asaasFetch(brand: Brand, path: string, init?: RequestInit): Promise<any> {
  const key = brand.asaas.apiKey.trim()
  if (!key) throw new Error('Informe a chave de API do Asaas para sincronizar.')
  let res: Response
  try {
    res = await fetch(`${asaasBaseUrl(brand.asaas.env)}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', access_token: key, ...(init?.headers || {}) },
    })
  } catch {
    throw new Error('Não foi possível falar com o Asaas. Em produção, essa chamada deve sair do backend (CORS/segurança).')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data?.errors?.[0]?.description || 'O Asaas recusou a solicitação. Confira a chave e o ambiente (sandbox/produção).'
    throw new Error(msg)
  }
  return data
}

/** Testa a chave consultando a conta. Retorna mensagem em pt-BR. */
export async function testAsaasKey(brand: Brand): Promise<string> {
  const me = await asaasFetch(brand, '/myAccount')
  const name = me?.name || me?.companyName || 'conta Asaas'
  return `Chave válida (${brand.asaas.env === 'sandbox' ? 'sandbox' : 'produção'}): ${name}.`
}

const CYCLE: Record<Plan['period'], string> = { mensal: 'MONTHLY', trimestral: 'QUARTERLY', anual: 'YEARLY' }

/**
 * Cria cliente + assinatura no Asaas e devolve os registros locais modelados.
 * Sem chave, lança erro em pt-BR e nada é cobrado.
 */
export async function createAsaasSubscription(
  brand: Brand, user: User, plan: Plan,
): Promise<{ subscription: Subscription; payment: Payment; invoiceUrl: string }> {
  if (!brand.asaas.apiKey.trim()) throw new Error('O pagamento online ainda não foi ativado pelo professor.')
  const customer = await asaasFetch(brand, '/customers', {
    method: 'POST',
    body: JSON.stringify({ name: user.name, email: user.email, mobilePhone: user.phone.replace(/\D/g, '') || undefined, externalReference: user.id }),
  })
  const due = new Date(); due.setDate(due.getDate() + 1)
  const dueStr = due.toISOString().slice(0, 10)
  const sub = await asaasFetch(brand, '/subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      customer: customer.id, billingType: 'UNDEFINED', value: plan.price,
      nextDueDate: dueStr, cycle: CYCLE[plan.period],
      description: `${brand.name} — ${plan.name}`, externalReference: `${brand.id}:${user.id}:${plan.id}`,
    }),
  })
  const now = new Date().toISOString()
  const subscription: Subscription = {
    id: uid(), brandId: brand.id, userId: user.id, planId: plan.id,
    status: 'pendente', asaasCustomerId: customer.id || '',
    asaasSubscriptionId: sub.id || '', createdAt: now, updatedAt: now,
  }
  const payment: Payment = {
    id: uid(), brandId: brand.id, userId: user.id, subscriptionId: subscription.id,
    amount: plan.price, status: 'pendente', dueDate: dueStr,
    invoiceUrl: sub.invoiceUrl || '', asaasPaymentId: '', createdAt: now, updatedAt: now,
  }
  return { subscription, payment, invoiceUrl: payment.invoiceUrl }
}

export interface AsaasWebhookEvent {
  event: string
  payment?: { id?: string; subscription?: string; value?: number; dueDate?: string; invoiceUrl?: string; status?: string }
  subscription?: { id?: string; status?: string }
}

/**
 * Aplica um evento de webhook do Asaas ao banco local.
 * Em produção isto roda no BACKEND, que recebe o POST do Asaas e grava no
 * banco compartilhado (Supabase). Aqui fica modelado e testável.
 */
export function applyAsaasWebhook(db: Db, evt: AsaasWebhookEvent): Db {
  const now = new Date().toISOString()
  const subId = evt.payment?.subscription || evt.subscription?.id || ''
  const confirmed = ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(evt.event)
  const overdue = evt.event === 'PAYMENT_OVERDUE'
  const cancelled = ['PAYMENT_DELETED', 'SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED'].includes(evt.event)
  if (!subId || (!confirmed && !overdue && !cancelled)) return db
  return {
    ...db,
    subscriptions: db.subscriptions.map((s) => (s.asaasSubscriptionId === subId
      ? { ...s, status: confirmed ? 'ativa' : overdue ? 'vencida' : 'cancelada', updatedAt: now } : s)),
    payments: db.payments.map((p) => {
      const sub = db.subscriptions.find((s) => s.id === p.subscriptionId)
      if (!sub || sub.asaasSubscriptionId !== subId) return p
      return { ...p, status: confirmed ? 'confirmado' : overdue ? 'vencido' : 'cancelado', asaasPaymentId: evt.payment?.id || p.asaasPaymentId, invoiceUrl: evt.payment?.invoiceUrl || p.invoiceUrl, updatedAt: now }
    }),
  }
}

export function maskKey(key: string): string {
  const k = key.trim()
  return k ? `…${k.slice(-4)}` : ''
}
