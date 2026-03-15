import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { validateMiddleware } from "../middlewares/validateMiddleware.js";
import { aiAnalysisController } from "../controllers/aiController.js";
import { aiAnalysisSchema } from "../validators/aiValidators.js";

export const aiRoutes = Router();

aiRoutes.use(authMiddleware);
aiRoutes.post(
  "/analyze",
  (req, res, next) => {
    if (req.body && Object.keys(req.body).length > 0) {
      return validateMiddleware(aiAnalysisSchema)(req, res, next);
    }
    return next();
  },
  asyncHandler(aiAnalysisController)
);