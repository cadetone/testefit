export function hashPassword(pw: string): string {
  // Hash simples apenas para a versão de demonstração local.
  // NÃO use em produção real — lá a senha deve ir com bcrypt/argon2 no servidor.
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < pw.length; i++) {
    const ch = pw.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16)
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export function digitsOnly(s: string): string {
  return s.replace(/\D/g, '')
}

export function formatPhone(digits: string): string {
  const d = digitsOnly(digits).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function formatDateBR(iso: string): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export function formatMoney(value: string): string {
  const n = Number(String(value).replace(',', '.'))
  if (!value || Number.isNaN(n)) return value
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function whatsappLink(number: string, text = 'Olá! Quero saber mais sobre as aulas.'): string {
  const d = digitsOnly(number)
  const full = d.length <= 11 ? `55${d}` : d
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
}

/** Segunda-feira da semana da data informada. */
export function startOfWeek(d: Date): Date {
  const c = new Date(d)
  c.setHours(0, 0, 0, 0)
  const dow = (c.getDay() + 6) % 7 // 0 = segunda
  c.setDate(c.getDate() - dow)
  return c
}

export function endOfWeek(d: Date): Date {
  const s = startOfWeek(d)
  const e = new Date(s)
  e.setDate(e.getDate() + 6)
  e.setHours(23, 59, 59, 999)
  return e
}

/** Índice 0–6 (segunda–domingo) de uma data. */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
