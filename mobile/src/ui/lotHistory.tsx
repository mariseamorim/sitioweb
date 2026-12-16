// Recria e engorda: quem ficou abaixo da meta na pesagem (com a opção de mover para outro lote)
// e, na ficha do animal, o histórico de lotes e os suplementos que ele recebeu com o % do peso vivo.
import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo, useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { useLive } from '@/db/events'
import { brDate, brNumber } from '@/lib/format'
import { belowTarget, type HistoryEvent } from '@/lib/lotHistory'
import { cachedLotHistory, getLot, listLots, openLotNames, patchLot, refreshLotHistory, transferAnimals, type AnimalLotHistory, type Lot } from '@/repos/lots'
import { usePlans } from '@/repos/lotPlans'
import { Button, Card, Muted, SelectField } from '@/ui'
import { PlanField, Section, kg, tag } from '@/ui/lots'
import { colors, font, radius, space } from '@/theme'
import { useT } from '@/lib/i18n'

// ── Pesagens: abaixo da meta do plano ───────────────────────────────────

export function BelowTargetPanel({ lot, farmId }: { lot: Lot; farmId: string }) {
  const t = useT()
  const { plans, offline } = usePlans(farmId)
  // A última pesagem com peso por animal (depois da entrada)
  const date = useMemo(() => {
    const dates = new Set(lot.animals.flatMap(a => a.weighings.map(w => w.date)))
    return lot.weighings.map(w => w.date).filter(d => dates.has(d) && d > lot.startDate).sort().pop() ?? null
  }, [lot])
  const list = useMemo(() => (date ? belowTarget(lot.plan, lot.animals, lot.startDate, date) : []), [lot, date])
  const lotNames = useLive(() => openLotNames(listLots(farmId)), [farmId])
  const destinations = [...lotNames].filter(([id]) => id !== lot.id).map(([value, label]) => ({ value, label }))
  const [planId, setPlanId] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[] | null>(null)
  const [toLotId, setToLotId] = useState<string | null>(null)
  const chosen = selected ?? list.map(x => x.animalId)

  if (!date) return null

  if (!lot.plan) {
    return (
      <Section title="Quem ficou abaixo da meta?">
        <Card style={{ backgroundColor: colors.amberSoft }}>
          <Text style={{ color: colors.amber, marginBottom: space.sm }}>{t('Inclua um plano no lote para comparar cada animal com o ganho esperado e mover quem ficou para trás.')}</Text>
          <PlanField plans={plans} value={planId} offline={offline} onChange={id => setPlanId(id)} />
          <Button label="Incluir plano" disabled={!planId} onPress={() => patchLot(farmId, lot, { planId })} />
        </Card>
      </Section>
    )
  }

  if (!lot.plan.stages.some(s => s.gmd !== null && s.days !== null)) {
    return <View style={{ marginTop: space.lg }}><Muted>{t('O plano {plan} não tem ganho por dia (GMD) e dias nas etapas: complete em Planos para comparar cada animal com a meta.', { plan: lot.plan.name })}</Muted></View>
  }

  if (!list.length) {
    return (
      <View style={{ marginTop: space.lg, backgroundColor: colors.greenSoft, borderRadius: radius.md, padding: space.md }}>
        <Text style={{ color: colors.greenDark }}>{t('Na pesagem de {date}, todos os animais pesados estão na meta do plano {plan}.', { date: brDate(date), plan: lot.plan.name })}</Text>
      </View>
    )
  }

  const byId = new Map(lot.animals.map(a => [a.id, a]))
  const toggle = (id: string) => setSelected(chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen, id])
  const move = () => {
    if (!toLotId) return
    const dest = getLot(toLotId)
    const items = list.filter(x => chosen.includes(x.animalId)).map(x => ({ id: x.animalId, weight: x.weight, expected: x.expected }))
    Alert.alert(t('Mover {n} para o {lot}?', { n: items.length, lot: dest?.name ?? '' }), t('Fica no histórico de cada animal, com o peso e o peso esperado.'), [
      { text: t('Cancelar'), style: 'cancel' },
      { text: t('Mover'), onPress: () => { transferAnimals(farmId, lot, toLotId, date, items, 'abaixo-da-meta'); setSelected(null); setToLotId(null) } },
    ])
  }

  return (
    <Section title={t('{n} abaixo da meta na pesagem de {date}', { n: list.length, date: brDate(date) })}
      hint={t('Peso esperado pelo plano {plan}, a partir da entrada de cada animal no lote.', { plan: lot.plan.name })}>
      <Card style={{ paddingVertical: 4 }}>
        {list.map(x => {
          const a = byId.get(x.animalId)
          const on = chosen.includes(x.animalId)
          return (
            <Pressable key={x.animalId} onPress={() => toggle(x.animalId)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.amber : colors.muted} />
              <Text style={{ flex: 1, color: colors.text }} numberOfLines={1}><Text style={{ fontWeight: '700' }}>{a ? tag(a) : ''}</Text> {a?.name}</Text>
              <Text style={{ color: colors.text, fontSize: font.sm }}>{kg(x.weight)} <Text style={{ color: colors.muted }}>/ {kg(x.expected)}</Text></Text>
              <Text style={{ width: 64, textAlign: 'right', color: colors.red, fontWeight: '700', fontSize: font.sm }}>{brNumber(x.diff)} kg</Text>
            </Pressable>
          )
        })}
      </Card>
      {destinations.length ? (
        <View style={{ marginTop: space.md }}>
          <SelectField label="Mover os marcados para o lote" value={toLotId} options={destinations} onChange={setToLotId} placeholder="— Escolha o lote —" />
          <Button label={t('Mover {n}', { n: chosen.length })} icon="swap-horizontal" variant="accent" disabled={!toLotId || !chosen.length} onPress={move} />
        </View>
      ) : <Muted style={{ marginTop: space.sm }}>{t('Para mover, crie antes o lote de destino.')}</Muted>}
    </Section>
  )
}

