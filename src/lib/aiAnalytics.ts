/**
 * aiAnalytics.ts
 * Reads real data from Dexie (IndexedDB) and returns structured summaries
 * for use by the AI insights and chatbot features.
 */

import { db } from './db';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DailyStats {
  date: string;
  borrowedToday: number;
  returnedToday: number;
  activeLoans: number;
  overdueLoans: number;
}

export interface MonthlyStats {
  month: string;
  totalBorrows: number;
  totalReturns: number;
  averagePerDay: number;
}

export interface TopBorrowedItem {
  itemId: string;
  name: string;
  category: string;
  borrowCount: number;
}

export interface OverdueSummary {
  totalOverdue: number;
  averageOverdueDays: number;
  mostOverdueItem: string | null;
}

export interface CategoryBreakdown {
  category: string;
  borrowCount: number;
  percentage: number;
}

export interface DashboardSnapshot {
  generatedAt: string;
  daily: DailyStats;
  monthly: MonthlyStats;
  overdue: OverdueSummary;
  topItems: TopBorrowedItem[];
  categoryBreakdown: CategoryBreakdown[];
  totalEquipment: number;
  availableEquipment: number;
  borrowedEquipment: number;
  totalStudents: number;
  blacklistedStudents: number;
}

// ─── Individual stat functions ─────────────────────────────────────────────────

export async function getDailyBorrowingStats(): Promise<DailyStats> {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const allLoans = await db.loans.toArray();

  const borrowedToday = allLoans.filter(
    (l) => new Date(l.borrowed_at) >= todayStart
  ).length;

  const returnedToday = allLoans.filter(
    (l) => l.returned_at !== null && new Date(l.returned_at) >= todayStart
  ).length;

  const activeLoans = allLoans.filter((l) => l.returned_at === null).length;

  const overdueLoans = allLoans.filter(
    (l) => l.returned_at === null && new Date(l.due_at) < now
  ).length;

  return {
    date: todayStart.toISOString().split('T')[0],
    borrowedToday,
    returnedToday,
    activeLoans,
    overdueLoans,
  };
}

export async function getMonthlyBorrowingStats(): Promise<MonthlyStats> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const allLoans = await db.loans.toArray();

  const monthLoans = allLoans.filter(
    (l) => new Date(l.borrowed_at) >= monthStart
  );

  const monthReturns = allLoans.filter(
    (l) => l.returned_at !== null && new Date(l.returned_at) >= monthStart
  );

  // Days elapsed in the current month (minimum 1 to avoid divide-by-zero)
  const daysElapsed = Math.max(1, now.getDate());

  return {
    month: now.toLocaleString('default', { month: 'long', year: 'numeric' }),
    totalBorrows: monthLoans.length,
    totalReturns: monthReturns.length,
    averagePerDay:
      Math.round((monthLoans.length / daysElapsed) * 10) / 10,
  };
}

export async function getTopBorrowedItems(limit = 5): Promise<TopBorrowedItem[]> {
  const allLoans = await db.loans.toArray();

  // Count borrows per equipment ID
  const countMap: Record<string, number> = {};
  allLoans.forEach((loan) => {
    countMap[loan.equipment_id] = (countMap[loan.equipment_id] || 0) + 1;
  });

  // Sort by count descending and take top N
  const sorted = Object.entries(countMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  const result: TopBorrowedItem[] = [];
  for (const [equipmentId, count] of sorted) {
    const equipment = await db.equipment.get(equipmentId);
    if (equipment) {
      result.push({
        itemId: equipment.item_id,
        name: equipment.name,
        category: equipment.category,
        borrowCount: count,
      });
    }
  }

  return result;
}

export async function getOverdueSummary(): Promise<OverdueSummary> {
  const now = new Date();
  const allLoans = await db.loans.toArray();

  const overdueLoans = allLoans.filter(
    (l) => l.returned_at === null && new Date(l.due_at) < now
  );

  if (overdueLoans.length === 0) {
    return { totalOverdue: 0, averageOverdueDays: 0, mostOverdueItem: null };
  }

  const overdueDays = overdueLoans.map((l) => {
    const diffMs = now.getTime() - new Date(l.due_at).getTime();
    return diffMs / (1000 * 60 * 60 * 24);
  });

  const avgDays =
    Math.round(
      (overdueDays.reduce((a, b) => a + b, 0) / overdueDays.length) * 10
    ) / 10;

  // Most overdue = earliest due_at
  const mostOverdueLoan = overdueLoans.reduce((prev, curr) =>
    new Date(prev.due_at) < new Date(curr.due_at) ? prev : curr
  );

  const mostOverdueEquipment = await db.equipment.get(
    mostOverdueLoan.equipment_id
  );

  return {
    totalOverdue: overdueLoans.length,
    averageOverdueDays: avgDays,
    mostOverdueItem: mostOverdueEquipment?.name || null,
  };
}

export async function getCategoryBreakdown(): Promise<CategoryBreakdown[]> {
  const allLoans = await db.loans.toArray();

  if (allLoans.length === 0) return [];

  // Load only the unique equipment items referenced in loans
  const equipmentIds = [...new Set(allLoans.map((l) => l.equipment_id))];
  const equipmentList = await Promise.all(
    equipmentIds.map((id) => db.equipment.get(id))
  );
  const equipmentMap = new Map(
    equipmentList.filter(Boolean).map((e) => [e!.id, e!])
  );

  const categoryCounts: Record<string, number> = {};
  let total = 0;

  allLoans.forEach((loan) => {
    const eq = equipmentMap.get(loan.equipment_id);
    if (eq?.category) {
      categoryCounts[eq.category] = (categoryCounts[eq.category] || 0) + 1;
      total++;
    }
  });

  return Object.entries(categoryCounts)
    .map(([category, count]) => ({
      category,
      borrowCount: count,
      percentage: Math.round((count / total) * 1000) / 10,
    }))
    .sort((a, b) => b.borrowCount - a.borrowCount);
}

// ─── Full snapshot (used by chatbot) ─────────────────────────────────────────

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const [
    daily,
    monthly,
    overdue,
    topItems,
    categoryBreakdown,
    allEquipment,
    allStudents,
  ] = await Promise.all([
    getDailyBorrowingStats(),
    getMonthlyBorrowingStats(),
    getOverdueSummary(),
    getTopBorrowedItems(5),
    getCategoryBreakdown(),
    db.equipment.toArray(),
    db.students.toArray(),
  ]);

  const now = new Date();
  const availableEquipment = allEquipment.filter(
    (e) => e.status === 'available'
  ).length;
  const borrowedEquipment = allEquipment.filter(
    (e) => e.status === 'borrowed'
  ).length;
  const blacklistedStudents = allStudents.filter(
    (s) =>
      s.is_blacklisted &&
      (!s.blacklist_end_date || new Date(s.blacklist_end_date) > now)
  ).length;

  return {
    generatedAt: new Date().toISOString(),
    daily,
    monthly,
    overdue,
    topItems,
    categoryBreakdown,
    totalEquipment: allEquipment.length,
    availableEquipment,
    borrowedEquipment,
    totalStudents: allStudents.length,
    blacklistedStudents,
  };
}
