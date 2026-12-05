/** Forms By Fuad backend: many forms, per-form staff access, Sheet + Drive folder per Operator ID. */
var P = PropertiesService.getScriptProperties();
var MAX_FORMS = 30, MAX_USERS = 25;

/** Run once from the editor (and again after every update). Set ADMIN_KEY in Script properties first. */
function setup() {
  if (String(P.getProperty('ADMIN_KEY') || '').length < 12) throw new Error('Add script property ADMIN_KEY (12+ characters).');
  ids_(); // moves an older single-form install into the new layout
  UrlFetchApp.getRequest('https://docs.google.com'); MailApp.getRemainingDailyQuota();
  SpreadsheetApp.getActiveSpreadsheet(); DriveApp.getRootFolder();
  Logger.log('Setup complete');
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function idFrom_(s) { var m = String(s || '').match(/[-\w]{25,}/); return m ? m[0] : ''; }
function withLock_(fn) { var l = LockService.getScriptLock(); l.waitLock(30000); try { return fn(); } finally { l.releaseLock(); } }

/* ---------- forms ---------- */
function ids_() {
  var raw = P.getProperty('FORM_IDS');
  return raw ? JSON.parse(raw) : migrate_();
}
function migrate_() {
  var m = { name: '', fileId: P.getProperty('FORM_FILE_ID') || '', version: P.getProperty('FORM_VERSION') || '0',
    cfg: { sheet: P.getProperty('SHEET_ID') || '', tab: P.getProperty('TAB') || 'Responses', folder: P.getProperty('FOLDER_ID') || '', notify: P.getProperty('NOTIFY') || '',
      batch: P.getProperty('BATCH') || '', batches: JSON.parse(P.getProperty('BATCHES') || '[]'), infoMode: P.getProperty('INFO_MODE') || 'both' } };
  var form = m.fileId ? JSON.parse(DriveApp.getFileById(m.fileId).getBlob().getDataAsString()) : DEFAULT_FORM;
  if (!m.fileId) m.fileId = DriveApp.createFile('form-main.json', JSON.stringify(form), 'application/json').getId();
  m.name = String(form.title || 'Main form').slice(0, 60); m.title = String(form.title || ''); m.desc = String(form.description || '').slice(0, 200); m.listed = form.settings.listed !== false;
  var old = JSON.parse(P.getProperty('USERS') || '{}');
  Object.keys(old).forEach(function (n) { P.setProperty('U_' + n, JSON.stringify(old[n])); });
  P.setProperty('F_main', JSON.stringify(m)); P.setProperty('FORM_IDS', '["main"]'); P.deleteProperty('USERS');
  return ['main'];
}
function meta_(id) {
  id = String(id || '');
  var s = ids_().indexOf(id) >= 0 && P.getProperty('F_' + id);
  if (!s) throw new Error('Form not found');
  return JSON.parse(s);
}
function saveMeta_(id, m) { P.setProperty('F_' + id, JSON.stringify(m)); }
function cfg_(m) {
  var c = m.cfg || {};
  return { sheet: c.sheet || '', tab: c.tab || 'Responses', folder: c.folder || '', notify: c.notify || '', batch: c.batch || '', batches: c.batches || [], infoMode: c.infoMode || 'both', tabPerBatch: !!c.tabPerBatch };
}
/* Sheet tab for a response: the Training Batch name when "tab per batch" is on, otherwise the chosen tab */
function tabName_(c, batch) {
  var n = c.tabPerBatch && batch ? String(batch).replace(/[\[\]*?:\/\\]/g, '-').replace(/^'+|'+$/g, '').trim().slice(0, 100) : '';
  return n || c.tab;
}
function viewBatch_(c, want) {
  if (want === undefined || want === null) return c.batch;
  want = String(want);
  if (want === '' || c.batches.indexOf(want) >= 0) return want;
  throw new Error('Unknown batch');
}
function loadForm_(id, m) { m = m || meta_(id); return m.fileId ? JSON.parse(DriveApp.getFileById(m.fileId).getBlob().getDataAsString()) : DEFAULT_FORM; }
function saveForm_(id, form) {
  var m = meta_(id), text = JSON.stringify(form);
  if (m.fileId) DriveApp.getFileById(m.fileId).setContent(text);
  else m.fileId = DriveApp.createFile('form-' + id + '.json', text, 'application/json').getId();
  m.title = String(form.title || ''); m.desc = String(form.description || '').slice(0, 200); m.listed = form.settings.listed !== false;
  m.version = String(Date.now()); saveMeta_(id, m);
  return m.version;
}
function slug_(name, list) {
  var base = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'form', id = base, n = 1;
  while (list.indexOf(id) >= 0) id = base + '-' + (++n);
  return id;
}
function blankForm_(name) {
  return { title: name, description: '', settings: { themeColor: '#673ab7', progressBar: true, accepting: true, shuffle: false, listed: true, anotherLink: true, confirmation: 'Your response has been recorded.', closedMessage: 'This form is no longer accepting responses.' },
    sections: [{ id: 's_start', title: '', description: '', after: 'next', items: [
      { id: 'q1', type: 'short', title: 'Operator Id.', required: true, role: 'operatorId' },
      { id: 'q2', type: 'short', title: 'Full Name', required: true, role: 'name' }] }] };
}

function doGet(e) {
  try {
    var id = e && e.parameter && e.parameter.form;
    if (id) {
      var m = meta_(id), form = loadForm_(id, m), why = closedReason_(form, m);
      if (why) return out_({ ok: true, form: { title: form.title, description: '', sections: [], settings: { accepting: false, closedMessage: why, themeColor: form.settings.themeColor } } });
      return out_({ ok: true, form: form });
    }
    var list = [];
    ids_().forEach(function (i) { var m = meta_(i); if (m.listed !== false) list.push({ id: i, title: m.title || m.name, description: m.desc || '' }); });
    return out_({ ok: true, forms: list });
  } catch (err) { console.error(err.message); return out_({ ok: false, error: 'Could not load form' }); }
}

function when_(s) { return s ? new Date(s + ':00+06:00').getTime() : 0; }
function closedReason_(form, m) {
  var s = form.settings, now = Date.now(), c = cfg_(m);
  if (!s.accepting) return s.closedMessage;
  if (s.openFrom && now < when_(s.openFrom)) return 'This form is not open yet.';
  if (s.closeAt && now >= when_(s.closeAt)) return s.closedMessage;
  if (s.maxResponses > 0 && c.sheet) {
    var sh = SpreadsheetApp.openById(c.sheet).getSheetByName(tabName_(c, c.batch));
    if (sh && sh.getLastRow() - 1 >= s.maxResponses) return s.closedMessage;
  }
  return '';
}

/* ---------- who may do what: the server checks role and form access on every request ---------- */
var ALLOW = {
  loadForm: ['owner', 'manager', 'editor', 'viewer'], saveForm: ['owner', 'manager', 'editor'], detail: ['owner', 'manager', 'viewer'], responses: ['owner', 'manager', 'viewer'],
  saveConfig: ['owner', 'manager'], createForm: ['owner'], renameForm: ['owner'], deleteForm: ['owner'], saveUser: ['owner'], deleteUser: ['owner'],
  changePassword: ['manager', 'editor', 'viewer'], logout: ['owner', 'manager', 'editor', 'viewer']
};
var FORM_ACTIONS = { loadForm: 1, saveForm: 1, detail: 1, responses: 1, saveConfig: 1, renameForm: 1, deleteForm: 1 };

function canAccess_(user, id) { return user.role === 'owner' || user.forms === 'all' || (user.forms instanceof Array && user.forms.indexOf(id) >= 0); }

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents), a = body.action;
    if (a === 'submit') return out_(submit_(body));
    if (a === 'login') return out_(withLock_(function () { return login_(body); }));
    if (!ALLOW.hasOwnProperty(a)) throw new Error('Unknown action');
    return out_(withLock_(function () {
      var user = session_(body.token);
      if (ALLOW[a].indexOf(user.role) < 0) throw new Error('Your role cannot do this.');
      if (FORM_ACTIONS[a]) {
        body.formId = String(body.formId || ''); meta_(body.formId);
        if (!canAccess_(user, body.formId)) throw new Error('You do not have access to this form.');
      }
      return ACTIONS[a](body, user);
    }));
  } catch (err) { console.error(err.message); return out_({ ok: false, error: err.message }); }
}

