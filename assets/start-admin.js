var app=document.getElementById('app');
if(!CONFIG.API_URL) app.textContent='Setup needed: add the Apps Script URL in config.js.';
else startAdmin(app,api);
