// ── State ─────────────────────────────────────────────────────────────────────
var currentUser = null;
var projects    = [];
var picked      = [];
var curId       = null;
var renameId    = null;
var deleteId    = null;
var authMode    = 'signin';

// ── API ───────────────────────────────────────────────────────────────────────
async function api(method, url, body) {
  try {
    var opts = { method: method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    var res = await fetch(url, opts);
    return res.json();
  } catch (err) {
    return { error: 'Network error: ' + err.message };
  }
}

// ── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  // Sticky nav shadow on scroll
  window.addEventListener('scroll', function () {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 10);
  });
  var data = await api('GET', '/api/auth/me');
  if (data.user) currentUser = data.user;
  showDashboard();
}

// ── Mobile menu ───────────────────────────────────────────────────────────────
function toggleMobileMenu() {
  var menu = document.getElementById('mobileMenu');
  var btn  = document.getElementById('hamburger');
  var open = menu.classList.toggle('open');
  btn.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', open);
}
function closeMobileMenu() {
  document.getElementById('mobileMenu').classList.remove('open');
  document.getElementById('hamburger').classList.remove('open');
  document.getElementById('hamburger').setAttribute('aria-expanded', 'false');
}

// ── Routing ───────────────────────────────────────────────────────────────────
function showDashboard() {
  document.getElementById('authPage').style.display  = 'none';
  document.getElementById('dashPage').style.display  = 'block';
  closeMobileMenu();
  refreshDashboard();
}

function showAuth(mode) {
  switchTab(mode || 'signin');
  document.getElementById('dashPage').style.display  = 'none';
  document.getElementById('authPage').style.display  = 'block';
  closeMobileMenu();
  setTimeout(function () {
    var el = document.getElementById('authEmail');
    if (el) el.focus();
  }, 120);
}

// ── Auth tabs ─────────────────────────────────────────────────────────────────
function switchTab(mode) {
  authMode = mode;
  var isReg = mode === 'register';
  var tsi = document.getElementById('tabSignin');
  var trg = document.getElementById('tabRegister');
  tsi.classList.toggle('active', !isReg);
  tsi.setAttribute('aria-selected', !isReg);
  trg.classList.toggle('active', isReg);
  trg.setAttribute('aria-selected', isReg);
  document.getElementById('fieldUsername').style.display = isReg ? 'block' : 'none';
  document.getElementById('fieldConfirm').style.display  = isReg ? 'block' : 'none';
  document.getElementById('authBtn').textContent         = isReg ? 'Create Account' : 'Sign In';
  document.getElementById('authSubtitle').textContent    = isReg ? 'Create your free account' : 'Sign in to manage your deployments';
  document.getElementById('emailLabel').textContent      = isReg ? 'Email' : 'Username / Email';
  document.getElementById('authEmail').placeholder       = isReg ? 'you@email.com' : 'vikas';
  document.getElementById('authSwitch').innerHTML        = isReg
    ? 'Already have an account? <a href="#" onclick="switchTab(\'signin\');return false">Sign in</a>'
    : 'Don\'t have an account? <a href="#" onclick="switchTab(\'register\');return false">Register here</a>';
  setAuthError('');
}

function setAuthError(msg) {
  var el = document.getElementById('authError');
  var msgEl = document.getElementById('authErrorMsg');
  if (msg) { msgEl.textContent = msg; el.classList.add('on'); }
  else { el.classList.remove('on'); }
}

