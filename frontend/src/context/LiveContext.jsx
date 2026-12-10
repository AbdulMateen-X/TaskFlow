import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {io} from 'socket.io-client';
const LiveContext=createContext(null);
export function LiveProvider({children}){
 const [connected,setConnected]=useState(false),[event,setEvent]=useState(null),seq=useRef(0);
 useEffect(()=>{const socket=io({transports:['websocket'],reconnection:true});const emit=data=>setEvent({...data,sequence:++seq.current});socket.on('connect',()=>{setConnected(true);emit({kind:'reconnect'});});socket.on('disconnect',()=>setConnected(false));socket.on('connect_error',()=>setConnected(false));socket.on('change',emit);return()=>socket.disconnect();},[]);
 return <LiveContext.Provider value={{connected,event}}>{children}</LiveContext.Provider>;
}
export const useLive=()=>useContext(LiveContext)||{connected:false,event:null};
// Debounce bursts; callers re-fetch their authorized REST resources, never trust socket payloads as state.
export function useLiveRefresh(refresh,{workspaceId,projectId,kinds,enabled=true}={}){
 const {event}=useLive(),latest=useRef(refresh),seen=useRef(0),timer=useRef(null);latest.current=refresh;
 const key=kinds?.join(',')||'';
 useEffect(()=>{if(!event||seen.current===event.sequence||!enabled)return;if(workspaceId&&event.workspaceId&&event.workspaceId!==workspaceId||projectId&&event.projectId&&event.projectId!==projectId||key&&event.kind!=='reconnect'&&!key.split(',').includes(event.kind))return;seen.current=event.sequence;clearTimeout(timer.current);timer.current=setTimeout(()=>latest.current(),180);},[event,workspaceId,projectId,key,enabled]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
}
