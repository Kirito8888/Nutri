-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "searchName" TEXT NOT NULL,
    "sex" TEXT NOT NULL,
    "genderIdentity" TEXT,
    "birthDate" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'ES',
    "email" TEXT,
    "phone" TEXT,
    "archivedAt" DATETIME,
    "canLogDiary" BOOLEAN NOT NULL DEFAULT true,
    "canLogWeight" BOOLEAN NOT NULL DEFAULT true,
    "canMessage" BOOLEAN NOT NULL DEFAULT true,
    "canConfirmVisits" BOOLEAN NOT NULL DEFAULT true,
    "canSeeNutrition" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastPeriodOn" TEXT,
    "lactationSince" TEXT,
    "units" TEXT NOT NULL DEFAULT 'metric',
    "conversationArchivedAt" DATETIME,
    CONSTRAINT "Patient_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Patient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Patient" ("archivedAt", "birthDate", "canConfirmVisits", "canLogDiary", "canLogWeight", "canMessage", "canSeeNutrition", "conversationArchivedAt", "country", "createdAt", "email", "genderIdentity", "id", "lastPeriodOn", "name", "phone", "professionalId", "searchName", "sex", "updatedAt", "userId") SELECT "archivedAt", "birthDate", "canConfirmVisits", "canLogDiary", "canLogWeight", "canMessage", "canSeeNutrition", "conversationArchivedAt", "country", "createdAt", "email", "genderIdentity", "id", "lastPeriodOn", "name", "phone", "professionalId", "searchName", "sex", "updatedAt", "userId" FROM "Patient";
DROP TABLE "Patient";
ALTER TABLE "new_Patient" RENAME TO "Patient";
CREATE UNIQUE INDEX "Patient_userId_key" ON "Patient"("userId");
CREATE INDEX "Patient_professionalId_searchName_idx" ON "Patient"("professionalId", "searchName");
CREATE INDEX "Patient_professionalId_archivedAt_idx" ON "Patient"("professionalId", "archivedAt");
CREATE TABLE "new_Professional" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "licenseNumber" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Madrid',
    "logoFileId" TEXT,
    "brandColor" TEXT,
    "bookingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "requestTtlHours" INTEGER NOT NULL DEFAULT 48,
    "mealSections" JSONB NOT NULL,
    "hiddenFormFields" JSONB NOT NULL,
    "enabledMeasures" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "printFooter" TEXT,
    "units" TEXT NOT NULL DEFAULT 'metric',
    "measureRanges" JSONB,
    "smtp" JSONB,
    CONSTRAINT "Professional_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Professional_logoFileId_fkey" FOREIGN KEY ("logoFileId") REFERENCES "StoredFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Professional" ("address", "bookingEnabled", "brandColor", "createdAt", "enabledMeasures", "hiddenFormFields", "id", "licenseNumber", "logoFileId", "mealSections", "measureRanges", "name", "phone", "printFooter", "requestTtlHours", "slug", "smtp", "timezone", "updatedAt", "userId") SELECT "address", "bookingEnabled", "brandColor", "createdAt", "enabledMeasures", "hiddenFormFields", "id", "licenseNumber", "logoFileId", "mealSections", "measureRanges", "name", "phone", "printFooter", "requestTtlHours", "slug", "smtp", "timezone", "updatedAt", "userId" FROM "Professional";
DROP TABLE "Professional";
ALTER TABLE "new_Professional" RENAME TO "Professional";
CREATE UNIQUE INDEX "Professional_userId_key" ON "Professional"("userId");
CREATE UNIQUE INDEX "Professional_slug_key" ON "Professional"("slug");
CREATE UNIQUE INDEX "Professional_logoFileId_key" ON "Professional"("logoFileId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
