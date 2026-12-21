import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId format");

const environmentEnum = z.enum(["prod", "staging", "dev"]);
const statusEnum = z.enum(["operational", "degraded", "outage"]);

const runbookStepSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Runbook step title is required")
    .max(120, "Runbook step title must be at most 120 characters"),
  commandHint: z
    .string()
    .trim()
    .max(240, "Command hint must be at most 240 characters")
    .optional()
    .default(""),
});

const repoUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || /^https?:\/\/.+/.test(value),
    "repoUrl must be a valid http or https URL"
  );

const dependsOnSchema = z
  .array(objectIdSchema)
  .transform((ids) => [...new Set(ids)]);

export const listServicesQuerySchema = z.object({
  environment: environmentEnum.optional(),
  status: statusEnum.optional(),
});

export const serviceIdParamSchema = z.object({
  id: objectIdSchema,
});

export const createServiceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Service name must be at least 2 characters")
    .max(80, "Service name must be at most 80 characters"),
  environment: environmentEnum,
  status: statusEnum.optional().default("operational"),
  repoUrl: repoUrlSchema.optional().default(""),
  dependsOn: dependsOnSchema.optional().default([]),
  runbookSteps: z
    .array(runbookStepSchema)
    .max(20, "Maximum of 20 runbook steps allowed")
    .optional()
    .default([]),
});

export const updateServiceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Service name must be at least 2 characters")
      .max(80, "Service name must be at most 80 characters")
      .optional(),
    environment: environmentEnum.optional(),
    status: statusEnum.optional(),
    repoUrl: repoUrlSchema.optional(),
    dependsOn: dependsOnSchema.optional(),
    runbookSteps: z
      .array(runbookStepSchema)
      .max(20, "Maximum of 20 runbook steps allowed")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });
