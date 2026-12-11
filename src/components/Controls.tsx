interface Props {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  fontLevel: number
  onFontChange: (level: number) => void
}

/** Botão de tema claro/escuro + controles A- / A+ de tamanho da fonte. */
export default function Controls({ theme, onToggleTheme, fontLevel, onFontChange }: Props) {
  return (
    <div className="controls" role="group" aria-label="Acessibilidade">
      <button
        type="button"
        className="font-btn"
        onClick={() => onFontChange(fontLevel - 1)}
        disabled={fontLevel <= 0}
        aria-label="Diminuir tamanho da letra"
      >
        A−
      </button>
      <button
        type="button"
        className="font-btn"
        onClick={() => onFontChange(fontLevel + 1)}
        disabled={fontLevel >= 3}
        aria-label="Aumentar tamanho da letra"
      >
        A+
      </button>
      <button
        type="button"
        className={`chip-btn ${theme === 'dark' ? 'light' : ''}`}
        onClick={onToggleTheme}
        aria-label={theme === 'light' ? 'Mudar para tema escuro' : 'Mudar para tema claro'}
      >
        {theme === 'light' ? '🌙 Escuro' : '☀️ Claro'}
      </button>
    </div>
  )
}
