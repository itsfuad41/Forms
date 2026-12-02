/** Backend: saves responses to the selected Sheet and a Drive folder per Operator ID. */
var P = PropertiesService.getScriptProperties();

/** Run once from the editor. Set ADMIN_KEY in Project Settings > Script properties first. */
function setup() {
  if (String(P.getProperty('ADMIN_KEY') || '').length < 12) throw new Error('Add script property ADMIN_KEY (12+ characters).');
  if (!P.getProperty('FORM_FILE_ID')) saveForm_(DEFAULT_FORM);
  UrlFetchApp.getRequest('https://docs.google.com'); MailApp.getRemainingDailyQuota();
  SpreadsheetApp.getActiveSpreadsheet(); DriveApp.getRootFolder();
  Logger.log('Setup complete');
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function loadForm_() {
  var id = P.getProperty('FORM_FILE_ID');
  return id ? JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString()) : DEFAULT_FORM;
}
function saveForm_(form) {
  var id = P.getProperty('FORM_FILE_ID'), text = JSON.stringify(form);
  if (id) DriveApp.getFileById(id).setContent(text);
  else P.setProperty('FORM_FILE_ID', DriveApp.createFile('form-definition.json', text, 'application/json').getId());
}
function idFrom_(s) { var m = String(s || '').match(/[-\w]{25,}/); return m ? m[0] : ''; }

function doGet() {
  try {
    var form = loadForm_(), why = closedReason_(form);
    if (why) return out_({ ok: true, form: { title: form.title, description: '', sections: [], settings: { accepting: false, closedMessage: why, themeColor: form.settings.themeColor } } });
    return out_({ ok: true, form: form });
  } catch (e) { console.error(e); return out_({ ok: false, error: 'Could not load form' }); }
}

function when_(s) { return s ? new Date(s + ':00+06:00').getTime() : 0; }
function closedReason_(form) {
  var s = form.settings, now = Date.now();
  if (!s.accepting) return s.closedMessage;
  if (s.openFrom && now < when_(s.openFrom)) return 'This form is not open yet.';
  if (s.closeAt && now >= when_(s.closeAt)) return s.closedMessage;
  if (s.maxResponses > 0 && P.getProperty('SHEET_ID')) {
    var sh = SpreadsheetApp.openById(P.getProperty('SHEET_ID')).getSheetByName(P.getProperty('TAB') || 'Responses');
    if (sh && sh.getLastRow() - 1 >= s.maxResponses) return s.closedMessage;
  }
  return '';
}

/* Which role may do what. The server checks this on every request. */
var ALLOW = {
  saveForm: ['owner', 'manager', 'editor'], detail: ['owner', 'manager', 'viewer'], responses: ['owner', 'manager', 'viewer'],
  saveConfig: ['owner', 'manager'], saveUser: ['owner'], deleteUser: ['owner'],
  changePassword: ['manager', 'editor', 'viewer'], logout: ['owner', 'manager', 'editor', 'viewer']
};

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents), a = body.action;
    if (a === 'submit') return out_(submit_(body));
    if (a === 'login') return out_(withLock_(function () { return login_(body); }));
    if (!ALLOW.hasOwnProperty(a)) throw new Error('Unknown action');
    return out_(withLock_(function () {
      var user = session_(body.token);
      if (ALLOW[a].indexOf(user.role) < 0) throw new Error('Your role cannot do this.');
      return ACTIONS[a](body, user);
    }));
  } catch (err) { console.error(err.message); return out_({ ok: false, error: err.message }); }
}
function withLock_(fn) { var l = LockService.getScriptLock(); l.waitLock(30000); try { return fn(); } finally { l.releaseLock(); } }

function users_() { return JSON.parse(P.getProperty('USERS') || '{}'); }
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
function login_(body) {
  var name = String(body.username || '').toLowerCase().slice(0, 40), pass = String(body.password || '').slice(0, 200);
  var fail = tries_(name), user = null;
  if (name === 'owner') {
    if (P.getProperty('ADMIN_KEY') && pass === P.getProperty('ADMIN_KEY')) user = { name: 'owner', role: 'owner', stamp: hash_(pass, 'owner') };
  } else {
    var all = users_(), u = all.hasOwnProperty(name) ? all[name] : null;
    if (u && hash_(pass, u.salt) === u.hash) user = { name: name, role: u.role, stamp: u.hash };
  }
  if (!user) { fail(); throw new Error('Wrong username or password'); }
  var token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('s_' + token, JSON.stringify(user), 21600);
  return { ok: true, token: token, user: { name: user.name, role: user.role }, data: adminData_(user.role) };
}
/* A removed user, new role or new password ends old sessions at once */
function session_(token) {
  var raw = CacheService.getScriptCache().get('s_' + String(token || '').slice(0, 100));
  if (raw) {
    var s = JSON.parse(raw);
    if (s.role === 'owner') { if (s.stamp === hash_(P.getProperty('ADMIN_KEY'), 'owner')) return s; }
    else { var u = users_()[s.name]; if (u && u.hash === s.stamp && u.role === s.role) return s; }
  }
  throw new Error('Session ended. Please log in again.');
}

