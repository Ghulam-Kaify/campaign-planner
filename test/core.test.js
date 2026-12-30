const { test } = require('node:test');
const assert = require('node:assert');
const { act, check, empty } = require('../core');
const app = require('../server');

const maya = { name: 'Maya', role: 'marketing' };
const brief = { eventType: 'Webinar', program: 'Online MBA', title: 'MBA night', dateTime: '2027-01-14T18:00', audience: 'Working adults', goal: 100, budget: 4000 };
const ad = (headline, description = 'ok') => ({ kind: 'ad', channel: 'google', fields: { headline, description } });
const planned = async () => {
  const s = await act(empty(), maya, { type: 'brief', brief });
  return act(s, maya, { type: 'plan', picks: { google: 1000 } });
};

test('google headline limit is 30', () => {
  assert.equal(check(ad('x'.repeat(30))).length, 0);
  assert.equal(check(ad('x'.repeat(31))).length, 1);
});
test('google description limit is 90', () => assert.equal(check(ad('a', 'x'.repeat(91))).length, 1));
test('promises are blocked', () => {
  for (const t of ['Guaranteed admission', 'You will get a job']) assert.equal(check(ad('a', t)).length, 1);
});
test('form needs consent', () => assert.equal(check({ kind: 'form', fields: { emailConsent: false } }).length, 1));
test('failing asset cannot be approved', async () => {
  const s = await planned();
  await act(s, maya, { type: 'edit', id: 'google', fields: { headline: 'x'.repeat(31) } });
  await assert.rejects(act(s, maya, { type: 'approve', id: 'google' }), /over 30/);
});
test('launch needs every asset approved; editing resets approval', async () => {
  const s = await planned();
  const launch = { type: 'launch', confirm: true };
  await assert.rejects(act(s, maya, launch), /Every asset/);
  for (const a of s.assets) await act(s, maya, { type: 'approve', id: a.id });
  await act(s, maya, { type: 'edit', id: 'google', fields: {} });
  await assert.rejects(act(s, maya, launch), /Every asset/);
  await act(s, maya, { type: 'approve', id: 'google' });
  assert.deepEqual((await act(s, maya, launch)).live, ['google']);
  assert.equal(s.audit.at(-1).user, 'Maya');
});
test('plan cannot exceed budget', async () => {
  const s = await act(empty(), maya, { type: 'brief', brief });
  await assert.rejects(act(s, maya, { type: 'plan', picks: { google: 5000 } }), /exceed/);
});
test('advisor is refused by the rules', async () => {
  await assert.rejects(act(empty(), { role: 'advisor' }, { type: 'brief', brief }), { status: 403 });
});
test('API: advisor gets 403, anonymous gets 401', async () => {
  const server = app.listen(0);
  const url = `http://localhost:${server.address().port}/api`;
  const login = await fetch(url + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'advisor@example.edu', password: 'demo' }) });
  const { token } = await login.json();
  assert.equal((await fetch(url + '/state', { headers: { Authorization: token } })).status, 403);
  assert.equal((await fetch(url + '/state')).status, 401);
  server.close();
});
test('every channel gets distinct copy that passes its limits', async () => {
  const s = await act(empty(), maya, { type: 'brief', brief });
  await act(s, maya, { type: 'plan', picks: { meta: 500, google: 500, linkedin: 500, retargeting: 500, organic: 0, email: 0 } });
  const adsOnly = s.assets.filter((a) => a.kind === 'ad');
  assert.equal(new Set(adsOnly.map((a) => JSON.stringify(a.fields))).size, 6);
  for (const a of s.assets) assert.deepEqual(check(a), [], a.id);
});
test('paid channel needs a budget', async () => {
  const s = await act(empty(), maya, { type: 'brief', brief });
  await assert.rejects(act(s, maya, { type: 'plan', picks: { google: 0 } }), /Add a budget/);
});
test('API: advisor cannot act; marketing cannot launch early', async () => {
  const server = app.listen(0);
  const url = `http://localhost:${server.address().port}/api`;
  const post = (path, body, token = '') => fetch(`${url}/${path}`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: token }, body: JSON.stringify(body) });
  const login = async (who) => (await (await post('login', { email: `${who}@example.edu`, password: 'demo' })).json()).token;
  const launch = { type: 'launch', confirm: true };
  assert.equal((await post('action', launch, await login('advisor'))).status, 403);
  const early = await post('action', { type: 'approve', id: 'missing' }, await login('marketing'));
  assert.equal(early.status, 404);
  server.close();
});
test('API: advisor and forged tokens cannot run actions', async () => {
  const server = app.listen(0);
  const url = `http://localhost:${server.address().port}/api`;
  const json = { 'Content-Type': 'application/json' };
  const { token } = await (await fetch(url + '/login', { method: 'POST', headers: json,
    body: JSON.stringify({ email: 'advisor@example.edu', password: 'demo' }) })).json();
  const send = async (t) => (await fetch(url + '/action', { method: 'POST', headers: { ...json, Authorization: t },
    body: JSON.stringify({ type: 'launch', confirm: true }) })).status;
  assert.equal(await send(token), 403);
  assert.equal(await send('marketing@example.edu|forged'), 401);
  server.close();
});