// ── Dashboard refresh ─────────────────────────────────────────────────────────
async function refreshDashboard() {
  var loggedIn = !!currentUser;

  // Nav right
  var navRight = document.getElementById('navRight');
  if (loggedIn) {
    var initials = (currentUser.email || 'U').charAt(0).toUpperCase();
    navRight.innerHTML =
      '<div class="nav-user">' +
        '<div class="nav-avatar" aria-hidden="true">' + initials + '</div>' +
        '<span class="nav-email" title="' + esc(currentUser.email) + '">' + esc(currentUser.email) + '</span>' +
        (projects.length ? '<span class="nav-badge">' + projects.length + ' site' + (projects.length !== 1 ? 's' : '') + '</span>' : '') +
      '</div>' +
      '<button class="btn btn-ghost btn-sm" onclick="signOut()">Sign Out</button>';
  } else {
    navRight.innerHTML =
      '<button class="btn btn-ghost btn-sm" onclick="showAuth(\'register\')">Register</button>' +
      '<button class="btn btn-primary btn-sm" onclick="showAuth(\'signin\')">Sign In</button>';
  }

  // Mobile menu footer
  var mf = document.getElementById('mobileMenuFooter');
  if (loggedIn) {
    mf.innerHTML =
      '<div style="font-size:.8rem;color:var(--muted2);padding:4px 0">' + esc(currentUser.email) + '</div>' +
      '<button class="btn btn-ghost btn-full" onclick="signOut();closeMobileMenu()">Sign Out</button>';
  } else {
    mf.innerHTML =
      '<button class="btn btn-ghost btn-full" onclick="showAuth(\'register\');closeMobileMenu()">Register</button>' +
      '<button class="btn btn-primary btn-full" onclick="showAuth(\'signin\');closeMobileMenu()">Sign In</button>';
  }

  // Hero actions
  var ha = document.getElementById('heroActions');
  if (ha) ha.style.display = loggedIn ? 'none' : 'flex';

  // Sections
  document.getElementById('deploySection').style.display = loggedIn ? 'block' : 'none';
  document.getElementById('lockMsg').style.display       = loggedIn ? 'none'  : 'block';
  document.getElementById('sitesSec').style.display      = loggedIn ? 'block' : 'none';

  if (loggedIn) {
    var data = await api('GET', '/api/projects');
    projects = data.projects || [];
  } else {
    projects = [];
  }

  renderSites();
  updateStats();
}

// ── Auth handler ──────────────────────────────────────────────────────────────
async function handleAuth() {
  var email = document.getElementById('authEmail').value.trim();
  var pass  = document.getElementById('authPass').value;
  setAuthError('');

  if (!email || !pass) { setAuthError('Please fill in all fields.'); return; }

  var btn = document.getElementById('authBtn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner"></div> ' + (authMode === 'register' ? 'Creating…' : 'Signing in…');

  if (authMode === 'register') {
    var username = document.getElementById('authUsername').value.trim();
    var confirm  = document.getElementById('authConfirm').value;
    if (!username) { setAuthError('Username is required.'); btn.disabled = false; btn.textContent = 'Create Account'; return; }
    if (pass !== confirm) { setAuthError('Passwords do not match.'); btn.disabled = false; btn.textContent = 'Create Account'; return; }
    if (pass.length < 6)  { setAuthError('Password must be at least 6 characters.'); btn.disabled = false; btn.textContent = 'Create Account'; return; }

    var data = await api('POST', '/api/auth/register', { username: username, email: email, password: pass });
    if (data.error) { setAuthError(data.error); btn.disabled = false; btn.textContent = 'Create Account'; return; }

    // Auto sign in after register
    var si = await api('POST', '/api/auth/signin', { email: username, password: pass });
    if (si.error) si = await api('POST', '/api/auth/signin', { email: email, password: pass });
    if (si.error) { toast('Account created! Please sign in.', 'ok'); switchTab('signin'); btn.disabled = false; return; }
    currentUser = { email: si.email };
    toast('Welcome to Deployed, ' + si.email + '! 🎉', 'ok');
    showDashboard();
    return;
  }

  var data = await api('POST', '/api/auth/signin', { email: email, password: pass });
  btn.disabled = false; btn.textContent = 'Sign In';
  if (data.error) { setAuthError(data.error); return; }
  currentUser = { email: data.email };
  document.getElementById('authEmail').value = '';
  document.getElementById('authPass').value  = '';
  toast('Welcome back! 👋', 'ok');
  showDashboard();
}

async function signOut() {
  await api('POST', '/api/auth/signout');
  currentUser = null;
  projects = [];
  toast('Signed out successfully', 'info');
  refreshDashboard();
}

// ── File handling ─────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', function () {
  var fi = document.getElementById('fi');
  var dz = document.getElementById('dz');
  if (fi && dz) {
    fi.addEventListener('change', function (e) { picked = Array.from(e.target.files); onPick(); });
    dz.addEventListener('dragover',  function (e) { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', function (e) { if (!dz.contains(e.relatedTarget)) dz.classList.remove('over'); });
    dz.addEventListener('drop', function (e) {
      e.preventDefault(); dz.classList.remove('over');
      picked = Array.from(e.dataTransfer.files); onPick();
    });
    dz.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') fi.click(); });
  }
  // Enter key on auth inputs
  ['authEmail','authPass','authConfirm','authUsername'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('keydown', function (e) { if (e.key === 'Enter') handleAuth(); });
  });
  // Enter key on rename
  var ri = document.getElementById('renameInput');
  if (ri) ri.addEventListener('keydown', function (e) { if (e.key === 'Enter') confirmRename(); });
});

