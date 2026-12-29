// Deterministic budget parsing from job text, whatever site it came from.
//
// Code sets the boundary: if the job text states a budget, hourly rate or
// monthly salary, we read it here with plain rules instead of hoping the AI
// notices it. The optional "Stated Fixed Budget" form field still wins.
// Amounts are never converted between currencies and never invented:
// equity-only / unpaid jobs return no budget, labelled by payType.

export interface ParsedJobBudget {
  budget?: number;
  budgetMin?: number;
  budgetMax?: number;
  hourlyMin?: number;
  hourlyMax?: number;
  monthlySalary?: number;
  currency?: string; // Only set when not USD (EUR, GBP, PKR, MYR, INR, Rs)
  payType?: 'monthly' | 'equity' | 'unpaid';
}

const CUR = String.raw`(?<cur>USD|EUR|GBP|PKR|MYR|INR|RM|Rs\.?|\$|€|£|₹)?`;
const NUM = String.raw`(?<num>\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?<k>k|K)?`;
const AMOUNT = String.raw`${CUR}\s*${NUM}`;

function cleanText(text: string): string {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&euro;/gi, '€')
    .replace(/&pound;/gi, '£')
    .replace(/\s+/g, ' ')
    .trim();
}

function amountOf(groups: Record<string, string | undefined> | undefined): number | undefined {
  if (!groups?.num) return undefined;
  const value = parseFloat(groups.num.replace(/,/g, '')) * (groups.k ? 1000 : 1);
  if (!Number.isFinite(value) || value <= 0 || value > 100_000_000) return undefined;
  return Math.round(value);
}

function currencyOf(groups: Record<string, string | undefined> | undefined): string | undefined {
  const raw = groups?.cur?.replace('.', '');
  if (!raw || raw === '$' || raw === 'USD') return undefined;
  if (raw === '€') return 'EUR';
  if (raw === '£') return 'GBP';
  if (raw === 'RM') return 'MYR';
  if (raw === '₹') return 'INR';
  return raw;
}

function withCurrency<T extends ParsedJobBudget>(result: T, currency?: string): T {
  if (currency) result.currency = currency;
  return result;
}

/**
 * Read stated pay from job text (Upwork, Fiverr, LinkedIn, email, WhatsApp…).
 * Only amounts with clear pay context count — a random figure in the text
 * ("we raised $2M") is not treated as the budget.
 */