/* ---------- users: one script property per user ---------- */
function userGet_(name) { var s = P.getProperty('U_' + name); return s ? JSON.parse(s) : null; }
function userSet_(name, u) { P.setProperty('U_' + name, JSON.stringify(u)); }
function userNames_() { return Object.keys(P.getProperties()).filter(function (k) { return k.indexOf('U_') === 0; }).map(function (k) { return k.slice(2); }).sort(); }
function userList_() { return userNames_().map(function (n) { var u = userGet_(n); return { name: n, role: u.role, forms: u.forms === undefined ? 'all' : u.forms }; }); }
function hash_(password, salt) {
  var x = String(password);
  for (var i = 0; i < 500; i++) x = Utilities.base64Encode(Utilities.computeHmacSha256Signature(x, salt));
  return x;
}
function tries_(name) {
  var cache = CacheService.getScriptCache(), key = 'fails_' + name, n = Number(cache.get(key) || 0);
  if (n >= 8) throw new Error('Too many wrong attempts. Try again in 10 minutes.');
  return function () { cache.put(key, String(n + 1), 600); };
}
function formsFor_(user) {
  return ids_().filter(function (i) { return canAccess_(user, i); }).map(function (i) { return { id: i, name: meta_(i).name }; });
}
function login_(body) {
  var name = String(body.username || '').toLowerCase().slice(0, 40), pass = String(body.password || '').slice(0, 200);
  var fail = tries_(name), user = null;
  if (name === 'owner') {
    if (P.getProperty('ADMIN_KEY') && pass === P.getProperty('ADMIN_KEY')) user = { name: 'owner', role: 'owner', forms: 'all', stamp: hash_(pass, 'owner') };
  } else {
    var u = /^[a-z0-9._-]{3,30}$/.test(name) ? userGet_(name) : null;
    if (u && hash_(pass, u.salt) === u.hash) user = { name: name, role: u.role, forms: u.forms === undefined ? 'all' : u.forms, stamp: u.hash };
  }
  if (!user) { fail(); throw new Error('Wrong username or password'); }
  var token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('s_' + token, JSON.stringify({ name: user.name, role: user.role, stamp: user.stamp }), 21600);
  var data = { forms: formsFor_(user) };
  if (user.role === 'owner') data.users = userList_();
  return { ok: true, token: token, user: { name: user.name, role: user.role }, data: data };
}
/* A removed user, new role, new password or changed form access takes effect at once */
function session_(token) {
  var raw = CacheService.getScriptCache().get('s_' + String(token || '').slice(0, 100));
  if (raw) {
    var s = JSON.parse(raw);
    if (s.role === 'owner') { if (s.stamp === hash_(P.getProperty('ADMIN_KEY'), 'owner')) return { name: 'owner', role: 'owner', forms: 'all' }; }
    else {
      var u = /^[a-z0-9._-]{3,30}$/.test(s.name) ? userGet_(s.name) : null;
      if (u && u.hash === s.stamp && u.role === s.role) return { name: s.name, role: u.role, forms: u.forms === undefined ? 'all' : u.forms };
    }
  }
  throw new Error('Session ended. Please log in again.');
}

