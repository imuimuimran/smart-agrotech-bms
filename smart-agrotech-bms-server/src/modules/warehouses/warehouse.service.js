import HTTP_STATUS from "../../constants/httpStatus.js";
import ApiError from "../../shared/ApiError.js";
import QueryBuilder from "../../builder/QueryBuilder.js";
import { Warehouse } from "./warehouse.model.js";
import { Sale } from "../sales/sale.model.js";
import { ProductWarehouseStock } from "../inventory/productWarehouseStock.model.js";

import {
  WAREHOUSE_STATUS,
  WAREHOUSE_SEARCHABLE_FIELDS,
  WAREHOUSE_SORTABLE_FIELDS,
  WAREHOUSE_MESSAGES,
} from "./warehouse.constants.js";

import { generateWarehousePublicId } from "./warehouse.utils.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const findByNameIgnoreCase = (warehouseName, excludeId) =>
  Warehouse.findOne({
    warehouseName: { $regex: `^${escapeRegex(warehouseName)}$`, $options: "i" },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });

const createWarehouse = async (payload, reqUser) => {
  const warehouseCode = payload.warehouseCode.trim().toUpperCase();
  const existingCode = await Warehouse.findOne({ warehouseCode });
  if (existingCode) {
    throw new ApiError(HTTP_STATUS.CONFLICT, WAREHOUSE_MESSAGES.CODE_ALREADY_EXISTS);
  }

  const warehouseName = payload.warehouseName.trim();
  if (await findByNameIgnoreCase(warehouseName)) {
    throw new ApiError(HTTP_STATUS.CONFLICT, WAREHOUSE_MESSAGES.NAME_ALREADY_EXISTS);
  }

  const publicId = await generateWarehousePublicId();
  try {
    return await Warehouse.create({
      ...payload,
      warehouseName,
      warehouseCode,
      publicId,
      createdBy: reqUser.publicId,
      updatedBy: reqUser.publicId,
    });
  } catch (error) {
    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      const message =
        field === "warehouseName"
          ? WAREHOUSE_MESSAGES.NAME_ALREADY_EXISTS
          : WAREHOUSE_MESSAGES.CODE_ALREADY_EXISTS;
      throw new ApiError(HTTP_STATUS.CONFLICT, message);
    }
    throw error;
  }
};

/**
 * Lists non-deleted warehouses.
 * status=active (default) keeps the Sales form working as before;
 * status=inactive or status=all is used by the warehouse management page.
 */
const getWarehouses = async (query = {}) => {
  const { status = WAREHOUSE_STATUS.ACTIVE, ...queryRest } = query;

  const filter = status === "all" ? {} : { status };

  const warehouseQuery = new QueryBuilder(
    Warehouse.find(filter).select(
      "_id publicId warehouseName warehouseCode status contactPerson phone address"
    ),
    queryRest
  )
    .search(WAREHOUSE_SEARCHABLE_FIELDS)
    .sort(WAREHOUSE_SORTABLE_FIELDS)
    .paginate();

  const data = await warehouseQuery.modelQuery;
  const meta = await warehouseQuery.countTotal();

  return { data, meta };
};

const getWarehouseByPublicId = async (publicId) => {
  const warehouse = await Warehouse.findOne({ publicId });
  if (!warehouse) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, WAREHOUSE_MESSAGES.NOT_FOUND);
  }

  const [summary] = await ProductWarehouseStock.aggregate([
    { $match: { warehouseId: warehouse._id } },
    {
      $group: {
        _id: null,
        productCount: { $sum: { $cond: [{ $gt: ["$physicalOnHand", 0] }, 1, 0] } },
        totalUnits: { $sum: "$physicalOnHand" },
        reservedUnits: { $sum: "$reservedStock" },
      },
    },
  ]);

  return {
    ...warehouse.toObject(),
    stockSummary: {
      productCount: summary?.productCount || 0,
      totalUnits: summary?.totalUnits || 0,
      reservedUnits: summary?.reservedUnits || 0,
    },
  };
};

const updateWarehouse = async (publicId, payload, reqUser) => {
  const warehouse = await Warehouse.findOne({ publicId });
  if (!warehouse) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, WAREHOUSE_MESSAGES.NOT_FOUND);
  }

  if (
    payload.warehouseName !== undefined &&
    payload.warehouseName.toLowerCase() !== warehouse.warehouseName.toLowerCase()
  ) {
    if (await findByNameIgnoreCase(payload.warehouseName, warehouse._id)) {
      throw new ApiError(HTTP_STATUS.CONFLICT, WAREHOUSE_MESSAGES.NAME_ALREADY_EXISTS);
    }
  }

  Object.assign(warehouse, payload, { updatedBy: reqUser.publicId });

  try {
    await warehouse.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(HTTP_STATUS.CONFLICT, WAREHOUSE_MESSAGES.NAME_ALREADY_EXISTS);
    }
    throw error;
  }

  return warehouse;
};

/**
 * Soft delete. A warehouse that still holds stock, or that appears on any sale,
 * cannot be deleted (deleting it would break stock and invoice history).
 * Set it to inactive instead.
 */
const deleteWarehouse = async (publicId, reqUser) => {
  const warehouse = await Warehouse.findOne({ publicId });
  if (!warehouse) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, WAREHOUSE_MESSAGES.NOT_FOUND);
  }

  const hasStock = await ProductWarehouseStock.exists({
    warehouseId: warehouse._id,
    physicalOnHand: { $gt: 0 },
  });
  if (hasStock) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "This warehouse still holds stock. Move or sell the stock first."
    );
  }

  const hasSales = await Sale.exists({ warehouseId: warehouse._id });
  if (hasSales) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "This warehouse is used by sales records and cannot be deleted. Set it to inactive instead."
    );
  }

  warehouse.isDeleted = true;
  warehouse.deletedAt = new Date();
  warehouse.deletedBy = reqUser.publicId;
  warehouse.updatedBy = reqUser.publicId;
  await warehouse.save();
};

export const WarehouseService = {
  createWarehouse,
  getWarehouses,
  getWarehouseByPublicId,
  updateWarehouse,
  deleteWarehouse,
};