// Freio de tentativas por endereço de internet (IP), na memória do servidor. Na Vercel cada instância tem a sua
// contagem, então é um freio contra robôs, não uma garantia: o bloqueio da conta depois de 5 senhas erradas
// (users.lockedUntil) é o que vale para quem tenta adivinhar a senha de uma pessoa.
import type { NextRequest } from 'next/server'

const buckets = new Map<string, { count: number; resetAt: number }>()

/** IP de quem chamou (o primeiro do x-forwarded-for, que a Vercel preenche) */
export function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'desconhecido'
}

/** Conta mais uma tentativa. Devolve os segundos de espera se passou do limite na janela, ou 0 se pode seguir. */
export function hitRateLimit(key: string, limit: number, windowSeconds: number): number {
  const now = Date.now()
  if (buckets.size > 10000) for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k)
  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 })
    return 0
  }
  bucket.count++
  return bucket.count > limit ? Math.ceil((bucket.resetAt - now) / 1000) : 0
}
