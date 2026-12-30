const express = require('express');
const crypto = require('crypto');
const core = require('./core');
const store = require('./store');

// Demo accounts with fictional data
const USERS = {
  'marketing@example.edu': { name: 'Maya (Marketing)', role: 'marketing' },
  'advisor@example.edu': { name: 'Arjun (Advisor)', role: 'advisor' },
};
if (process.env.DATABASE_URL && !process.env.SESSION_SECRET) throw new Error('Set SESSION_SECRET');
const sign = (s) => crypto.createHmac('sha256', process.env.SESSION_SECRET || 'local-only').update(s).digest('hex');

const app = express();
app.use(express.json(), express.static('public'));

app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!Object.hasOwn(USERS, email) || password !== (process.env.DEMO_PASSWORD || 'demo'))
    return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: `${email}|${sign(email)}` });
});

app.use('/api', (req, res, next) => {
  const [email, mac] = (req.headers.authorization || '').split('|');
  if (!Object.hasOwn(USERS, email) || mac !== sign(email)) return res.status(401).json({ error: 'Sign in' });
  req.user = USERS[email];
  if (req.user.role !== 'marketing') return res.status(403).json({ error: 'Only Marketing users can use the planner' });
  next();
});

const view = (s) => ({ ...s,
  options: s.options.map((o) => ({ ...o, ...core.CHANNELS[o.channel], estimate: core.estimate(o) })),
  assets: s.assets.map((a) => ({ ...a, errors: core.check(a), limits: a.kind === 'ad' ? core.limits(a.channel) : {} })) });

const handle = (fn) => async (req, res) => {
  try { res.json(view(await fn(req))); }
  catch (e) {
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error' });
  }
};
app.get('/api/state', handle(() => store.read()));
app.post('/api/action', handle((req) => store.update((s) => core.act(s, req.user, req.body || {}))));

if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('http://localhost:3000'));
module.exports = app;
