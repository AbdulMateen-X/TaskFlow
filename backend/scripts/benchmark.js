import {performance} from 'node:perf_hooks';
import {percentile} from '../src/utils/analytics.js';
const {BENCHMARK_EMAIL:email,BENCHMARK_PASSWORD:password,BENCHMARK_WORKSPACE_ID:workspaceId,BENCHMARK_PROJECT_ID:projectId}=process.env;
const count=Number(process.env.BENCHMARK_REQUESTS||20),concurrency=Number(process.env.BENCHMARK_CONCURRENCY||2);
const base=new URL(process.env.BENCHMARK_API||'http://127.0.0.1:4000');
if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||base.protocol!=='http:'||base.username||base.password)throw new Error('Benchmark is restricted to local HTTP development');
if(!email||!password||!/^[a-f0-9]{24}$/i.test(workspaceId||'')||(projectId&&!/^[a-f0-9]{24}$/i.test(projectId)))throw new Error('Set benchmark email, password, workspace ID and optional project ID');
if(!Number.isInteger(count)||count<1||count>40||!Number.isInteger(concurrency)||concurrency<1||concurrency>5)throw new Error('Use 1–40 requests and 1–5 concurrent requests');
const login=await fetch(new URL('/api/auth/login',base),{method:'POST',headers:{Origin:process.env.APP_ORIGIN||'http://localhost:5173','Content-Type':'application/json'},body:JSON.stringify({email,password}),signal:AbortSignal.timeout(10000)});
if(!login.ok)throw new Error(`Benchmark login failed: HTTP ${login.status}`);
const cookie=login.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');await login.arrayBuffer();
if(!cookie)throw new Error('Missing login cookie');
const url=new URL(`/api/workspaces/${workspaceId}${projectId?`/projects/${projectId}`:''}/analytics`,base),times=[],statuses={},cache={};let index=0;
const begin=performance.now();
async function worker(){while(index++<count){const start=performance.now();try{const r=await fetch(url,{headers:{Cookie:cookie},signal:AbortSignal.timeout(15000)});await r.arrayBuffer();statuses[r.status]=(statuses[r.status]||0)+1;if(r.ok){times.push(performance.now()-start);const c=r.headers.get('X-TaskFlow-Cache')||'unknown';cache[c]=(cache[c]||0)+1;}}catch{statuses.network_error=(statuses.network_error||0)+1;}}}
try{await Promise.all(Array.from({length:concurrency},worker));const elapsed=(performance.now()-begin)/1000;console.log(JSON.stringify({requests:count,concurrency,successful:times.length,statuses,cache,elapsedSeconds:+elapsed.toFixed(3),successfulRps:+(times.length/elapsed).toFixed(2),p50Ms:percentile(times,.5)?.toFixed(2)??null,p95Ms:percentile(times,.95)?.toFixed(2)??null},null,2));if(times.length!==count)process.exitCode=1;}finally{await fetch(new URL('/api/auth/logout',base),{method:'POST',headers:{Cookie:cookie,Origin:process.env.APP_ORIGIN||'http://localhost:5173','Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)}).catch(()=>{});}
