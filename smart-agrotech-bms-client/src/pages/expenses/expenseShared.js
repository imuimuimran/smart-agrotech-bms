// src/pages/expenses/expenseShared.js
export const EXPENSE_CATEGORIES = [
  "OFFICE_RENT",
  "ELECTRICITY",
  "INTERNET",
  "TRANSPORTATION",
  "EMPLOYEE_SALARY",
  "MARKETING",
  "MAINTENANCE",
  "OFFICE_SUPPLIES",
  "MISCELLANEOUS",
];

export const EXPENSE_PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "BKASH", "NAGAD", "ROCKET", "CHEQUE"];

export const PAYMENT_METHOD_LABELS = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  CHEQUE: "Cheque",
};

export function todayInput() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}