import { describe, expect, it } from "vitest";
import {
  MILESTONE_THRESHOLDS,
  calculateBudgetSummary,
  calculateSavingsSummary,
  detectCrossedMilestone,
  formatCompactIDR,
  formatIDR,
  getCountdownParts,
} from "./finance";

describe("formatIDR", () => {
  it("formats positive IDR integers with dot thousand separators", () => {
    expect(formatIDR(0)).toBe("Rp 0");
    expect(formatIDR(500)).toBe("Rp 500");
    expect(formatIDR(15_000)).toBe("Rp 15.000");
    expect(formatIDR(102_000_000)).toBe("Rp 102.000.000");
    expect(formatIDR(1_250_500_000)).toBe("Rp 1.250.500.000");
  });

  it("formats negative amounts with a leading minus sign", () => {
    expect(formatIDR(-2_500_000)).toBe("-Rp 2.500.000");
  });

  it("guards against non-finite values and normalizes decimals to integers", () => {
    expect(formatIDR(Number.NaN)).toBe("Rp 0");
    expect(formatIDR(Number.POSITIVE_INFINITY)).toBe("Rp 0");
    expect(formatIDR(12_345.6)).toBe("Rp 12.346");
  });
});

describe("formatCompactIDR", () => {
  it("formats jutaan, ratusan ribu, and miliaran concisely in Indonesian", () => {
    expect(formatCompactIDR(102_000_000)).toBe("Rp 102 jt");
    expect(formatCompactIDR(73_500_000)).toBe("Rp 73,5 jt");
    expect(formatCompactIDR(850_000)).toBe("Rp 850 rb");
    expect(formatCompactIDR(12_500)).toBe("Rp 12,5 rb");
    expect(formatCompactIDR(1_000_000_000)).toBe("Rp 1 M");
    expect(formatCompactIDR(1_500_000_000)).toBe("Rp 1,5 M");
    expect(formatCompactIDR(500)).toBe("Rp 500");
    expect(formatCompactIDR(0)).toBe("Rp 0");
  });

  it("promotes boundary values when rounding reaches the next unit", () => {
    expect(formatCompactIDR(999_990)).toBe("Rp 1 jt");
    expect(formatCompactIDR(999_990_000)).toBe("Rp 1 M");
  });

  it("handles negative and non-finite inputs", () => {
    expect(formatCompactIDR(-73_500_000)).toBe("-Rp 73,5 jt");
    expect(formatCompactIDR(Number.NaN)).toBe("Rp 0");
  });
});

