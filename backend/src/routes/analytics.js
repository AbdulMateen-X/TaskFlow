import { rateLimit } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { id } from '../middleware/workspace.js';
import { AppError } from '../utils/errors.js';
import { canManage } from '../utils/permissions.js';
import { utcDay } from '../utils/analytics.js';
import { calculateAnalytics } from '../services/analytics.js';
export const analyticsLimit = rateLimit({windowMs:60000,limit:60,keyGenerator:req=>String(req.user._id),standardHeaders:'draft-7',legacyHeaders:false,message:{error:{message:'Too many analytics requests. Try again shortly.'}}});
export async function analyticsHandler(req,res) {
  const w=req.workspace;
  const p=req.params.projectId ? await Project.findOne({_id:id(req.params.projectId),workspace:w._id,archivedAt:null}).select('_id') : null;
  if(req.params.projectId&&!p) throw new AppError(404,'Project not found');
  const day=utcDay(),members=createHash('sha256').update(w.members.map(m=>String(m.user)).sort().join(',')).digest('hex').slice(0,24);
  const compute=()=>calculateAnalytics(w,p,day), cache=req.app.locals.performance?.cache;
  const result=cache?await cache.read({wid:String(w._id),scope:p?String(p._id):'all',day,members},compute):{data:await compute(),cache:'disabled'};
  const {workload,...summary}=result.data;
  // Resolve member names only after authorization. Individual workload is manager-only.
  let team;
  if(canManage(req.workspaceRole)) {
    const users=await User.find({_id:{$in:w.members.map(m=>m.user)}}).select('name').lean();
    const names=new Map(users.map(u=>[String(u._id),u.name]));
    const metrics=new Map(workload.map(row=>[row.userId,row]));
    team=w.members.map(m=>({userId:String(m.user),name:names.get(String(m.user))||'Unknown user',open:0,done:0,overdue:0,...metrics.get(String(m.user))}));
    if(metrics.has(null)) team.push({name:'No current assignee',...metrics.get(null)});
  }
  res.set('X-TaskFlow-Cache',result.cache).json({...summary,...(team?{team}:{}),cache:result.cache});
}