function checkImages_(form) {
  var all = [form.settings.headerImage, form.settings.backgroundImage];
  form.sections.forEach(function (s) { all.push(s.image); s.items.forEach(function (q) { all.push(q.image); }); });
  if (all.some(function (u) { return u && !Core.safeImg(u); })) throw new Error('A picture is not valid.');
}
function openSheet_(c, batch) { return c.sheet && SpreadsheetApp.openById(c.sheet).getSheetByName(tabName_(c, batch)); }

var ACTIONS = {
  logout: function (b) { CacheService.getScriptCache().remove('s_' + b.token); return { ok: true }; },
  loadForm: function (b, user) {
    var m = meta_(b.formId), d = { formId: b.formId, name: m.name };
    if (user.role !== 'viewer') { d.form = loadForm_(b.formId, m); d.version = m.version; }
    if (user.role === 'owner' || user.role === 'manager') d.config = cfg_(m);
    return { ok: true, data: d };
  },
  saveForm: function (b) {
    var f = b.form, m = meta_(b.formId);
    if (!f || !f.settings || !f.sections || !f.sections.length) throw new Error('Invalid form');
    if (b.version !== m.version) throw new Error('Someone else saved the form. Download a backup of your changes, then log in again.');
    if (!Core.questions(f).some(function (q) { return q.role === 'operatorId' && q.type === 'short' && q.required; })) throw new Error('One required short-answer question must be set as "Folder name (Operator ID)".');
    if (JSON.stringify(f).length > 4000000) throw new Error('Pictures are too large in total. Remove some.');
    checkImages_(f);
    return { ok: true, version: saveForm_(b.formId, f) };
  },
  saveConfig: function (b) {
    var c = b.config || {}, sheet = idFrom_(c.sheet), folder = idFrom_(c.folder);
    if (!sheet || !folder) throw new Error('Add a valid Google Sheet link and Drive folder link.');
    SpreadsheetApp.openById(sheet); DriveApp.getFolderById(folder);
    var batches = [].concat(c.batches || []).map(safeName_).filter(String).slice(0, 100), batch = safeName_(c.batch || '');
    if (batch && batches.indexOf(batch) < 0) throw new Error('Choose a batch from the list.');
    if (c.notify && !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(c.notify)) throw new Error('Enter one valid alert email.');
    var m = meta_(b.formId);
    m.cfg = { sheet: sheet, folder: folder, tab: String(c.tab || 'Responses'), notify: String(c.notify || ''), batch: batch, batches: batches, infoMode: ['excel', 'text', 'both'].indexOf(c.infoMode) >= 0 ? c.infoMode : 'both', tabPerBatch: !!c.tabPerBatch };
    saveMeta_(b.formId, m);
    return { ok: true, config: cfg_(m) };
  },
  responses: function (b) {
    var m = meta_(b.formId), c = cfg_(m), batch = viewBatch_(c, b.batch), sh = openSheet_(c, batch), info = { batches: c.batches, tabPerBatch: c.tabPerBatch, batch: batch };
    if (!sh || sh.getLastRow() < 2) return { ok: true, rows: [], batches: info.batches, tabPerBatch: info.tabPerBatch, batch: info.batch };
    var width = sh.getLastColumn(), ids = sh.getRange(1, 1, 1, width).getNotes()[0];
    var count = Math.min(500, sh.getLastRow() - 1), first = sh.getLastRow() - count + 1, values = sh.getRange(first, 1, count, width).getDisplayValues();
    var qs = Core.questions(loadForm_(b.formId, m));
    function col(role) { var q = qs.filter(function (x) { return x.role === role; })[0]; return q ? ids.indexOf(q.id) : -1; }
    var at = { time: ids.indexOf('_time'), batch: ids.indexOf('_batch'), id: col('operatorId'), name: col('name'), folder: ids.indexOf('_folder') };
    return { ok: true, rows: values.map(function (r, n) { var o = { row: first + n }; for (var k in at) o[k] = at[k] < 0 ? '' : r[at[k]]; return o; }).reverse(), batches: info.batches, tabPerBatch: info.tabPerBatch, batch: info.batch };
  },
  detail: function (b) {
    var c = cfg_(meta_(b.formId)), sh = openSheet_(c, viewBatch_(c, b.batch)), row = Number(b.row);
    if (!sh || !(row >= 2 && row <= sh.getLastRow()) || row % 1) throw new Error('Response not found.');
    var w = sh.getLastColumn(), head = sh.getRange(1, 1, 1, w), ids = head.getNotes()[0], titles = head.getDisplayValues()[0], vals = sh.getRange(row, 1, 1, w).getDisplayValues()[0], pairs = [];
    for (var i = 0; i < w; i++) if (ids[i]) pairs.push([titles[i], vals[i]]);
    return { ok: true, pairs: pairs };
  },
  createForm: function (b) {
    var name = String(b.name || '').trim().slice(0, 60), list = ids_();
    if (!name) throw new Error('Type a name for the new form.');
    if (list.length >= MAX_FORMS) throw new Error('Maximum ' + MAX_FORMS + ' forms.');
    var src;
    if (b.copyFrom) { src = loadForm_(String(b.copyFrom)); src.title = name; } else src = blankForm_(name);
    var id = slug_(name, list);
    saveMeta_(id, { name: name, fileId: '', version: '0', cfg: { sheet: '', tab: safeName_(name).slice(0, 50) || 'Responses', folder: '', notify: '', batch: '', batches: [], infoMode: 'both' } });
    list.push(id); P.setProperty('FORM_IDS', JSON.stringify(list));
    saveForm_(id, src);
    return { ok: true, id: id, forms: formsFor_({ role: 'owner' }) };
  },
  renameForm: function (b) {
    var name = String(b.name || '').trim().slice(0, 60), m = meta_(b.formId);
    if (!name) throw new Error('Type a name.');
    m.name = name; saveMeta_(b.formId, m);
    return { ok: true, forms: formsFor_({ role: 'owner' }) };
  },
  deleteForm: function (b) {
    var list = ids_(), m = meta_(b.formId);
    if (list.length < 2) throw new Error('Keep at least one form.');
    list.splice(list.indexOf(b.formId), 1); P.setProperty('FORM_IDS', JSON.stringify(list)); P.deleteProperty('F_' + b.formId);
    try { if (m.fileId) DriveApp.getFileById(m.fileId).setTrashed(true); } catch (e) { console.error(e.message); }
    userNames_().forEach(function (n) { var u = userGet_(n); if (u.forms instanceof Array) { u.forms = u.forms.filter(function (x) { return x !== b.formId; }); userSet_(n, u); } });
    return { ok: true, forms: formsFor_({ role: 'owner' }), users: userList_() };
  },
  saveUser: function (b) {
    var name = String(b.username || '').toLowerCase(), names = userNames_();
    if (!/^[a-z0-9._-]{3,30}$/.test(name) || name === 'owner') throw new Error('Username: 3-30 letters, numbers, . _ - (not "owner").');
    if (String(b.password || '').length < 10) throw new Error('Password needs 10 or more characters.');
    if (['manager', 'editor', 'viewer'].indexOf(b.role) < 0) throw new Error('Choose a role.');
    if (names.indexOf(name) < 0 && names.length >= MAX_USERS) throw new Error('Maximum ' + MAX_USERS + ' users.');
    var forms = 'all';
    if (!b.allForms) {
      var all = ids_(); forms = [].concat(b.forms || []).filter(function (x) { return all.indexOf(x) >= 0; });
      if (!forms.length) throw new Error('Choose at least one form, or "All forms".');
    }
    var salt = Utilities.getUuid();
    userSet_(name, { role: b.role, forms: forms, salt: salt, hash: hash_(b.password, salt) });
    return { ok: true, users: userList_() };
  },
  deleteUser: function (b) { var n = String(b.username || ''); if (/^[a-z0-9._-]{3,30}$/.test(n)) P.deleteProperty('U_' + n); return { ok: true, users: userList_() }; },
  changePassword: function (b, user) {
    var u = userGet_(user.name), fail = tries_(user.name);
    if (hash_(b.oldPassword, u.salt) !== u.hash) { fail(); throw new Error('Current password is wrong.'); }
    if (String(b.newPassword || '').length < 10) throw new Error('Password needs 10 or more characters.');
    u.salt = Utilities.getUuid(); u.hash = hash_(b.newPassword, u.salt);
    userSet_(user.name, u);
    return { ok: true };
  }
};

