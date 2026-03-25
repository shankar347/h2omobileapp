import express from "express";
import {
  requestOtp,
  verifyOtp,
  getMe,
  updateMe,
} from "../controller/authcontroller.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/request-otp", requestOtp);
router.post("/verify-otp", verifyOtp);
router.get("/me", authMiddleware, getMe);
router.patch("/me", authMiddleware, updateMe);

export default router;
