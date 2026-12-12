import catchAsync from "../../shared/catchAsync.js";
import sendResponse from "../../shared/sendResponse.js";
import HTTP_STATUS from "../../constants/httpStatus.js";

import { WarehouseService } from "./warehouse.service.js";
import { WAREHOUSE_MESSAGES } from "./warehouse.constants.js";

const createWarehouse = catchAsync(async (req, res) => {
  const result = await WarehouseService.createWarehouse(req.body, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.CREATED,
    success: true,
    message: WAREHOUSE_MESSAGES.CREATED,
    data: result,
  });
});

const getWarehouses = catchAsync(async (req, res) => {
  const result = await WarehouseService.getWarehouses(req.query);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Warehouses fetched successfully.",
    meta: result.meta,
    data: result.data,
  });
});

const getWarehouseByPublicId = catchAsync(async (req, res) => {
  const result = await WarehouseService.getWarehouseByPublicId(req.params.publicId);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Warehouse fetched successfully.",
    data: result,
  });
});

const updateWarehouse = catchAsync(async (req, res) => {
  const result = await WarehouseService.updateWarehouse(
    req.params.publicId,
    req.body,
    req.user
  );
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: WAREHOUSE_MESSAGES.UPDATED,
    data: result,
  });
});

const deleteWarehouse = catchAsync(async (req, res) => {
  await WarehouseService.deleteWarehouse(req.params.publicId, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: WAREHOUSE_MESSAGES.DELETED,
  });
});

export const WarehouseController = {
  createWarehouse,
  getWarehouses,
  getWarehouseByPublicId,
  updateWarehouse,
  deleteWarehouse,
};