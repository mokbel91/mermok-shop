-- Two-factor authentication (authenticator app) for admin staff
ALTER TABLE "StaffUser" ADD COLUMN "totpSecret" TEXT;
ALTER TABLE "StaffUser" ADD COLUMN "totpEnabledAt" TIMESTAMP(3);
