import type { RiskProfile } from "./types";

export interface Investment {
  id: string;
  name: string;
  description: string;
  risk: "Low" | "Low to moderate" | "Moderate" | "Moderate to high" | "High";
  /** 1 (lowest) to 5 (highest), for visual indicators. */
  riskLevel: number;
  /** Illustrative assumption only. Never a promise or prediction. */
  returns: string;
  horizon: string;
  liquidity: string;
  liquidityLevel: number;
  tax: string;
  advantages: string[];
  limitations: string[];
  suitability: string;
  suits: RiskProfile[];
}

export const INVESTMENTS: Investment[] = [
  {
    id: "equity-mf",
    name: "Equity Mutual Funds",
    description: "Professionally managed funds that invest mainly in company shares across sectors.",
    risk: "High",
    riskLevel: 5,
    returns: "Illustrative assumption: 10–14% a year over long periods; can be negative in any year",
    horizon: "5+ years",
    liquidity: "High for open-ended funds (exit loads may apply)",
    liquidityLevel: 4,
    tax: "Capital gains tax applies on redemption; ELSS funds have a 3-year lock-in.",
    advantages: ["Diversified across many companies", "Professional management", "Can start small through SIPs"],
    limitations: ["Value moves with the market", "Fund fees reduce returns", "Losses are possible, especially short term"],
    suitability: "Long-term goals where you can stay invested through market falls.",
    suits: ["Moderate", "Aggressive"],
  },
  {
    id: "index-mf",
    name: "Index Mutual Funds",
    description: "Funds that simply track a market index such as the Nifty 50 instead of picking stocks.",
    risk: "Moderate to high",
    riskLevel: 4,
    returns: "Illustrative assumption: 10–12% a year over long periods; follows the index up and down",
    horizon: "5+ years",
    liquidity: "High (redeem on any business day)",
    liquidityLevel: 4,
    tax: "Taxed as equity funds; capital gains tax applies on redemption.",
    advantages: ["Low fees", "Broad diversification", "Simple to understand"],
    limitations: ["Cannot beat the index", "Falls when the market falls", "No downside protection"],
    suitability: "Beginners who want low-cost, long-term market exposure.",
    suits: ["Moderate", "Aggressive"],
  },
  {
    id: "etf",
    name: "ETFs",
    description: "Exchange-traded funds that track an index or asset and trade on the stock exchange like a share.",
    risk: "Moderate to high",
    riskLevel: 4,
    returns: "Illustrative assumption: 10–12% a year for equity ETFs over long periods; not guaranteed",
    horizon: "5+ years",
    liquidity: "High during market hours (needs a demat account)",
    liquidityLevel: 4,
    tax: "Depends on the underlying asset; equity ETFs are taxed as equity.",
    advantages: ["Very low fees", "Trade any time the market is open", "Transparent holdings"],
    limitations: ["Needs a demat and trading account", "Brokerage and price gaps can add cost", "Market risk remains"],
    suitability: "Investors comfortable buying and selling on an exchange.",
    suits: ["Aggressive"],
  },
  {
    id: "debt-mf",
    name: "Debt Mutual Funds",
    description: "Funds that lend to governments and companies through bonds and money-market instruments.",
    risk: "Low to moderate",
    riskLevel: 2,
    returns: "Illustrative assumption: 6–8% a year; varies with interest rates and credit quality",
    horizon: "1 to 3+ years",
    liquidity: "High (usually 1–3 business days)",
    liquidityLevel: 4,
    tax: "Gains are generally taxed at your income-tax slab rate.",
    advantages: ["Usually steadier than equity", "More liquid than fixed deposits", "Range of durations to choose from"],
    limitations: ["Not guaranteed", "Interest-rate and credit risk", "Returns can lag inflation"],
    suitability: "Short to medium-term goals and the stable part of a portfolio.",
    suits: ["Conservative", "Moderate"],
  },
  {
    id: "fd",
    name: "Fixed Deposits",
    description: "A lump sum kept with a bank or NBFC for a fixed term at an interest rate set at the start.",
    risk: "Low",
    riskLevel: 1,
    returns: "Illustrative assumption: 6–7.5% a year, fixed for the term; rates differ by bank",
    horizon: "7 days to 10 years",
    liquidity: "Moderate (early withdrawal usually carries a penalty)",
    liquidityLevel: 3,
    tax: "Interest is added to your income and taxed at your slab rate; TDS may apply.",
    advantages: ["Predictable interest", "Easy to open", "Bank deposits are insured up to ₹5 lakh per bank by DICGC"],
    limitations: ["Returns may not beat inflation", "Penalty on early withdrawal", "Interest is fully taxable"],
    suitability: "Short-term goals, emergency money and capital you cannot afford to lose.",
    suits: ["Conservative", "Moderate"],
  },
  {
    id: "govt",
    name: "Government Schemes",
    description: "Government-backed small savings schemes such as NSC, Sukanya Samriddhi Yojana and SCSS.",
    risk: "Low",
    riskLevel: 1,
    returns: "Illustrative assumption: 7–8.2% a year; rates are set by the government and reviewed every quarter",
    horizon: "5 to 21 years depending on the scheme",
    liquidity: "Low (lock-in periods apply)",
    liquidityLevel: 1,
    tax: "Many schemes qualify for Section 80C deductions under the old tax regime; interest tax varies.",
    advantages: ["Backed by the Government of India", "Stable, published rates", "Some schemes offer tax benefits"],
    limitations: ["Long lock-ins", "Eligibility rules and deposit limits", "Rates can change for new deposits"],
    suitability: "Savers who value safety of capital over flexibility.",
    suits: ["Conservative", "Moderate"],
  },
  {
    id: "ppf",
    name: "Public Provident Fund (PPF)",
    description: "A 15-year government-backed savings account with yearly deposits and tax benefits.",
    risk: "Low",
    riskLevel: 1,
    returns: "Illustrative assumption: about 7.1% a year; the rate is set by the government every quarter",
    horizon: "15 years (extendable in 5-year blocks)",
    liquidity: "Low (partial withdrawals only after some years)",
    liquidityLevel: 1,
    tax: "Deposits qualify for Section 80C (old regime); interest and maturity amount are tax-free.",
    advantages: ["Government-backed", "Tax-free interest", "Builds long-term discipline"],
    limitations: ["15-year lock-in", "Yearly deposit limit of ₹1.5 lakh", "Rate may be revised"],
    suitability: "Long-term goals such as retirement, alongside other investments.",
    suits: ["Conservative", "Moderate"],
  },
  {
    id: "rd",
    name: "Recurring Deposits",
    description: "A fixed amount deposited every month with a bank or post office for a chosen term.",
    risk: "Low",
    riskLevel: 1,
    returns: "Illustrative assumption: 6–7.5% a year, fixed when you open it; rates differ by bank",
    horizon: "6 months to 10 years",
    liquidity: "Moderate (early closure usually carries a penalty)",
    liquidityLevel: 3,
    tax: "Interest is taxed at your income-tax slab rate.",
    advantages: ["Builds a monthly saving habit", "Predictable interest", "Low minimum amount"],
    limitations: ["Returns may not beat inflation", "Penalty on missed instalments or early closure", "Interest is taxable"],
    suitability: "Saving regularly for a short-term goal with little risk.",
    suits: ["Conservative"],
  },
];

