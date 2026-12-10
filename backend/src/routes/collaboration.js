import {Router} from 'express';
import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {Comment,Activity,Notification,Attachment} from '../models/Collaboration.js';
import {Task} from '../models/Task.js';
import {Project} from '../models/Project.js';
import {Workspace} from '../models/Workspace.js';
import {requireAuth} from '../middleware/auth.js';
import {id} from '../middleware/workspace.js';
import {validate} from '../middleware/validate.js';
import {AppError} from '../utils/errors.js';
import {canManage} from '../utils/permissions.js';
import {decodeAttachment,safeFilename,activityLabels} from '../utils/collaboration.js';
const commentSchema=z.object({body:z.string().trim().min(1).max(2000)}).strict();
const uploadSchema=z.object({name:z.string().refine(safeFilename),data:z.string().max(1398104)}).strict();
const dto=(x)=>({id:String(x._id),actor:String(x.actor),createdAt:x.createdAt,...(x.body!==undefined?{body:x.body}:{}),...(x.kind?{kind:x.kind,label:activityLabels[x.kind]||x.kind}:{}),...(x.name?{name:x.name,size:x.size}:{})});
const scope=req=>({workspace:req.workspace._id,project:req.project._id,task:req.task._id});
const record=(req,kind,targets=[])=>req.app.locals.collab.record(req,req.task,kind,targets);
const canRemove=(req,x)=>canManage(req.workspaceRole)||String(x.actor)===String(req.user._id);
export function collaborationRouter(){
 const r=Router({mergeParams:true});
 r.use(async(req,res,next)=>{req.task=await Task.findOne({_id:id(req.params.taskId),workspace:req.workspace._id,project:req.project._id,archivedAt:null});if(!req.task)throw new AppError(404,'Task not found');req.collabKind='collaboration';next();});
 r.get('/',async(req,res)=>{const f=scope(req);const [comments,activity,attachments]=await Promise.all([Comment.find(f).sort({createdAt:-1,_id:-1}).limit(101),Activity.find(f).sort({createdAt:-1,_id:-1}).limit(101),Attachment.find(f).sort({createdAt:-1}).limit(21)]);res.json({comments:comments.slice(0,100).map(dto),activity:activity.slice(0,100).map(dto),attachments:attachments.slice(0,20).map(dto),olderComments:comments.length>100,olderActivity:activity.length>100});});
 r.post('/comments',validate(commentSchema),async(req,res)=>{const c=await Comment.create({...scope(req),actor:req.user._id,body:req.input.body});await record(req,'comment',[req.task.assignee,req.task.createdBy]);res.status(201).json({comment:dto(c)});});
 r.delete('/comments/:itemId',async(req,res)=>{const f={...scope(req),_id:id(req.params.itemId)},c=await Comment.findOne(f);if(!c)throw new AppError(404,'Comment not found');if(!canRemove(req,c))throw new AppError(403,'Only the author or a manager can remove this comment');await Comment.deleteOne(f);await record(req,'comment_removed');res.status(204).end();});
 r.post('/attachments',validate(uploadSchema),async(req,res)=>{const data=decodeAttachment(req.input.data);if(!data)throw new AppError(400,'Attachment must be valid base64 and between 1 byte and 1 MiB');if(await Attachment.countDocuments(scope(req))>=20)throw new AppError(409,'Maximum 20 attachments per task');const a=await Attachment.create({...scope(req),actor:req.user._id,name:req.input.name,size:data.length,data});await record(req,'attachment',[req.task.assignee,req.task.createdBy]);res.status(201).json({attachment:dto(a)});});
 r.get('/attachments/:itemId',async(req,res)=>{const a=await Attachment.findOne({...scope(req),_id:id(req.params.itemId)}).select('+data');if(!a)throw new AppError(404,'Attachment not found');res.attachment(a.name);res.type('application/octet-stream');res.set('X-Content-Type-Options','nosniff');res.send(a.data);});
 r.delete('/attachments/:itemId',async(req,res)=>{const f={...scope(req),_id:id(req.params.itemId)},a=await Attachment.findOne(f);if(!a)throw new AppError(404,'Attachment not found');if(!canRemove(req,a))throw new AppError(403,'Only the uploader or a manager can remove this attachment');await Attachment.deleteOne(f);await record(req,'attachment_removed');res.status(204).end();});
 return r;
}
function visibleNotifications(user){return [{$match:{recipient:user}},{$lookup:{from:Workspace.collection.name,localField:'workspace',foreignField:'_id',as:'w'}},{$unwind:'$w'},{$match:{'w.archivedAt':null,'w.members.user':user}},{$lookup:{from:Project.collection.name,localField:'project',foreignField:'_id',as:'p'}},{$unwind:'$p'},{$match:{'p.archivedAt':null,$expr:{$eq:['$p.workspace','$workspace']}}},{$lookup:{from:Task.collection.name,localField:'task',foreignField:'_id',as:'t'}},{$unwind:'$t'},{$match:{'t.archivedAt':null,$expr:{$and:[{$eq:['$t.workspace','$workspace']},{$eq:['$t.project','$project']}]}}}];}
export function notificationRouter(config){const r=Router();r.use(requireAuth(config),(req,res,next)=>{res.set('Cache-Control','no-store');next();});
 const mutations=rateLimit({windowMs:60000,limit:60,standardHeaders:'draft-7',legacyHeaders:false});r.use((req,res,next)=>req.method==='GET'?next():mutations(req,res,next));
 r.get('/',async(req,res)=>{const [data]=await Notification.aggregate([...visibleNotifications(req.user._id),{$facet:{items:[{$sort:{createdAt:-1,_id:-1}},{$limit:100},{$project:{kind:1,actor:1,workspace:1,project:1,task:1,createdAt:1,readAt:1,taskTitle:'$t.title',projectName:'$p.name'}}],unread:[{$match:{readAt:null}},{$count:'n'}]}}]);res.json({notifications:data.items.map(n=>({...dto(n),workspaceId:String(n.workspace),projectId:String(n.project),taskId:String(n.task),taskTitle:n.taskTitle,projectName:n.projectName,readAt:n.readAt})),unread:data.unread[0]?.n||0});});
 r.patch('/:notificationId/read',async(req,res)=>{const n=await Notification.findOneAndUpdate({_id:id(req.params.notificationId),recipient:req.user._id,readAt:null},{$set:{readAt:new Date()}});if(!n&&!await Notification.exists({_id:req.params.notificationId,recipient:req.user._id}))throw new AppError(404,'Notification not found');res.status(204).end();});
 r.post('/read-all',async(req,res)=>{await Notification.updateMany({recipient:req.user._id,readAt:null},{$set:{readAt:new Date()}});res.status(204).end();});return r;}
