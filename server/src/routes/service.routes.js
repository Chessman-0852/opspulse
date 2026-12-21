import { Router } from "express";
import { validate } from "../middleware/validate.middleware.js";
import {
  createServiceSchema,
  listServicesQuerySchema,
  serviceIdParamSchema,
  updateServiceSchema,
} from "../validators/service.validator.js";
import {
  createService,
  deleteService,
  getBlastRadius,
  listServices,
  updateService,
} from "../controllers/service.controller.js";

const router = Router();

router.get("/", validate({ query: listServicesQuerySchema }), listServices);
router.post("/", validate({ body: createServiceSchema }), createService);
router.patch(
  "/:id",
  validate({ params: serviceIdParamSchema, body: updateServiceSchema }),
  updateService
);
router.delete("/:id", validate({ params: serviceIdParamSchema }), deleteService);
router.get(
  "/:id/blast-radius",
  validate({ params: serviceIdParamSchema }),
  getBlastRadius
);

export default router;
