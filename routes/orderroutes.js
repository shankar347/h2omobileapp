import express from "express";
import {
  createOrder,
  listMyOrders,
  getOrder,
  listAllOrdersAdmin,
  updateOrderStatus,
  cancelMyOrder,
} from "../controller/orderController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { adminMiddleware } from "../middleware/adminMiddleware.js";

const router = express.Router();

router.post("/", authMiddleware, createOrder);
router.get("/my", authMiddleware, listMyOrders);
router.get("/admin/all", authMiddleware, adminMiddleware, listAllOrdersAdmin);
router.post("/:id/cancel", authMiddleware, cancelMyOrder);
router.get("/:id", authMiddleware, getOrder);
router.patch("/:id/status", authMiddleware, adminMiddleware, updateOrderStatus);

export default router;
