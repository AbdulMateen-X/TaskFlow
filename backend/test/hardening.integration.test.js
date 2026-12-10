import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
const origin='http://localhost:5173';
const app=createApp(loadConfig({MONGODB_URI:'mongodb://127.0.0.1:27017/unused',JWT_SECRET:'x'.repeat(64),APP_ORIGIN:origin}),{sendReset:async()=>{}});
test('API errors and health responses have security and privacy headers',async()=>{const a=await request(app).get('/api/health').set('X-Request-ID','attacker').expect(503);assert.equal(a.headers['cache-control'],'no-store');assert.equal(a.headers['x-content-type-options'],'nosniff');assert.match(a.headers['x-request-id'],/^[a-f0-9-]{36}$/);const b=await request(app).get('/api/not-a-route').expect(404);assert.notEqual(a.headers['x-request-id'],b.headers['x-request-id']);assert.equal(b.headers['cache-control'],'no-store');});
test('rejects cross-site JSON mutation and malformed or oversized bodies before business logic',async()=>{await request(app).post('/api/auth/login').set('Sec-Fetch-Site','cross-site').send({}).expect(403);await request(app).post('/api/auth/login').set('Origin',origin).type('json').send('{').expect(400);await request(app).post('/api/auth/login').set('Origin',origin).send({email:'x'.repeat(40000)}).expect(413);});
