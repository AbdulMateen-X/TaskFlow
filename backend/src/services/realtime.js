import {Server} from 'socket.io';
import {readToken} from './auth.js';
import {Session} from '../models/Session.js';
import {User} from '../models/User.js';
import {Workspace} from '../models/Workspace.js';
function cookie(header,name){const item=(header||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(`${name}=`));try{return item?decodeURIComponent(item.slice(name.length+1)):null;}catch{return null;}}
export async function socketIdentity(socket,config){
  const p=readToken(cookie(socket.handshake.headers.cookie,config.cookieName),config);if(!p)return null;
  const [session,user]=await Promise.all([Session.findOne({_id:p.sid,user:p.sub,expiresAt:{$gt:new Date()}}).select('authVersion'),User.findById(p.sub).select('+authVersion')]);
  return session&&user&&session.authVersion===user.authVersion?p.sub:null;
}
export function createRealtime(server,config){
  const io=new Server(server,{transports:['websocket'],maxHttpBufferSize:16384,perMessageDeflate:false,allowRequest:(req,cb)=>cb(null,req.headers.origin===config.origin)});
  io.use(async(socket,next)=>{try{const user=await socketIdentity(socket,config);if(!user)return next(new Error('Unauthorized'));socket.data.user=user;next();}catch{return next(new Error('Unavailable'));}});
  async function live(socket){try{const id=await socketIdentity(socket,config);if(id===socket.data.user)return id;}catch{}socket.disconnect(true);return null;}
  // Only send invalidations, not task bodies. Authorization is checked at delivery time.
  async function publish({workspaceId,projectId,kind='workspace',targets=[]}){
    const w=workspaceId?await Workspace.findById(workspaceId).select('members archivedAt'):null;
    const allowed=new Set([...(w?.members||[]).map(m=>String(m.user)),...targets.map(String)]);
    await Promise.all([...io.sockets.sockets.values()].filter(s=>allowed.has(s.data.user)).map(async s=>{if(await live(s))s.emit('change',{workspaceId,projectId,kind});}));
  }
  async function presence(members){const ids=new Set(members.map(String)),online=new Set();await Promise.all([...io.sockets.sockets.values()].filter(s=>ids.has(s.data.user)).map(async s=>{const id=await live(s);if(id)online.add(id);}));return [...online];}
  const timer=setInterval(()=>{for(const s of io.sockets.sockets.values())void live(s);},30000);timer.unref();
  return {io,publish,presence,close:callback=>{clearInterval(timer);io.close(callback);}};
}