function onPick() {
  if (!picked.length) return;
  var total = picked.reduce(function (a, f) { return a + f.size; }, 0);
  var names = picked.map(function (f) { return f.name; }).join(', ');
  document.getElementById('ftxt').textContent =
    picked.length + ' file' + (picked.length > 1 ? 's' : '') + ' · ' + fmtBytes(total) +
    ' — ' + (names.length > 60 ? names.slice(0, 60) + '…' : names);
  document.getElementById('finfo').classList.add('on');

  var pname = document.getElementById('pname');
  if (!pname.value)
    pname.value = picked[0].name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9]/gi, '-').toLowerCase();

  var sel = document.getElementById('esel');
  sel.innerHTML = '<option value="">— auto-detect index.html —</option>';
  picked.filter(function (f) { return /\.html?$/i.test(f.name); }).forEach(function (f) {
    var o = document.createElement('option');
    o.value = f.name; o.textContent = f.name; sel.appendChild(o);
  });
}

// ── Inline assets ─────────────────────────────────────────────────────────────
function inlineAssets(html, fileData) {
  var lookup = function (val) {
    if (!val || val.startsWith('http') || val.startsWith('data:') || val.startsWith('//')) return null;
    var clean = val.split('?')[0].split('#')[0];
    return fileData[clean] || fileData[clean.split('/').pop()] || null;
  };
  return html
    .replace(/\bsrc\s*=\s*"([^"]+)"/gi,  function (m, v) { var d = lookup(v); return d ? 'src="' + d + '"' : m; })
    .replace(/\bsrc\s*=\s*'([^']+)'/gi,  function (m, v) { var d = lookup(v); return d ? "src='" + d + "'" : m; })
    .replace(/\bhref\s*=\s*"([^"]+)"/gi, function (m, v) {
      if (v.startsWith('#') || v.startsWith('mailto') || v.startsWith('javascript')) return m;
      var d = lookup(v); return d ? 'href="' + d + '"' : m;
    })
    .replace(/\bhref\s*=\s*'([^']+)'/gi, function (m, v) {
      if (v.startsWith('#') || v.startsWith('mailto') || v.startsWith('javascript')) return m;
      var d = lookup(v); return d ? "href='" + d + "'" : m;
    })
    .replace(/url\(\s*["']?([^"')]+)["']?\s*\)/gi, function (m, v) {
      var d = lookup(v); return d ? 'url(' + d + ')' : m;
    });
}

// ── Deploy ────────────────────────────────────────────────────────────────────
async function deploy() {
  if (!picked.length) { toast('Please select files first', 'err'); return; }
  if (!currentUser)   { toast('Please sign in first', 'err'); return; }

  var name  = document.getElementById('pname').value.trim() || 'site-' + Date.now();
  var epref = document.getElementById('esel').value;
  var size  = picked.reduce(function (a, f) { return a + f.size; }, 0);
  var dbtn  = document.getElementById('dbtn');
  var prog  = document.getElementById('prog');
  var bar   = document.getElementById('bar');

  dbtn.disabled = true;
  dbtn.innerHTML = '<div class="spinner"></div> Deploying…';
  prog.classList.add('on');
  document.getElementById('pname2').textContent = name;
  document.getElementById('log').innerHTML = '';
  document.getElementById('bar').parentElement.setAttribute('aria-valuenow', '0');

  var setp = function (p, l) {
    bar.style.width = p + '%';
    bar.parentElement.setAttribute('aria-valuenow', p);
    document.getElementById('pstatus').textContent = l;
  };
  var addlog = function (cls, txt) {
    var s = document.createElement('span');
    s.className = 'log-' + cls; s.textContent = txt;
    var el = document.getElementById('log');
    el.appendChild(s); el.scrollTop = el.scrollHeight;
  };

  await wait(150); setp(10, 'Reading files…');
  addlog('info', '→ Loading ' + picked.length + ' file(s)…');

  var fileData = {};
  try {
    await Promise.all(picked.map(function (f) {
      return new Promise(function (res, rej) {
        var r = new FileReader();
        r.onload = function (e) { fileData[f.name] = e.target.result; res(); };
        r.onerror = rej;
        r.readAsDataURL(f);
      });
    }));
  } catch (e) {
    addlog('err', 'Failed to read files: ' + e.message);
    setp(0, 'Failed'); resetDeployBtn(); return;
  }

  await wait(200); setp(35, 'Finding entry HTML…');
  addlog('ok', '✓ ' + picked.length + ' file(s) loaded (' + fmtBytes(size) + ')');

  var htmlFiles = picked.filter(function (f) { return /\.html?$/i.test(f.name); });
  if (!htmlFiles.length) {
    addlog('err', '✗ No .html file found');
    setp(0, 'Failed'); resetDeployBtn(); toast('No HTML file found', 'err'); return;
  }

  var entry = htmlFiles.find(function (f) { return f.name === epref; })
    || htmlFiles.find(function (f) { return /^index\.html?$/i.test(f.name); })
    || htmlFiles[0];

  addlog('info', '→ Entry: ' + entry.name);
  await wait(250); setp(58, 'Embedding assets…');

  var rawHtml = await entry.text();
  var patched = inlineAssets(rawHtml, fileData);
  addlog('ok', '✓ Assets inlined');

  await wait(200); setp(78, 'Saving to database…');
  addlog('info', '→ Uploading…');

  var data = await api('POST', '/api/projects', {
    name: name, entryFile: entry.name, htmlContent: patched, fileSize: size
  });

  if (data.error) {
    addlog('err', '✗ ' + data.error);
    setp(0, 'Failed'); resetDeployBtn(); toast('Deploy failed: ' + data.error, 'err'); return;
  }

  setp(100, 'Live! 🎉');
  addlog('ok', '✓ Live at: ' + window.location.origin + '/preview/' + data.project._id);
  toast('🚀 ' + name + ' is live!', 'ok');

  await wait(400);
  await refreshDashboard();
  openPreview(data.project._id);
  resetDeployBtn();

  document.getElementById('pname').value = '';
  document.getElementById('esel').innerHTML = '<option value="">— auto-detect index.html —</option>';
  document.getElementById('finfo').classList.remove('on');
  document.getElementById('fi').value = '';
  picked = [];

  setTimeout(function () {
    prog.classList.remove('on');
    bar.style.width = '0%';
    document.getElementById('log').innerHTML = '';
  }, 4000);
}

