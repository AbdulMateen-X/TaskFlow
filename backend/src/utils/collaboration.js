export const MAX_ATTACHMENT=1024*1024;
export const activityLabels={created:'Task created',edited:'Task edited',assigned:'Task assigned',status:'Task status changed',subtask:'Subtask updated',archived:'Task archived',restored:'Task restored',comment:'Comment added',comment_removed:'Comment removed',attachment:'Attachment added',attachment_removed:'Attachment removed'};
export function decodeAttachment(value){
  if(typeof value!=='string'||value.length>Math.ceil(MAX_ATTACHMENT/3)*4||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return null;
  const data=Buffer.from(value,'base64');return data.length>0&&data.length<=MAX_ATTACHMENT&&data.toString('base64')===value?data:null;
}
export function safeFilename(value){return typeof value==='string'&&value.length>0&&value.length<=120&&!/[\x00-\x1f\x7f/\\]/.test(value)&&value!=='.'&&value!=='..';}
export function recipients(actor,ids){return [...new Set(ids.filter(Boolean).map(String))].filter(id=>id!==String(actor));}
export function eventMatches(event,workspace,project){return (!workspace||!event.workspaceId||event.workspaceId===workspace)&&(!project||!event.projectId||event.projectId===project);}
