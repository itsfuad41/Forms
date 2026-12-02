var app=document.getElementById('app');
if(!CONFIG.API_URL) app.textContent='Setup needed: add the Apps Script URL in config.js.';
else fetch(CONFIG.API_URL).then(function(r){return r.json();}).then(function(j){ if(!j.ok) throw new Error(j.error); renderForm(app,j.form,sendResponse); })
  .catch(function(){ app.textContent='The form could not be loaded. Please refresh and try again.'; });
