import { Router } from "express";
import aiRoutes from "./aiRoutes.js";
import orderRoutes from "./orderRoutes.js";
import stockRoutes from "./stockRoutes.js";

const router = Router();

router.use("/ai", aiRoutes);
// Tim Full-Stack: pesanan (/orders) dan stok (/stocks, /menus, /state, /demo/reset).
router.use(orderRoutes);
router.use(stockRoutes);

export default router;
