import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {loadConfig} from '../src/config/env.js';
import {Comment,Activity,Notification,Attachment} from '../src/models/Collaboration.js';
const uri=process.env.TEST_MONGODB_URI,dbName=`taskflow_test_${randomBytes(8).toString('hex')}`,origin='http://localhost:5173';let app;const events=[];
before(async()=>{if(!uri)throw new Error('Set TEST_MONGODB_URI');await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:10000});await Promise.all(Object.values(mongoose.models).map(m=>m.init()));app=createApp(loadConfig({MONGODB_URI:uri,JWT_SECRET:randomBytes(48).toString('hex'),APP_ORIGIN:origin}),{sendReset:async()=>{},hub:{publish:async e=>events.push(e),presence:async()=>[]}});});
after(async()=>{if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();await mongoose.disconnect();});
const write=(a,m,p,b={})=>a[m](p).set('Origin',origin).send(b);
async function register(name){const agent=request.agent(app),email=`${name}@example.com`;const r=await write(agent,'post','/api/auth/register',{name,email,password:'a strong password 123'}).expect(201);return {agent,id:r.body.user.id,email};}
test('collaboration scope, activity, notifications, downloads, author permissions and revoked access',async()=>{const a=await register('owner'),b=await register('member'),c=await register('outsider');const w=(await write(a.agent,'post','/api/workspaces',{name:'Engineering'}).expect(201)).body.workspace,wp=`/api/workspaces/${w.id}`;const inv=(await write(a.agent,'post',`${wp}/invitations`,{email:b.email,role:'member'}).expect(201)).body.invitation;await write(b.agent,'post',`${wp}/invitations/${inv.id}/accept`).expect(200);const p=(await write(a.agent,'post',`${wp}/projects`,{name:'Website'}).expect(201)).body.project;const t=(await write(a.agent,'post',`${wp}/projects/${p.id}/tasks`,{title:'Build API',assignee:b.id}).expect(201)).body.task;const path=`${wp}/projects/${p.id}/tasks/${t.id}/collaboration`;
 await c.agent.get(path).expect(404);await request(app).get(path).expect(401);
 const n=(await b.agent.get('/api/notifications').expect(200)).body;assert.equal(n.unread,1);assert.equal(n.notifications[0].taskId,t.id);await write(c.agent,'patch',`/api/notifications/${n.notifications[0].id}/read`).expect(404);await write(b.agent,'patch',`/api/notifications/${n.notifications[0].id}/read`).expect(204);assert.equal((await b.agent.get('/api/notifications')).body.unread,0);
 const comment=(await write(a.agent,'post',`${path}/comments`,{body:'Please review'}).expect(201)).body.comment;await write(b.agent,'delete',`${path}/comments/${comment.id}`).expect(403);await write(b.agent,'post',`${path}/comments`,{body:'Reviewed'}).expect(201);assert.equal((await a.agent.get(path)).body.comments.length,2);assert.equal((await a.agent.get('/api/notifications')).body.unread,1);
 const attachment=(await write(b.agent,'post',`${path}/attachments`,{name:'notes.txt',data:Buffer.from('hello').toString('base64')}).expect(201)).body.attachment;assert.equal(attachment.size,5);assert.equal(attachment.data,undefined);await c.agent.get(`${path}/attachments/${attachment.id}`).expect(404);const download=await b.agent.get(`${path}/attachments/${attachment.id}`).expect(200);assert.equal(download.body.toString(),'hello');assert.match(download.headers['content-disposition'],/^attachment/);await write(a.agent,'post',`${path}/attachments`,{name:'../bad',data:'aGk='}).expect(400);await write(a.agent,'post',`${path}/attachments`,{name:'bad.txt',data:'not base64'}).expect(400);
 assert.ok((await a.agent.get(path)).body.activity.some(x=>x.kind==='attachment'));await write(a.agent,'delete',`${wp}/members/${b.id}`).expect(204);await b.agent.get(path).expect(404);assert.equal((await b.agent.get('/api/notifications')).body.unread,0);assert.ok(events.some(e=>e.kind==='task'));assert.equal(await Attachment.countDocuments({task:t.id}),1);});

// Real WebSocket integration, using a separate HTTP server and signed session cookies.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {io as connect} from 'socket.io-client';
import {createRealtime} from '../src/services/realtime.js';
test('websocket origin, authenticated delivery, presence and membership revocation',async()=>{
 const config=loadConfig({MONGODB_URI:uri,JWT_SECRET:randomBytes(48).toString('hex'),APP_ORIGIN:origin});const proxy={},server=createServer(createApp(config,{hub:proxy,sendReset:async()=>{}})),hub=createRealtime(server,config);Object.assign(proxy,hub);server.listen(0,'127.0.0.1');await once(server,'listening');const url=`http://127.0.0.1:${server.address().port}`,sockets=[];
 const reg=async name=>{const agent=request.agent(server),r=await write(agent,'post','/api/auth/register',{name,email:`${name}@example.com`,password:'a strong password 123'}).expect(201);return {agent,id:r.body.user.id,email:r.body.user.email,cookie:r.headers['set-cookie'][0].split(';')[0]};};
 const client=(cookie,requestOrigin=origin)=>{const s=connect(url,{autoConnect:false,reconnection:false,timeout:2000,transports:['websocket'],extraHeaders:{Origin:requestOrigin,...(cookie?{Cookie:cookie}:{})}});sockets.push(s);return s;};
 const ready=async s=>{const p=new Promise((resolve,reject)=>{s.once('connect',resolve);s.once('connect_error',reject);});s.connect();await p;};
 const rejected=async s=>{const p=new Promise((resolve,reject)=>{s.once('connect_error',resolve);s.once('connect',()=>reject(new Error('Unexpected connection')));});s.connect();await p;};
 try{const a=await reg('liveowner'),b=await reg('livemember'),c=await reg('liveoutsider');const w=(await write(a.agent,'post','/api/workspaces',{name:'Live workspace'}).expect(201)).body.workspace,wp=`/api/workspaces/${w.id}`;const invitation=(await write(a.agent,'post',`${wp}/invitations`,{email:b.email,role:'member'}).expect(201)).body.invitation;await write(b.agent,'post',`${wp}/invitations/${invitation.id}/accept`).expect(200);
 await rejected(client());await rejected(client(a.cookie,'http://evil.example'));const sa=client(a.cookie),sb=client(b.cookie),sc=client(c.cookie);await Promise.all([ready(sa),ready(sb),ready(sc)]);let outsider=0,member=0;sc.on('change',()=>outsider++);sb.on('change',()=>member++);
 const wait=()=>new Promise(r=>setTimeout(r,100));await hub.publish({workspaceId:w.id,kind:'task'});await wait();assert.equal(member,1);assert.equal(outsider,0);assert.deepEqual(new Set((await a.agent.get(`${wp}/presence`).expect(200)).body.online),new Set([a.id,b.id]));
 await write(a.agent,'delete',`${wp}/members/${b.id}`).expect(204);await wait();const prev=member;await hub.publish({workspaceId:w.id,kind:'task'});await wait();assert.equal(member,prev);assert.equal(outsider,0);await b.agent.get(`${wp}/presence`).expect(404);
 }finally{for(const s of sockets)s.disconnect();await new Promise(resolve=>hub.close(resolve));}
});
