import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { eventRecord } from '../src/utils/logging.js';
import { requestContext } from '../src/middleware/requestContext.js';
import { validateMutation } from '../src/utils/security.js';
import { loadConfig } from '../src/config/env.js';
const input = {method:'PATCH',expectedOrigin:'http://localhost:5173',contentType:'application/json'};
test('rejects cross-site mutation even when Origin is missing',()=>assert.equal(validateMutation({...input,fetchSite:'cross-site'}).status,403));
test('allows same-origin browser and non-browser JSON clients',()=>{assert.equal(validateMutation({...input,fetchSite:'same-origin',origin:input.expectedOrigin}),null);assert.equal(validateMutation(input),null);});
test('structured logs omit credentials, URLs, bodies and unsafe fields',()=>{const record=eventRecord('error','request.error',{requestId:'abc-123',method:'POST',status:500,errorType:'TypeError',errorCode:'bad\nvalue',url:'/secret',password:'password',cookie:'cookie',body:'private'});assert.deepEqual(Object.keys(record).sort(),['timestamp','level','event','requestId','method','status','errorType'].sort());});
function response(){const r=new EventEmitter();r.headers={};r.set=(k,v)=>r.headers[k]=v;r.statusCode=200;return r;}
test('request context generates its own ID, disables caching and logs once',()=>{const logs=[],req={method:'GET',requestId:'untrusted'},res=response();let next=0;requestContext({requestLogging:true},(...a)=>logs.push(a))(req,res,()=>next++);assert.match(req.requestId,/^[a-f0-9-]{36}$/);assert.equal(res.headers['X-Request-ID'],req.requestId);assert.equal(res.headers['Cache-Control'],'no-store');assert.equal(next,1);res.emit('finish');res.emit('close');assert.equal(logs.length,1);assert.equal(logs[0][2].status,200);});
test('aborted requests are logged once without a misleading success status',()=>{const logs=[],req={method:'GET'},res=response();requestContext({requestLogging:true},(...a)=>logs.push(a))(req,res,()=>{});res.emit('close');res.emit('finish');assert.equal(logs.length,1);assert.equal(logs[0][2].outcome,'aborted');assert.equal(logs[0][2].status,undefined);});
test('access logging can be disabled and production defaults to logging',()=>{const env={MONGODB_URI:'mongodb://localhost/test',JWT_SECRET:'x'.repeat(64),NODE_ENV:'production',APP_ORIGIN:'https://example.com',SMTP_HOST:'smtp.example.com',MAIL_FROM:'sender@example.com'};assert.equal(loadConfig(env).requestLogging,true);assert.equal(loadConfig({...env,REQUEST_LOGGING:'false'}).requestLogging,false);const res=response();requestContext({requestLogging:false},()=>assert.fail('Unexpected log'))({method:'GET'},res,()=>{});res.emit('finish');});
