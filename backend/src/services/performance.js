import { createHash } from 'node:crypto';
import { createAnalyticsCache } from './analyticsCache.js';
import { Notification } from '../models/Collaboration.js';
import { Workspace } from '../models/Workspace.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { activityLabels } from '../utils/collaboration.js';
import nodemailer from 'nodemailer';
const report=(label,e)=>console.warn(`${label}:`,e.code||e.name);
export async function createPerformance(config, {createMailer = settings => nodemailer.createTransport(settings)} = {}) {
  if(!config.redisUrl) return null;
  const {default:Redis}=await import('ioredis');
  const prefix=`taskflow-${createHash('sha256').update(config.mongoUri).digest('hex').slice(0,20)}`;
  const redis=new Redis(config.redisUrl,{lazyConnect:true,enableOfflineQueue:false,maxRetriesPerRequest:1,connectTimeout:2000,commandTimeout:1000,retryStrategy:n=>Math.min(n*250,2000)});
  redis.on('error',()=>{});
  try { await redis.connect(); await redis.ping(); } catch(e) {report('Redis unavailable; using MongoDB and direct email',e);redis.disconnect();return null;}
  const cache=createAnalyticsCache(redis,prefix,config.analyticsTtl);
  let queue, worker, producer, workerConnection, mail;
  if(config.smtp) {
    try {
      const {Queue,Worker}=await import('bullmq');
      const name=`${prefix}-notification-email`;
      producer=new Redis(config.redisUrl,{maxRetriesPerRequest:1,enableOfflineQueue:false,connectTimeout:2000,commandTimeout:2000});
      producer.on('error',()=>{});
      workerConnection=new Redis(config.redisUrl,{maxRetriesPerRequest:null,connectTimeout:2000});workerConnection.on('error',()=>{});
      mail=createMailer({...config.smtp,...(!config.smtp.secure?{requireTLS:true}:{}),connectionTimeout:10000,socketTimeout:20000,disableFileAccess:true,disableUrlAccess:true});
      queue=new Queue(name,{connection:producer,defaultJobOptions:{attempts:3,backoff:{type:'exponential',delay:2000},removeOnComplete:{age:86400,count:1000},removeOnFail:{age:604800,count:1000}}});
      queue.on('error',e=>report('Notification queue error',e));
      worker=new Worker(name,async job=>{
        const n=await Notification.findById(job.data.notificationId).lean();if(!n)return;
        const [w,p,t,u]=await Promise.all([
          Workspace.exists({_id:n.workspace,archivedAt:null,'members.user':n.recipient}),Project.exists({_id:n.project,workspace:n.workspace,archivedAt:null}),Task.exists({_id:n.task,workspace:n.workspace,project:n.project,archivedAt:null}),User.findById(n.recipient).select('email').lean()]);
        if(!w||!p||!t||!u)return;
        await mail.sendMail({from:config.mailFrom,to:u.email,subject:'TaskFlow activity',text:`${activityLabels[n.kind]||'Task updated'}. Sign in to TaskFlow to see your notifications: ${config.origin}/app/notifications`});
      },{connection:workerConnection,concurrency:2});
      worker.on('error',e=>report('Notification worker error',e));worker.on('failed',(job,e)=>report('Notification email job failed',e));
    } catch(e) {report('Queue setup failed; using direct email',e);await Promise.allSettled([worker?.close(true),queue?.close()]);producer?.disconnect();workerConnection?.disconnect();mail?.close();queue=undefined;worker=undefined;}
  }
  console.log(`Redis analytics cache enabled; email queue ${queue?'enabled':'disabled (SMTP not configured or queue unavailable)'}`);
  return {cache,enqueueEmail:queue?async notifications=>{for(const n of notifications)await queue.add('notification-email',{notificationId:String(n._id)},{jobId:String(n._id)});}:null,
    async close(){try{await worker?.close();await queue?.close();}finally{producer?.disconnect();workerConnection?.disconnect();redis.disconnect();mail?.close();}}};
}
