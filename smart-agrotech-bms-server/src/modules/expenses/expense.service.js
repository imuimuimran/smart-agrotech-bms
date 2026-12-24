import HTTP_STATUS from "../../constants/httpStatus.js";
import ApiError from "../../shared/ApiError.js";
import { getNextSequence } from "../../utils/sequence.util.js";
import QueryBuilder from "../../builder/QueryBuilder.js";
import Expense from "./expense.model.js";
import {
  EXPENSE_MESSAGES,
  EXPENSE_CATEGORY_LIST,
  EXPENSE_PAYMENT_METHOD_LIST,
  EXPENSE_STATUS_LIST,
  EXPENSE_SEARCHABLE_FIELDS,
  EXPENSE_FILTERABLE_FIELDS,
  EXPENSE_SORTABLE_FIELDS,
  EXPENSE_HISTORY_FILTERABLE_FIELDS,
  EXPENSE_HISTORY_SORTABLE_FIELDS,
} from "./expense.constants.js";
import {
  normalizeExpensePayload,
  sanitizeExpense,
  formatExpensePublicId,
  formatExpenseNumber,
} from "./expense.utils.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Builds the MongoDB filter for the expense list from the query string.
 * Supported: search, category, paymentMethod, status, dateFrom, dateTo.
 */
const buildExpenseFilter = (query = {}) => {
  const filter = { isDeleted: false };

  if (EXPENSE_CATEGORY_LIST.includes(query.category)) filter.category = query.category;
  if (EXPENSE_PAYMENT_METHOD_LIST.includes(query.paymentMethod)) filter.paymentMethod = query.paymentMethod;
  if (EXPENSE_STATUS_LIST.includes(query.status)) filter.status = query.status;

  const range = {};
  if (query.dateFrom) {
    const from = new Date(query.dateFrom);
    if (!Number.isNaN(from.getTime())) range.$gte = from;
  }
  if (query.dateTo) {
    const to = new Date(query.dateTo);
    if (!Number.isNaN(to.getTime())) {
      to.setUTCHours(23, 59, 59, 999);
      range.$lte = to;
    }
  }
  if (Object.keys(range).length > 0) filter.expenseDate = range;

  if (query.search && String(query.search).trim()) {
    const pattern = { $regex: escapeRegex(String(query.search).trim()), $options: "i" };
    filter.$or = EXPENSE_SEARCHABLE_FIELDS.map((field) => ({ [field]: pattern }));
  }

  return filter;
};

const createExpense = async (payload, reqUser) => {
  const normalizedData = normalizeExpensePayload(payload);

  if (!normalizedData.amount || Number(normalizedData.amount) <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_MESSAGES.INVALID_AMOUNT);
  }

  const sequence = await getNextSequence("expense");
  const publicId = formatExpensePublicId(sequence);
  const expenseNumber = formatExpenseNumber(sequence);

  const expense = await Expense.create({
    publicId,
    expenseNumber,
    category: normalizedData.category,
    amount: normalizedData.amount,
    expenseDate: normalizedData.expenseDate,
    paymentMethod: normalizedData.paymentMethod,
    reference: normalizedData.reference || "",
    description: normalizedData.description || "",
    status: normalizedData.status || "ACTIVE",
    createdBy: reqUser.id || reqUser.publicId,
    updatedBy: reqUser.id || reqUser.publicId,
  });

  return sanitizeExpense(expense);
};

/**
 * Paginated list. meta also carries totalAmount: the sum of every expense
 * that matches the filters (not just the current page).
 */
const getExpenses = async (query = {}) => {
  const filter = buildExpenseFilter(query);

  const expenseQuery = new QueryBuilder(Expense.find(filter), query)
    .sort(EXPENSE_SORTABLE_FIELDS)
    .paginate()
    .fields();

  const [data, meta, totals] = await Promise.all([
    expenseQuery.modelQuery,
    expenseQuery.countTotal(),
    Expense.aggregate([
      { $match: filter },
      { $group: { _id: null, totalAmount: { $sum: { $toDouble: "$amount" } } } },
    ]),
  ]);

  return {
    meta: { ...meta, totalAmount: Number((totals[0]?.totalAmount || 0).toFixed(2)) },
    data: data.map(sanitizeExpense),
  };
};

const getExpenseByPublicId = async (publicId) => {
  const expense = await Expense.findOne({ publicId, isDeleted: false });
  if (!expense) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, EXPENSE_MESSAGES.NOT_FOUND);
  }
  return sanitizeExpense(expense);
};

/**
 * Partial update: only the fields that were actually sent are changed.
 * (The old version replaced reference and description with "" whenever
 * they were left out of the request.)
 */
const updateExpense = async (publicId, payload, reqUser) => {
  const changes = {};
  if (payload.category !== undefined) changes.category = payload.category;
  if (payload.amount !== undefined) {
    if (Number(payload.amount) <= 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, EXPENSE_MESSAGES.INVALID_AMOUNT);
    }
    changes.amount = payload.amount;
  }
  if (payload.expenseDate !== undefined) changes.expenseDate = payload.expenseDate;
  if (payload.paymentMethod !== undefined) changes.paymentMethod = payload.paymentMethod;
  if (payload.reference !== undefined) changes.reference = String(payload.reference).trim();
  if (payload.description !== undefined) changes.description = String(payload.description).trim();

  if (Object.keys(changes).length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Provide at least one field to update.");
  }

  changes.updatedBy = reqUser.id || reqUser.publicId;

  const updated = await Expense.findOneAndUpdate(
    { publicId, isDeleted: false },
    { $set: changes },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, EXPENSE_MESSAGES.NOT_FOUND);
  }
  return sanitizeExpense(updated);
};

/**
 * Soft delete: the record is voided and hidden from the list, but kept for history.
 */
const deleteExpense = async (publicId, reqUser) => {
  const actor = reqUser.id || reqUser.publicId;
  const deleted = await Expense.findOneAndUpdate(
    { publicId, isDeleted: false },
    {
      $set: {
        isDeleted: true,
        status: "VOIDED",
        deletedAt: new Date(),
        deletedBy: actor,
        updatedBy: actor,
      },
    },
    { new: true }
  );

  if (!deleted) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, EXPENSE_MESSAGES.NOT_FOUND);
  }
  return sanitizeExpense(deleted);
};

const getExpenseHistory = async (query = {}) => {
  const expenseQuery = new QueryBuilder(Expense.find({}).withDeleted(), query)
    .search(EXPENSE_SEARCHABLE_FIELDS)
    .filter(EXPENSE_HISTORY_FILTERABLE_FIELDS)
    .sort(EXPENSE_HISTORY_SORTABLE_FIELDS)
    .paginate()
    .fields();

  const data = await expenseQuery.modelQuery;
  const meta = await expenseQuery.countTotal();

  return { meta, data: data.map(sanitizeExpense) };
};

export const ExpenseService = {
  createExpense,
  getExpenses,
  getExpenseByPublicId,
  updateExpense,
  deleteExpense,
  getExpenseHistory,
};