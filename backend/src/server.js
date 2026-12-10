import { logEvent } from './utils/logging.js';
import {createPerformance} from './services/performance.js';
import {createServer} from 'node:http';
import {createRealtime} from './services/realtime.js';
import {Comment,Activity,Notification,Attachment} from './models/Collaboration.js';
import { Task } from './models/Task.js';
import mongoose from 'mongoose';
import { loadConfig } from './config/env.js';
import { createApp } from './app.js';
import { User } from './models/User.js';
import { Workspace } from './models/Workspace.js';
import { Project } from './models/Project.js';
import { Session } from './models/Session.js';
let config;
try {
  config = loadConfig();
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Session.init(), Workspace.init(), Project.init(), Task.init(), Comment.init(), Activity.init(), Notification.init(), Attachment.init()]);
  const performance=await createPerformance(config);
  const proxy={};
  const server=createServer(createApp(config,{hub:proxy,performance}));
  const hub=createRealtime(server,config);Object.assign(proxy,hub);
  server.listen(config.port, () => logEvent('info', 'server.started', { port: config.port }));
  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => process.exit(1), 10000); deadline.unref();
    hub.close(async () => { await performance?.close(); await mongoose.disconnect(); clearTimeout(deadline); process.exit(0); });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  server.on('error', async err => { logEvent('error', 'server.error', { errorType: err.name, errorCode: err.code }); await performance?.close(); await mongoose.disconnect(); process.exit(1); });
} catch (err) {
  // Configuration messages are static except for platform errors which can contain secrets.
  logEvent('error', 'server.startup_failed', { errorType: err.name, errorCode: err.code });
  const message = !config && /^(JWT_SECRET must|MONGODB_URI is required$|APP_ORIGIN must|Production APP_ORIGIN must|Invalid [A-Z_]+$|MAIL_FROM required|Production requires|REDIS_URL must)/.test(err.message) ? err.message : 'Check backend/.env, MongoDB connectivity and port availability.';
  console.error('Startup failed:', message); process.exit(1);
}
