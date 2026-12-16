import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireFarmAccess } from '@/lib/auth'
import { LOT_SELECT, findLot, moveAnimals, parseDay, serializeLot } from '../../shared'

const positiveKg = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 && n <= 2000 ? Math.round(n * 10) / 10 : null
}

// POST { toLotId, date, reason?, animals: [{ id, weight?, expected? }] }
// Move animais deste lote para outro lote aberto (por exemplo, quem ficou abaixo da meta na pesagem).
// O histórico de cada animal guarda a data, o motivo, o peso e o peso esperado pelo plano. Devolve este lote atualizado.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireFarmAccess('animais', 'edit')
  if (auth.error) return auth.error
  const { id } = await params
  if (!(await findLot(id, auth.farmId))) return NextResponse.json({ error: 'Lote não encontrado' }, { status: 404 })

  const body = await request.json()
  const to = typeof body.toLotId === 'string' && body.toLotId !== id
    ? await prisma.lot.findFirst({ where: { id: body.toLotId, farmId: auth.farmId, endDate: null }, select: { id: true, name: true } })
    : null
  if (!to) return NextResponse.json({ error: 'Escolha um lote aberto para onde levar os animais' }, { status: 400 })
  const date = parseDay(body.date)
  if (!date) return NextResponse.json({ error: 'Informe a data da transferência' }, { status: 400 })
  const reason = body.reason === 'abaixo-da-meta' ? 'abaixo-da-meta' : 'transferido'
  const list = Array.isArray(body.animals) ? body.animals as { id?: unknown; weight?: unknown; expected?: unknown }[] : []
  const requested = [...new Set(list.map((a) => (typeof a?.id === 'string' ? a.id : '')).filter(Boolean))]
  if (!requested.length) return NextResponse.json({ error: 'Escolha os animais' }, { status: 400 })
  const inLot = (await prisma.animal.findMany({ where: { id: { in: requested }, lotId: id }, select: { id: true } })).map((a) => a.id)
  if (inLot.length !== requested.length) return NextResponse.json({ error: 'Algum animal não está mais neste lote' }, { status: 400 })

  const details = new Map(list.filter((a) => typeof a.id === 'string').map((a) => [a.id as string, { weight: positiveKg(a.weight), expected: positiveKg(a.expected) }]))
  await prisma.$transaction((tx) => moveAnimals(tx, inLot, to, date, reason, details))
  const lot = await prisma.lot.findUniqueOrThrow({ where: { id }, select: LOT_SELECT })
  return NextResponse.json(serializeLot(lot))
}