export function parseJobBudget(text: string): ParsedJobBudget {
  if (!text) return {};
  // Scam fees are money the freelancer is asked to SEND, never a budget:
  // "$50 gift card fee", "pay $50 fee", "activation fee is $75".
  // Remove those amounts first so a real stated budget can still win.
  const t = cleanText(text)
    .replace(/(?:gift\s*card|activation|registration|security\s*deposit|training|processing|application|equipment|deposit)\s*fee\s*(?:is|:|of|=)?\s*(?:USD|EUR|GBP|\$|€|£)?\s*[\d,]+(?:\.\d+)?/gi, ' fee ')
    .replace(/(?:USD|EUR|GBP|\$|€|£)\s*[\d,]+(?:\.\d+)?\s*(?:gift\s*card|activation|registration|training|processing|application)?\s*fee\b/gi, ' fee ')
    .replace(/\b(?:pay|send|deposit)\s+(?:USD|EUR|GBP|\$|€|£)?\s*[\d,]+(?:\.\d+)?\s*(?:gift\s*card)?\s*fee\b/gi, ' fee ');
  if (!t) return {};

  // Hourly range: "$40-$60/hr", "€40 to €60 per hour"
  let m = new RegExp(
    String.raw`${CUR}\s*(?<num>\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(?:USD|EUR|GBP|PKR|MYR|INR|\$|€|£|₹)?\s*(?<num2>\d+(?:\.\d+)?)\s*(?:/\s*(?:hr|hour)|per\s+hour|hourly)`,
    'i'
  ).exec(t);
  if (m?.groups) {
    const min = amountOf(m.groups);
    const max = m.groups.num2 ? Math.round(parseFloat(m.groups.num2)) : undefined;
    if (min && max) {
      return withCurrency(
        { hourlyMin: Math.min(min, max), hourlyMax: Math.max(min, max) },
        currencyOf(m.groups)
      );
    }
  }

  // Single hourly rate: "$50/hr", "USD 50 per hour", "hourly rate: $50"
  m =
    new RegExp(String.raw`${AMOUNT}\s*(?:/\s*(?:hr|hour)|per\s+hour)`, 'i').exec(t) ||
    new RegExp(String.raw`hourly(?:\s+rate)?\s*(?:is|:|of)?\s*${AMOUNT}`, 'i').exec(t);
  if (m?.groups) {
    const rate = amountOf(m.groups);
    if (rate && rate <= 100_000) {
      return withCurrency({ hourlyMin: rate, hourlyMax: rate }, currencyOf(m.groups));
    }
  }

  // Monthly salary: "$3,000/month", "salary: PKR 250,000 per month"
  m =
    new RegExp(String.raw`${AMOUNT}\s*(?:/\s*(?:mo|month)|per\s+month|monthly)`, 'i').exec(t) ||
    new RegExp(String.raw`(?:monthly\s+)?salary\s*(?:is|:|of)?\s*${AMOUNT}`, 'i').exec(t);
  if (m?.groups) {
    const salary = amountOf(m.groups);
    if (salary) {
      return withCurrency({ monthlySalary: salary, payType: 'monthly' }, currencyOf(m.groups));
    }
  }

  // Fixed range: "Budget $1,000-$2,000", "between $1k and $2k"
  m = new RegExp(
    String.raw`(?:budget|fixed(?:[-\s]price)?|between)\s*(?:is|:|of|=)?\s*${CUR}\s*(?<num>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?<k>k|K)?\s*(?:-|–|—|to|and)\s*(?:USD|EUR|GBP|PKR|MYR|INR|\$|€|£|₹)?\s*(?<num2>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?<k2>k|K)?`,
    'i'
  ).exec(t);
  if (m?.groups) {
    const min = amountOf(m.groups);
    const max = m.groups.num2
      ? Math.round(parseFloat(m.groups.num2.replace(/,/g, '')) * (m.groups.k2 ? 1000 : 1))
      : undefined;
    if (min && max && max >= min) {
      // Conservative: judge pay on the low end of the range.
      return withCurrency({ budget: min, budgetMin: min, budgetMax: max }, currencyOf(m.groups));
    }
  }

  // Fixed budget with explicit context.
  const fixedPatterns = [
    // "Budget: $2,500", "budget is USD 2,500", "budget hai 50k PKR"
    new RegExp(String.raw`budget\s*(?:is|hai|:|of|=)?\s*${AMOUNT}\s*(?<curAfter>USD|EUR|GBP|PKR|MYR|INR|dollars?)?`, 'i'),
    // "fixed price $2,500"
    new RegExp(String.raw`fixed(?:[-\s]price)?\s*(?:is|:|of|=)?\s*${AMOUNT}`, 'i'),
    // "project fee: $4,500", "fee is USD 4,500"
    new RegExp(String.raw`(?:project\s+)?fee\s*(?:is|:|of|=)\s*${AMOUNT}`, 'i'),
    // "$2,500 fixed", "€2,500 fixed price"
    new RegExp(String.raw`${AMOUNT}\s+fixed`, 'i'),
    // "pay $2,500", "pays USD 2500"
    new RegExp(String.raw`pays?\s+(?:you\s+)?${AMOUNT}`, 'i'),
    // "50,000 PKR budget", "2000 dollar budget"
    new RegExp(String.raw`${AMOUNT}\s*(?<curAfter>USD|EUR|GBP|PKR|MYR|INR|dollars?)\s+budget`, 'i'),
  ];

  for (const pattern of fixedPatterns) {
    const match = pattern.exec(t);
    if (match?.groups) {
      const budget = amountOf(match.groups);
      if (budget) {
        const after = match.groups.curAfter;
        const currency =
          currencyOf(match.groups) ||
          (after && !/^dollar/i.test(after) && after !== 'USD' ? after : undefined);
        return withCurrency({ budget }, currency);
      }
    }
  }

  // No stated money: label equity / unpaid honestly, never invent a budget.
  if (/\b(equity[-\s]only|equity[-\s]based|only equity|no salary|revenue share only)\b/i.test(t)) {
    return { payType: 'equity' };
  }
  if (/\b(unpaid|volunteer|no pay|without pay|exposure only|for exposure)\b/i.test(t)) {
    return { payType: 'unpaid' };
  }

  return {};
}

/** True when text claims the budget is missing — used to drop stale AI lines. */
export function claimsBudgetUnstated(text: string): boolean {
  return /budget[^.]{0,40}(unstated|unspecified|not specified|not stated|unknown|missing)/i.test(text) ||
    /(unstated|unspecified|unknown)[^.]{0,20}budget/i.test(text);
}
