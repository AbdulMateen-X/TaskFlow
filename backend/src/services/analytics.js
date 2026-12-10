import { Task } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { summarize, utcDay } from '../utils/analytics.js';
const counter = condition => ({ $sum: { $cond: [condition,1,0] } });
export async function calculateAnalytics(workspace, project, today = utcDay()) {
  const memberIds = workspace.members.map(m=>m.user);
  const scope = {workspace:workspace._id,archivedAt:null,...(project?{project:project._id}:{})};
  const projectScope = {workspace:workspace._id,archivedAt:null,...(project?{_id:project._id}:{})};
  const open = {$ne:['$status','done']};
  const hasDue = {$eq:[{$type:'$dueDate'},'string']};
  const overdue = {$and:[open,hasDue,{$lt:['$dueDate',today]}]};
  const dueToday = {$and:[open,hasDue,{$eq:['$dueDate',today]}]};
  const current = {$in:['$assignee',memberIds]};
  const pipeline = [{$match:scope},
    {$lookup:{from:Project.collection.name,localField:'project',foreignField:'_id',as:'parent'}},
    {$unwind:'$parent'},{$match:{'parent.archivedAt':null,'parent.workspace':workspace._id}},
    {$project:{status:1,priority:1,dueDate:1,assignee:1}},
    {$facet:{summary:[{$group:{_id:'$status',count:{$sum:1},overdue:counter(overdue),dueToday:counter(dueToday),unassigned:counter({$not:[current]})}}],
      priorities:[{$group:{_id:'$priority',count:{$sum:1}}}],
      workload:[{$group:{_id:{$cond:[current,'$assignee',null]},open:counter(open),done:counter({$eq:['$status','done']}),overdue:counter(overdue)}}]}}];
  const [[result],projectCounts] = await Promise.all([Task.aggregate(pipeline).option({maxTimeMS:8000}),Project.aggregate([{$match:projectScope},{$group:{_id:'$status',count:{$sum:1}}}]).option({maxTimeMS:8000})]);
  const counts = Object.fromEntries(['planned','active','completed'].map(s=>[s,projectCounts.find(p=>p._id===s)?.count||0]));
  return { ...summarize(result?.summary||[],result?.workload||[],result?.priorities||[]), projects:counts, asOfDate:today, calculatedAt:new Date().toISOString() };
}
