import type { Brand } from './types'

/**
 * Paleta da marca mandando no app inteiro (paridade com o Muse).
 *
 * A partir da cor principal (+ secundária/fundos opcionais; vazio =
 * automática) derivamos TODAS as variáveis: fundo, superfície, cartões,
 * textos, bordas, botões, navegação, selos, calendário e progresso —
 * nos temas claro e escuro, sempre com contraste legível.
 *
 * Tema escuro: fundo quase-preto tingido pela marca (igual ao Muse),
 * cartões um degrau acima, texto quase-branco e a cor da marca clareada
 * só o bastante para ler sobre o fundo escuro. Nada de cartão branco,
 * texto preto ou azul fixo sobrando.
 */

type Rgb = { r: number; g: number; b: number }

export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function toHex({ r, g, b }: Rgb): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Mistura a com b; t=0 só a, t=1 só b. */
export function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a) || { r: 29, g: 78, b: 216 }
  const cb = parseHex(b) || { r: 255, g: 255, b: 255 }
  return toHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  })
}

function luminance(hex: string): number {
  const c = parseHex(hex) || { r: 0, g: 0, b: 0 }
  const f = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a); const lb = luminance(b)
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

/** Texto legível (branco ou quase-preto tingido) sobre uma cor de fundo. */
function onColor(bg: string): string {
  return contrastRatio(bg, '#ffffff') >= contrastRatio(bg, '#101014') ? '#ffffff' : '#101014'
}

/** Escurece/clareia até atingir o contraste mínimo contra `against`. */
function ensureContrast(color: string, against: string, min: number, toward: string): string {
  let out = color
  for (let i = 0; i < 24 && contrastRatio(out, against) < min; i++) {
    out = mix(out, toward, 0.12)
  }
  return out
}

export interface DerivedPalette {
  main: string; secondary: string; lightBg: string; darkBg: string
  vars: Record<string, string>
}

