import catchAsync from "../../shared/catchAsync.js";
import sendResponse from "../../shared/sendResponse.js";
import HTTP_STATUS from "../../constants/httpStatus.js";
import { PurchaseReturnService } from "./purchaseReturn.service.js";
import { PURCHASE_RETURN_MESSAGES } from "./purchaseReturn.constants.js";

// (The old file used an undefined `httpStatus` here, so every successful action ended in an error.)

const createPurchaseReturn = catchAsync(async (req, res) => {
  const result = await PurchaseReturnService.createPurchaseReturn(req.body, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.CREATED,
    success: true,
    message: PURCHASE_RETURN_MESSAGES.CREATE_SUCCESS,
    data: result,
  });
});

const submitPurchaseReturn = catchAsync(async (req, res) => {
  const result = await PurchaseReturnService.submitPurchaseReturnForApproval(req.params.publicId, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Purchase return successfully submitted for approval.",
    data: result,
  });
});

const approvePurchaseReturn = catchAsync(async (req, res) => {
  const result = await PurchaseReturnService.approvePurchaseReturn(req.params.publicId, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Purchase return successfully approved.",
    data: result,
  });
});

const rejectPurchaseReturn = catchAsync(async (req, res) => {
  const result = await PurchaseReturnService.rejectPurchaseReturn(req.params.publicId, req.body, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Purchase return request successfully rejected.",
    data: result,
  });
});

const cancelPurchaseReturn = catchAsync(async (req, res) => {
  const result = await PurchaseReturnService.cancelPurchaseReturn(req.params.publicId, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Purchase return request successfully cancelled.",
    data: result,
  });
});

// NEW: ships the goods back (stock leaves the warehouse; an exchange also receives the replacements)
const processPurchaseReturn = catchAsync(async (req, res) => {
  const result = await PurchaseReturnService.processPurchaseReturn(req.params.publicId, req.user);
  sendResponse({
    res,
    statusCode: HTTP_STATUS.OK,
    success: true,
    message: "Purchase return processed. Stock has been updated.",
    data: result,
  });
});

export const PurchaseReturnController = {
  createPurchaseReturn,
  submitPurchaseReturn,
  approvePurchaseReturn,
  rejectPurchaseReturn,
  cancelPurchaseReturn,
  processPurchaseReturn,
};