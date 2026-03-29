// ─── Data Types ────────────────────────────────────────────────────────────────

export interface Company {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  currency: string;
  currencySymbol: string;
  currencyName: string;
  adminId: string;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  role: "admin" | "manager" | "employee";
  companyId: string;
  managerId?: string;
  department?: string;
  avatar?: string;
  isActive: boolean;
  createdAt: string;
}

export interface ApproverStep {
  order: number;
  userId: string;
  userName: string;
  userRole: string;
}

export interface ConditionalRule {
  type: "percentage" | "specific" | "hybrid";
  percentage?: number;
  specificApproverId?: string;
  specificApproverName?: string;
}

export interface ApprovalRule {
  id: string;
  companyId: string;
  name: string;
  description?: string;
  isActive: boolean;
  isManagerApproverFirst: boolean;
  approvers: ApproverStep[];
  conditionalRule?: ConditionalRule;
  minAmount?: number;
  maxAmount?: number;
  categories?: string[];
  createdAt: string;
}

export interface ApprovalRecord {
  approverId: string;
  approverName: string;
  step: number;
  status: "pending" | "approved" | "rejected" | "skipped";
  comment?: string;
  timestamp?: string;
}

export interface OCRData {
  rawText: string;
  merchantName?: string;
  amount?: number;
  date?: string;
  description?: string;
}

