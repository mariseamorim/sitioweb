// Cópia de src/lib/lotHistory.ts do site (regra pura, sem banco): mantenha as duas iguais.
// Histórico de recria/engorda de um animal: por quais lotes passou, quem ficou abaixo da meta na pesagem
// e quanto de cada produto (suplemento, sal, ração) coube a ele. Sem banco: usado no servidor e na tela.

import { daysBetween } from './lots'
import { expectedWeight, type PlanStage } from './lotPlans'

/** Passagem do animal por um lote (datas yyyy-mm-dd) */
export interface Stay {
  lotId: string | null
  lotName: string
  startDate: string
  endDate: string | null
  exitReason: string | null
  toLotName: string | null
  exitWeight: number | null
  expectedWeight: number | null
  /** Data em que o lote foi encerrado (vendido, abatido, mudou de fase) */
  lotEndDate?: string | null
}

export type HistoryEvent =
  | { kind: 'entrou'; date: string; lotName: string }
  | { kind: 'movido'; date: string; fromLot: string; toLot: string; belowTarget: boolean; weight: number | null; expected: number | null }
  | { kind: 'saiu'; date: string; lotName: string }
  | { kind: 'encerrado'; date: string; lotName: string }

const MOVED = new Set(['transferido', 'abaixo-da-meta'])

/** Linhas do histórico, em ordem de data: entrou no lote A, movido para o lote B, saiu, lote encerrado */
export function historyEvents(stays: Stay[]): HistoryEvent[] {
  const sorted = [...stays].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const events: HistoryEvent[] = []
  sorted.forEach((stay, i) => {
    const prev = sorted[i - 1]
    const cameFrom = prev && prev.endDate === stay.startDate && MOVED.has(prev.exitReason ?? '') ? prev : null
    if (cameFrom) {
      events.push({
        kind: 'movido', date: stay.startDate, fromLot: cameFrom.lotName, toLot: stay.lotName,
        belowTarget: cameFrom.exitReason === 'abaixo-da-meta', weight: cameFrom.exitWeight, expected: cameFrom.expectedWeight,
      })
    } else {
      events.push({ kind: 'entrou', date: stay.startDate, lotName: stay.lotName })
    }
    const next = sorted[i + 1]
    const leftToNext = stay.endDate && next && next.startDate === stay.endDate && MOVED.has(stay.exitReason ?? '')
    if (stay.endDate && !leftToNext) events.push({ kind: 'saiu', date: stay.endDate, lotName: stay.lotName })
    if (!stay.endDate && stay.lotEndDate) events.push({ kind: 'encerrado', date: stay.lotEndDate, lotName: stay.lotName })
  })
  return events
}

type DatedWeight = { date: string; weight: number }

/** Peso do animal numa data: a última pesagem até ela; sem nenhuma antes, a primeira depois */
export function weightAt(weighings: DatedWeight[], date: string): number | null {
  const sorted = [...weighings].sort((a, b) => a.date.localeCompare(b.date))
  const before = sorted.filter((w) => w.date <= date)
  return (before[before.length - 1] ?? sorted[0])?.weight ?? null
}

/**
 * Peso esperado pelo plano para o animal numa pesagem: parte do peso dele na entrada no lote
 * e soma o ganho previsto pelas etapas. null sem plano com GMD, sem peso de entrada ou na própria entrada.
 */
export function animalExpected(plan: { stages: PlanStage[] } | null | undefined, weighings: DatedWeight[], entryDate: string, date: string): number | null {
  if (!plan || date <= entryDate) return null
  const atEntry = weighings.filter((w) => w.date <= entryDate).sort((a, b) => a.date.localeCompare(b.date))
  const firstAfter = weighings.filter((w) => w.date > entryDate && w.date < date).sort((a, b) => a.date.localeCompare(b.date))[0]
  const entry = atEntry[atEntry.length - 1] ?? firstAfter
  if (!entry) return null
  return expectedWeight(plan, entry.weight, daysBetween(entry.date, date))
}

export interface BelowTarget { animalId: string; weight: number; expected: number; diff: number }

