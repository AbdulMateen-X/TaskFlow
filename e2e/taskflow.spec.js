import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const origin='http://localhost:4174';
const password='a long test password 123';
const user=name=>({name,email:`${name.toLowerCase()}-${randomUUID()}@example.com`,password});
async function write(ctx,method,path,data={}) {
  const r=await ctx.request.fetch(`/api${path}`,{method,headers:{Origin:origin},data});
  expect(r.ok(),`${method} ${path}: ${r.status()}`).toBeTruthy();
  return r.status()===204?null:r.json();
}
test('registration, persistent session, theme, keyboard skip link and logout',async({page})=>{
  const account=user('Browser'); await page.goto('/register');
  await page.getByLabel('Full name').fill(account.name);
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button',{name:'Create account'}).click();
  await expect(page.getByRole('heading',{name:'Welcome, Browser.'})).toBeVisible();
  await page.getByLabel('Theme').selectOption('dark'); await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.reload(); await expect(page.getByRole('heading',{name:'Welcome, Browser.'})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.getByRole('link',{name:'Skip to content'}).focus(); await page.keyboard.press('Enter'); await expect(page.locator('#main-content')).toBeFocused();
  await page.getByLabel('Theme').selectOption('light'); await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.getByRole('button',{name:'Sign out'}).click(); await expect(page).toHaveURL(/\/login$/);
  await page.goto('/app'); await expect(page).toHaveURL(/\/login$/);
});
test('separate owner/member browsers, task update synchronization and revoked access',async({browser})=>{
  const a=await browser.newContext({baseURL:origin}),b=await browser.newContext({baseURL:origin});
  try {
    const owner=user('Owner'),member=user('Member');
    await write(a,'POST','/auth/register',owner);const m=(await write(b,'POST','/auth/register',member)).user;
    const w=(await write(a,'POST','/workspaces',{name:'Browser workspace'})).workspace,wp=`/workspaces/${w.id}`;
    const inv=(await write(a,'POST',`${wp}/invitations`,{email:member.email,role:'member'})).invitation;
    await write(b,'POST',`${wp}/invitations/${inv.id}/accept`);
    const p=(await write(a,'POST',`${wp}/projects`,{name:'Browser project'})).project,pp=`${wp}/projects/${p.id}`;
    await write(a,'POST',`${pp}/tasks`,{title:'Browser task',assignee:m.id});
    const pa=await a.newPage(),pb=await b.newPage();await Promise.all([pa.goto(`/app${pp}`),pb.goto('/app/my-tasks')]);
    await expect(pa.getByText('Live connected',{exact:true})).toBeVisible(); await expect(pb.getByText('Live connected',{exact:true})).toBeVisible();
    await expect(pa.getByRole('heading',{name:'Browser task'})).toBeVisible();await expect(pb.getByRole('heading',{name:'Browser task'})).toBeVisible();
    await pb.getByLabel('Status of Browser task').selectOption('done');
    await expect(pa.getByLabel('Status of Browser task')).toHaveValue('done');
    await write(a,'DELETE',`${wp}/members/${m.id}`);
    await expect(pb.getByRole('heading',{name:'Browser task'})).toHaveCount(0);
    await pb.goto(`/app${pp}`);await expect(pb.getByRole('alert').filter({hasText:/not found/i}).first()).toBeVisible();
  } finally {await Promise.all([a.close(),b.close()]);}
});
test('mobile registration view fits a narrow viewport',async({page})=>{
  await page.setViewportSize({width:375,height:812});await page.goto('/register');await expect(page.getByRole('button',{name:'Create account'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
