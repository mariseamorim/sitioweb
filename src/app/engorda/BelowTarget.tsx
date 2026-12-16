'use client'

// Depois da pesagem: quem ficou abaixo do peso esperado pelo plano e a opção de mover para outro lote.
// A meta vem do plano do lote; sem plano, oferece incluir um. A transferência fica no histórico de cada animal.

import { useMemo, useState } from 'react'
import { belowTarget } from '@/lib/lotHistory'
import type { LotPlan } from '@/lib/lotPlans'
import { useT } from '@/lib/i18n'
import { fmtDate } from '@/lib/reports'
import { PlanSelect } from './Plans'
import { Lot, input, kg, label, send, tag } from './shared'

export function BelowTargetPanel({ lot, plans, lotNames, busy, run, onMoved }: {
  lot: Lot
  plans: LotPlan[]
  /** Lotes abertos (id → nome), para escolher o destino */
  lotNames: Map<string, string>
  busy: boolean
  run: (action: () => Promise<Lot | null>, onQueued?: () => void) => Promise<void>
  /** Os animais foram para outro lote: a página recarrega os dois lotes */
  onMoved: () => void
}) {
  const t = useT()
  // A última pesagem com peso por animal
  const date = useMemo(() => {
    const dates = new Set(lot.animals.flatMap((a) => a.weighings.map((w) => w.date)))
    return [...lot.weighings].map((w) => w.date).filter((d) => dates.has(d) && d > lot.startDate).sort().pop() ?? null
  }, [lot])
  const list = useMemo(() => (date ? belowTarget(lot.plan, lot.animals, lot.startDate, date) : []), [lot, date])
  const destinations = [...lotNames].filter(([id]) => id !== lot.id)
  const [planId, setPlanId] = useState('')
  const [selected, setSelected] = useState<string[] | null>(null)
  const [toLotId, setToLotId] = useState('')
  const chosen = selected ?? list.map((x) => x.animalId)

  if (!date) return null

  if (!lot.plan) {
    return (
      <section className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
        <h3 className="text-sm font-semibold text-amber-900">{t('Quem ficou abaixo da meta?')}</h3>
        <p className="mt-1 text-sm text-amber-900">{t('Inclua um plano no lote para comparar cada animal com o ganho esperado e mover quem ficou para trás.')}</p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1"><PlanSelect plans={plans} value={planId} onChange={(id) => setPlanId(id)} /></div>
          <button type="button" disabled={busy || !planId} onClick={() => void run(() => send(`/api/lotes/${lot.id}`, 'PATCH', { planId }))}
            className="rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300">{t('Incluir plano')}</button>
        </div>
      </section>
    )
  }

  if (!lot.plan.stages.some((s) => s.gmd !== null && s.days !== null)) {
    return <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('O plano {plan} não tem ganho por dia (GMD) e dias nas etapas: complete em Planos para comparar cada animal com a meta.', { plan: lot.plan.name })}</p>
  }

  if (!list.length) {
    return (
      <p className="mb-4 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-900">
        {t('Na pesagem de {date}, todos os animais pesados estão na meta do plano {plan}.', { date: fmtDate(date), plan: lot.plan.name })}
      </p>
    )
  }

  const byId = new Map(lot.animals.map((a) => [a.id, a]))
  const toggle = (id: string) => setSelected(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])
  const move = () => void run(async () => {
    const updated = await send(`/api/lotes/${lot.id}/transferir`, 'POST', {
      toLotId, date, reason: 'abaixo-da-meta',
      animals: list.filter((x) => chosen.includes(x.animalId)).map((x) => ({ id: x.animalId, weight: x.weight, expected: x.expected })),
    })
    setSelected(null)
    onMoved()
    return updated
  })

  return (
    <section className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
      <h3 className="text-sm font-semibold text-amber-900">
        {t('{n} abaixo da meta na pesagem de {date}', { n: list.length, date: fmtDate(date) })}
      </h3>
      <p className="mt-0.5 text-xs text-amber-800">{t('Peso esperado pelo plano {plan}, a partir da entrada de cada animal no lote.', { plan: lot.plan.name })}</p>
      <ul className="mt-2 divide-y divide-amber-100 rounded-lg bg-white">
        {list.map((x) => {
          const a = byId.get(x.animalId)
          return (
            <li key={x.animalId}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                <input type="checkbox" checked={chosen.includes(x.animalId)} onChange={() => toggle(x.animalId)} className="h-5 w-5 accent-amber-600" />
                <span className="min-w-0 flex-1"><strong>{a ? tag(a) : ''}</strong> <span className="text-gray-600">{a?.name}</span></span>
                <span className="whitespace-nowrap text-right text-gray-700">{kg(x.weight)} <span className="text-gray-400">/ {kg(x.expected)}</span></span>
                <span className="w-16 whitespace-nowrap text-right font-semibold text-red-700">{x.diff.toLocaleString('pt-BR')} kg</span>
              </label>
            </li>
          )
        })}
      </ul>
      {destinations.length ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className={`${label} flex-1`}>{t('Mover os marcados para o lote')}
            <select value={toLotId} onChange={(e) => setToLotId(e.target.value)} className={`${input} bg-white`}>
              <option value="">{t('— Escolha o lote —')}</option>
              {destinations.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <button type="button" disabled={busy || !toLotId || !chosen.length} onClick={move}
            className="rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300">
            {t('Mover {n}', { n: chosen.length })}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-amber-900">{t('Para mover, crie antes o lote de destino.')}</p>
      )}
    </section>
  )
}
