-- Segurança do login: bloqueio depois de 5 senhas erradas e sessões que podem ser derrubadas
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "failedLogins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "sessionsValidAfter" TIMESTAMP(3);
