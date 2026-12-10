// Opt-in test of the actual Redis cache and BullMQ notification worker, using a fake mail transport.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import Redis from 'ioredis';
import {Queue} from 'bullmq';
import {createPerformance} from '../src/services/performance.js';
import {Workspace} from '../src/models/Workspace.js';
import {Project} from '../src/models/Project.js';
import {Task} from '../src/models/Task.js';
import {User} from '../src/models/User.js';
import {Notification} from '../src/models/Collaboration.js';
const uri=process.env.TEST_MONGODB_URI,redisUrl=process.env.TEST_REDIS_URL;
test('Redis cache and BullMQ deliver an authorized email job', {timeout:45000}, async()=>{
 if(!uri||!redisUrl)throw Error('Set TEST_MONGODB_URI and TEST_REDIS_URL to dedicated local test services');
 const dbName=`taskflow_test_${randomBytes(8).toString('hex')}`;
 // Unique namespace, separate MongoDB and Redis job data; no FLUSHDB.
 const config={mongoUri:`test-${dbName}`,redisUrl,analyticsTtl:5,smtp:{host:'unused.example',port:587,secure:false},mailFrom:'test@example.com',origin:'http://localhost:5173'};
 const prefix=`taskflow-${createHash('sha256').update(config.mongoUri).digest('hex').slice(0,20)}`;
 let perf,redis,queue;const deliveries=[];
 try{
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:10000});
  perf=await createPerformance(config,{createMailer:()=>({sendMail:async m=>{deliveries.push(m);},close(){}})});
  assert.ok(perf?.enqueueEmail,'Expected email queue to be active');
  const query={wid:'test',scope:'all',day:'2026-12-10',members:'test'};let n=0;
  assert.equal((await perf.cache.read(query,async()=>++n)).cache,'miss');assert.equal((await perf.cache.read(query,async()=>++n)).data,1);await perf.cache.invalidate('test');assert.equal((await perf.cache.read(query,async()=>++n)).data,2);
  // Insert test identities directly to avoid testing password registration again.
  const a=new mongoose.Types.ObjectId(),b=new mongoose.Types.ObjectId();await User.collection.insertMany([{_id:a,name:'Owner',email:'owner@example.com'},{_id:b,name:'Member',email:'member@example.com'}]);
  const w=await Workspace.create({name:'Test workspace',members:[{user:a,role:'owner'},{user:b,role:'member'}]});const p=await Project.create({workspace:w._id,name:'Test project',createdBy:a});const t=await Task.create({workspace:w._id,project:p._id,title:'Test task',createdBy:a,assignee:b});
  const notification=await Notification.create({workspace:w._id,project:p._id,task:t._id,actor:a,recipient:b,kind:'created'});await perf.enqueueEmail([notification]);
  redis=new Redis(redisUrl,{maxRetriesPerRequest:1,connectTimeout:2000,commandTimeout:2000});redis.on('error',()=>{});queue=new Queue(`${prefix}-notification-email`,{connection:redis});
  const waitFor=async id=>{const until=Date.now()+10000;while(Date.now()<until){const job=await queue.getJob(id);if(job&&await job.getState()==='completed')return;await new Promise(r=>setTimeout(r,100));}throw Error('Email job did not complete');};
  await waitFor(String(notification._id));assert.equal(deliveries.length,1);assert.equal(deliveries[0].to,'member@example.com');
  await Workspace.updateOne({_id:w._id},{$pull:{members:{user:b}}});const revoked=await Notification.create({workspace:w._id,project:p._id,task:t._id,actor:a,recipient:b,kind:'created'});await perf.enqueueEmail([revoked]);await waitFor(String(revoked._id));assert.equal(deliveries.length,1);
 }finally{try{await perf?.close();if(queue){await queue.obliterate({force:true});await queue.close();}}finally{redis?.disconnect();if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();await mongoose.disconnect();}}
});
