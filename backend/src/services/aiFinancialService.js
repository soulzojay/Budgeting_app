import axios from "axios";
import { env } from "../config/env.js";
import { calculateFinancialHealthScore } from "./financialHealthService.js";

function buildLocalInsight(input, healthScore) {
  const savings = input.income - input.expenses;
  const savingsRate = input.income > 0 ? (savings / input.income) * 100 : 0;

  const topCategory = Object.entries(input.expense_breakdown).sort((a, b) => b[1] - a[1])[0]?.[0] || "Other";
  const goalAmount = input.savings_goal?.target_amount || 0;
  const feasible = savings > 0 && goalAmount > 0 ? goalAmount / savings <= 12 : false;

  const warnings = [];
  if (savingsRate < 10) warnings.push("Savings rate is below 10% of income.");
  if ((input.expense_breakdown[topCategory] || 0) > input.expenses * 0.35) warnings.push(`${topCategory} spending exceeds 35% of expenses.`);

  return {
    spending_pattern_analysis: `Your largest spending category is ${topCategory}, consuming ${input.expenses > 0 ? Math.round(((input.expense_breakdown[topCategory] || 0) / input.expenses) * 100) : 0}% of total expenses.`,
    financial_health_score: healthScore,
    goal_feasibility: feasible ? "feasible" : "at_risk",
    recommended_budget_model: savingsRate >= 20 ? "50/30/20" : "70/20/10",
    habit_warnings: warnings,
    improvement_suggestions: [
      "Cap variable spending categories weekly.",
      "Automate savings transfer on income day.",
      "Track expenses daily to avoid backlog and blind spots."
    ],
    personalized_review_questions: [
      "Which non-essential expense can you reduce by 10% this week?",
      "Can you add one extra income source this month?",
      "Are current savings goals aligned with your cash flow?"
    ],
    motivational_message: feasible
      ? "You are on a realistic path. Keep consistency high."
      : "You can still recover this goal by tightening discretionary spending now."
  };
}

async function requestOpenAIInsight(input, score) {
  const body = {
    model: env.openAiModel,
    input: [
      {
        role: "system",
        content: [{ type: "text", text: "You are a financial coaching engine for students. Return strict JSON only." }]
      },
      {
        role: "user",
        content: [{ type: "text", text: JSON.stringify({ ...input, precomputed_health_score: score }) }]
      }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "financial_analysis",
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            spending_pattern_analysis: { type: "string" },
            financial_health_score: { type: "integer", minimum: 0, maximum: 100 },
            goal_feasibility: { type: "string" },
            recommended_budget_model: { type: "string" },
            habit_warnings: { type: "array", items: { type: "string" } },
            improvement_suggestions: { type: "array", items: { type: "string" } },
            personalized_review_questions: { type: "array", items: { type: "string" } },
            motivational_message: { type: "string" }
          },
          required: ["spending_pattern_analysis", "financial_health_score", "goal_feasibility", "recommended_budget_model", "habit_warnings", "improvement_suggestions", "personalized_review_questions", "motivational_message"]
        }
      }
    }
  };

  const response = await axios.post("https://api.openai.com/v1/responses", body, {
    headers: {
      Authorization: `Bearer ${env.openAiApiKey}`,
      "Content-Type": "application/json"
    },
    timeout: 12000
  });

  const outputText = response.data?.output_text;
  if (!outputText) {
    throw new Error("AI provider returned empty output");
  }

  const parsed = JSON.parse(outputText);
  parsed.financial_health_score = score;
  return parsed;
}

export async function analyzeFinancialData(userId, input, goalProgress = 0) {
  const { score } = await calculateFinancialHealthScore(userId, goalProgress);

  if (env.openAiApiKey) {
    try {
      return await requestOpenAIInsight(input, score);
    } catch {
      return buildLocalInsight(input, score);
    }
  }

  return buildLocalInsight(input, score);
}