describe("calculateSavingsSummary", () => {
  it("computes total saved, progress percent, monthly average, and remaining months", () => {
    const summary = calculateSavingsSummary(150_000_000, [
      { amount: 15_000_000, entryDate: "2026-01-05" },
      { amount: 10_000_000, entryDate: "2026-01-25" },
      { amount: 25_000_000, entryDate: "2026-02-10" },
      { amount: 25_000_000, entryDate: "2026-03-10" },
    ]);

    expect(summary).toMatchObject({
      totalSaved: 75_000_000,
      goalAmount: 150_000_000,
      progressPercent: 50,
      remainingAmount: 75_000_000,
      surplusAmount: 0,
      monthlyAverage: 25_000_000,
      estimatedMonthsRemaining: 3,
      paceStatus: "on_track",
      isGoalReached: false,
    });
  });

  it("accounts for calendar month span across year boundaries including skipped months", () => {
    const summary = calculateSavingsSummary(100_000_000, [
      { amount: 10_000_000, entryDate: "2025-11-15" },
      { amount: 10_000_000, entryDate: "2026-02-15" },
    ]);

    // Nov 2025, Dec 2025, Jan 2026, Feb 2026 => 4 months covered
    expect(summary.totalSaved).toBe(20_000_000);
    expect(summary.monthlyAverage).toBe(5_000_000);
    expect(summary.estimatedMonthsRemaining).toBe(16);
  });

  it("does not prematurely report 100% when almost at goal", () => {
    const summary = calculateSavingsSummary(100_000_000, [
      { amount: 99_600_000, entryDate: "2026-05-01" },
    ]);

    expect(summary.progressPercent).toBe(99);
    expect(summary.remainingAmount).toBe(400_000);
    expect(summary.isGoalReached).toBe(false);
    expect(summary.estimatedMonthsRemaining).toBe(1);
  });

  it("clamps progress at 100% and sets remaining to 0 when goal is reached or exceeded", () => {
    const summary = calculateSavingsSummary(100_000_000, [
      { amount: 60_000_000, entryDate: "2026-01-01" },
      { amount: 60_000_000, entryDate: "2026-02-01" },
    ]);

    expect(summary.progressPercent).toBe(100);
    expect(summary.remainingAmount).toBe(0);
    expect(summary.isGoalReached).toBe(true);
    expect(summary.estimatedMonthsRemaining).toBe(0);
  });

  it("handles empty entries and zero goal safely", () => {
    expect(calculateSavingsSummary(100_000_000, [])).toMatchObject({
      totalSaved: 0,
      goalAmount: 100_000_000,
      progressPercent: 0,
      remainingAmount: 100_000_000,
      surplusAmount: 0,
      monthlyAverage: 0,
      estimatedMonthsRemaining: null,
      paceStatus: "unset",
      isGoalReached: false,
    });

    expect(calculateSavingsSummary(0, [])).toMatchObject({
      totalSaved: 0,
      goalAmount: 0,
      progressPercent: 0,
      remainingAmount: 0,
      surplusAmount: 0,
      monthlyAverage: 0,
      estimatedMonthsRemaining: null,
      paceStatus: "unset",
      isGoalReached: false,
    });
  });

  it("computes source breakdown, surplus, recommended monthly pace, and accelerate status", () => {
    const summary = calculateSavingsSummary(
      120_000_000,
      [
        { amount: 10_000_000, entryDate: "2026-10-01", source: "partner_a" },
        { amount: 10_000_000, entryDate: "2026-11-01", source: "partner_b" },
      ],
      { targetDate: "2027-10-01", now: new Date("2026-12-06T00:00:00Z") },
    );

    expect(summary.sourceBreakdown).toEqual({
      partner_a: 10_000_000,
      partner_b: 10_000_000,
      joint: 0,
      other: 0,
    });
    expect(summary.monthsUntilTarget).toBe(10);
    expect(summary.recommendedMonthlyAmount).toBe(10_000_000);
    expect(summary.paceStatus).toBe("on_track");

    const surplus = calculateSavingsSummary(100_000_000, [
      { amount: 115_000_000, entryDate: "2026-12-01", source: "joint" },
    ]);
    expect(surplus.surplusAmount).toBe(15_000_000);
    expect(surplus.paceStatus).toBe("achieved");
  });
});

describe("detectCrossedMilestone", () => {
  it("exposes the four celebration thresholds", () => {
    expect(MILESTONE_THRESHOLDS).toEqual([25, 50, 75, 100]);
  });

  it("triggers when crossing 25, 50, 75, or 100", () => {
    expect(detectCrossedMilestone(20, 25)).toBe(25);
    expect(detectCrossedMilestone(48, 51)).toBe(50);
    expect(detectCrossedMilestone(74, 75)).toBe(75);
    expect(detectCrossedMilestone(99, 100)).toBe(100);
  });

  it("returns the highest milestone when a single deposit jumps across multiple thresholds", () => {
    expect(detectCrossedMilestone(10, 62)).toBe(50);
    expect(detectCrossedMilestone(20, 80)).toBe(75);
    expect(detectCrossedMilestone(0, 100)).toBe(100);
  });

  it("returns null when no threshold is newly crossed or progress decreases", () => {
    expect(detectCrossedMilestone(0, 24)).toBeNull();
    expect(detectCrossedMilestone(25, 49)).toBeNull();
    expect(detectCrossedMilestone(50, 50)).toBeNull();
    expect(detectCrossedMilestone(100, 100)).toBeNull();
    expect(detectCrossedMilestone(80, 40)).toBeNull();
    expect(detectCrossedMilestone(Number.NaN, 50)).toBeNull();
  });
});

