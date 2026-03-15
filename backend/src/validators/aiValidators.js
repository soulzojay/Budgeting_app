import { z } from "zod";

export const aiAnalysisSchema = z.object({
  income: z.number().nonnegative(),
  expenses: z.number().nonnegative(),
  savings_goal: z.object({
    target_amount: z.number().nonnegative(),
    deadline: z.string()
  }).nullable(),
  expense_breakdown: z.record(z.string(), z.number()),
  historical_data: z.object({
    monthly_income: z.array(z.number()),
    monthly_expenses: z.array(z.number()),
    monthly_savings: z.array(z.number())
  })
});

export const simulationSchema = z.object({
  hypothetical_income_change: z.number(),
  hypothetical_expense_change: z.number(),
  new_savings_goal: z.number().positive()
});