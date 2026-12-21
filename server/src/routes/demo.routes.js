import { Router } from "express";
import { seedDemoTopology } from "../controllers/demo.controller.js";

const router = Router();

router.post("/seed", seedDemoTopology);

export default router;
