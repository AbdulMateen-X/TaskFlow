import { api } from './api';
const base = '/workspaces';
export const listWorkspaces = (archived=false,signal) => api(`${base}?archived=${archived}`,{signal});
export const inbox = signal => api(`${base}/invitations`,{signal});
export const workspacePath = id => `${base}/${id}`;
export const mutate = (path,method,body) => api(path,{method,body});
