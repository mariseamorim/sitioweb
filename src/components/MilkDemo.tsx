'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useLocale, useT } from '@/lib/i18n'

// Demonstração da página inicial: uma tela parecida com a do Anota Aí Leite, com dados fictícios.
// Mostra na hora o que o produtor ganha ao anotar: o mês somado, o valor a receber e a conferência com a folha do motorista.
const PRICE = 2.5
const DRIVER_TODAY = 82 // litros que o motorista anotou hoje (fictício)
const MONTH_BEFORE = 2410 // litros do mês antes de hoje (fictício)
const LAST_DAYS = [78, 82, 80, 84, 79, 83] // seis dias anteriores (fictício)
const SHORTCUTS = [60, 85, 120]

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function parseLiters(text: string) {
  // "1.250,5" (com vírgula, o ponto separa milhar) ou "85.5" (só ponto, é a casa decimal)
  const clean = text.trim()
  const n = Number(clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean)
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 100000) : null
}

export function MilkDemo() {
  const t = useT()
  const locale = useLocale()
  const [text, setText] = useState('85,5')
  const parsed = parseLiters(text)
  const liters = parsed ?? 0
  const fmt = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 })
  const set = (n: number) => setText(fmt(Math.max(0, Math.round(n * 10) / 10)))

  const month = MONTH_BEFORE + liters
  const diff = Math.round((liters - DRIVER_TODAY) * 10) / 10
  const bars = [...LAST_DAYS, liters]
  // Escala a partir de 85% do menor dia: as diferenças de poucos litros aparecem no gráfico
  const top = Math.max(...bars, 1)
  const floor = Math.min(...LAST_DAYS, liters || Infinity) * 0.85
  const height = (v: number) => v <= floor ? 4 : Math.max(4, ((v - floor) / (top - floor)) * 100)

  return <section id="experimentar" className="landing-section landing-container demo-grid" aria-labelledby="demo-title">
    <div className="demo-text">
      <p className="landing-eyebrow">{t('Experimente sem cadastro')}</p>
      <h2 id="demo-title">{t('Anote o leite.')}<br /><em>{t('Veja se bateu com o motorista.')}</em></h2>
      <p className="section-description mt-6">{t('Mude os litros de hoje e veja, na hora, o total do mês, quanto você tem a receber e a diferença para a folha do motorista. No seu celular é assim, e funciona até sem internet.')}</p>
      <p className="mt-4 text-sm text-green-900">{t('Demonstração com dados fictícios. Nada é enviado ou guardado.')}</p>
    </div>

    <div className="demo-phone">
      <div className="demo-phone-top">
        <span>{t('Sítio de exemplo')}</span>
        <span>{t('Hoje')}</span>
      </div>
      <div className="demo-phone-body">
        <label htmlFor="demo-liters" className="demo-label">{t('Leite de hoje')}</label>
        <div className="demo-stepper">
          <button type="button" onClick={() => set(liters - 1)} aria-label={t('Diminuir 1 litro')}>−</button>
          <div className="demo-amount">
            <input id="demo-liters" inputMode="decimal" value={text} onChange={e => setText(e.target.value)} onBlur={() => parsed !== null && set(parsed)} aria-invalid={parsed === null} aria-describedby="demo-help" />
            <span aria-hidden="true">L</span>
          </div>
          <button type="button" onClick={() => set(liters + 1)} aria-label={t('Aumentar 1 litro')}>+</button>
        </div>
        <p id="demo-help" className={`demo-help${parsed === null ? ' demo-help-error' : ''}`}>{parsed === null ? t('Digite só números, por exemplo 85,5.') : t('Toque em − e + ou digite os litros.')}</p>
        <div className="demo-shortcuts">
          {SHORTCUTS.map(n => <button key={n} type="button" onClick={() => set(n)} aria-pressed={liters === n}>{n} L</button>)}
        </div>

        <div className="demo-chart" aria-hidden="true">
          {bars.map((v, i) => <div key={i} className={i === bars.length - 1 ? 'demo-bar demo-bar-today' : 'demo-bar'}>
            <span style={{ height: `${height(v)}%` }} />
            <small>{i === bars.length - 1 ? t('hoje') : ''}</small>
          </div>)}
        </div>

        <dl className="demo-stats">
          <div><dt>{t('No mês')}</dt><dd>{fmt(month)} L</dd></div>
          <div><dt>{t('A receber')}</dt><dd>{money(month * PRICE)}</dd></div>
        </dl>

        <div role="status" aria-live="polite" className={`demo-check ${diff === 0 ? 'demo-check-ok' : 'demo-check-warn'}`}>
          <p className="demo-check-title">{t('Folha do motorista: {n} L hoje', { n: fmt(DRIVER_TODAY) })}</p>
          <p>{diff === 0
            ? t('Bateu com o que você anotou.')
            : diff > 0
              ? t('Você anotou {n} L a mais. São {v} que podem ficar de fora do pagamento.', { n: fmt(diff), v: money(diff * PRICE) })
              : t('O motorista anotou {n} L a mais que você. Vale conferir.', { n: fmt(-diff) })}</p>
        </div>
      </div>
    </div>

    <div className="demo-cta">
      <Link href="/lite/cadastro" className="landing-button button-dark">{t('Criar minha conta grátis')}</Link>
      <p className="text-sm">{t('Preço fictício: R$ 2,50 por litro. Na sua conta, você informa o seu preço.')}</p>
    </div>
  </section>
}
