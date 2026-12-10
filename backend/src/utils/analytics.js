export const utcDay = (date = new Date()) => date.toISOString().slice(0,10);
export function summarize(rows, workload, priorities) {
  const totals = { total: 0, todo: 0, in_progress: 0, done: 0, overdue: 0, dueToday: 0, unassigned: 0 };
  for (const row of rows) {
    if (!['todo','in_progress','done'].includes(row._id)) continue;
    totals[row._id] += row.count; totals.total += row.count;
    totals.overdue += row.overdue; totals.dueToday += row.dueToday; totals.unassigned += row.unassigned;
  }
  return { ...totals, completionRate: totals.total ? Math.round(100 * totals.done / totals.total) : 0,
    priorities: Object.fromEntries(['low','medium','high','urgent'].map(p => [p, priorities.find(r=>r._id===p)?.count || 0])),
    workload: workload.map(r=>({userId:r._id == null ? null : String(r._id),open:r.open,done:r.done,overdue:r.overdue})) };
}
export function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted[Math.max(0, Math.ceil(p*sorted.length)-1)];
}
