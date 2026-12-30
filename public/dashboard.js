const NAV_ICONS = { Dashboard: '📊', 'Event brief': '📝', Recommendations: '🎯', Drafts: '✏️', Launch: '🚀', 'Audit log': '🕒' };
const actionIcon = (a) => a.startsWith('Approved') ? '✅' : a.startsWith('Regenerated') ? '🔄' : a.startsWith('Launched') ? '🚀' : '✏️';
function ago(time) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(time)) / 60000));
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`;
}
function barChart(title, yLabel, data, unit) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return `<div class="card"><h3>${title}</h3>${data.length ? `<div class="chart"><span class="ylab">${yLabel}</span><div class="plot">
    <small>Max ${unit}${max}</small><div class="bars">${data.map((d) =>
      `<div title="${d.name}: ${unit}${d.value}">${unit}${d.value}<i style="height:${d.value / max * 8}rem"></i></div>`).join('')}</div>
    <div class="bars" style="height:auto;border:0">${data.map((d) => `<div title="${d.name}">${d.name}</div>`).join('')}</div>
    <div class="xlab">Channel</div></div></div>` : '<p class="mute">No approved plan yet.</p>'}</div>`;
}
const badge = () => `<div class="steps"><span class="done">Status: ${campaignStatus()}</span></div>`;
const label = (o) => `${o.channel} (${o.free ? 'organic' : 'paid'})`;
function campaignStatus() {
  if (!state.brief) return 'Draft';
  if (state.live.length) return 'Launched (Simulated)';
  if (!state.planApproved) return 'Planning';
  return state.assets.every((a) => a.status === 'approved' && !a.errors.length) ? 'Ready to launch' : 'Awaiting approval';
}
function channelTable(picked) {
  if (!picked.length) return '';
  return `<div class="card scroll"><h3>Channel estimates</h3><table><tr><th>Channel</th><th>Type</th><th>Budget</th><th>Cost per registration</th><th>Estimate</th></tr>
    ${picked.map((o) => `<tr><td>${o.channel}</td><td>${o.free ? 'Organic' : 'Paid'}</td><td>$${o.budget}</td><td>${o.free ? 'No spend' : '$' + o.cpr}</td>
    <td>${o.estimate}${o.free ? ' (assumed fixed)' : o.budget ? '' : ' (no budget)'}</td></tr>`).join('')}</table></div>`;
}
pages.Dashboard = () => {
  if (!state.brief) return badge() + empty('No campaign yet.', 'Event brief');
  const picked = state.options.filter((o) => o.selected);
  const total = +state.brief.budget, goal = +state.brief.goal;
  const spent = picked.reduce((t, o) => t + o.budget, 0), est = picked.reduce((t, o) => t + o.estimate, 0);
  const all = state.assets.length, pending = state.assets.filter((a) => a.status !== 'approved').map((a) => a.id);
  const done = all - pending.length, live = state.live.length;
  const stat = (icon, label, value, note, cls = '') => `<div class="card ${cls}"><small>${icon} ${label}</small><b>${value}</b><small>${note}</small></div>`;
  const stages = [['Brief', true], ['Plan', state.planApproved], ['Assets', all > 0 && !pending.length], ['Launch', live > 0]];
  return `${badge()}<p class="mute">${esc(state.brief.title)}</p>
    <div class="steps">${stages.map(([n, ok]) => `<span class="${ok ? 'done' : ''}">${ok ? '✓' : '○'} ${n}</span>`).join('')}</div>
    <div class="stats">
      ${stat('💰', 'Total budget', '$' + total, 'from the brief')}
      ${stat('🧾', 'Selected budget', '$' + spent, state.planApproved ? 'plan approved' : 'not approved', state.planApproved ? 'good' : 'warn')}
      ${stat('🏦', 'Remaining budget', '$' + (total - spent), 'unallocated')}
      ${stat('👥', 'Expected registrations', est, est >= goal ? 'meets goal' : `${goal - est} short`, est >= goal ? 'good' : 'warn')}
      ${stat('🎯', 'Registration goal', goal, 'target')}
      ${stat('✅', 'Approved assets', `${done}/${all}`, pending.length ? `${pending.length} pending` : all ? 'complete' : 'no drafts', all && !pending.length ? 'good' : 'warn')}
      ${stat('🚀', 'Live campaigns', live, 'simulated', live ? 'good' : '')}
    </div>
    <div class="two">${barChart('Budget by channel', 'Budget ($)', picked.map((o) => ({ name: label(o), value: o.budget })), '$')}
      ${barChart('Registrations by channel', 'Registrations', picked.map((o) => ({ name: label(o), value: o.estimate })), '')}</div>
    ${channelTable(picked)}
    <div class="two"><div class="card"><h3>Recent activity</h3>${state.audit.slice(-5).reverse().map((l) =>
      `<div class="row"><span>${actionIcon(l.action)} ${esc(l.action)}${l.target ? `: ${esc(l.target)}` : ''}<br><small>${esc(l.user)}</small></span>
       <small>${ago(l.time)}<br>${new Date(l.time).toLocaleString()}</small></div>`).join('') || '<p class="mute">No activity yet.</p>'}
      <p><button class="alt" onclick="openPage('Audit log')">View All Activity</button></p></div>
    <div class="card"><h3>Progress</h3><p>Registration goal: ${Math.round(est / goal * 100)}%</p><progress max="${goal}" value="${est}"></progress>
      <p>Asset approval: ${done} of ${all}</p><progress max="${all || 1}" value="${done}"></progress>
      ${pending.length ? `<p class="mute">Pending: ${pending.join(', ')}</p>` : ''}</div></div>`;
};
async function openPage(p) {
  $('#nav').classList.remove('open');
  go(p);
  if (p !== 'Dashboard') return;
  try { state = await api('state'); sync(); render(); }
  catch { $('#app').innerHTML = `<div class="card">Could not load the dashboard. <button onclick="openPage('Dashboard')">Retry</button></div>`; }
}
const baseRender = render;
render = () => {
  baseRender();
  $('#nav').innerHTML = PAGES.map((p) => `<button ${p === page ? 'aria-current="page"' : ''} onclick="openPage('${p}')">${NAV_ICONS[p]} ${p}</button>`).join('');
};
document.querySelector('header').insertAdjacentHTML('beforeend', `<button id="menu" class="alt" aria-label="Menu" onclick="$('#nav').classList.toggle('open')">☰</button>`);
const baseRecommendations = pages.Recommendations;
pages.Recommendations = () => baseRecommendations()
  .replaceAll('No paid spend', 'Organic: no cost per registration (fixed estimate)')
  .replace(/\$(\d+) per registration/g, 'Paid: $$$1 per registration');
const baseSignOut = signOut;
signOut = () => { state = undefined; page = 'Dashboard'; baseSignOut(); };
// api() already shows the message on screen, so stop the duplicate console error
window.addEventListener('unhandledrejection', (e) => e.preventDefault());
if (state) render();