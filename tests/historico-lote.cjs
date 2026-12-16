// Histórico de lotes do animal: linhas da ficha, quem ficou abaixo da meta e a parte de cada produto (regra pura, sem banco)
// node tests/historico-lote.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

const loaded = {}
function load(path) {
  if (loaded[path]) return loaded[path]
  const exports = {}
  loaded[path] = exports
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  vm.runInNewContext(code, { exports, require: (name) => { if (name.startsWith('./')) return load(`src/lib/${name.slice(2)}.ts`); throw new Error(`módulo inesperado: ${name}`) } })
  return exports
}
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg)
const h = load('src/lib/lotHistory.ts')

// Linhas: entrou no A, movido para o B (abaixo da meta), lote B encerrado
const stayA = { lotId: 'A', lotName: 'Lote A', startDate: '2026-09-05', endDate: '2026-11-10', exitReason: 'abaixo-da-meta', toLotName: 'Lote B', exitWeight: 388, expectedWeight: 405 }
const stayB = { lotId: 'B', lotName: 'Lote B', startDate: '2026-11-10', endDate: null, exitReason: null, toLotName: null, exitWeight: null, expectedWeight: null, lotEndDate: '2026-12-20' }
same(h.historyEvents([stayB, stayA]), [
  { kind: 'entrou', date: '2026-09-05', lotName: 'Lote A' },
  { kind: 'movido', date: '2026-11-10', fromLot: 'Lote A', toLot: 'Lote B', belowTarget: true, weight: 388, expected: 405 },
  { kind: 'encerrado', date: '2026-12-20', lotName: 'Lote B' },
], 'ordem por data, movido numa linha só')
same(h.historyEvents([{ ...stayA, exitReason: 'removido', toLotName: null, exitWeight: null, expectedWeight: null }]).map((e) => e.kind), ['entrou', 'saiu'], 'tirado do lote')
same(h.historyEvents([{ ...stayA, endDate: '2026-10-01', exitReason: 'removido' }, stayB]).map((e) => e.kind), ['entrou', 'saiu', 'entrou', 'encerrado'], 'saiu e entrou depois noutro lote')

// Meta: plano com GMD 1 kg/dia por 60 dias e 0,8 depois
const plan = { stages: [{ name: 'Adaptação', gmd: 1, days: 60, weight: null }, { name: 'Terminação', gmd: 0.8, days: 100, weight: null }] }
const w = [{ date: '2026-09-05', weight: 300 }, { date: '2026-11-04', weight: 352 }]
assert.equal(h.animalExpected(plan, w, '2026-09-05', '2026-11-04'), 360, '60 dias a 1 kg/dia')
assert.equal(h.animalExpected(plan, w, '2026-09-05', '2026-09-05'), null, 'na entrada não há meta')
assert.equal(h.animalExpected(null, w, '2026-09-05', '2026-11-04'), null, 'sem plano')
assert.equal(h.animalExpected(plan, [], '2026-09-05', '2026-11-04'), null, 'sem peso de entrada')

const animals = [
  { id: 'a1', weighings: w, lotEntry: null },
  { id: 'a2', weighings: [{ date: '2026-09-05', weight: 300 }, { date: '2026-11-04', weight: 365 }], lotEntry: null },
  { id: 'a3', weighings: [{ date: '2026-09-05', weight: 280 }, { date: '2026-11-04', weight: 320 }], lotEntry: null },
  { id: 'a4', weighings: [{ date: '2026-09-05', weight: 300 }], lotEntry: null },
]
same(h.belowTarget(plan, animals, '2026-09-05', '2026-11-04'), [
  { animalId: 'a3', weight: 320, expected: 340, diff: -20 },
  { animalId: 'a1', weight: 352, expected: 360, diff: -8 },
], 'só quem pesou e ficou abaixo, do mais longe ao mais perto')
same(h.belowTarget(null, animals, '2026-09-05', '2026-11-04'), [], 'sem plano não tem meta')
// Quem veio de outro lote conta a meta da entrada neste lote
same(h.belowTarget(plan, [{ id: 'a5', weighings: [{ date: '2026-08-01', weight: 250 }, { date: '2026-10-05', weight: 330 }, { date: '2026-11-04', weight: 355 }], lotEntry: '2026-10-05' }], '2026-09-05', '2026-11-04'),
  [{ animalId: 'a5', weight: 355, expected: 360, diff: -5 }], 'quem veio de outro lote: meta a partir da entrada neste lote (330 + 30 dias)')

// Parte do animal: trato × peso dele ÷ peso total do lote no dia
const lotW = [{ date: '2026-09-05', headCount: 10, avgWeight: 300 }, { date: '2026-11-04', headCount: 10, avgWeight: 360 }]
const feedings = [
  { date: '2026-09-04', kg: 99, supplyId: 's1', percent: 0.1 }, // antes de entrar
  { date: '2026-09-10', kg: 30, supplyId: 's1', percent: 0.1 }, // 300/3000 = 10% → 3 kg
  { date: '2026-11-05', kg: 36, supplyId: 's1', percent: 0.12 }, // 352/3600 → 3,52 kg
  { date: '2026-11-10', kg: 50, supplyId: 's1', percent: 0.12 }, // dia da saída: já é do lote seguinte
  { date: '2026-10-01', kg: 300, supplyId: 's2', percent: 1.5 }, // 300/3000 → 30 kg
]
const shares = h.supplyShares({ startDate: '2026-09-05', endDate: '2026-11-10' }, feedings, lotW, w,
  [{ id: 's1', name: 'Sal mineral', percent: 0.12 }, { id: 's2', name: 'Ração', percent: 1.5 }, { id: 's3', name: 'Proteinado', percent: 0.2 }], '2026-12-16')
same(shares, [
  { supplyId: 's3', name: 'Proteinado', percents: [0.2], kg: null, days: 0 },
  { supplyId: 's2', name: 'Ração', percents: [1.5], kg: 30, days: 1 },
  { supplyId: 's1', name: 'Sal mineral', percents: [0.1, 0.12], kg: 6.5, days: 2 },
], 'por peso, só no período, com os % usados')
// Sem peso do animal: divide igual entre as cabeças
same(h.supplyShares({ startDate: '2026-09-05', endDate: null }, [{ date: '2026-09-10', kg: 30, supplyId: 's1', percent: null }], lotW, [], [{ id: 's1', name: 'Sal', percent: null }], '2026-12-16'),
  [{ supplyId: 's1', name: 'Sal', percents: [], kg: 3, days: 1 }], 'sem peso: 30 kg ÷ 10 cabeças')

console.log('historico-lote: ok')
