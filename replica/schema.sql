-- Generado por Prisma 7.10.1 a partir de schema.prisma. No editar a mano.
-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AccessToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT,
    "patientId" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccessToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AccessToken_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Professional" (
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
    CONSTRAINT "Professional_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Professional_logoFileId_fkey" FOREIGN KEY ("logoFileId") REFERENCES "StoredFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Service" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "durationMin" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Service_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkingHours" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkingHours_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CalendarEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startAt" DATETIME NOT NULL,
    "endAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CalendarEvent_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Appointment" (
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
    CONSTRAINT "Appointment_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Appointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Appointment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppointmentSlot" (
    "professionalId" TEXT NOT NULL,
    "slotAt" DATETIME NOT NULL,
    "appointmentId" TEXT,
    "eventId" TEXT,

    PRIMARY KEY ("professionalId", "slotAt"),
    CONSTRAINT "AppointmentSlot_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AppointmentSlot_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AppointmentSlot_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "CalendarEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Consultation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Consultation_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Consultation_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Patient" (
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
    CONSTRAINT "Patient_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Patient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Tag_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PatientTag" (
    "patientId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    PRIMARY KEY ("patientId", "tagId"),
    CONSTRAINT "PatientTag_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PatientTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClinicalRecord" (
    "patientId" TEXT NOT NULL PRIMARY KEY,
    "visitReason" TEXT,
    "expectations" TEXT,
    "clinicalGoals" TEXT,
    "occupation" TEXT,
    "sleepHabits" TEXT,
    "activityHabits" TEXT,
    "bowelHabits" TEXT,
    "tobaccoAlcohol" TEXT,
    "dietaryHistory" TEXT,
    "dietType" TEXT,
    "foodPreferences" TEXT,
    "foodDislikes" TEXT,
    "allergies" TEXT,
    "intolerances" TEXT,
    "conditions" TEXT,
    "medication" TEXT,
    "supplements" TEXT,
    "familyHistory" TEXT,
    "usualIntake" TEXT,
    "filledBy" TEXT NOT NULL DEFAULT 'PROFESSIONAL',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ClinicalRecord_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Observation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "observedOn" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Observation_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssessmentForm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "fields" JSONB NOT NULL,
    "answers" JSONB,
    "expiresAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssessmentForm_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "patientId" TEXT,
    "category" TEXT NOT NULL DEFAULT 'OTHER',
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoredFile_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StoredFile_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MeasurementType" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "minValue" REAL,
    "maxValue" REAL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "Measurement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "typeCode" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "measuredOn" TEXT NOT NULL,
    "author" TEXT NOT NULL DEFAULT 'PROFESSIONAL',
    "equation" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Measurement_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Measurement_typeCode_fkey" FOREIGN KEY ("typeCode") REFERENCES "MeasurementType" ("code") ON DELETE NO ACTION ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Goal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "typeCode" TEXT,
    "title" TEXT NOT NULL,
    "targetValue" REAL,
    "dueOn" TEXT,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Goal_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Goal_typeCode_fkey" FOREIGN KEY ("typeCode") REFERENCES "MeasurementType" ("code") ON DELETE NO ACTION ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EnergyPlan" (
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
    CONSTRAINT "EnergyPlan_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Nutrient" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "NutrientReference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL,
    "nutrientCode" TEXT NOT NULL,
    "sex" TEXT NOT NULL,
    "ageMinYears" INTEGER NOT NULL,
    "ageMaxYears" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "upperLimit" REAL,
    CONSTRAINT "NutrientReference_nutrientCode_fkey" FOREIGN KEY ("nutrientCode") REFERENCES "Nutrient" ("code") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FoodSource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "attribution" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Food" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT,
    "sourceId" TEXT,
    "externalId" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'FOOD',
    "name" TEXT NOT NULL,
    "searchName" TEXT NOT NULL,
    "foodGroup" TEXT,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Food_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Food_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "FoodSource" ("id") ON DELETE NO ACTION ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FoodNutrient" (
    "foodId" TEXT NOT NULL,
    "nutrientCode" TEXT NOT NULL,
    "valuePer100g" REAL,

    PRIMARY KEY ("foodId", "nutrientCode"),
    CONSTRAINT "FoodNutrient_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FoodNutrient_nutrientCode_fkey" FOREIGN KEY ("nutrientCode") REFERENCES "Nutrient" ("code") ON DELETE NO ACTION ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FoodMeasure" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "foodId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "grams" REAL NOT NULL,
    CONSTRAINT "FoodMeasure_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Recipe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "searchName" TEXT NOT NULL,
    "description" TEXT,
    "prepMinutes" INTEGER,
    "servings" REAL NOT NULL DEFAULT 1,
    "steps" TEXT,
    "tags" JSONB NOT NULL,
    "photoFileId" TEXT,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Recipe_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Recipe_photoFileId_fkey" FOREIGN KEY ("photoFileId") REFERENCES "StoredFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecipeIngredient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recipeId" TEXT NOT NULL,
    "foodId" TEXT NOT NULL,
    "measureId" TEXT,
    "quantity" REAL NOT NULL,
    "grams" REAL NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "RecipeIngredient_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RecipeIngredient_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
    CONSTRAINT "RecipeIngredient_measureId_fkey" FOREIGN KEY ("measureId") REFERENCES "FoodMeasure" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EquivalentList" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'EQUIVALENTS',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EquivalentList_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EquivalentItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "listId" TEXT NOT NULL,
    "foodId" TEXT NOT NULL,
    "measureId" TEXT,
    "quantity" REAL NOT NULL,
    "grams" REAL NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "EquivalentItem_listId_fkey" FOREIGN KEY ("listId") REFERENCES "EquivalentList" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EquivalentItem_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
    CONSTRAINT "EquivalentItem_measureId_fkey" FOREIGN KEY ("measureId") REFERENCES "FoodMeasure" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MealPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "patientId" TEXT,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MealPlan_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MealPlan_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MealPlanDay" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mealPlanId" TEXT NOT NULL,
    "weekdayMask" INTEGER NOT NULL,
    "energyPlanId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "MealPlanDay_mealPlanId_fkey" FOREIGN KEY ("mealPlanId") REFERENCES "MealPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MealPlanDay_energyPlanId_fkey" FOREIGN KEY ("energyPlanId") REFERENCES "EnergyPlan" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Meal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dayId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timeMin" INTEGER NOT NULL,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "Meal_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "MealPlanDay" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MealItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mealId" TEXT NOT NULL,
    "section" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "MealItem_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "Meal" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MealItemOption" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemId" TEXT NOT NULL,
    "foodId" TEXT,
    "recipeId" TEXT,
    "equivalentListId" TEXT,
    "measureId" TEXT,
    "displayName" TEXT,
    "quantity" REAL NOT NULL,
    "grams" REAL NOT NULL,
    "basis" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "MealItemOption_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "MealItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MealItemOption_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
    CONSTRAINT "MealItemOption_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
    CONSTRAINT "MealItemOption_equivalentListId_fkey" FOREIGN KEY ("equivalentListId") REFERENCES "EquivalentList" ("id") ON DELETE NO ACTION ON UPDATE CASCADE,
    CONSTRAINT "MealItemOption_measureId_fkey" FOREIGN KEY ("measureId") REFERENCES "FoodMeasure" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlanPublication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "mealPlanId" TEXT,
    "effectiveFrom" DATETIME NOT NULL,
    "snapshot" JSONB NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlanPublication_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlanPublication_mealPlanId_fkey" FOREIGN KEY ("mealPlanId") REFERENCES "MealPlan" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Recommendation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "data" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Recommendation_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecommendationTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "data" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RecommendationTemplate_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DiaryMeal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "publicationId" TEXT,
    "plannedMealId" TEXT,
    "eatenOn" TEXT NOT NULL,
    "timeMin" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "comment" TEXT,
    "photoFileId" TEXT,
    "likedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DiaryMeal_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DiaryMeal_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "PlanPublication" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DiaryMeal_photoFileId_fkey" FOREIGN KEY ("photoFileId") REFERENCES "StoredFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DiaryItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "diaryMealId" TEXT NOT NULL,
    "foodId" TEXT,
    "name" TEXT NOT NULL,
    "grams" REAL NOT NULL,
    "change" TEXT NOT NULL DEFAULT 'SAME',
    "nutrients" JSONB NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "DiaryItem_diaryMealId_fkey" FOREIGN KEY ("diaryMealId") REFERENCES "DiaryMeal" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DiaryItem_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "senderUserId" TEXT,
    "body" TEXT NOT NULL,
    "fileId" TEXT,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Message_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Message_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Message_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmailOutbox" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dedupeKey" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "professionalId" TEXT,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "AccessToken_tokenHash_key" ON "AccessToken"("tokenHash");

-- CreateIndex
CREATE INDEX "AccessToken_userId_idx" ON "AccessToken"("userId");

-- CreateIndex
CREATE INDEX "AccessToken_patientId_idx" ON "AccessToken"("patientId");

-- CreateIndex
CREATE UNIQUE INDEX "Professional_userId_key" ON "Professional"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Professional_slug_key" ON "Professional"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Professional_logoFileId_key" ON "Professional"("logoFileId");

-- CreateIndex
CREATE INDEX "Service_professionalId_idx" ON "Service"("professionalId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkingHours_professionalId_weekday_startMin_key" ON "WorkingHours"("professionalId", "weekday", "startMin");

-- CreateIndex
CREATE INDEX "CalendarEvent_professionalId_startAt_idx" ON "CalendarEvent"("professionalId", "startAt");

-- CreateIndex
CREATE INDEX "Appointment_professionalId_startAt_idx" ON "Appointment"("professionalId", "startAt");

-- CreateIndex
CREATE INDEX "Appointment_patientId_startAt_idx" ON "Appointment"("patientId", "startAt");

-- CreateIndex
CREATE INDEX "Appointment_serviceId_idx" ON "Appointment"("serviceId");

-- CreateIndex
CREATE INDEX "Appointment_status_startAt_idx" ON "Appointment"("status", "startAt");

-- CreateIndex
CREATE INDEX "AppointmentSlot_appointmentId_idx" ON "AppointmentSlot"("appointmentId");

-- CreateIndex
CREATE INDEX "AppointmentSlot_eventId_idx" ON "AppointmentSlot"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "Consultation_appointmentId_key" ON "Consultation"("appointmentId");

-- CreateIndex
CREATE INDEX "Consultation_patientId_startedAt_idx" ON "Consultation"("patientId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Patient_userId_key" ON "Patient"("userId");

-- CreateIndex
CREATE INDEX "Patient_professionalId_searchName_idx" ON "Patient"("professionalId", "searchName");

-- CreateIndex
CREATE INDEX "Patient_professionalId_archivedAt_idx" ON "Patient"("professionalId", "archivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_professionalId_name_key" ON "Tag"("professionalId", "name");

-- CreateIndex
CREATE INDEX "PatientTag_tagId_idx" ON "PatientTag"("tagId");

-- CreateIndex
CREATE INDEX "Observation_patientId_observedOn_idx" ON "Observation"("patientId", "observedOn");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentForm_tokenHash_key" ON "AssessmentForm"("tokenHash");

-- CreateIndex
CREATE INDEX "AssessmentForm_patientId_idx" ON "AssessmentForm"("patientId");

-- CreateIndex
CREATE UNIQUE INDEX "StoredFile_path_key" ON "StoredFile"("path");

-- CreateIndex
CREATE INDEX "StoredFile_professionalId_idx" ON "StoredFile"("professionalId");

-- CreateIndex
CREATE INDEX "StoredFile_patientId_category_idx" ON "StoredFile"("patientId", "category");

-- CreateIndex
CREATE INDEX "Measurement_patientId_typeCode_measuredOn_idx" ON "Measurement"("patientId", "typeCode", "measuredOn");

-- CreateIndex
CREATE INDEX "Measurement_typeCode_idx" ON "Measurement"("typeCode");

-- CreateIndex
CREATE INDEX "Goal_patientId_idx" ON "Goal"("patientId");

-- CreateIndex
CREATE INDEX "Goal_typeCode_idx" ON "Goal"("typeCode");

-- CreateIndex
CREATE INDEX "EnergyPlan_patientId_idx" ON "EnergyPlan"("patientId");

-- CreateIndex
CREATE INDEX "NutrientReference_nutrientCode_idx" ON "NutrientReference"("nutrientCode");

-- CreateIndex
CREATE UNIQUE INDEX "NutrientReference_source_nutrientCode_sex_ageMinYears_key" ON "NutrientReference"("source", "nutrientCode", "sex", "ageMinYears");

-- CreateIndex
CREATE UNIQUE INDEX "FoodSource_code_key" ON "FoodSource"("code");

-- CreateIndex
CREATE INDEX "Food_professionalId_searchName_idx" ON "Food"("professionalId", "searchName");

-- CreateIndex
CREATE INDEX "Food_searchName_idx" ON "Food"("searchName");

-- CreateIndex
CREATE UNIQUE INDEX "Food_sourceId_externalId_key" ON "Food"("sourceId", "externalId");

-- CreateIndex
CREATE INDEX "FoodNutrient_nutrientCode_valuePer100g_idx" ON "FoodNutrient"("nutrientCode", "valuePer100g");

-- CreateIndex
CREATE UNIQUE INDEX "FoodMeasure_foodId_name_key" ON "FoodMeasure"("foodId", "name");

-- CreateIndex
CREATE INDEX "Recipe_professionalId_searchName_idx" ON "Recipe"("professionalId", "searchName");

-- CreateIndex
CREATE INDEX "Recipe_photoFileId_idx" ON "Recipe"("photoFileId");

-- CreateIndex
CREATE INDEX "RecipeIngredient_recipeId_idx" ON "RecipeIngredient"("recipeId");

-- CreateIndex
CREATE INDEX "RecipeIngredient_foodId_idx" ON "RecipeIngredient"("foodId");

-- CreateIndex
CREATE INDEX "RecipeIngredient_measureId_idx" ON "RecipeIngredient"("measureId");

-- CreateIndex
CREATE INDEX "EquivalentList_professionalId_idx" ON "EquivalentList"("professionalId");

-- CreateIndex
CREATE INDEX "EquivalentItem_listId_idx" ON "EquivalentItem"("listId");

-- CreateIndex
CREATE INDEX "EquivalentItem_foodId_idx" ON "EquivalentItem"("foodId");

-- CreateIndex
CREATE INDEX "EquivalentItem_measureId_idx" ON "EquivalentItem"("measureId");

-- CreateIndex
CREATE INDEX "MealPlan_professionalId_kind_idx" ON "MealPlan"("professionalId", "kind");

-- CreateIndex
CREATE INDEX "MealPlan_patientId_idx" ON "MealPlan"("patientId");

-- CreateIndex
CREATE INDEX "MealPlanDay_mealPlanId_idx" ON "MealPlanDay"("mealPlanId");

-- CreateIndex
CREATE INDEX "MealPlanDay_energyPlanId_idx" ON "MealPlanDay"("energyPlanId");

-- CreateIndex
CREATE INDEX "Meal_dayId_idx" ON "Meal"("dayId");

-- CreateIndex
CREATE INDEX "MealItem_mealId_idx" ON "MealItem"("mealId");

-- CreateIndex
CREATE INDEX "MealItemOption_foodId_idx" ON "MealItemOption"("foodId");

-- CreateIndex
CREATE INDEX "MealItemOption_recipeId_idx" ON "MealItemOption"("recipeId");

-- CreateIndex
CREATE INDEX "MealItemOption_equivalentListId_idx" ON "MealItemOption"("equivalentListId");

-- CreateIndex
CREATE INDEX "MealItemOption_measureId_idx" ON "MealItemOption"("measureId");

-- CreateIndex
CREATE UNIQUE INDEX "MealItemOption_itemId_sortOrder_key" ON "MealItemOption"("itemId", "sortOrder");

-- CreateIndex
CREATE INDEX "PlanPublication_mealPlanId_idx" ON "PlanPublication"("mealPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "PlanPublication_patientId_effectiveFrom_key" ON "PlanPublication"("patientId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "Recommendation_patientId_kind_idx" ON "Recommendation"("patientId", "kind");

-- CreateIndex
CREATE INDEX "RecommendationTemplate_professionalId_kind_idx" ON "RecommendationTemplate"("professionalId", "kind");

-- CreateIndex
CREATE INDEX "DiaryMeal_publicationId_idx" ON "DiaryMeal"("publicationId");

-- CreateIndex
CREATE INDEX "DiaryMeal_photoFileId_idx" ON "DiaryMeal"("photoFileId");

-- CreateIndex
CREATE UNIQUE INDEX "DiaryMeal_patientId_eatenOn_plannedMealId_key" ON "DiaryMeal"("patientId", "eatenOn", "plannedMealId");

-- CreateIndex
CREATE INDEX "DiaryItem_diaryMealId_idx" ON "DiaryItem"("diaryMealId");

-- CreateIndex
CREATE INDEX "DiaryItem_foodId_idx" ON "DiaryItem"("foodId");

-- CreateIndex
CREATE INDEX "Message_patientId_createdAt_idx" ON "Message"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "Message_senderUserId_idx" ON "Message"("senderUserId");

-- CreateIndex
CREATE INDEX "Message_fileId_idx" ON "Message"("fileId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailOutbox_dedupeKey_key" ON "EmailOutbox"("dedupeKey");

-- CreateIndex
CREATE INDEX "EmailOutbox_createdAt_idx" ON "EmailOutbox"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_professionalId_createdAt_idx" ON "AuditLog"("professionalId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");
