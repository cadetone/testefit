import { useState } from 'react'
import type { Brand, Db, User } from '../types'
import { DEMO_EMAIL, DEMO_PASSWORD, effectiveRole } from '../store'
import { digitsOnly, formatPhone, hashPassword, uid, whatsappLink } from '../utils'
import { BrandLogo, SafetyWarning } from './Shared'

interface Props {
  db: Db
  brand: Brand
  onSelectBrand: (brandId: string) => void
  onLogin: (u: User) => void
  onRegister: (u: User) => void
}

export default function Auth({ db, brand, onSelectBrand, onLogin, onRegister }: Props) {
  const [tab, setTab] = useState<'entrar' | 'criar'>('entrar')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [phone, setPhone] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [role, setRole] = useState<'aluno' | 'professor'>('aluno')
  const [error, setError] = useState('')

  function doLogin(e: React.FormEvent) {
    e.preventDefault(); setError('')
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u || u.passwordHash !== hashPassword(password)) { setError('E-mail ou senha incorretos. Confira e tente de novo.'); return }
    // Aluno/professor entram na marca deles; admin entra em qualquer marca.
    if (effectiveRole(u) !== 'admin' && u.brandId !== brand.id) {
      const own = db.brands.find((b) => b.id === u.brandId)
      setError(`Esta conta é do app ${own?.name || 'de outro professor'}. Selecione essa marca acima para entrar.`)
      return
    }
    onLogin(u)
  }

  function doRegister(e: React.FormEvent) {
    e.preventDefault(); setError('')
    if (!name.trim()) return setError('Digite seu nome.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Digite um e-mail válido.')
    if (password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')
    const digits = digitsOnly(phone)
    if (digits.length < 10 || digits.length > 13) return setError('Digite o telefone/WhatsApp com DDD.')
    const birth = new Date(`${birthDate}T12:00:00`)
    if (!birthDate || Number.isNaN(birth.getTime()) || birth.getFullYear() < 1900 || birth > new Date()) return setError('Digite uma data de nascimento válida.')
    if (db.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return setError('Este e-mail já tem uma conta. Toque em Entrar.')
    onRegister({
      id: uid(), brandId: brand.id, name: name.trim(), email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password), phone: digits, birthDate, role,
      createdAt: new Date().toISOString(),
    })
  }

  function demoLogin() {
    const u = db.users.find((x) => x.email.toLowerCase() === DEMO_EMAIL)
    if (u) { onSelectBrand(u.brandId); onLogin(u) }
  }

  return (
    <main>
      <div className="hero">
        <BrandLogo brand={brand} />
        <h1>{brand.heroTitle}</h1>
        <p>{brand.heroText}</p>
        <p><strong>{brand.slogan}</strong> · {brand.audience}</p>
      </div>

      <div className="field">
        <label htmlFor="brand-select">Escolha o app do seu professor</label>
        <select id="brand-select" value={brand.id} onChange={(e) => onSelectBrand(e.target.value)}>
          {db.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div className="tabs" role="tablist" aria-label="Entrar ou criar conta">
        <button type="button" className={tab === 'entrar' ? 'active' : ''} onClick={() => setTab('entrar')}>Entrar</button>
        <button type="button" className={tab === 'criar' ? 'active' : ''} onClick={() => setTab('criar')}>Criar conta</button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <form onSubmit={tab === 'entrar' ? doLogin : doRegister}>
        {tab === 'criar' && (
          <div className="field"><label>Nome<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label></div>
        )}
        <div className="field"><label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label></div>
        <div className="field">
          <label>Senha
            <span className="password-row">
              <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={tab === 'entrar' ? 'current-password' : 'new-password'} />
              <button type="button" className="btn secondary" onClick={() => setShowPw(!showPw)}>{showPw ? 'Ocultar' : 'Mostrar'}</button>
            </span>
          </label>
        </div>
        {tab === 'criar' && (<>
          <div className="field"><label>Telefone / WhatsApp<input inputMode="tel" placeholder="(21) 99999-9999" value={formatPhone(phone)} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label></div>
          <div className="field"><label>Data de nascimento<input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></label></div>
          <div className="field">
            <label>Você é
              <select value={role} onChange={(e) => setRole(e.target.value as 'aluno' | 'professor')}>
                <option value="aluno">Aluno</option>
                <option value="professor">Professor</option>
              </select>
            </label>
          </div>
        </>)}
        <button type="submit" className="btn block">{tab === 'entrar' ? 'Entrar' : 'Criar minha conta'}</button>
      </form>

      <div className="demo-box">
        <h2>Quer só conhecer o app?</h2>
        <p>Entre na demonstração do StayFit60+ sem criar conta.<br />E-mail: {DEMO_EMAIL} · Senha: {DEMO_PASSWORD}</p>
        <button type="button" className="btn block" onClick={demoLogin}>Entrar na demonstração</button>
      </div>

      <SafetyWarning brand={brand} />
      {brand.whatsapp && (
        <p><a className="btn secondary" href={whatsappLink(brand.whatsapp)} target="_blank" rel="noreferrer">Falar com o professor no WhatsApp</a></p>
      )}
      {brand.isDefault && <img src="/marca-casal.webp" className="brand-band" alt="Casal de idosos treinando — Treino funcional online" loading="lazy" />}
    </main>
  )
}
