import nodemailer from 'nodemailer';
import {Activity,Notification} from '../models/Collaboration.js';
import {Workspace} from '../models/Workspace.js';
import {User} from '../models/User.js';
import {recipients,activityLabels} from '../utils/collaboration.js';
export function createCollaboration(config,hub,performance){
  const mail=config.smtp?nodemailer.createTransport({...config.smtp,...(!config.smtp.secure?{requireTLS:true}:{}),connectionTimeout:10000,socketTimeout:20000,disableFileAccess:true,disableUrlAccess:true}):null;
  async function record(req,task,kind,targets=[]){
    const scope={workspace:task.workspace,project:task.project,task:task._id,actor:req.user._id,kind};
    try{
      await Activity.create(scope);
      const w=await Workspace.findOne({_id:task.workspace,archivedAt:null}).select('members');
      const ids=recipients(req.user._id,targets).filter(id=>w?.members.some(m=>String(m.user)===id));
      if(ids.length){
        const notifications=await Notification.insertMany(ids.map(recipient=>({...scope,recipient})));
        if(performance?.enqueueEmail) setImmediate(()=>{void performance.enqueueEmail(notifications).catch(e=>console.error('Email enqueue failed:',e.code||e.name));});
        else if(mail) setImmediate(async()=>{try{const users=await User.find({_id:{$in:ids}}).select('email');for(const u of users){await mail.sendMail({from:config.mailFrom,to:u.email,subject:'TaskFlow activity',text:`${activityLabels[kind]||'Task updated'}. Sign in to TaskFlow to see your notifications: ${config.origin}/app/notifications`});}}catch(e){console.error('Notification email failed:',e.code||e.name);}});
      }
    }catch(e){console.error('Collaboration record failed:',e.code||e.name);}
  }
  return {record,hub};
}
