import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canUpdateProgress, literalSearch, isDateOnly, pagination, taskStatuses, taskPriorities } from '../src/utils/tasks.js';
test('task progress permission: managers or currently assigned member only',()=>{assert.equal(canUpdateProgress('owner',null,'a'),true);assert.equal(canUpdateProgress('admin','b','a'),true);assert.equal(canUpdateProgress('member','a','a'),true);assert.equal(canUpdateProgress('member','b','a'),false);assert.equal(canUpdateProgress('member',null,'a'),false);assert.equal(canUpdateProgress(undefined,'a','a'),false);});
test('search escapes regex metacharacters rather than running user patterns',()=>{for(const raw of ['.*','a(b)','[x]','a+b?','a\\b','^a$','{5}','a|b']){const r=new RegExp(literalSearch(raw),'i');assert.ok(r.test(raw));assert.ok(!r.test('unrelated text'));}});
test('date-only deadlines accept valid dates, reject impossible dates and timestamps',()=>{for(const d of ['2024-02-29','2026-12-10','1900-01-01'])assert.ok(isDateOnly(d));for(const d of ['2026-02-29','2026-04-31','2026-13-01','2026-01-00','2026-1-1','2026-12-10T00:00:00Z','1899-12-31',null])assert.equal(isDateOnly(d),false);});
test('pagination calculates offset from one-based page',()=>{assert.deepEqual(pagination(1,12),{skip:0,limit:12});assert.deepEqual(pagination(3,12),{skip:24,limit:12});});
test('task state and priority values are stable',()=>{assert.deepEqual(taskStatuses,['todo','in_progress','done']);assert.deepEqual(taskPriorities,['low','medium','high','urgent']);});
