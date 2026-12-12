import { Router } from "express";

import verifyToken from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import validateRequest from "../../middlewares/validate.middleware.js";

import ROLES from "../../constants/roles.js";

import { WarehouseController } from "./warehouse.controller.js";
import {
  createWarehouseSchema,
  getWarehousesQuerySchema,
  warehousePublicIdParamSchema,
  updateWarehouseSchema,
} from "./warehouse.validation.js";

const router = Router();

router.post(
  "/",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  validateRequest(createWarehouseSchema),
  WarehouseController.createWarehouse
);

router.get(
  "/",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR, ROLES.SALES),
  validateRequest(getWarehousesQuerySchema),
  WarehouseController.getWarehouses
);

router.get(
  "/:publicId",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR, ROLES.SALES),
  validateRequest(warehousePublicIdParamSchema),
  WarehouseController.getWarehouseByPublicId
);

router.patch(
  "/:publicId",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  validateRequest(updateWarehouseSchema),
  WarehouseController.updateWarehouse
);

router.delete(
  "/:publicId",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(warehousePublicIdParamSchema),
  WarehouseController.deleteWarehouse
);

export const warehouseRoutes = router;