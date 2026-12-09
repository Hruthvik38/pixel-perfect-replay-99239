import type { RiskProfile, RiskResult } from "./types";

export const RISK_QUESTIONS: { q: string; options: string[] }[] = [
  {
    q: "What is your primary investment goal?",
    options: [
      "Protect the money I have",
      "Earn a steady, regular income",
      "Balanced growth with some stability",
      "Maximum long-term growth",
    ],
  },
  {
    q: "How long do you plan to invest?",
    options: ["Less than 1 year", "1 to 3 years", "3 to 7 years", "More than 7 years"],
  },
  {
    q: "How much money can you invest monthly?",
    options: ["Under ₹2,000", "₹2,000 to ₹5,000", "₹5,000 to ₹15,000", "More than ₹15,000"],
  },
  {
    q: "How would you react if your investment temporarily lost 15% of its value?",
    options: [
      "Sell everything to avoid further loss",
      "Sell a part of it",
      "Stay invested and wait",
      "Invest more at lower prices",
    ],
  },
  {
    q: "Do you prefer stable returns or higher potential growth?",
    options: [
      "Stable returns, even if lower",
      "Mostly stable with a little growth",
      "Mostly growth with some stability",
      "Higher potential growth, with ups and downs",
    ],
  },
  {
    q: "Do you have an emergency fund?",
    options: [
      "No emergency fund yet",
      "Less than 3 months of expenses",
      "3 to 6 months of expenses",
      "More than 6 months of expenses",
    ],
  },
  {
    q: "What is your investment experience?",
    options: [
      "None, I am just starting",
      "Beginner (FDs or RDs only)",
      "Some experience with mutual funds",
      "Experienced with equity markets",
    ],
  },
];

const ORDER: RiskProfile[] = ["Conservative", "Moderate", "Aggressive"];
const cap = (p: RiskProfile, max: RiskProfile) =>
  ORDER.indexOf(p) > ORDER.indexOf(max) ? max : p;

/**
 * Scores the questionnaire (each answer 0-3) to 0-100, then adjusts for
 * horizon, emergency savings and financial obligations, so the result never
 * depends on the stated preference alone.
 * @param expenseRatio monthly expenses / monthly income (0 when unknown)
 */
export function assessRisk(answers: number[], expenseRatio: number): RiskResult {
  const raw = answers.reduce((a, b) => a + b, 0);
  let score = Math.round((raw / (RISK_QUESTIONS.length * 3)) * 100);
  const notes: string[] = [];
  const horizon = answers[1] ?? 0;
  const emergency = answers[5] ?? 0;

  if (emergency === 0) score -= 10;
  if (expenseRatio > 0.8) score -= 10;
  score = Math.max(0, Math.min(100, score));

  let profile: RiskProfile = score < 40 ? "Conservative" : score < 70 ? "Moderate" : "Aggressive";

  if (horizon === 0) {
    profile = cap(profile, "Conservative");
    notes.push("Your investment horizon is under a year, which leaves little time to recover from market falls.");
  } else if (horizon === 1) {
    profile = cap(profile, "Moderate");
    notes.push("A 1 to 3 year horizon limits how much market fluctuation you can ride out.");
  }
  if (emergency === 0) {
    profile = cap(profile, "Moderate");
    notes.push("You do not have an emergency fund yet, so building one comes before taking higher risk.");
  }
  if (expenseRatio > 0.8) {
    profile = cap(profile, "Moderate");
    notes.push("Your expenses use more than 80% of your income, leaving a thin cushion for losses.");
  }
  if (profile === "Conservative") score = Math.min(score, 39);
  else if (profile === "Moderate") score = Math.min(score, 69);

  return { score, profile, answers, notes };
}

export const RISK_DESCRIPTIONS: Record<RiskProfile, { summary: string; points: string[] }> = {
  Conservative: {
    summary: "Protecting your capital matters most to you.",
    points: [
      "Capital preservation is important.",
      "Prefers relatively stable investments.",
      "Lower tolerance for market fluctuations.",
    ],
  },
  Moderate: {
    summary: "You want a balance between growth and stability.",
    points: [
      "Accepts some market volatility.",
      "Wants a balance between growth and stability.",
      "Has a medium to long-term investment horizon.",
    ],
  },
  Aggressive: {
    summary: "You focus on long-term growth and accept bigger swings.",
    points: [
      "Comfortable with higher market fluctuations.",
      "Focuses on long-term growth.",
      "Accepts the possibility of significant losses.",
    ],
  },
};
