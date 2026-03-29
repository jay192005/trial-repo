import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import {
  type User,
  type Expense,
  type ApprovalRule,
  getUsers,
  getExpenses,
  getApprovalRules,
  createUser,
  updateUser as storeUpdateUser,
  deleteUser as storeDeleteUser,
  createExpense,
  updateExpense as storeUpdateExpense,
  createApprovalRule,
  updateApprovalRule as storeUpdateApprovalRule,
  deleteApprovalRule as storeDeleteApprovalRule,
  findApplicableRule,
  buildApprovalSequence,
  checkConditionalAutoApprove,
} from "../store/data";
import { convertCurrency } from "../utils/countries";
import { useAuth } from "./AuthContext";

interface CreateUserData {
  name: string;
  email: string;
  password: string;
  role: "admin" | "manager" | "employee";
  managerId?: string;
  department?: string;
}

interface SubmitExpenseData {
  title: string;
  amount: number;
  currency: string;
  currencySymbol: string;
  category: string;
  description: string;
  date: string;
  receiptDataUrl?: string;
  ocrData?: Expense["ocrData"];
}

interface AppContextType {
  users: User[];
  expenses: Expense[];
  approvalRules: ApprovalRule[];
  addUser: (data: CreateUserData) => { success: boolean; error?: string; user?: User };
  updateUser: (id: string, updates: Partial<User>) => void;
  removeUser: (id: string) => void;
  submitExpense: (data: SubmitExpenseData) => Expense;
  approveExpense: (expenseId: string, approverId: string, comment: string) => void;
  rejectExpense: (expenseId: string, approverId: string, comment: string) => void;
  adminOverrideExpense: (expenseId: string, action: "approve" | "reject", adminId: string) => void;
  addApprovalRule: (data: Omit<ApprovalRule, "id" | "createdAt">) => ApprovalRule;
  updateApprovalRule: (id: string, updates: Partial<ApprovalRule>) => void;
  removeApprovalRule: (id: string) => void;
  getPendingForApprover: (userId: string) => Expense[];
  getEmployeeExpenses: (userId: string) => Expense[];
  getTeamExpenses: (managerId: string) => Expense[];
  refresh: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, company } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [approvalRules, setApprovalRules] = useState<ApprovalRule[]>([]);

  const refresh = useCallback(() => {
    setUsers(getUsers());
    setExpenses(getExpenses());
    setApprovalRules(getApprovalRules());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, currentUser]);

  const addUser = useCallback(
    (data: CreateUserData): { success: boolean; error?: string; user?: User } => {
      if (!company) return { success: false, error: "No company found" };
      const existing = getUsers().find((u) => u.email.toLowerCase() === data.email.toLowerCase());
      if (existing) return { success: false, error: "A user with this email already exists." };
      const user = createUser({ ...data, companyId: company.id });
      setUsers(getUsers());
      return { success: true, user };
    },
    [company]
  );

  const updateUser = useCallback((id: string, updates: Partial<User>) => {
    storeUpdateUser(id, updates);
    setUsers(getUsers());
  }, []);

  const removeUser = useCallback((id: string) => {
    storeDeleteUser(id);
    setUsers(getUsers());
  }, []);

  const submitExpense = useCallback(
    (data: SubmitExpenseData): Expense => {
      if (!currentUser || !company) throw new Error("Not authenticated");
      const amountInCompanyCurrency = convertCurrency(data.amount, data.currency, company.currency);
      const exchangeRate = amountInCompanyCurrency / data.amount;

      const allUsers = getUsers();
      const rules = getApprovalRules();
      const rule = findApplicableRule(
        { amount: amountInCompanyCurrency, currency: data.currency, category: data.category },
        rules
      );

      let approvals: Expense["approvals"] = [];
      let status: Expense["status"] = "approved";

      if (rule) {
        approvals = buildApprovalSequence(rule, currentUser, allUsers);
        status = approvals.length > 0 ? "pending" : "approved";
      }

      const expense = createExpense({
        employeeId: currentUser.id,
        employeeName: currentUser.name,
        companyId: company.id,
        title: data.title,
        amount: data.amount,
        currency: data.currency,
        currencySymbol: data.currencySymbol,
        exchangeRate,
        amountInCompanyCurrency,
        category: data.category,
        description: data.description,
        date: data.date,
        receiptDataUrl: data.receiptDataUrl,
        ocrData: data.ocrData,
        status,
        approvalRuleId: rule?.id,
        currentApproverStep: 0,
        approvals,
      });

      setExpenses(getExpenses());
      return expense;
    },
    [currentUser, company]
  );

  const approveExpense = useCallback(
    (expenseId: string, approverId: string, comment: string) => {
      const allExpenses = getExpenses();
      const expense = allExpenses.find((e) => e.id === expenseId);
      if (!expense) return;
      if (expense.status !== "pending") return;

      const step = expense.currentApproverStep;
      const updatedApprovals = expense.approvals.map((a, idx) =>
        idx === step
          ? { ...a, status: "approved" as const, comment, timestamp: new Date().toISOString() }
          : a
      );

      // Check if there's an applicable rule for conditional auto-approve
      const rules = getApprovalRules();
      const rule = rules.find((r) => r.id === expense.approvalRuleId);

      let newStatus: Expense["status"] = "pending";
      let nextStep = step + 1;

      if (rule) {
        const isAutoApprove = checkConditionalAutoApprove(updatedApprovals, rule, approverId);
        if (isAutoApprove) {
          newStatus = "approved";
          // Mark remaining as skipped
          updatedApprovals.forEach((a, idx) => {
            if (idx > step && a.status === "pending") {
              updatedApprovals[idx] = { ...a, status: "skipped" };
            }
          });
        }
      }

      if (newStatus === "pending") {
        if (nextStep >= updatedApprovals.length) {
          newStatus = "approved";
        }
      }

      storeUpdateExpense(expenseId, {
        approvals: updatedApprovals,
        currentApproverStep: nextStep,
        status: newStatus,
      });
      setExpenses(getExpenses());
    },
    []
  );

  const rejectExpense = useCallback((expenseId: string, approverId: string, comment: string) => {
    const allExpenses = getExpenses();
    const expense = allExpenses.find((e) => e.id === expenseId);
    if (!expense) return;

    const step = expense.currentApproverStep;
    const updatedApprovals = expense.approvals.map((a, idx) => {
      if (idx === step) return { ...a, status: "rejected" as const, comment, timestamp: new Date().toISOString() };
      if (idx > step) return { ...a, status: "skipped" as const };
      return a;
    });

    storeUpdateExpense(expenseId, {
      approvals: updatedApprovals,
      status: "rejected",
    });
    setExpenses(getExpenses());
  }, []);

  const adminOverrideExpense = useCallback(
    (expenseId: string, action: "approve" | "reject", adminId: string) => {
      storeUpdateExpense(expenseId, {
        status: action === "approve" ? "approved" : "rejected",
        adminOverrideBy: adminId,
      });
      setExpenses(getExpenses());
    },
    []
  );

  const addApprovalRule = useCallback(
    (data: Omit<ApprovalRule, "id" | "createdAt">): ApprovalRule => {
      const rule = createApprovalRule(data);
      setApprovalRules(getApprovalRules());
      return rule;
    },
    []
  );

  const updateApprovalRule = useCallback((id: string, updates: Partial<ApprovalRule>) => {
    storeUpdateApprovalRule(id, updates);
    setApprovalRules(getApprovalRules());
  }, []);

  const removeApprovalRule = useCallback((id: string) => {
    storeDeleteApprovalRule(id);
    setApprovalRules(getApprovalRules());
  }, []);

  const getPendingForApprover = useCallback(
    (userId: string): Expense[] => {
      return expenses.filter((e) => {
        if (e.status !== "pending") return false;
        const currentApproval = e.approvals[e.currentApproverStep];
        return currentApproval?.approverId === userId && currentApproval?.status === "pending";
      });
    },
    [expenses]
  );

  const getEmployeeExpenses = useCallback(
    (userId: string): Expense[] => {
      return expenses.filter((e) => e.employeeId === userId);
    },
    [expenses]
  );

  const getTeamExpenses = useCallback(
    (managerId: string): Expense[] => {
      const teamIds = users.filter((u) => u.managerId === managerId).map((u) => u.id);
      return expenses.filter((e) => teamIds.includes(e.employeeId));
    },
    [expenses, users]
  );

  return (
    <AppContext.Provider
      value={{
        users,
        expenses,
        approvalRules,
        addUser,
        updateUser,
        removeUser,
        submitExpense,
        approveExpense,
        rejectExpense,
        adminOverrideExpense,
        addApprovalRule,
        updateApprovalRule,
        removeApprovalRule,
        getPendingForApprover,
        getEmployeeExpenses,
        getTeamExpenses,
        refresh,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