export const LEARNING: { title: string; body: string }[] = [
  { title: "Mutual funds", body: "A mutual fund pools money from many investors and a professional manager invests it in shares, bonds or both. You own units of the fund, and the value of each unit (the NAV) goes up or down with the investments inside it." },
  { title: "Equity", body: "Equity means owning a share of a company. If the company grows, the share may become more valuable; if it struggles, the share can lose value. Equity has offered higher growth over long periods, with bigger ups and downs along the way." },
  { title: "ETFs", body: "An exchange-traded fund holds a basket of investments, usually copying an index, and trades on the stock exchange like a single share. You need a demat account to buy one." },
  { title: "Index funds", body: "An index fund buys the same companies as a market index, such as the Nifty 50, in the same proportions. It does not try to beat the market, which keeps its fees low." },
  { title: "Fixed deposits", body: "You deposit a lump sum with a bank for a fixed period and earn a set interest rate. The amount you get at the end is known in advance, but withdrawing early usually costs a penalty." },
  { title: "PPF", body: "The Public Provident Fund is a 15-year government-backed savings account. You can deposit up to ₹1.5 lakh a year, and the interest earned is tax-free." },
  { title: "Government schemes", body: "Small savings schemes such as the National Savings Certificate, Sukanya Samriddhi Yojana and Senior Citizens' Savings Scheme are backed by the government. Each has its own eligibility rules, lock-in and interest rate." },
  { title: "Compounding", body: "Compounding means earning returns on your earlier returns. ₹1,000 growing at 10% becomes ₹1,100 after a year, then ₹1,210, then ₹1,331. The longer you stay invested, the bigger this effect becomes." },
  { title: "SIP", body: "A Systematic Investment Plan invests a fixed amount in a mutual fund every month. It spreads your purchases over time, so you buy more units when prices are low and fewer when they are high." },
  { title: "Risk and diversification", body: "Risk is the chance that an investment is worth less than you expected. Diversification means spreading money across different investments so that one poor performer does not hurt everything. It reduces risk but cannot remove it." },
];

export const DISCLAIMER =
  "Finora AI is an educational financial management and investment learning platform. Investment projections are hypothetical and based on user-selected assumptions. Actual returns are not guaranteed. Investment values may fluctuate and losses are possible. Users should independently evaluate investment products and their suitability.";
