import { Router } from "express";
import aiRoutes from "./aiRoutes.js";

const router = Router();

router.use("/ai", aiRoutes);
// Tim Full-Stack: tambahkan orderRoutes dan stockRoutes di sini, misalnya router.use("/orders", orderRoutes);

export default router;
