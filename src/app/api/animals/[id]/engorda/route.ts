import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireFarmAccess, notFound } from '@/lib/auth'
import { todayUTC } from '@/lib/utils'
import { historyEvents, supplyShares, type Stay } from '@/lib/lotHistory'

const day = (d: Date) => d.toISOString().slice(0, 10)

// GET: histórico de recria/engorda do animal para a ficha.
// { events: linhas "entrou no lote A", "movido para o lote B"...; lots: cada lote por onde passou, com os produtos e a parte dele }
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireFarmAccess('animais', 'view')
  if (auth.error) return auth.error
  const { id } = await params
  const animal = await prisma.animal.findFirst({
    where: { id, farmId: auth.farmId },
    select: {
      weighings: { select: { date: true, weight: true } },
      lotStays: {
        orderBy: { startDate: 'asc' },
        select: {
          lotName: true, startDate: true, endDate: true, exitReason: true, toLotName: true, exitWeight: true, expectedWeight: true,
          lot: {
            select: {
              id: true, name: true, phase: true, endDate: true,
              weighings: { select: { date: true, headCount: true, avgWeight: true } },
              feedings: { select: { date: true, kg: true, supplyId: true, percent: true, supply: { select: { name: true } } } },
              supplies: { select: { percent: true, supply: { select: { id: true, name: true } } } },
            },
          },
        },
      },
    },
  })
  if (!animal) return notFound('Animal não encontrado')

  const today = day(todayUTC())
  const animalWeighings = animal.weighings.map((w) => ({ date: day(w.date), weight: w.weight }))
  const stays: (Stay & { phase: string | null })[] = animal.lotStays.map((s) => ({
    lotId: s.lot?.id ?? null,
    lotName: s.lot?.name ?? s.lotName,
    phase: s.lot?.phase ?? null,
    startDate: day(s.startDate),
    endDate: s.endDate ? day(s.endDate) : null,
    exitReason: s.exitReason,
    toLotName: s.toLotName,
    exitWeight: s.exitWeight,
    expectedWeight: s.expectedWeight,
    lotEndDate: s.lot?.endDate ? day(s.lot.endDate) : null,
  }))

  const lots = animal.lotStays.map((s, i) => {
    const stay = stays[i]
    const lot = s.lot
    if (!lot) return { ...stay, supplies: [] }
    // Nomes dos produtos: os do lote e os que aparecem nos tratos (um produto pode ter saído do lote depois)
    const names = new Map<string, { id: string; name: string; percent: number | null }>()
    for (const f of lot.feedings) if (f.supplyId && f.supply) names.set(f.supplyId, { id: f.supplyId, name: f.supply.name, percent: null })
    // O % atual do lote só vale para quem ainda está nele
    const stillIn = !stay.endDate && !stay.lotEndDate
    for (const ls of lot.supplies) names.set(ls.supply.id, { id: ls.supply.id, name: ls.supply.name, percent: stillIn ? ls.percent : null })
    const supplies = supplyShares(
      stay,
      lot.feedings.map((f) => ({ date: day(f.date), kg: f.kg, supplyId: f.supplyId, percent: f.percent })),
      lot.weighings.map((w) => ({ date: day(w.date), headCount: w.headCount, avgWeight: w.avgWeight })),
      animalWeighings,
      [...names.values()],
      today,
    ).filter((x) => x.kg !== null || x.percents.length)
    return { ...stay, supplies }
  })

  return NextResponse.json({ events: historyEvents(stays), lots })
}
