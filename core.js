// Business rules: pure of HTTP and storage, so they are easy to test.
const generator = require('./generator');

// cpr = cost per registration (assumed). "free" channels have a fixed estimate.
const CHANNELS = {
  meta: { cpr: 25, limit: [40, 125], why: 'Broad reach among working adults' },
  google: { cpr: 40, limit: [30, 90], why: 'Captures people already searching' },
  linkedin: { cpr: 60, limit: [70, 150], why: 'Targets job title and seniority' },
  retargeting: { cpr: 18, limit: [40, 125], why: 'Warm visitors convert cheaply' },
  organic: { free: 10, limit: [70, 280], why: 'No spend, reaches existing followers' },
  email: { free: 25, limit: [60, 500], why: 'No spend, reaches known prospects' },
};
const BRIEF = ['eventType', 'program', 'title', 'dateTime', 'audience', 'goal', 'budget'];
const PROMISE = /guarantee|assured|(you|you'll) (will |shall )?(be |get )?(admitted|accepted|hired|a job)|admission (is )?(certain|confirmed)|100% (admission|placement)/i;

class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const must = (ok, message, status) => { if (!ok) throw new AppError(message, status); };
const estimate = (o) => CHANNELS[o.channel].free ?? Math.floor(o.budget / CHANNELS[o.channel].cpr);

function limits(channel) {
  const [h, d] = CHANNELS[channel].limit;
  return { headline: h, subject: h, description: d, primaryText: d, body: d };
}

function check(asset) {
  const f = asset.fields, errors = [];
  if (asset.kind === 'ad') {
    for (const [k, v] of Object.entries(f)) {
      const max = limits(asset.channel)[k];
      if (max && v.length > max) errors.push(`${k[0].toUpperCase() + k.slice(1)} is over ${max} characters`);
      if (!v.trim()) errors.push(`${k} cannot be empty`);
    }
  }
  if (asset.kind === 'form' && f.emailConsent !== true) errors.push('Form needs an email-consent field');
  if (PROMISE.test(Object.values(f).join(' '))) errors.push('Text promises admission or outcomes');
  return errors;
}

function recommend(brief) {
  const paid = Object.values(CHANNELS).filter((c) => !c.free).length;
  return Object.entries(CHANNELS).map(([channel, c]) => ({
    channel, audience: channel === 'retargeting' ? 'Past site visitors' : brief.audience,
    reason: c.why, budget: c.free ? 0 : Math.floor(brief.budget / paid), selected: false,
  }));
}

const empty = () => ({ brief: null, options: [], planApproved: false, assets: [], live: [], audit: [] });

async function act(state, user, a) {
  must(user?.role === 'marketing', 'Only Marketing users can use the planner', 403);
  const log = (action, target = 'campaign') => state.audit.push({ user: user.name, time: new Date().toISOString(), action, target });
  const asset = () => {
    const found = state.assets.find((x) => x.id === a.id);
    must(found, 'Asset not found', 404);
    return found;
  };

  if (a.type === 'brief') {
    const b = a.brief || {};
    must(BRIEF.every((k) => String(b[k] ?? '').trim()), 'Fill in every brief field');
    must(Number(b.goal) > 0 && Number(b.budget) >= 0, 'Goal and budget must be valid numbers');
    must(!Number.isNaN(Date.parse(b.dateTime)) && Date.parse(b.dateTime) > Date.now(), 'Event date must be in the future');
    must(Number.isInteger(Number(b.goal)), 'Registration goal must be a whole number');
    Object.assign(state, empty(), { audit: state.audit, brief: b, options: recommend(b) });
    log('Edited brief');
  } else if (a.type === 'plan') {
    must(state.brief, 'Save a brief first');
    const picks = a.picks || {};
    for (const o of state.options) {
      o.selected = o.channel in picks;
      if (!o.selected) continue;
      const budget = CHANNELS[o.channel].free ? 0 : Number(picks[o.channel]);
      must(Number.isFinite(budget) && budget >= 0, 'Budgets must be 0 or more');
      o.budget = budget;
    }
    const chosen = state.options.filter((o) => o.selected);
    must(chosen.length, 'Select at least one channel');
    must(chosen.reduce((s, o) => s + o.budget, 0) <= Number(state.brief.budget), 'Selected budgets exceed the paid budget');
    const specs = [...chosen.map((o) => ['ad', o.channel]), ['landing', 'landing'], ['form', 'form']];
    state.assets = [];
    for (const [kind, channel] of specs) {
      state.assets.push({ id: channel, kind, channel, variant: 0, status: 'draft',
        fields: await generator.generate(kind, state.brief, channel, 0) });
    }
    state.planApproved = true;
    state.live = [];
    log('Approved plan');
  } else if (a.type === 'edit') {
    const x = asset();
    for (const k of Object.keys(x.fields)) {
      if (k in (a.fields || {})) x.fields[k] = k === 'emailConsent' ? a.fields[k] === true : String(a.fields[k]);
    }
    x.status = 'draft'; state.live = [];
    log('Edited asset', x.id);
  } else if (a.type === 'regenerate') {
    const x = asset();
    x.fields = await generator.generate(x.kind, state.brief, x.channel, ++x.variant);
    x.status = 'draft'; state.live = [];
    log('Regenerated asset', x.id);
  } else if (a.type === 'approve') {
    const x = asset(), errors = check(x);
    must(!errors.length, errors.join('. '));
    x.status = 'approved';
    log('Approved asset', x.id);
  } else if (a.type === 'launch') {
    must(a.confirm === true, 'Confirm the launch');
    must(state.planApproved && state.assets.length, 'Approve the plan first');
    must(state.assets.every((x) => x.status === 'approved' && !check(x).length), 'Every asset must be approved and pass checks');
    must(!state.live.length, 'Already launched');
    state.live = state.options.filter((o) => o.selected).map((o) => o.channel);
    log(`Launched ${state.live.join(', ')} (simulated)`);
  } else must(false, 'Unknown action');
  return state;
}

module.exports = { act, check, empty, estimate, limits, CHANNELS, AppError };
