import { defineConfig, devices } from '@playwright/test';
// Always use the isolated test runner, not a developer's running TaskFlow instance.
if (!/^taskflow_e2e_[a-f0-9]{20}$/.test(process.env.TASKFLOW_E2E_DB || '')) throw new Error('Run npm run test:e2e to create an isolated test database.');
export default defineConfig({
  testDir:'./e2e', fullyParallel:false, workers:1, timeout:60000,
  expect:{timeout:12000}, reporter:'list',
  use:{baseURL:'http://localhost:4174',trace:'off',screenshot:'off',video:'off'},
  projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
  webServer:[
    {command:'node backend/src/server.js',url:'http://127.0.0.1:4001/api/health',reuseExistingServer:false,timeout:45000},
    {command:'npm run dev -w frontend',url:'http://localhost:4174',reuseExistingServer:false,timeout:45000}
  ]
});
