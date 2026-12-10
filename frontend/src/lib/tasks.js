import { api } from './api';
export const statuses=[['todo','To do'],['in_progress','In progress'],['done','Done']];
export const priorities=[['low','Low'],['medium','Medium'],['high','High'],['urgent','Urgent']];
export const taskPath=(workspace,project)=>`/workspaces/${workspace}/projects/${project}/tasks`;
export const taskUrl=t=>`/app/workspaces/${t.workspaceId}/projects/${t.projectId}`;
export function fetchTasks(path,filters,signal){const q=new URLSearchParams();Object.entries(filters).forEach(([k,v])=>{if(v!==''&&v!==undefined&&v!==null)q.set(k,String(v));});return api(`${path}?${q}`,{signal});}
export const canProgress=(role,t,user)=>['owner','admin'].includes(role)||role==='member'&&t.assignee===user;
