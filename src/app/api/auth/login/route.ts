import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSessionToken, hashPassword, isLegacyPassword, setSessionCookie, verifyPassword } from '@/lib/auth';
import { parseLogin } from '@/lib/identity';
import { clientIp, hitRateLimit } from '@/lib/rateLimit';

/** Senhas erradas seguidas que bloqueiam a conta, e por quanto tempo */
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

const tooMany = (seconds: number) => NextResponse.json(
  // Texto fixo para o site e o app traduzirem; o tempo exato vai no Retry-After
  { error: 'Muitas tentativas com senha errada. Espere 15 minutos e tente de novo.' },
  { status: 429, headers: { 'Retry-After': String(seconds) } },
);

// POST { login, password }: entra com e-mail ou telefone (DDD + número) e senha. `email` ainda é aceito no lugar de `login`.
export async function POST(request: NextRequest) {
  // Robôs testando muitas contas do mesmo lugar: 30 tentativas a cada 10 minutos por IP
  const wait = hitRateLimit(`login:${clientIp(request)}`, 30, 10 * 60);
  if (wait) return tooMany(wait);

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 }); }
  const password = body?.password;
  const login = parseLogin(body?.login ?? body?.email);

  if (!login || typeof password !== 'string' || !password || password.length > 200) {
    return NextResponse.json({ error: 'Informe o e-mail ou o telefone e a senha' }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: 'email' in login ? { email: { equals: login.email, mode: 'insensitive' } } : { phone: login.phone },
    include: { farm: true },
  });

  // Conta bloqueada por senhas erradas: nem confere a senha até passar o prazo
  if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return tooMany(Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000));
  }

  if (!user || !(await verifyPassword(password, user.password))) {
    if (user) {
      const failed = user.failedLogins + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: failed >= MAX_FAILED
          ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) }
          : { failedLogins: failed },
      });
      if (failed >= MAX_FAILED) return tooMany(LOCK_MINUTES * 60);
    }
    return NextResponse.json({ error: 'email' in login ? 'E-mail ou senha incorretos' : 'Telefone ou senha incorretos' }, { status: 401 });
  }

  // Senhas antigas em texto puro são convertidas para hash no primeiro login; acertou, zera as tentativas erradas
  const legacy = isLegacyPassword(user.password);
  if (legacy || user.failedLogins || user.lockedUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, ...(legacy ? { password: await hashPassword(password) } : {}) },
    });
  }

  const response = NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    farmId: user.farmId,
    farmName: user.farm?.name ?? null,
    // App Android (cabeçalho X-Anota-Client: mobile): não guarda cookies, recebe o token da sessão no corpo
    ...(request.headers.get('x-anota-client') === 'mobile' ? { token: createSessionToken(user.id) } : {}),
  });

  setSessionCookie(response, user.id);
  return response;
}
