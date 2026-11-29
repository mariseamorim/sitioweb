import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookies, getSessionUser, revokeSessions } from '@/lib/auth';

// POST: sai deste aparelho. POST ?todos=1: derruba também as sessões abertas em qualquer outro aparelho (site e app).
export async function POST(request: NextRequest) {
  if (request.nextUrl.searchParams.get('todos') === '1') {
    const user = await getSessionUser();
    if (user && !user.isDemo) await revokeSessions(user.id);
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response);
  return response;
}
