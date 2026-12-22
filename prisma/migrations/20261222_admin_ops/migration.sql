-- Small admin: settings + per-user bonus/block.
-- Note: this project also runs `prisma db push` before build,
-- so these tables are created on deploy either way.
CREATE TABLE IF NOT EXISTS "AppSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);
CREATE TABLE IF NOT EXISTS "UserAdminState" (
    "userId" TEXT NOT NULL,
    "bonusChecks" INTEGER NOT NULL DEFAULT 0,
    "bonusDate" TEXT,
    "blocked" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserAdminState_pkey" PRIMARY KEY ("userId")
);
