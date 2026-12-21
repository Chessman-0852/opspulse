import { z } from "zod";
import { objectIdSchema } from "./service.validator.js";

const severityEnum = z.enum(["P1", "P2", "P3", "P4"]);
const statusEnum = z.enum(["open", "investigating", "mitigated", "resolved"]);
const sortEnum = z.enum(["newest", "oldest", "severity"]);

const emptyToUndefined = (val) => (val === "" ? undefined : val);

export const listIncidentsQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, statusEnum.optional()),
  severity: z.preprocess(emptyToUndefined, severityEnum.optional()),
  serviceId: z.preprocess(emptyToUndefined, objectIdSchema.optional()),
  q: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, "Search query is too long").optional()
  ),
  sort: z.preprocess(emptyToUndefined, sortEnum.optional().default("newest")),
  page: z.coerce
    .number()
    .int("page must be an integer")
    .min(1, "page must be at least 1")
    .optional()
    .default(1),
  limit: z.coerce
    .number()
    .int("limit must be an integer")
    .min(1, "limit must be at least 1")
    .max(100, "limit cannot exceed 100")
    .optional()
    .default(10),
});

export const incidentIdParamSchema = z.object({
  id: objectIdSchema,
});

export const checklistStepParamSchema = z.object({
  id: objectIdSchema,
  stepId: objectIdSchema,
});

const tagsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(5, "Maximum of 5 tags allowed")
  .transform((arr) => [...new Set(arr)]);

const followUpActionsSchema = z
  .array(z.string().trim().min(1).max(240))
  .max(10, "Maximum of 10 follow-up actions allowed");

export const createIncidentSchema = z.object({
  service: objectIdSchema,
  title: z
    .string()
    .trim()
    .min(5, "Title must be at least 5 characters")
    .max(120, "Title must be at most 120 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(2000, "Description must be at most 2000 characters"),
  severity: severityEnum,
  assignee: z.string().trim().max(60).optional().default(""),
  tags: tagsSchema.optional().default([]),
  authorName: z.string().trim().min(1).max(60).optional().default("Responder"),
});

export const updateIncidentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, "Title must be at least 5 characters")
      .max(120, "Title must be at most 120 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(2000, "Description must be at most 2000 characters")
      .optional(),
    severity: severityEnum.optional(),
    status: statusEnum.optional(),
    assignee: z.string().trim().max(60).optional(),
    tags: tagsSchema.optional(),
    rootCause: z.string().trim().max(1500).optional(),
    followUpActions: followUpActionsSchema.optional(),
    authorName: z.string().trim().min(1).max(60).optional().default("Responder"),
  })
  .refine(
    (data) => Object.keys(data).some((key) => key !== "authorName"),
    { message: "At least one field must be provided for update" }
  );

export const addTimelineUpdateSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Update message is required")
    .max(1000, "Update message must be at most 1000 characters"),
  status: statusEnum.optional(),
  authorName: z.string().trim().min(1).max(60).optional().default("Responder"),
});

export const toggleChecklistSchema = z.object({
  done: z.boolean().optional(),
  authorName: z.string().trim().min(1).max(60).optional().default("Responder"),
});
