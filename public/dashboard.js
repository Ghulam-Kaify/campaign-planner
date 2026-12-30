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
pages.Dashboard = () => {
  if (!state.brief) return empty('No campaign yet.', 'Event brief');
  const picked = state.options.filter((o) => o.selected);
  const total = +state.brief.budget, goal = +state.brief.goal;
  const spent = picked.reduce((t, o) => t + o.budget, 0), est = picked.reduce((t, o) => t + o.estimate, 0);
  const all = state.assets.length, pending = state.assets.filter((a) => a.status !== 'approved').map((a) => a.id);
  const done = all - pending.length, live = state.live.length;
  const stat = (icon, label, value, note, cls = '') => `<div class="card ${cls}"><small>${icon} ${label}</small><b>${value}</b><small>${note}</small></div>`;
  const stages = [['Brief', true], ['Plan', state.planApproved], ['Assets', all > 0 && !pending.length], ['Launch', live > 0]];
  return `<p class="mute">${esc(state.brief.title)}</p>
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
    <div class="two">${barChart('Budget by channel', 'Budget ($)', picked.map((o) => ({ name: o.channel, value: o.budget })), '$')}
      ${barChart('Registrations by channel', 'Registrations', picked.map((o) => ({ name: o.channel, value: o.estimate })), '')}</div>
    <div class="two"><div class="card"><h3>Recent activity</h3>${state.audit.slice(-5).reverse().map((l) =>
      `<div class="row"><span>${actionIcon(l.action)} ${esc(l.action)}${l.target ? `: ${esc(l.target)}` : ''}<br><small>${esc(l.user)}</small></span>
       <small title="${new Date(l.time).toLocaleString()}">${ago(l.time)}</small></div>`).join('') || '<p class="mute">No activity yet.</p>'}
      <p><button class="alt" onclick="openPage('Audit log')">View full audit log</button></p></div>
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
if (state) render();
