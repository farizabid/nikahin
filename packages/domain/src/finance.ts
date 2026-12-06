export const MILESTONE_THRESHOLDS = [25, 50, 75, 100] as const;
export type MilestoneThreshold = (typeof MILESTONE_THRESHOLDS)[number];

const DESCENDING_MILESTONES: readonly MilestoneThreshold[] = [100, 75, 50, 25];
const YEAR_MONTH_REGEX = /^(\d{4})-(\d{2})/;

export interface SavingsEntryInput {
  amount: number;
  entryDate: string;
}

export interface SavingsSummary {
  totalSaved: number;
  goalAmount: number;
  progressPercent: number;
  remainingAmount: number;
  monthlyAverage: number;
  estimatedMonthsRemaining: number | null;
  isGoalReached: boolean;
}

export interface BudgetCategoryInput {
  id: string;
  name: string;
  allocatedAmount: number;
}

export interface BudgetExpenseInput {
  categoryId: string;
  amount: number;
}

export interface BudgetCategoryBreakdown {
  id: string;
  name: string;
  allocatedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  spentPercent: number;
  isOverbudget: boolean;
}

export interface BudgetSummary {
  totalAllocated: number;
  totalSpent: number;
  totalRemaining: number;
  spentPercent: number;
  isOverbudget: boolean;
  categories: BudgetCategoryBreakdown[];
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
  hasDate: boolean;
}

function toNonNegativeInt(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.round(value));
}

function formatScaledDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return rounded.toFixed(1).replace(".", ",");
}

function parseMonthIndex(dateIso: string): number | null {
  const match = YEAR_MONTH_REGEX.exec(dateIso.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return year * 12 + (month - 1);
}

function computeSpentPercent(spentAmount: number, allocatedAmount: number): number {
  if (allocatedAmount <= 0) {
    return spentAmount > 0 ? 100 : 0;
  }
  return Math.round((spentAmount * 100) / allocatedAmount);
}

export function formatIDR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "Rp 0";
  }
  const rounded = Math.round(amount);
  const isNegative = rounded < 0;
  const formattedDigits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNegative ? `-Rp ${formattedDigits}` : `Rp ${formattedDigits}`;
}

export function formatCompactIDR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "Rp 0";
  }
  const rounded = Math.round(amount);
  const prefix = rounded < 0 ? "-Rp " : "Rp ";
  const abs = Math.abs(rounded);

  if (abs >= 1_000_000_000) {
    return `${prefix}${formatScaledDecimal(abs / 1_000_000_000)} M`;
  }

  if (abs >= 1_000_000) {
    const inMillions = Math.round((abs / 1_000_000) * 10) / 10;
    if (inMillions >= 1_000) {
      return `${prefix}${formatScaledDecimal(inMillions / 1_000)} M`;
    }
    return `${prefix}${formatScaledDecimal(inMillions)} jt`;
  }

  if (abs >= 1_000) {
    const inThousands = Math.round((abs / 1_000) * 10) / 10;
    if (inThousands >= 1_000) {
      return `${prefix}${formatScaledDecimal(inThousands / 1_000)} jt`;
    }
    return `${prefix}${formatScaledDecimal(inThousands)} rb`;
  }

  return `${prefix}${abs}`;
}

export function calculateSavingsSummary(
  goalAmount: number,
  entries: ReadonlyArray<SavingsEntryInput>,
): SavingsSummary {
  const safeGoal = toNonNegativeInt(goalAmount);
  let totalSaved = 0;
  let minMonth: number | null = null;
  let maxMonth: number | null = null;

  for (const entry of entries) {
    const safeAmount = toNonNegativeInt(entry.amount);
    totalSaved += safeAmount;

    const monthIndex = parseMonthIndex(entry.entryDate);
    if (monthIndex !== null) {
      if (minMonth === null || monthIndex < minMonth) {
        minMonth = monthIndex;
      }
      if (maxMonth === null || monthIndex > maxMonth) {
        maxMonth = monthIndex;
      }
    }
  }

  const remainingAmount = Math.max(0, safeGoal - totalSaved);
  const isGoalReached = safeGoal > 0 && totalSaved >= safeGoal;
  const progressPercent =
    safeGoal <= 0 ? 0 : Math.min(100, Math.floor((totalSaved * 100) / safeGoal));

  let monthlyAverage = 0;
  if (totalSaved > 0) {
    const monthsCovered =
      minMonth !== null && maxMonth !== null ? maxMonth - minMonth + 1 : 1;
    monthlyAverage = Math.round(totalSaved / monthsCovered);
  }

  let estimatedMonthsRemaining: number | null;
  if (safeGoal <= 0) {
    estimatedMonthsRemaining = null;
  } else if (isGoalReached) {
    estimatedMonthsRemaining = 0;
  } else if (monthlyAverage <= 0) {
    estimatedMonthsRemaining = null;
  } else {
    estimatedMonthsRemaining = Math.ceil(remainingAmount / monthlyAverage);
  }

  return {
    totalSaved,
    goalAmount: safeGoal,
    progressPercent,
    remainingAmount,
    monthlyAverage,
    estimatedMonthsRemaining,
    isGoalReached,
  };
}

export function detectCrossedMilestone(
  prevPercent: number,
  nextPercent: number,
): MilestoneThreshold | null {
  if (!Number.isFinite(prevPercent) || !Number.isFinite(nextPercent)) {
    return null;
  }
  if (nextPercent <= prevPercent) {
    return null;
  }
  for (const threshold of DESCENDING_MILESTONES) {
    if (prevPercent < threshold && nextPercent >= threshold) {
      return threshold;
    }
  }
  return null;
}

export function calculateBudgetSummary(
  categories: ReadonlyArray<BudgetCategoryInput>,
  expenses: ReadonlyArray<BudgetExpenseInput>,
): BudgetSummary {
  const spentByCategory = new Map<string, number>();
  let totalSpent = 0;

  for (const expense of expenses) {
    const safeAmount = toNonNegativeInt(expense.amount);
    totalSpent += safeAmount;
    const prev = spentByCategory.get(expense.categoryId) ?? 0;
    spentByCategory.set(expense.categoryId, prev + safeAmount);
  }

  let totalAllocated = 0;
  const breakdown: BudgetCategoryBreakdown[] = categories.map((category) => {
    const allocatedAmount = toNonNegativeInt(category.allocatedAmount);
    const spentAmount = spentByCategory.get(category.id) ?? 0;
    totalAllocated += allocatedAmount;

    return {
      id: category.id,
      name: category.name,
      allocatedAmount,
      spentAmount,
      remainingAmount: allocatedAmount - spentAmount,
      spentPercent: computeSpentPercent(spentAmount, allocatedAmount),
      isOverbudget: spentAmount > allocatedAmount,
    };
  });

  return {
    totalAllocated,
    totalSpent,
    totalRemaining: totalAllocated - totalSpent,
    spentPercent: computeSpentPercent(totalSpent, totalAllocated),
    isOverbudget: totalSpent > totalAllocated,
    categories: breakdown,
  };
}

export function getCountdownParts(
  targetDateIso: string | null,
  now: Date = new Date(),
): CountdownParts {
  if (!targetDateIso || targetDateIso.trim().length === 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false, hasDate: false };
  }

  const targetMs = Date.parse(targetDateIso.trim());
  const nowMs = now.getTime();
  if (Number.isNaN(targetMs) || Number.isNaN(nowMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false, hasDate: false };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true, hasDate: true };
  }

  const totalSeconds = Math.floor(diffMs / 1_000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    isPast: false,
    hasDate: true,
  };
}
