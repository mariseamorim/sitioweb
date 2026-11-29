import { NextRequest, NextResponse } from 'next/server'
import { clientIp, hitRateLimit } from '@/lib/rateLimit'

// Recebe do navegador o que a CSP em observação (Content-Security-Policy-Report-Only, em next.config.ts) teria
// bloqueado e registra no log do servidor. Serve para conferir antes de passar a CSP completa a valer.
export async function POST(request: NextRequest) {
  if (hitRateLimit(`csp:${clientIp(request)}`, 20, 60 * 60)) return new NextResponse(null, { status: 204 })
  const text = (await request.text().catch(() => '')).slice(0, 4000)
  try {
    const report = JSON.parse(text)['csp-report'] ?? {}
    console.warn('[csp]', report['violated-directive'] ?? report['effective-directive'], report['blocked-uri'], report['document-uri'])
  } catch {
    console.warn('[csp] relatório ilegível')
  }
  return new NextResponse(null, { status: 204 })
}