function config_() {
  return { sheet: P.getProperty('SHEET_ID') || '', tab: P.getProperty('TAB') || 'Responses', folder: P.getProperty('FOLDER_ID') || '', notify: P.getProperty('NOTIFY') || '',
    batch: P.getProperty('BATCH') || '', batches: JSON.parse(P.getProperty('BATCHES') || '[]'), infoMode: P.getProperty('INFO_MODE') || 'both' };
}
function userList_() { var u = users_(); return Object.keys(u).map(function (n) { return { name: n, role: u[n].role }; }); }
function adminData_(role) {
  var d = {};
  if (role !== 'viewer') { d.form = loadForm_(); d.version = P.getProperty('FORM_VERSION') || '0'; }
  if (role === 'owner' || role === 'manager') d.config = config_();
  if (role === 'owner') d.users = userList_();
  return d;
}

function checkImages_(form) {
  var all = [form.settings.headerImage, form.settings.backgroundImage];
  form.sections.forEach(function (s) { all.push(s.image); s.items.forEach(function (q) { all.push(q.image); }); });
  if (all.some(function (u) { return u && !Core.safeImg(u); })) throw new Error('A picture is not valid.');
}

var ACTIONS = {
  logout: function (b) { CacheService.getScriptCache().remove('s_' + b.token); return { ok: true }; },
  saveForm: function (b) {
    var f = b.form;
    if (!f || !f.settings || !f.sections || !f.sections.length) throw new Error('Invalid form');
    if (b.version !== (P.getProperty('FORM_VERSION') || '0')) throw new Error('Someone else saved the form. Download a backup of your changes, then log in again.');
    if (!Core.questions(f).some(function (q) { return q.role === 'operatorId' && q.type === 'short' && q.required; })) throw new Error('The Operator ID question must be a required short answer.');
    if (JSON.stringify(f).length > 4000000) throw new Error('Pictures are too large in total. Remove some.');
    checkImages_(f);
    saveForm_(f);
    var v = String(Date.now()); P.setProperty('FORM_VERSION', v);
    return { ok: true, version: v };
  },
  saveConfig: function (b) {
    var c = b.config || {}, sheet = idFrom_(c.sheet), folder = idFrom_(c.folder);
    if (!sheet || !folder) throw new Error('Add a valid Google Sheet link and Drive folder link.');
    SpreadsheetApp.openById(sheet); DriveApp.getFolderById(folder);
    var batches = [].concat(c.batches || []).map(safeName_).filter(String).slice(0, 100), batch = safeName_(c.batch || '');
    if (batch && batches.indexOf(batch) < 0) throw new Error('Choose a batch from the list.');
    if (c.notify && !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(c.notify)) throw new Error('Enter one valid alert email.');
    P.setProperties({ SHEET_ID: sheet, FOLDER_ID: folder, TAB: String(c.tab || 'Responses'), NOTIFY: String(c.notify || ''), BATCH: batch, BATCHES: JSON.stringify(batches),
      INFO_MODE: ['excel', 'text', 'both'].indexOf(c.infoMode) >= 0 ? c.infoMode : 'both' });
    return { ok: true, config: config_() };
  },
  responses: function () {
    var id = P.getProperty('SHEET_ID');
    var sh = id && SpreadsheetApp.openById(id).getSheetByName(P.getProperty('TAB') || 'Responses');
    if (!sh || sh.getLastRow() < 2) return { ok: true, rows: [] };
    var width = sh.getLastColumn(), ids = sh.getRange(1, 1, 1, width).getNotes()[0];
    var count = Math.min(500, sh.getLastRow() - 1), first = sh.getLastRow() - count + 1, values = sh.getRange(first, 1, count, width).getDisplayValues();
    var qs = Core.questions(loadForm_());
    function col(role) { var q = qs.filter(function (x) { return x.role === role; })[0]; return q ? ids.indexOf(q.id) : -1; }
    var at = { time: ids.indexOf('_time'), batch: ids.indexOf('_batch'), id: col('operatorId'), name: col('name'), folder: ids.indexOf('_folder') };
    return { ok: true, rows: values.map(function (r, n) { var o = { row: first + n }; for (var k in at) o[k] = at[k] < 0 ? '' : r[at[k]]; return o; }).reverse() };
  },
  detail: function (b) {
    var id = P.getProperty('SHEET_ID'), row = Number(b.row);
    var sh = id && SpreadsheetApp.openById(id).getSheetByName(P.getProperty('TAB') || 'Responses');
    if (!sh || !(row >= 2 && row <= sh.getLastRow()) || row % 1) throw new Error('Response not found.');
    var w = sh.getLastColumn(), head = sh.getRange(1, 1, 1, w), ids = head.getNotes()[0], titles = head.getDisplayValues()[0], vals = sh.getRange(row, 1, 1, w).getDisplayValues()[0], pairs = [];
    for (var i = 0; i < w; i++) if (ids[i]) pairs.push([titles[i], vals[i]]);
    return { ok: true, pairs: pairs };
  },
  saveUser: function (b) {
    var name = String(b.username || '').toLowerCase(), all = users_();
    if (!/^[a-z0-9._-]{3,30}$/.test(name) || name === 'owner' || name in Object.prototype) throw new Error('Username: 3-30 letters, numbers, . _ - (not "owner").');
    if (String(b.password || '').length < 10) throw new Error('Password needs 10 or more characters.');
    if (['manager', 'editor', 'viewer'].indexOf(b.role) < 0) throw new Error('Choose a role.');
    if (!all[name] && Object.keys(all).length >= 25) throw new Error('Maximum 25 users.');
    var salt = Utilities.getUuid();
    all[name] = { role: b.role, salt: salt, hash: hash_(b.password, salt) };
    P.setProperty('USERS', JSON.stringify(all));
    return { ok: true, users: userList_() };
  },
  deleteUser: function (b) { var all = users_(); delete all[String(b.username)]; P.setProperty('USERS', JSON.stringify(all)); return { ok: true, users: userList_() }; },
  changePassword: function (b, user) {
    var all = users_(), u = all[user.name], fail = tries_(user.name);
    if (hash_(b.oldPassword, u.salt) !== u.hash) { fail(); throw new Error('Current password is wrong.'); }
    if (String(b.newPassword || '').length < 10) throw new Error('Password needs 10 or more characters.');
    u.salt = Utilities.getUuid(); u.hash = hash_(b.newPassword, u.salt);
    P.setProperty('USERS', JSON.stringify(all));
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
  var form = loadForm_(), answers = body.answers || {};
  var sheetId = P.getProperty('SHEET_ID'), rootId = P.getProperty('FOLDER_ID'), tab = P.getProperty('TAB') || 'Responses';
  if (!sheetId || !rootId) throw new Error('The form is not connected to a Sheet and folder yet.');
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
    var cache = CacheService.getScriptCache(), key = 'sub_' + String(body.submissionId).slice(0, 60);
    if (cache.get(key)) return { ok: true };
    var why = closedReason_(form);
    if (why) throw new Error(why);

    var all = Core.questions(form);
    var idQ = all.filter(function (q) { return q.role === 'operatorId'; })[0];
    var opId = safeName_((idQ && active[idQ.id]) || '');
    if (!opId) throw new Error('Operator Id is missing');
    if (form.settings.onePerId && alreadySent_(sheetId, tab, idQ.id, opId)) throw new Error('A response for this Operator Id already exists. Contact your supervisor.');

    var batch = P.getProperty('BATCH') || '', parent = DriveApp.getFolderById(rootId);
    if (batch) parent = child_(parent, batch);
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

    var cols = [{ id: '_time', title: 'Timestamp', value: stamp }, { id: '_batch', title: 'Training Batch', value: batch }]
      .concat(all.map(function (q) { return { id: q.id, title: q.title, value: Core.toText(q, active[q.id]) }; }))
      .concat([{ id: '_folder', title: 'Drive Folder', value: folder.getUrl() }]);

    saveInfo_(folder, opId + ' - Answers (' + stamp + ')', cols, P.getProperty('INFO_MODE') || 'both');
    writeRow_(SpreadsheetApp.openById(sheetId), tab, cols); // last, so a failed save leaves no row
    cache.put(key, '1', 21600);

    if (P.getProperty('NOTIFY')) try { MailApp.sendEmail(P.getProperty('NOTIFY'), 'New operator form: ' + opId, 'Operator Id: ' + opId + '\nBatch: ' + (batch || '-') + '\nFolder: ' + folder.getUrl()); } catch (e) { console.error(e.message); }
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