/** Animais que, na pesagem da data, ficaram abaixo do peso esperado pelo plano (do mais longe da meta ao mais perto) */
export function belowTarget(
  plan: { stages: PlanStage[] } | null | undefined,
  animals: { id: string; weighings: DatedWeight[]; lotEntry?: string | null }[],
  lotStart: string,
  date: string,
): BelowTarget[] {
  if (!plan) return []
  const out: BelowTarget[] = []
  for (const a of animals) {
    const weight = a.weighings.find((w) => w.date === date)?.weight
    if (weight === undefined) continue
    const expected = animalExpected(plan, a.weighings.filter((w) => w.date !== date), a.lotEntry ?? lotStart, date)
    if (expected === null || weight >= expected) continue
    out.push({ animalId: a.id, weight, expected, diff: Math.round((weight - expected) * 10) / 10 })
  }
  return out.sort((a, b) => a.diff - b.diff)
}

export interface StayFeeding { date: string; kg: number; supplyId: string | null; percent: number | null }
export interface SupplyShare {
  supplyId: string
  name: string
  /** % do peso vivo usados no período (mais de um quando o lote mudou o %) */
  percents: number[]
  /** kg que couberam ao animal pelos tratos anotados; null sem trato */
  kg: number | null
  /** dias com trato deste produto */
  days: number
}

/**
 * Parte do animal em cada produto dado ao lote enquanto ele estava lá.
 * Cada trato é dividido pelo peso: kg do trato × peso do animal ÷ peso total do lote no dia
 * (peso médio × cabeças da última pesagem do lote). Sem peso do animal, divide igual entre as cabeças.
 */
export function supplyShares(
  stay: { startDate: string; endDate: string | null; lotEndDate?: string | null },
  feedings: StayFeeding[],
  lotWeighings: { date: string; headCount: number; avgWeight: number }[],
  animalWeighings: DatedWeight[],
  supplies: { id: string; name: string; percent: number | null }[],
  today: string,
): SupplyShare[] {
  const end = stay.endDate ?? stay.lotEndDate ?? null
  // Entra no dia da entrada; o dia da saída já é do lote seguinte
  const inStay = feedings.filter((f) => f.date >= stay.startDate && (end ? f.date < end : f.date <= today))
  const lotSorted = [...lotWeighings].sort((a, b) => a.date.localeCompare(b.date))
  const lotAt = (date: string) => lotSorted.filter((w) => w.date <= date).pop() ?? lotSorted[0] ?? null
  const names = new Map(supplies.map((s) => [s.id, s.name]))
  const byId = new Map<string, SupplyShare>()
  const ensure = (id: string) => {
    if (!byId.has(id)) byId.set(id, { supplyId: id, name: names.get(id) ?? '', percents: [], kg: null, days: 0 })
    return byId.get(id)!
  }
  const daysBy = new Map<string, Set<string>>()
  for (const f of inStay) {
    if (!f.supplyId) continue
    const item = ensure(f.supplyId)
    const lot = lotAt(f.date)
    const own = weightAt(animalWeighings, f.date)
    const total = lot ? lot.avgWeight * lot.headCount : 0
    const share = own !== null && total > 0 ? Math.min(own / total, 1) : lot?.headCount ? 1 / lot.headCount : 0
    item.kg = (item.kg ?? 0) + f.kg * share
    if (f.percent !== null && !item.percents.includes(f.percent)) item.percents.push(f.percent)
    if (!daysBy.has(f.supplyId)) daysBy.set(f.supplyId, new Set())
    daysBy.get(f.supplyId)!.add(f.date)
  }
  // Produtos do lote ainda sem trato anotado: aparecem com o % do lote
  for (const s of supplies) {
    const item = ensure(s.id)
    if (!item.percents.length && s.percent !== null) item.percents.push(s.percent)
  }
  return [...byId.values()].map((item) => ({
    ...item,
    percents: [...item.percents].sort((a, b) => a - b),
    kg: item.kg === null ? null : Math.round(item.kg * 10) / 10,
    days: daysBy.get(item.supplyId)?.size ?? 0,
  })).filter((item) => item.name).sort((a, b) => a.name.localeCompare(b.name))
}