/* Leading apostrophe: keeps 017... zeros and blocks formula injection */
function cell_(s) { return s === '' ? '' : "'" + String(s).slice(0, 49000); }
function safeName_(s) { return String(s).replace(/[\\\/:*?"<>|\x00-\x1f]/g, '-').trim().slice(0, 100); }
function child_(parent, name) { var f = parent.getFoldersByName(name); return f.hasNext() ? f.next() : parent.createFolder(name); }

function alreadySent_(sheetId, tab, qid, value) {
  var sh = SpreadsheetApp.openById(sheetId).getSheetByName(tab);
  if (!sh || sh.getLastRow() < 2) return false;
  var i = sh.getRange(1, 1, 1, sh.getLastColumn()).getNotes()[0].indexOf(qid);
  return i >= 0 && sh.getRange(2, i + 1, sh.getLastRow() - 1, 1).getDisplayValues().some(function (r) { return safeName_(r[0]).toLowerCase() === value.toLowerCase(); });
}

/* Question | Answer file in the operator folder */
function saveInfo_(folder, base, cols, mode) {
  if (mode !== 'excel') folder.createFile(base + '.txt', cols.map(function (c) { return 'Q: ' + c.title + '\nA: ' + c.value; }).join('\n\n'), 'text/plain');
  if (mode === 'text') return;
  var temp = SpreadsheetApp.create(base), sh = temp.getSheets()[0];
  var rows = [['Question', 'Answer']].concat(cols.map(function (c) { return [cell_(c.title), cell_(c.value)]; }));
  sh.getRange(1, 1, rows.length, 2).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.getRange(1, 1, 1, 2).setFontWeight('bold'); sh.setColumnWidth(1, 300); sh.setColumnWidth(2, 450);
  SpreadsheetApp.flush();
  try {
    var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + temp.getId() + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    folder.createFile(res.getBlob().setName(base + '.xlsx'));
    DriveApp.getFileById(temp.getId()).setTrashed(true);
  } catch (e) {
    console.error('Excel export failed, keeping Google Sheet copy: ' + e.message);
    DriveApp.getFileById(temp.getId()).moveTo(folder);
  }
}

function submit_(body) {
  if (body.website) return { ok: true }; // spam trap
  var fid = String(body.formId || ids_()[0]), m = meta_(fid), c = cfg_(m), tab = tabName_(c, c.batch);
  var form = loadForm_(fid, m), answers = body.answers || {};
  if (!c.sheet || !c.folder) throw new Error('The form is not connected to a Sheet and folder yet.');
  // Validate on the server along the same section path
  var active = {}, total = 0, files = [];
  Core.path(form, answers).forEach(function (i) {
    form.sections[i].items.forEach(function (q) {
      if (Core.STATIC[q.type]) return;
      var v = answers[q.id];
      if (q.type === 'file' && v) v.forEach(function (f) { f.size = Math.floor(String(f.data || '').length * 3 / 4) - (/==$/.test(f.data) ? 2 : /=$/.test(f.data) ? 1 : 0); total += f.size; });
      var err = Core.check(q, v);
      if (err) throw new Error(q.title + ': ' + err);
      if (!Core.empty(v)) { active[q.id] = v; if (q.type === 'file') files.push(q); }
    });
  });
  if (total > Core.MAX_TOTAL_MB * 1048576) throw new Error('Files are too large');

  return withLock_(function () {
    var cache = CacheService.getScriptCache(), key = 'sub_' + fid + '_' + String(body.submissionId).slice(0, 60);
    if (cache.get(key)) return { ok: true };
    var why = closedReason_(form, m);
    if (why) throw new Error(why);

    var all = Core.questions(form);
    var idQ = all.filter(function (q) { return q.role === 'operatorId'; })[0];
    var opId = safeName_((idQ && active[idQ.id]) || '');
    if (!opId) throw new Error('Operator Id is missing');
    if (form.settings.onePerId && alreadySent_(c.sheet, tab, idQ.id, opId)) throw new Error('A response for this Operator Id already exists. Contact your supervisor.');

    var parent = DriveApp.getFolderById(c.folder);
    if (c.batch) parent = child_(parent, c.batch);
    var folder = child_(parent, opId);
    var stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd HH-mm-ss');

    files.forEach(function (q) {
      active[q.id] = active[q.id].map(function (f, n) {
        var ext = String(f.name).split('.').pop().toLowerCase();
        var name = safeName_(opId + ' - ' + q.title) + (n ? ' ' + (n + 1) : '') + ' (' + stamp + ').' + ext;
        var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(f.data), f.type || 'application/octet-stream', name));
        return { name: name, url: file.getUrl() };
      });
    });

    var cols = [{ id: '_time', title: 'Timestamp', value: stamp }, { id: '_batch', title: 'Training Batch', value: c.batch }]
      .concat(all.map(function (q) { return { id: q.id, title: q.title, value: Core.toText(q, active[q.id]) }; }))
      .concat([{ id: '_folder', title: 'Drive Folder', value: folder.getUrl() }]);

    saveInfo_(folder, opId + ' - Answers (' + stamp + ')', cols, c.infoMode);
    writeRow_(SpreadsheetApp.openById(c.sheet), tab, cols); // last, so a failed save leaves no row
    cache.put(key, '1', 21600);

    if (c.notify) try { MailApp.sendEmail(c.notify, 'New response (' + m.name + '): ' + opId, 'Form: ' + m.name + '\nOperator Id: ' + opId + '\nBatch: ' + (c.batch || '-') + '\nFolder: ' + folder.getUrl()); } catch (e) { console.error(e.message); }
    return { ok: true };
  });
}

/* Columns are tracked by question id, so renaming or reordering questions keeps old data aligned */
function writeRow_(ss, tab, cols) {
  var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
  var width = sh.getLastColumn();
  var ids = width ? sh.getRange(1, 1, 1, width).getNotes()[0] : [];
  if (width && !ids.some(String)) throw new Error('Choose an empty tab. This tab already has other data.');
  var row = ids.map(function () { return ''; });
  cols.forEach(function (c) {
    var i = ids.indexOf(c.id);
    if (i < 0) { i = ids.length; ids.push(c.id); sh.getRange(1, i + 1).setNote(c.id).setFontWeight('bold'); sh.setFrozenRows(1); }
    sh.getRange(1, i + 1).setValue(cell_(c.title));
    row[i] = cell_(c.value);
  });
  for (var k = 0; k < ids.length; k++) if (row[k] === undefined) row[k] = '';
  sh.appendRow(row);
}
