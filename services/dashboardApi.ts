import { apiClient } from "./apiClient";

export interface DashboardPayload {
  month?: string;
}

export interface SimulationInput {
  hypothetical_income_change: number;
  hypothetical_expense_change: number;
  new_savings_goal: number;
}

export async function getDashboard(payload: DashboardPayload = {}) {
  const response = await apiClient.get("/dashboard", {
    params: payload
  });
  return response.data;
}

export async function getAiFinancialAnalysis() {
  const response = await apiClient.post("/ai/analyze", {});
  return response.data;
}

export async function compareBudgets(month1: string, month2: string) {
  const response = await apiClient.get("/budget/compare", { params: { month1, month2 } });
  return response.data;
}

export async function simulateBudget(input: SimulationInput) {
  const response = await apiClient.post("/budget/simulate", input);
  return response.data;
}