// ── Ficha do animal: histórico de lotes e suplementos ───────────────────

const pct = (values: number[]) => values.map(v => `${brNumber(v, 2)}%`).join(' → ')
const kgShort = (v: number) => `${brNumber(v, v % 1 ? 1 : 0)} kg`

export function LotHistoryCard({ farmId, animalId }: { farmId: string; animalId: string }) {
  const t = useT()
  const [data, setData] = useState<AnimalLotHistory | null>(() => cachedLotHistory(farmId, animalId))

  useEffect(() => {
    let alive = true
    void refreshLotHistory(farmId, animalId).then(r => { if (alive && r) setData(r) })
    return () => { alive = false }
  }, [farmId, animalId])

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
          ? t('abaixo da meta na pesagem: {weight}, esperado {expected}', { weight: kgShort(e.weight), expected: kgShort(e.expected) })
          : t('abaixo da meta na pesagem')
        return `${base} (${detail})`
      }
    }
  }
  const withSupplies = data.lots.filter(l => l.supplies.length)

  return (
    <Card>
      <Text style={{ fontWeight: '700', color: colors.text }}>{t('Histórico de recria e engorda')}</Text>
      {data.events.map((e, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.md, paddingVertical: 8, borderBottomWidth: i < data.events.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
          <Text style={{ width: 84, color: colors.muted, fontVariant: ['tabular-nums'] }}>{brDate(e.date)}</Text>
          <Text style={{ flex: 1, color: e.kind === 'movido' && e.belowTarget ? colors.amber : colors.text }}>{line(e)}</Text>
        </View>
      ))}
      {withSupplies.length ? (
        <>
          <Text style={{ fontWeight: '700', color: colors.text, marginTop: space.lg }}>{t('Suplementos e minerais na engorda')}</Text>
          {withSupplies.map((l, i) => {
            const end = l.endDate ?? l.lotEndDate
            return (
              <View key={i} style={{ marginTop: space.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md }}>
                <Text style={{ fontWeight: '600', color: colors.text }}>{l.lotName}
                  <Text style={{ fontWeight: '400', color: colors.muted }}> · {end ? t('{from} a {to}', { from: brDate(l.startDate), to: brDate(end) }) : t('desde {date}', { date: brDate(l.startDate) })}</Text>
                </Text>
                {l.supplies.map(s => (
                  <View key={s.supplyId} style={{ marginTop: 6 }}>
                    <Text style={{ color: colors.text }}>{s.name}{s.percents.length ? <Text style={{ color: colors.muted }}> · {t('{percent} do peso vivo', { percent: pct(s.percents) })}</Text> : null}</Text>
                    <Muted>{s.kg !== null ? t('~{kg} em {n} dias de trato', { kg: kgShort(s.kg), n: s.days }) : t('sem trato anotado')}</Muted>
                  </View>
                ))}
              </View>
            )
          })}
          <Muted style={{ marginTop: space.sm }}>{t('A parte do animal sai dos tratos do lote, dividida pelo peso de cada um.')}</Muted>
        </>
      ) : null}
    </Card>
  )
}
