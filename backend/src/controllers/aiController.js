import { query } from "../config/db.js";
import { analyzeFinancialData } from "../services/aiFinancialService.js";
import { saveFinancialInsight } from "../services/financialInsightService.js";
import { getSavingsGoal } from "../services/savingsGoalService.js";

async function buildCurrentSnapshot(userId) {
  const [incomeResult, expenseResult, breakdownResult] = await Promise.all([
    query(`SELECT COALESCE(SUM(amount), 0) AS total FROM incomes WHERE user_id = $1`, [userId]),
    query(`SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE user_id = $1`, [userId]),
    query(`SELECT category, COALESCE(SUM(amount), 0) AS total FROM expenses WHERE user_id = $1 GROUP BY category`, [userId])
  ]);

  const historical = await query(
    `WITH months AS (
      SELECT to_char(date_trunc('month', d), 'YYYY-MM') AS month
      FROM generate_series(CURRENT_DATE - INTERVAL '5 months', CURRENT_DATE, INTERVAL '1 month') d
    )
    SELECT
      m.month,
      COALESCE(i.total_income, 0) AS income,
      COALESCE(e.total_expenses, 0) AS expenses
    FROM months m
    LEFT JOIN (
      SELECT to_char(date_trunc('month', income_date), 'YYYY-MM') AS month, SUM(amount) AS total_income
      FROM incomes
      WHERE user_id = $1
      GROUP BY 1
    ) i ON i.month = m.month
    LEFT JOIN (
      SELECT to_char(date_trunc('month', expense_date), 'YYYY-MM') AS month, SUM(amount) AS total_expenses
      FROM expenses
      WHERE user_id = $1
      GROUP BY 1
    ) e ON e.month = m.month
    ORDER BY m.month`,
    [userId]
  );

  const savingsGoal = await getSavingsGoal(userId);

  return {
    income: Number(incomeResult.rows[0].total),
    expenses: Number(expenseResult.rows[0].total),
    savings_goal: savingsGoal
      ? {
          target_amount: savingsGoal.target_amount,
          deadline: savingsGoal.deadline
        }
      : null,
    expense_breakdown: breakdownResult.rows.reduce((acc, row) => {
      acc[row.category] = Number(row.total);
      return acc;
    }, {}),
    historical_data: {
      monthly_income: historical.rows.map((r) => Number(r.income)),
      monthly_expenses: historical.rows.map((r) => Number(r.expenses)),
      monthly_savings: historical.rows.map((r) => Number(r.income) - Number(r.expenses))
    }
  };
}

export async function aiAnalysisController(req, res) {
  const input = req.body?.income !== undefined ? req.body : await buildCurrentSnapshot(req.user.id);
  const goalProgress = input.savings_goal?.target_amount
    ? Math.max(0, Math.min(100, ((input.income - input.expenses) / input.savings_goal.target_amount) * 100))
    : 0;

  const insight = await analyzeFinancialData(req.user.id, input, goalProgress);
  await saveFinancialInsight(req.user.id, insight.financial_health_score, insight);

  res.json(insight);
}