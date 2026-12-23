-- AlterTable
ALTER TABLE "Patient" ADD COLUMN "conversationArchivedAt" DATETIME;
ALTER TABLE "Patient" ADD COLUMN "lastPeriodOn" TEXT;

-- AlterTable
ALTER TABLE "Professional" ADD COLUMN "measureRanges" JSONB;
ALTER TABLE "Professional" ADD COLUMN "printFooter" TEXT;
ALTER TABLE "Professional" ADD COLUMN "smtp" JSONB;

-- CreateTable
CREATE TABLE "Workplace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Workplace_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Secretary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Secretary_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Secretary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WaterLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "ml" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WaterLog_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "met" REAL,
    "minutes" INTEGER NOT NULL,
    "kcal" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityLog_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ShoppingList" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShoppingList_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ShoppingItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "listId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gramsMin" REAL,
    "gramsMax" REAL,
    "doneAt" DATETIME,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ShoppingItem_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ShoppingList" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppointmentReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appointmentId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AppointmentReview_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "concept" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "method" TEXT,
    "paidAt" DATETIME,
    "cancelledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Appointment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "serviceId" TEXT,
    "startAt" DATETIME NOT NULL,
    "endAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "requestedAt" DATETIME,
    "expiresAt" DATETIME,
    "notes" TEXT,
    "videoUrl" TEXT,
    "reminderSentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "workplaceId" TEXT,
    CONSTRAINT "Appointment_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Appointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Appointment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Appointment_workplaceId_fkey" FOREIGN KEY ("workplaceId") REFERENCES "Workplace" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Appointment" ("createdAt", "endAt", "expiresAt", "id", "notes", "patientId", "professionalId", "reminderSentAt", "requestedAt", "serviceId", "startAt", "status", "updatedAt", "videoUrl") SELECT "createdAt", "endAt", "expiresAt", "id", "notes", "patientId", "professionalId", "reminderSentAt", "requestedAt", "serviceId", "startAt", "status", "updatedAt", "videoUrl" FROM "Appointment";
DROP TABLE "Appointment";
ALTER TABLE "new_Appointment" RENAME TO "Appointment";
CREATE INDEX "Appointment_professionalId_startAt_idx" ON "Appointment"("professionalId", "startAt");
CREATE INDEX "Appointment_patientId_startAt_idx" ON "Appointment"("patientId", "startAt");
CREATE INDEX "Appointment_serviceId_idx" ON "Appointment"("serviceId");
CREATE INDEX "Appointment_status_startAt_idx" ON "Appointment"("status", "startAt");
CREATE TABLE "new_EnergyPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'General',
    "weightKg" REAL NOT NULL,
    "heightCm" REAL NOT NULL,
    "ageYears" INTEGER NOT NULL,
    "fatFreeMassKg" REAL,
    "targetWeightKg" REAL,
    "bmrEquation" TEXT NOT NULL,
    "bmrKcal" REAL NOT NULL,
    "activityFactor" REAL NOT NULL,
    "adjustmentKcal" REAL NOT NULL DEFAULT 0,
    "targetKcal" REAL NOT NULL,
    "carbPct" REAL NOT NULL,
    "proteinPct" REAL NOT NULL,
    "fatPct" REAL NOT NULL,
    "fiberG" REAL,
    "referenceSource" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'PAL',
    "activities" JSONB,
    "lifeStage" TEXT,
    CONSTRAINT "EnergyPlan_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_EnergyPlan" ("activityFactor", "adjustmentKcal", "ageYears", "bmrEquation", "bmrKcal", "carbPct", "createdAt", "fatFreeMassKg", "fatPct", "fiberG", "heightCm", "id", "name", "patientId", "proteinPct", "referenceSource", "targetKcal", "targetWeightKg", "updatedAt", "weightKg") SELECT "activityFactor", "adjustmentKcal", "ageYears", "bmrEquation", "bmrKcal", "carbPct", "createdAt", "fatFreeMassKg", "fatPct", "fiberG", "heightCm", "id", "name", "patientId", "proteinPct", "referenceSource", "targetKcal", "targetWeightKg", "updatedAt", "weightKg" FROM "EnergyPlan";
DROP TABLE "EnergyPlan";
ALTER TABLE "new_EnergyPlan" RENAME TO "EnergyPlan";
CREATE INDEX "EnergyPlan_patientId_idx" ON "EnergyPlan"("patientId");
CREATE TABLE "new_WorkingHours" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "workplaceId" TEXT,
    CONSTRAINT "WorkingHours_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorkingHours_workplaceId_fkey" FOREIGN KEY ("workplaceId") REFERENCES "Workplace" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_WorkingHours" ("createdAt", "endMin", "id", "professionalId", "startMin", "updatedAt", "weekday") SELECT "createdAt", "endMin", "id", "professionalId", "startMin", "updatedAt", "weekday" FROM "WorkingHours";
DROP TABLE "WorkingHours";
ALTER TABLE "new_WorkingHours" RENAME TO "WorkingHours";
CREATE UNIQUE INDEX "WorkingHours_professionalId_weekday_startMin_key" ON "WorkingHours"("professionalId", "weekday", "startMin");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Workplace_professionalId_idx" ON "Workplace"("professionalId");

-- CreateIndex
CREATE UNIQUE INDEX "Secretary_userId_key" ON "Secretary"("userId");

-- CreateIndex
CREATE INDEX "Secretary_professionalId_idx" ON "Secretary"("professionalId");

-- CreateIndex
CREATE INDEX "WaterLog_patientId_day_idx" ON "WaterLog"("patientId", "day");

-- CreateIndex
CREATE INDEX "ActivityLog_patientId_day_idx" ON "ActivityLog"("patientId", "day");

-- CreateIndex
CREATE INDEX "ShoppingList_patientId_idx" ON "ShoppingList"("patientId");

-- CreateIndex
CREATE INDEX "ShoppingItem_listId_idx" ON "ShoppingItem"("listId");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentReview_appointmentId_key" ON "AppointmentReview"("appointmentId");

-- CreateIndex
CREATE INDEX "Payment_professionalId_createdAt_idx" ON "Payment"("professionalId", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_patientId_idx" ON "Payment"("patientId");