describe("calculateBudgetSummary", () => {
  it("computes overall totals and per-category breakdown without overbudget", () => {
    const summary = calculateBudgetSummary(
      [
        { id: "cat-venue", name: "Venue & Katering", allocatedAmount: 80_000_000 },
        { id: "cat-decor", name: "Dekorasi", allocatedAmount: 20_000_000 },
      ],
      [
        { categoryId: "cat-venue", amount: 30_000_000 },
        { categoryId: "cat-venue", amount: 10_000_000 },
        { categoryId: "cat-decor", amount: 5_000_000 },
      ],
    );

    expect(summary.totalAllocated).toBe(100_000_000);
    expect(summary.totalSpent).toBe(45_000_000);
    expect(summary.totalRemaining).toBe(55_000_000);
    expect(summary.spentPercent).toBe(45);
    expect(summary.isOverbudget).toBe(false);
    expect(summary.categories).toEqual([
      {
        id: "cat-venue",
        name: "Venue & Katering",
        allocatedAmount: 80_000_000,
        spentAmount: 40_000_000,
        remainingAmount: 40_000_000,
        spentPercent: 50,
        isOverbudget: false,
      },
      {
        id: "cat-decor",
        name: "Dekorasi",
        allocatedAmount: 20_000_000,
        spentAmount: 5_000_000,
        remainingAmount: 15_000_000,
        spentPercent: 25,
        isOverbudget: false,
      },
    ]);
  });

  it("flags category overbudget even when overall budget is still under limit", () => {
    const summary = calculateBudgetSummary(
      [
        { id: "cat-venue", name: "Venue", allocatedAmount: 100_000_000 },
        { id: "cat-mua", name: "MUA & Busana", allocatedAmount: 10_000_000 },
      ],
      [{ categoryId: "cat-mua", amount: 15_000_000 }],
    );

    expect(summary.isOverbudget).toBe(false);
    expect(summary.categories[1]).toEqual({
      id: "cat-mua",
      name: "MUA & Busana",
      allocatedAmount: 10_000_000,
      spentAmount: 15_000_000,
      remainingAmount: -5_000_000,
      spentPercent: 150,
      isOverbudget: true,
    });
  });

  it("handles zero-allocated category with expenses and overall overbudget", () => {
    const summary = calculateBudgetSummary(
      [{ id: "cat-misc", name: "Lain-lain", allocatedAmount: 0 }],
      [{ categoryId: "cat-misc", amount: 2_000_000 }],
    );

    expect(summary.isOverbudget).toBe(true);
    expect(summary.spentPercent).toBe(100);
    expect(summary.totalRemaining).toBe(-2_000_000);
    expect(summary.categories[0]).toMatchObject({
      spentAmount: 2_000_000,
      remainingAmount: -2_000_000,
      spentPercent: 100,
      isOverbudget: true,
    });
  });

  it("handles empty categories and empty expenses safely", () => {
    const summary = calculateBudgetSummary([], []);
    expect(summary).toEqual({
      totalAllocated: 0,
      totalSpent: 0,
      totalRemaining: 0,
      spentPercent: 0,
      isOverbudget: false,
      categories: [],
    });
  });
});

describe("getCountdownParts", () => {
  it("returns exact days, hours, minutes, and seconds for a future date", () => {
    const now = new Date("2026-12-01T00:00:00.000Z");
    const target = "2026-12-11T05:30:45.000Z";

    expect(getCountdownParts(target, now)).toEqual({
      days: 10,
      hours: 5,
      minutes: 30,
      seconds: 45,
      isPast: false,
      hasDate: true,
    });
  });

  it("supports date-only YYYY-MM-DD strings", () => {
    const now = new Date("2026-12-01T00:00:00.000Z");
    expect(getCountdownParts("2026-12-03", now)).toEqual({
      days: 2,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: false,
      hasDate: true,
    });
  });

  it("marks past and exact-now timestamps as isPast with zeroed parts", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");

    expect(getCountdownParts("2026-12-09T12:00:00.000Z", now)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: true,
      hasDate: true,
    });

    expect(getCountdownParts("2026-12-10T12:00:00.000Z", now)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: true,
      hasDate: true,
    });
  });

  it("returns hasDate false when targetDate is null or invalid", () => {
    const now = new Date("2026-12-01T00:00:00.000Z");

    expect(getCountdownParts(null, now)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: false,
      hasDate: false,
    });

    expect(getCountdownParts("not-a-date", now)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: false,
      hasDate: false,
    });
  });
});
