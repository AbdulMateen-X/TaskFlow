import { rateLimit } from 'express-rate-limit';
import { requestContext } from './middleware/requestContext.js';
import { notificationRouter } from './routes/collaboration.js';
import { createCollaboration } from './services/collaboration.js';
import { personalTasksRouter } from './routes/tasks.js';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { workspaceRouter } from './routes/workspaces.js';
import { authRouter } from './routes/auth.js';
import { createResetMailer } from './services/mail.js';
import { validateMutation } from './utils/security.js';
import { AppError, errorHandler } from './utils/errors.js';
export function createApp(config, { sendReset = createResetMailer(config), hub = null, performance = null } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.performance=performance;
  app.locals.collab=createCollaboration(config,hub,performance);
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use(helmet({ referrerPolicy: { policy: 'no-referrer' }, ...(config.production ? {} : { strictTransportSecurity: false, contentSecurityPolicy: false }) }));
  app.use('/api', requestContext(config));
  app.use('/api', rateLimit({ windowMs: 60000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { message: 'Too many requests. Try again later.' } } }));
  app.use('/api', (req, res, next) => {
    const failure = validateMutation({ method: req.method, origin: req.get('Origin'), fetchSite: req.get('Sec-Fetch-Site'), contentType: req.get('Content-Type'), expectedOrigin: config.origin });
    if (failure) return next(new AppError(failure.status, failure.message));
    next();
  });
  const smallJson=express.json({limit:'32kb'}),uploadJson=express.json({limit:'1450kb'});
  app.use((req,res,next)=>/^\/api\/workspaces\/[a-f0-9]{24}\/projects\/[a-f0-9]{24}\/tasks\/[a-f0-9]{24}\/collaboration\/attachments$/i.test(req.path)&&req.method==='POST'?uploadJson(req,res,next):smallJson(req,res,next),cookieParser());
  app.use('/api',(req,res,next)=>{
    if(!['GET','HEAD','OPTIONS'].includes(req.method))res.on('finish',()=>{
      if(res.statusCode<200||res.statusCode>=300)return;
      // Invalidate before notifying clients so their automatic refresh normally sees fresh data.
      const invalidation=req.collabWorkspace?performance?.cache?.invalidate(req.collabWorkspace):null;
      if(hub&&(req.collabWorkspace||req.collabTargets?.length))void Promise.resolve(invalidation).then(()=>hub.publish({workspaceId:req.collabWorkspace,projectId:req.collabProject,kind:req.collabKind,targets:req.collabTargets||[]})).catch(e=>console.error('Live update failed:',e.code||e.name));
    });next();
  });
  app.get('/api/health', (req, res) => { const ready = mongoose.connection.readyState === 1; res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' }); });
  app.use('/api/auth', authRouter(config, sendReset));
  app.use('/api/workspaces', workspaceRouter(config));
  app.use('/api/tasks', personalTasksRouter(config));
  app.use('/api/notifications',notificationRouter(config));
  app.use('/api', (req, res, next) => next(new AppError(404, 'API endpoint not found')));
  const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  if (config.production && existsSync(dist)) {
    app.use(express.static(dist, { index: false }));
    app.get(/.*/, (req, res) => res.sendFile('index.html', { root: dist }));
  }
  app.use((req, res, next) => next(new AppError(404, 'Not found')));
  app.use(errorHandler);
  return app;
}
