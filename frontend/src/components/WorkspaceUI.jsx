import { useState, useEffect, useCallback, useRef } from 'react';
export function useResource(loader) {
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const sequence=useRef(0);
  const refresh=useCallback(async (signal,background=false)=>{const current=++sequence.current;const valid=()=>current===sequence.current&&!signal?.aborted;if(!background)setLoading(true);setError('');try{const value=await loader(signal);if(valid())setData(value);}catch(e){if(valid()){setData(null);setError(e.message);}}finally{if(valid())setLoading(false);}},[loader]);
  useEffect(()=>{const c=new AbortController();refresh(c.signal);return()=>{c.abort();sequence.current++;};},[refresh]);
  return {data,loading,error,refresh};
}
export function ResourceState({resource}) { return resource.loading?<p role="status" className="muted">Loading…</p>:resource.error?<div className="notice error" role="alert">{resource.error} <button className="secondary" onClick={()=>resource.refresh()}>Retry</button></div>:null; }
export function Action({children,onAction,danger=false,confirm,disabled=false}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function run(){if(confirm&&!window.confirm(confirm))return;setBusy(true);setError('');try{await onAction();}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <span className="action-wrap"><button type="button" className={danger?'secondary danger':'secondary'} disabled={busy||disabled} onClick={run}>{busy?'Working…':children}</button>{error&&<small className="field-error" role="alert">{error}</small>}</span>;
}
export function Editor({initial={},project=false,label='Save',onSave,onCancel}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e){e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);setError('');try{await onSave(data);}catch(e){setError(e.details?.map(d=>`${d.field}: ${d.message}`).join('; ')||e.message);}finally{setBusy(false);}}
  return <form className="panel editor" onSubmit={submit}>{error&&<div role="alert" className="notice error">{error}</div>}<label className="field">Name<input name="name" required minLength={2} maxLength={project?100:80} defaultValue={initial.name||''}/></label><label className="field">Description<textarea name="description" rows={3} maxLength={project?1000:500} defaultValue={initial.description||''}/></label>{project&&<label className="field">Status<select name="status" defaultValue={initial.status||'planned'}><option value="planned">Planned</option><option value="active">Active</option><option value="completed">Completed</option></select></label>}<div className="actions"><button className="primary" disabled={busy}>{busy?'Saving…':label}</button>{onCancel&&<button type="button" className="secondary" onClick={onCancel} disabled={busy}>Cancel</button>}</div></form>;
}
export const canManage=role=>['owner','admin'].includes(role);
export const statusLabel=s=>({planned:'Planned',active:'Active',completed:'Completed'}[s]||s);
