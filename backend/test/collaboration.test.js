import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodeAttachment,safeFilename,recipients,eventMatches,MAX_ATTACHMENT} from '../src/utils/collaboration.js';
test('attachment base64 is canonical, bounded and nonempty',()=>{assert.deepEqual(decodeAttachment('aGk='),Buffer.from('hi'));for(const x of ['', 'aGk', 'aGk=\n','%%%','aGk===','aGl='])assert.equal(decodeAttachment(x),null);assert.equal(decodeAttachment(Buffer.alloc(MAX_ATTACHMENT+1).toString('base64')),null);assert.equal(decodeAttachment(Buffer.alloc(MAX_ATTACHMENT).toString('base64')).length,MAX_ATTACHMENT);});
test('attachment names disallow paths and control characters',()=>{assert.equal(safeFilename('notes 1.pdf'),true);for(const n of ['../secret','..','a\\b','a\nB','', 'a'.repeat(121)])assert.equal(safeFilename(n),false);});
test('notification recipients exclude actor and duplicates',()=>assert.deepEqual(recipients('a',['a','b','b',null,'c']),['b','c']));
test('live events are scoped to the requested project and workspace',()=>{assert.equal(eventMatches({workspaceId:'a',projectId:'x'},'a','x'),true);assert.equal(eventMatches({workspaceId:'b'},'a','x'),false);assert.equal(eventMatches({workspaceId:'a',projectId:'y'},'a','x'),false);assert.equal(eventMatches({kind:'reconnect'},'a','x'),true);});
