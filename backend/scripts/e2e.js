import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

// Tests intentionally accept only a local MongoDB connection. They never load backend/.env.
const input = process.env.TEST_MONGODB_URI;
if (!input || !/^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/.test(input)) {
  console.error('Set TEST_MONGODB_URI to mongodb://127.0.0.1:27017 for isolated browser tests.');
  process.exit(1);
}
const dbName = `taskflow_e2e_${randomBytes(10).toString('hex')}`;
const mongo = new URL(input); mongo.pathname = `/${dbName}`;
const root = fileURLToPath(new URL('../../', import.meta.url));
const env = { ...process.env, NODE_ENV:'test', MONGODB_URI:mongo.href, JWT_SECRET:randomBytes(48).toString('hex'), APP_ORIGIN:'http://localhost:4174', PORT:'4001', TASKFLOW_API_PORT:'4001', TASKFLOW_WEB_PORT:'4174', SMTP_HOST:'', REDIS_URL:'', DEV_RESET_LOG:'false', REQUEST_LOGGING:'false', TRUST_PROXY_HOPS:'0', TASKFLOW_E2E_DB:dbName };
const require = createRequire(import.meta.url);
let code=1;
try {
  const cli = require.resolve('@playwright/test/cli');
  code = await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[cli,'test','--config=playwright.config.mjs'],{cwd:root,env,stdio:'inherit'});
    child.once('error',reject); child.once('close',status=>resolve(status??1));
  });
} catch(e) { console.error('Browser test runner failed:',e.name); }
finally {
  // Never drop a database unless the generated name matches the active connection exactly.
  try { await mongoose.connect(mongo.href,{serverSelectionTimeoutMS:5000}); if(mongoose.connection.name===dbName && /^taskflow_e2e_[a-f0-9]{20}$/.test(dbName)) await mongoose.connection.dropDatabase(); }
  catch { console.error(`Test database cleanup failed. Only temporary database ${dbName} may need removal.`); code=1; }
  finally { await mongoose.disconnect(); }
}
process.exitCode=code;
