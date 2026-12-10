import { LocalExpense } from './db';

export function exportExpensesToCSV(
  expenses: LocalExpense[],
  roomName: string,
  totalContribution: number
) {
  const totalSpent = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const balance = totalContribution - totalSpent;

  const headers = ['Transaction ID', 'Date', 'Title', 'Category', 'Amount', 'Added By', 'Description'];
  const rows = expenses.map((e) => [
    e.id,
    e.expense_date,
    `"${e.title.replace(/"/g, '""')}"`,
    `"${e.category_name}"`,
    Number(e.amount).toFixed(2),
    `"${e.added_by_name || e.added_by}"`,
    `"${(e.description || '').replace(/"/g, '""')}"`
  ]);

  const summaryRows = [
    [],
    ['SUMMARY REPORT', roomName],
    ['Total Contributions', totalContribution.toFixed(2)],
    ['Grand Total Spent', totalSpent.toFixed(2)],
    ['Remaining Balance', balance.toFixed(2)]
  ];

  const csvContent =
    '\uFEFF' +
    [headers.join(','), ...rows.map((r) => r.join(',')), ...summaryRows.map((r) => r.join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${roomName.replace(/\s+/g, '_')}_Expenses_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
