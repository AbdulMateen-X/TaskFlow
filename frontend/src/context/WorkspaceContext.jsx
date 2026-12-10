import {useLiveRefresh} from './LiveContext';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { listWorkspaces } from '../lib/workspaces';
const WorkspaceContext = createContext(null);
export function WorkspaceProvider({children}) {
  const [workspaces,setWorkspaces] = useState([]), [loading,setLoading] = useState(true), [error,setError] = useState(''), [truncated,setTruncated] = useState(false);
  const refresh = useCallback(async signal => {
    setLoading(true); setError('');
    try { const data=await listWorkspaces(false,signal); if (!signal?.aborted) {setWorkspaces(data.workspaces);setTruncated(data.truncated);} }
    catch(err) { if (!signal?.aborted) setError(err.message); }
    finally { if (!signal?.aborted) setLoading(false); }
  },[]);
  useEffect(()=>{const controller=new AbortController(); refresh(controller.signal); return ()=>controller.abort();},[refresh]);
  useLiveRefresh(()=>refresh(),{kinds:['workspace']});
  return <WorkspaceContext.Provider value={{workspaces,loading,error,refresh,truncated}}>{children}</WorkspaceContext.Provider>;
}
export const useWorkspaces=()=>useContext(WorkspaceContext);
