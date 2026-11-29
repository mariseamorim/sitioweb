// Segurança do login: bloqueio depois de 5 senhas erradas, freio por IP e sessões derrubadas (troca de senha, "Sair de todos")
// node tests/seguranca.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const vm = require('node:vm')

let users = []
const matches = (r, where) => Object.entries(where).every(([k, v]) => (v && typeof v === 'object' && 'equals' in v) ? (r[k] ?? '').toLowerCase() === v.equals.toLowerCase() : r[k] === v)
const prisma = {
  user: {
    findFirst: async ({ where }) => users.find((u) => matches(u, where)) ?? null,
    findUnique: async ({ where }) => users.find((u) => matches(u, where)) ?? null,
    update: async ({ where, data }) => Object.assign(users.find((u) => matches(u, where)), data),
  },
}
function response(body, status, headers = {}) {
  const res = new Response(body, { status, headers })
  res.savedCookies = {}
  res.cookies = { set: (key, value) => { res.savedCookies[key] = value } }
  return res
}
const NextResponse = { json: (body, options = {}) => response(JSON.stringify(body), options.status || 200, { 'content-type': 'application/json', ...(options.headers || {}) }) }

// Cabeçalhos e cookies da requisição "atual", lidos por next/headers dentro de auth.ts
let current = { headers: new Headers(), cookies: {} }
const nextHeaders = {
  headers: async () => current.headers,
  cookies: async () => ({ get: (k) => (current.cookies[k] ? { value: current.cookies[k] } : undefined) }),
}

const modules = {}
function load(path, overrides = {}) {
  const exports = {}
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  vm.runInNewContext(code, { exports, Date, console, Response, Buffer, process: { env: { SESSION_SECRET: 'teste' } }, require: (name) => {
    if (name in overrides) return overrides[name]
    if (name === 'crypto' || name === 'util') return require(name)
    if (name === 'next/server') return { NextResponse }
    if (name === 'next/headers') return nextHeaders
    if (name === '@/lib/prisma') return { prisma }
    if (name.startsWith('@/')) return modules[name] ?? (modules[name] = load(`src/${name.slice(2)}.ts`))
    throw new Error('módulo inesperado: ' + name)
  } })
  return exports
}

const auth = load('src/lib/auth.ts')
modules['@/lib/auth'] = auth
const route = load('src/app/api/auth/login/route.ts')

const req = (data, ip = '10.0.0.1') => ({ json: async () => data, headers: new Headers({ 'x-forwarded-for': ip, 'x-anota-client': 'mobile' }) })

;(async () => {
  users = [{ id: 'u1', email: 'ana@example.com', phone: null, name: 'Ana', role: 'editor', farm: null, farmId: null, password: await auth.hashPassword('certa123'), failedLogins: 0, lockedUntil: null, sessionsValidAfter: null }]
  const ana = users[0]

  // Corpo que não é JSON: 400, não 500
  const bad = await route.POST({ json: async () => { throw new SyntaxError('x') }, headers: new Headers() })
  assert.equal(bad.status, 400)

  // 4 erradas: 401 e a contagem sobe; a 5ª bloqueia (429) por 15 minutos
  for (let i = 1; i <= 4; i++) {
    const res = await route.POST(req({ login: 'ana@example.com', password: 'errada' }))
    assert.equal(res.status, 401)
    assert.equal(ana.failedLogins, i)
  }
  const fifth = await route.POST(req({ login: 'ana@example.com', password: 'errada' }))
  assert.equal(fifth.status, 429, '5ª senha errada bloqueia')
  assert.ok(ana.lockedUntil.getTime() > Date.now() + 14 * 60 * 1000)
  assert.equal(Number(fifth.headers.get('retry-after')), 15 * 60)

  // Bloqueada: nem a senha certa entra
  const blocked = await route.POST(req({ login: 'ana@example.com', password: 'certa123' }))
  assert.equal(blocked.status, 429, 'bloqueio vale mesmo com a senha certa')

  // Passou o prazo: senha certa entra e zera a contagem
  ana.lockedUntil = new Date(Date.now() - 1000)
  ana.failedLogins = 3
  const ok = await route.POST(req({ login: 'ana@example.com', password: 'certa123' }))
  assert.equal(ok.status, 200)
  assert.equal(ana.failedLogins, 0)
  assert.equal(ana.lockedUntil, null)
  const { token } = await ok.json()
  assert.ok(token, 'app recebe o token')

  // Conta que não existe: 401 sem erro
  assert.equal((await route.POST(req({ login: 'ninguem@example.com', password: 'x' }))).status, 401)

  // Freio por IP: 30 tentativas em 10 minutos; a 31ª do mesmo IP espera, outro IP segue
  for (let i = 0; i < 30; i++) await route.POST(req({ login: 'ninguem@example.com', password: 'x' }, '10.9.9.9'))
  assert.equal((await route.POST(req({ login: 'ninguem@example.com', password: 'x' }, '10.9.9.9'))).status, 429)
  assert.equal((await route.POST(req({ login: 'ninguem@example.com', password: 'x' }, '10.8.8.8'))).status, 401)

  // Sessão: token válido abre; depois de derrubar (troca de senha / sair de todos), o mesmo token não abre mais
  current = { headers: new Headers({ authorization: `Bearer ${token}` }), cookies: {} }
  assert.equal((await auth.getSessionUser())?.id, 'u1', 'token do app abre a sessão')
  await new Promise((r) => setTimeout(r, 5))
  await auth.revokeSessions('u1')
  assert.equal(await auth.getSessionUser(), null, 'token antigo derrubado')
  // Token emitido depois de derrubar (quem trocou a senha continua dentro) vale
  const fresh = auth.createSessionToken('u1')
  current = { headers: new Headers({ authorization: `Bearer ${fresh}` }), cookies: {} }
  assert.equal((await auth.getSessionUser())?.id, 'u1', 'token novo vale')
  // Cookie antigo também cai e não é renovado
  assert.equal(auth.isRevoked({ expires: Date.now() + 1000 }, null), false)
  assert.equal(auth.isRevoked({ expires: Date.now() - 90 * 24 * 3600 * 1000 + 1000 }, new Date()), true)
  // Assinatura adulterada não abre
  current = { headers: new Headers({ authorization: `Bearer ${fresh.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))}` }), cookies: {} }
  assert.equal(await auth.getSessionUser(), null, 'token adulterado')

  console.log('seguranca: ok')
})().catch((e) => { console.error(e); process.exit(1) })