function resetDeployBtn() {
  var btn = document.getElementById('dbtn');
  btn.disabled = false;
  btn.innerHTML = '⚡ Deploy & Go Live';
}

// ── Preview modal ─────────────────────────────────────────────────────────────
function openPreview(id) {
  curId = id;
  var project = projects.find(function (p) { return p._id === id; });
  document.getElementById('mname').textContent = project ? project.name : 'Preview';
  document.getElementById('msub').textContent  = project ? '· ' + project.entryFile : '';
  var frame = document.getElementById('frame');
  frame.removeAttribute('srcdoc');
  frame.src = '/api/projects/' + id + '/html';
  document.getElementById('ov').classList.add('on');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('ov').classList.remove('on');
  document.getElementById('frame').src = 'about:blank';
  document.body.style.overflow = '';
}

function openInNewTab() {
  if (curId) window.open('/preview/' + curId, '_blank');
}

async function downloadSite() {
  if (!curId) return;
  var res  = await fetch('/api/projects/' + curId + '/html');
  var html = await res.text();
  var project = projects.find(function (p) { return p._id === curId; });
  var blob = new Blob([html], { type: 'text/html' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (project ? project.name : 'site') + '.html';
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  toast('Downloaded!', 'ok');
}

function copyPreviewUrl() {
  if (!curId) return;
  navigator.clipboard.writeText(window.location.origin + '/preview/' + curId)
    .then(function () { toast('URL copied to clipboard!', 'ok'); });
}

// ── Rename modal ──────────────────────────────────────────────────────────────
function openRename(id, currentName) {
  renameId = id;
  document.getElementById('renameInput').value = currentName;
  document.getElementById('renameOv').classList.add('on');
  document.body.style.overflow = 'hidden';
  setTimeout(function () {
    var el = document.getElementById('renameInput');
    el.focus(); el.select();
  }, 100);
}

function closeRename() {
  document.getElementById('renameOv').classList.remove('on');
  document.body.style.overflow = '';
  renameId = null;
}

async function confirmRename() {
  var newName = document.getElementById('renameInput').value.trim();
  if (!newName) { toast('Name cannot be empty', 'err'); return; }
  var proj = projects.find(function (p) { return p._id === renameId; }) || {};
  var data = await api('PUT', '/api/projects/' + renameId, {
    name: newName, entryFile: proj.entryFile || 'index.html'
  });
  if (data.error) { toast(data.error, 'err'); return; }
  toast('Renamed to "' + newName + '"', 'ok');
  closeRename();
  refreshDashboard();
}

// ── Delete confirm modal ──────────────────────────────────────────────────────
function openDelete(id, name) {
  deleteId = id;
  document.getElementById('deleteName').textContent = name;
  document.getElementById('deleteOv').classList.add('on');
  document.body.style.overflow = 'hidden';
}

function closeDelete() {
  document.getElementById('deleteOv').classList.remove('on');
  document.body.style.overflow = '';
  deleteId = null;
}

async function confirmDelete() {
  if (!deleteId) return;
  var data = await api('DELETE', '/api/projects/' + deleteId);
  if (data.ok) { toast('Site deleted', 'info'); closeDelete(); refreshDashboard(); }
  else { toast(data.error || 'Failed to delete', 'err'); }
}

// ── Sites list ────────────────────────────────────────────────────────────────
function renderSites() {
  var g = document.getElementById('sg');
  var countEl = document.getElementById('sitesCount');
  if (countEl) countEl.textContent = projects.length ? projects.length + ' site' + (projects.length !== 1 ? 's' : '') : '';

  if (!projects.length) {
    g.innerHTML =
      '<div class="empty-state">' +
        '<span class="empty-icon" aria-hidden="true">🚀</span>' +
        '<div class="empty-title">No sites yet</div>' +
        '<p class="empty-desc">Deploy your first project using the form above.</p>' +
      '</div>';
    return;
  }

  g.innerHTML = projects.map(function (s) {
    var url = window.location.origin + '/preview/' + s._id;
    return '<div class="site-row" role="listitem">' +
      '<div style="min-width:0">' +
        '<div class="site-name">' + esc(s.name) + '</div>' +
        '<div class="site-url" onclick="copyUrl(\'' + s._id + '\')" title="Click to copy URL" role="button" tabindex="0">' + esc(url) + '</div>' +
        '<div class="site-quick-btns">' +
          '<button class="site-preview-link" onclick="openPreview(\'' + s._id + '\')" aria-label="Preview ' + esc(s.name) + '">▶ Preview</button>' +
          '<span style="color:var(--border2)">·</span>' +
          '<button class="site-preview-link" onclick="window.open(\'/preview/' + s._id + '\',\'_blank\')" aria-label="Open ' + esc(s.name) + ' in new tab">↗ Open</button>' +
        '</div>' +
      '</div>' +
      '<div class="site-meta">' + fmtBytes(s.fileSize) + '<br>' + ago(s.createdAt) + '</div>' +
      '<div class="badge badge-live">live</div>' +
      '<div class="site-actions">' +
        '<button class="btn-icon" title="Preview" aria-label="Preview" onclick="openPreview(\'' + s._id + '\')">👁</button>' +
        '<button class="btn-icon" title="Copy URL" aria-label="Copy URL" onclick="copyUrl(\'' + s._id + '\')">📋</button>' +
        '<button class="btn-icon" title="Rename" aria-label="Rename" onclick="openRename(\'' + s._id + '\',\'' + esc(s.name) + '\')">✏️</button>' +
        '<button class="btn-icon danger" title="Delete" aria-label="Delete" onclick="openDelete(\'' + s._id + '\',\'' + esc(s.name) + '\')">🗑</button>' +
      '</div>' +
    '</div>';
  }).join('');

  // Keyboard support for URL copy
  g.querySelectorAll('.site-url').forEach(function (el) {
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') el.click(); });
  });
}

function updateStats() {
  document.getElementById('sN').textContent = projects.length;
  document.getElementById('sD').textContent = projects.length;
  document.getElementById('sS').textContent = fmtBytes(
    projects.reduce(function (a, s) { return a + (s.fileSize || 0); }, 0)
  );
}

function copyUrl(id) {
  navigator.clipboard.writeText(window.location.origin + '/preview/' + id)
    .then(function () { toast('URL copied!', 'ok'); });
}

// ── Utils ─────────────────────────────────────────────────────────────────────
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

function fmtBytes(b) {
  if (!b) return '0 B';
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}

function ago(iso) {
  var m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return m + 'm ago';
  var h = Math.floor(m / 60);
  if (h < 24) return h + 'h ago';
  return Math.floor(h / 24) + 'd ago';
}

function esc(s) {
  return String(s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

var _toastTimer = null;
function toast(msg, type) {
  var el = document.getElementById('toast');
  el.className = 'toast t-' + (type || 'ok');
  document.getElementById('tmsg').textContent = msg;
  el.classList.add('on');
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function () { el.classList.remove('on'); }, 4000);
}

// ── Keyboard shortcuts ────────────────────────────────────────────────────────
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    closeModal();
    closeRename();
    closeDelete();
  }
});

init();
