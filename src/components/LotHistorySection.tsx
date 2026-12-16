'use client'

// Ficha do animal: histórico de recria e engorda em linhas simples (entrou no lote A, movido para o lote B)
// e os produtos que ele recebeu em cada lote, com o % do peso vivo e a parte dele nos tratos.

import { useEffect, useState } from 'react'
import { cachedGet } from '@/lib/offlineData'
import type { HistoryEvent, SupplyShare } from '@/lib/lotHistory'
import { useT } from '@/lib/i18n'
import { fmtDate, fmtNumber } from '@/lib/reports'

interface LotStay {
  lotId: string | null
  lotName: string
  phase: string | null
  startDate: string
  endDate: string | null
  lotEndDate?: string | null
  supplies: SupplyShare[]
}
interface History { events: HistoryEvent[]; lots: LotStay[] }

const kg = (v: number) => `${fmtNumber(v, v % 1 ? 1 : 0)} kg`
const pct = (values: number[]) => values.map((v) => `${fmtNumber(v, 2)}%`).join(' → ')

export function LotHistorySection({ animalId, farmId }: { animalId: string; farmId: string }) {
  const t = useT()
  const [data, setData] = useState<History | null>(null)

  useEffect(() => {
    if (animalId.startsWith('pending_')) return
    let alive = true
    cachedGet<History>(`cache_engorda_animal_${farmId}_${animalId}`, `/api/animals/${animalId}/engorda`)
      .then((r) => { if (alive) setData(r.data) })
      .catch(() => { /* sem internet e sem cópia: a seção não aparece */ })
    return () => { alive = false }
  }, [animalId, farmId])

  if (!data || !data.events.length) return null

  // "Lote A" fica como está; "Garrotes" vira "lote Garrotes"
  const L = (name: string) => (/^lote\b/i.test(name) ? name : `${t('lote')} ${name}`)
  const line = (e: HistoryEvent) => {
    switch (e.kind) {
      case 'entrou': return t('Incluído no {lot}', { lot: L(e.lotName) })
      case 'saiu': return t('Saiu do {lot}', { lot: L(e.lotName) })
      case 'encerrado': return t('Lote encerrado: {lot}', { lot: e.lotName })
      case 'movido': {
        const base = t('Movido do {from} para o {to}', { from: L(e.fromLot), to: L(e.toLot) })
        if (!e.belowTarget) return base
        const detail = e.weight !== null && e.expected !== null
          ? t('abaixo da meta na pesagem: {weight}, esperado {expected}', { weight: kg(e.weight), expected: kg(e.expected) })
          : t('abaixo da meta na pesagem')
        return `${base} (${detail})`
      }
    }
  }

  return (
    <section className="mt-4">
      <h3 className="mb-2 text-sm font-semibold text-gray-700">{t('Histórico de recria e engorda')}</h3>
      <ul className="rounded-xl border border-gray-100 text-sm">
        {data.events.map((e, i) => (
          <li key={i} className="flex gap-3 border-b border-gray-100 px-3 py-2 last:border-0">
            <span className="w-24 shrink-0 tabular-nums text-gray-500">{fmtDate(e.date)}</span>
            <span className={e.kind === 'movido' && e.belowTarget ? 'text-amber-900' : 'text-gray-800'}>{line(e)}</span>
          </li>
        ))}
      </ul>

      {data.lots.some((l) => l.supplies.length) && (
        <>
          <h3 className="mb-2 mt-4 text-sm font-semibold text-gray-700">{t('Suplementos e minerais na engorda')}</h3>
          <div className="flex flex-col gap-2">
            {data.lots.filter((l) => l.supplies.length).map((l, i) => {
              const end = l.endDate ?? l.lotEndDate
              return (
                <div key={i} className="rounded-xl border border-gray-100 p-3 text-sm">
                  <p className="font-semibold text-gray-800">{l.lotName}
                    <span className="font-normal text-gray-500"> · {end ? t('{from} a {to}', { from: fmtDate(l.startDate), to: fmtDate(end) }) : t('desde {date}', { date: fmtDate(l.startDate) })}</span>
                  </p>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {l.supplies.map((s) => (
                      <li key={s.supplyId} className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="text-gray-800">{s.name}{s.percents.length ? <span className="text-gray-500"> · {t('{percent} do peso vivo', { percent: pct(s.percents) })}</span> : null}</span>
                        <span className="tabular-nums text-gray-700">{s.kg !== null ? t('~{kg} em {n} dias de trato', { kg: kg(s.kg), n: s.days }) : t('sem trato anotado')}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
          <p className="mt-1.5 text-xs text-gray-500">{t('A parte do animal sai dos tratos do lote, dividida pelo peso de cada um.')}</p>
        </>
      )}
    </section>
  )
}
