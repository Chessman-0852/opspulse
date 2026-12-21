import { Router } from "express";
import { validate } from "../middleware/validate.middleware.js";
import {
  addTimelineUpdateSchema,
  checklistStepParamSchema,
  createIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  toggleChecklistSchema,
  updateIncidentSchema,
} from "../validators/incident.validator.js";
import {
  addTimelineUpdate,
  createIncident,
  deleteIncident,
  getIncidentById,
  getPostmortem,
  getStats,
  listIncidents,
  toggleChecklistStep,
  updateIncident,
} from "../controllers/incident.controller.js";

const router = Router();

// Register /stats BEFORE /:id so Express never treats "stats" as an ObjectId.
router.get("/stats", getStats);

router.get("/", validate({ query: listIncidentsQuerySchema }), listIncidents);
router.post("/", validate({ body: createIncidentSchema }), createIncident);
router.get("/:id", validate({ params: incidentIdParamSchema }), getIncidentById);
router.patch(
  "/:id",
  validate({ params: incidentIdParamSchema, body: updateIncidentSchema }),
  updateIncident
);
router.delete("/:id", validate({ params: incidentIdParamSchema }), deleteIncident);
router.post(
  "/:id/updates",
  validate({ params: incidentIdParamSchema, body: addTimelineUpdateSchema }),
  addTimelineUpdate
);
router.patch(
  "/:id/checklist/:stepId",
  validate({ params: checklistStepParamSchema, body: toggleChecklistSchema }),
  toggleChecklistStep
);
router.get(
  "/:id/postmortem",
  validate({ params: incidentIdParamSchema }),
  getPostmortem
);

export default router;
