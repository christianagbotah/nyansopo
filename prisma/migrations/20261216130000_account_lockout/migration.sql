-- Wave 132 · account lockout — 5 consecutive failed sign-ins lock the account
-- for 15 minutes. Counter + lock window on the User row; tenant databases
-- deploy this forward from the init baseline on the next provisioning pass.

ALTER TABLE "User" ADD COLUMN "failedLogins" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "lockedUntil" TIMESTAMP(3);