export function derivePalette(
  brand: Pick<Brand, 'color' | 'secondaryColor' | 'lightBg' | 'darkBg'>,
  theme: 'light' | 'dark',
): DerivedPalette {
  const main = parseHex(brand.color) ? brand.color : '#1d4ed8'
  // Secundária automática: principal clareada em direção ao branco.
  const secondary = parseHex(brand.secondaryColor) ? brand.secondaryColor : mix(main, '#ffffff', 0.28)
  const lightBg = parseHex(brand.lightBg) ? brand.lightBg : mix(main, '#ffffff', 0.96)
  // Fundo escuro automático: quase-preto (como no Muse) com um véu da marca.
  const darkBg = parseHex(brand.darkBg) ? brand.darkBg : mix('#0b0b0f', main, 0.08)

  let vars: Record<string, string>
  if (theme === 'light') {
    const bg = lightBg
    const card = mix(bg, '#ffffff', 0.72)
    const surface = mix(main, '#ffffff', 0.93)
    const ink = ensureContrast(mix(main, '#0a0a12', 0.88), bg, 10, '#000000')
    const muted = ensureContrast(mix(main, '#4b5563', 0.72), bg, 4.6, '#000000')
    const border = mix(main, '#ffffff', 0.78)
    // Botão principal: cor da marca escurecida até o texto branco ler bem.
    const brandBg = ensureContrast(main, '#ffffff', 4.5, '#000000')
    const brandText = ensureContrast(main, bg, 4.5, '#000000')
    const secondaryBg = ensureContrast(secondary, '#ffffff', 4.5, '#000000')
    vars = {
      '--bg': bg, '--surface': surface, '--card': card, '--border': border,
      '--ink': ink, '--muted': muted,
      '--brand': brandText, '--brand-bg': brandBg, '--brand-contrast': onColor(brandBg),
      '--brand-hover': mix(brandBg, '#000000', 0.16),
      '--brand-soft': mix(main, '#ffffff', 0.88),
      '--brand-soft-text': ensureContrast(main, mix(main, '#ffffff', 0.88), 4.5, '#000000'),
      '--secondary': ensureContrast(secondary, bg, 4.5, '#000000'),
      '--secondary-bg': secondaryBg, '--secondary-contrast': onColor(secondaryBg),
      '--hero-bg': brandBg, '--hero-text': onColor(brandBg),
      '--hero-sub': mix(onColor(brandBg), brandBg, 0.18),
      '--input-bg': card, '--nav-bg': card,
      '--success': '#15803d', '--success-bg': '#dcfce7',
      '--danger': '#b91c1c', '--danger-solid': '#b91c1c', '--danger-solid-hover': '#991b1b', '--danger-solid-text': '#ffffff', '--danger-bg': '#fee2e2', '--danger-text': '#7f1d1d',
      '--warning-bg': '#fff7cc', '--warning-text': '#5b4a00', '--warning-border': '#e5c200',
      '--shadow': '0 2px 8px rgba(0,0,0,0.08)',
    }
  } else {
    const bg = darkBg
    const surface = mix(bg, '#ffffff', 0.045)
    const card = mix(bg, '#ffffff', 0.065)
    const ink = ensureContrast(mix(main, '#f8fafc', 0.94), bg, 10, '#ffffff')
    const muted = ensureContrast(mix(main, '#c3cad6', 0.85), bg, 4.6, '#ffffff')
    const border = mix(bg, '#ffffff', 0.18)
    // Sobre o fundo escuro a cor da marca clareia até ler; o fundo do botão
    // continua saturado o bastante para o texto branco.
    const brandText = ensureContrast(main, bg, 4.5, '#ffffff')
    const brandBg = ensureContrast(main, '#ffffff', 4.5, '#000000')
    const secondaryText = ensureContrast(secondary, bg, 4.5, '#ffffff')
    const secondaryBg = ensureContrast(secondary, '#ffffff', 4.5, '#000000')
    const soft = mix(main, bg, 0.78)
    vars = {
      '--bg': bg, '--surface': surface, '--card': card, '--border': border,
      '--ink': ink, '--muted': muted,
      '--brand': brandText, '--brand-bg': brandBg, '--brand-contrast': onColor(brandBg),
      '--brand-hover': mix(brandBg, '#ffffff', 0.14),
      '--brand-soft': soft,
      '--brand-soft-text': ensureContrast(main, soft, 4.5, '#ffffff'),
      '--secondary': secondaryText,
      '--secondary-bg': secondaryBg, '--secondary-contrast': onColor(secondaryBg),
      '--hero-bg': brandBg, '--hero-text': onColor(brandBg),
      '--hero-sub': mix(onColor(brandBg), brandBg, 0.18),
      '--input-bg': surface, '--nav-bg': surface,
      '--success': '#4ade80', '--success-bg': '#12351f',
      '--danger': '#f87171', '--danger-solid': '#dc2626', '--danger-solid-hover': '#b91c1c', '--danger-solid-text': '#ffffff', '--danger-bg': '#450a0a', '--danger-text': '#fecaca',
      '--warning-bg': '#332d00', '--warning-text': '#ffe98a', '--warning-border': '#8a7a00',
      '--shadow': '0 2px 10px rgba(0,0,0,0.45)',
    }
  }
  return { main, secondary, lightBg, darkBg, vars }
}

/** Aplica a paleta da marca nas variáveis CSS da página. */
export const PALETTE_VARS_KEY = 'testefit-palette-vars'

export function applyBrandPalette(
  brand: Pick<Brand, 'color' | 'secondaryColor' | 'lightBg' | 'darkBg'>,
  theme: 'light' | 'dark',
  persist = false,
): void {
  const { vars } = derivePalette(brand, theme)
  const root = document.documentElement
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v))
  root.style.colorScheme = theme
  // Guarda a paleta salva p/ o index.html pintar certo já no 1º quadro
  // (sem flash azul/branco no tema escuro). Prévia não persiste.
  if (persist) {
    try { localStorage.setItem(PALETTE_VARS_KEY, JSON.stringify({ theme, vars })) } catch { /* ignore */ }
  }
}