export interface Expense {
  id: string;
  employeeId: string;
  employeeName: string;
  companyId: string;
  title: string;
  amount: number;
  currency: string;
  currencySymbol: string;
  exchangeRate: number;
  amountInCompanyCurrency: number;
  category: string;
  description: string;
  date: string;
  receiptDataUrl?: string;
  ocrData?: OCRData;
  status: "draft" | "pending" | "approved" | "rejected";
  approvalRuleId?: string;
  currentApproverStep: number;
  approvals: ApprovalRecord[];
  adminOverrideBy?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Storage Keys ───────────────────────────────────────────────────────────────

const KEYS = {
  COMPANY: "rms_company",
  USERS: "rms_users",
  EXPENSES: "rms_expenses",
  APPROVAL_RULES: "rms_approval_rules",
  CURRENT_USER_ID: "rms_current_user_id",
};

// ─── Helpers ────────────────────────────────────────────────────────────────────

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function now(): string {
  return new Date().toISOString();
}

// ─── Company ────────────────────────────────────────────────────────────────────

export function getCompany(): Company | null {
  try {
    const raw = localStorage.getItem(KEYS.COMPANY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCompany(company: Company): void {
  localStorage.setItem(KEYS.COMPANY, JSON.stringify(company));
}

export function createCompany(data: Omit<Company, "id" | "createdAt" | "adminId"> & { adminId: string }): Company {
  const company: Company = { ...data, id: generateId(), createdAt: now() };
  saveCompany(company);
  return company;
}

// ─── Users ──────────────────────────────────────────────────────────────────────

export function getUsers(): User[] {
  try {
    const raw = localStorage.getItem(KEYS.USERS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveUsers(users: User[]): void {
  localStorage.setItem(KEYS.USERS, JSON.stringify(users));
}

export function getUserById(id: string): User | undefined {
  return getUsers().find((u) => u.id === id);
}

export function getUserByEmail(email: string): User | undefined {
  return getUsers().find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function createUser(data: Omit<User, "id" | "createdAt" | "isActive">): User {
  const user: User = { ...data, id: generateId(), isActive: true, createdAt: now() };
  const users = getUsers();
  users.push(user);
  saveUsers(users);
  return user;
}

export function updateUser(id: string, updates: Partial<User>): User | null {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  users[idx] = { ...users[idx], ...updates };
  saveUsers(users);
  return users[idx];
}

export function deleteUser(id: string): void {
  const users = getUsers().filter((u) => u.id !== id);
  saveUsers(users);
}

// ─── Expenses ───────────────────────────────────────────────────────────────────

export function getExpenses(): Expense[] {
  try {
    const raw = localStorage.getItem(KEYS.EXPENSES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveExpenses(expenses: Expense[]): void {
  localStorage.setItem(KEYS.EXPENSES, JSON.stringify(expenses));
}

export function getExpenseById(id: string): Expense | undefined {
  return getExpenses().find((e) => e.id === id);
}

export function createExpense(data: Omit<Expense, "id" | "createdAt" | "updatedAt">): Expense {
  const expense: Expense = { ...data, id: generateId(), createdAt: now(), updatedAt: now() };
  const expenses = getExpenses();
  expenses.push(expense);
  saveExpenses(expenses);
  return expense;
}

export function updateExpense(id: string, updates: Partial<Expense>): Expense | null {
  const expenses = getExpenses();
  const idx = expenses.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  expenses[idx] = { ...expenses[idx], ...updates, updatedAt: now() };
  saveExpenses(expenses);
  return expenses[idx];
}

// ─── Approval Rules ─────────────────────────────────────────────────────────────

export function getApprovalRules(): ApprovalRule[] {
  try {
    const raw = localStorage.getItem(KEYS.APPROVAL_RULES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveApprovalRules(rules: ApprovalRule[]): void {
  localStorage.setItem(KEYS.APPROVAL_RULES, JSON.stringify(rules));
}

export function createApprovalRule(data: Omit<ApprovalRule, "id" | "createdAt">): ApprovalRule {
  const rule: ApprovalRule = { ...data, id: generateId(), createdAt: now() };
  const rules = getApprovalRules();
  rules.push(rule);
  saveApprovalRules(rules);
  return rule;
}

export function updateApprovalRule(id: string, updates: Partial<ApprovalRule>): ApprovalRule | null {
  const rules = getApprovalRules();
  const idx = rules.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  rules[idx] = { ...rules[idx], ...updates };
  saveApprovalRules(rules);
  return rules[idx];
}

export function deleteApprovalRule(id: string): void {
  const rules = getApprovalRules().filter((r) => r.id !== id);
  saveApprovalRules(rules);
}

// ─── Auth Session ───────────────────────────────────────────────────────────────

export function getCurrentUserId(): string | null {
  return localStorage.getItem(KEYS.CURRENT_USER_ID);
}

export function setCurrentUserId(id: string): void {
  localStorage.setItem(KEYS.CURRENT_USER_ID, id);
}

export function clearCurrentUserId(): void {
  localStorage.removeItem(KEYS.CURRENT_USER_ID);
}

// ─── Business Logic ─────────────────────────────────────────────────────────────

export function findApplicableRule(expense: { amount: number; currency: string; category: string }, rules: ApprovalRule[]): ApprovalRule | null {
  const active = rules.filter((r) => r.isActive);
  // Specific rules (with filters) take priority over generic ones
  const sorted = [...active].sort((a, b) => {
    const aScore = (a.minAmount != null ? 1 : 0) + (a.maxAmount != null ? 1 : 0) + ((a.categories?.length || 0) > 0 ? 1 : 0);
    const bScore = (b.minAmount != null ? 1 : 0) + (b.maxAmount != null ? 1 : 0) + ((b.categories?.length || 0) > 0 ? 1 : 0);
    return bScore - aScore;
  });

  for (const rule of sorted) {
    const amountOk =
      (rule.minAmount == null || expense.amount >= rule.minAmount) &&
      (rule.maxAmount == null || expense.amount <= rule.maxAmount);
    const categoryOk = !rule.categories?.length || rule.categories.includes(expense.category);
    if (amountOk && categoryOk) return rule;
  }
  return null;
}

export function buildApprovalSequence(
  rule: ApprovalRule,
  employee: User,
  allUsers: User[]
): ApprovalRecord[] {
  const records: ApprovalRecord[] = [];

  // Manager-first step
  if (rule.isManagerApproverFirst && employee.managerId) {
    const manager = allUsers.find((u) => u.id === employee.managerId);
    if (manager) {
      records.push({
        approverId: manager.id,
        approverName: manager.name,
        step: 0,
        status: "pending",
      });
    }
  }

  // Add defined approvers in order
  const sorted = [...rule.approvers].sort((a, b) => a.order - b.order);
  for (const approver of sorted) {
    records.push({
      approverId: approver.userId,
      approverName: approver.userName,
      step: records.length,
      status: "pending",
    });
  }

  return records;
}

export function checkConditionalAutoApprove(
  approvals: ApprovalRecord[],
  rule: ApprovalRule,
  currentApproverId: string
): boolean {
  if (!rule.conditionalRule) return false;
  const { type, percentage, specificApproverId } = rule.conditionalRule;
  const approvedCount = approvals.filter((a) => a.status === "approved").length;
  const totalCount = approvals.length;

  const percentageCheck =
    percentage != null && totalCount > 0 && approvedCount / totalCount >= percentage / 100;
  const specificCheck = specificApproverId != null && currentApproverId === specificApproverId;

  if (type === "percentage") return percentageCheck;
  if (type === "specific") return specificCheck;
  if (type === "hybrid") return percentageCheck || specificCheck;
  return false;
}

// ─── Seeding ────────────────────────────────────────────────────────────────────

export function isFirstRun(): boolean {
  return !localStorage.getItem(KEYS.COMPANY);
}
