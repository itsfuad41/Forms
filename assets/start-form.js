var app=document.getElementById('app');
function getJson(u){ return fetch(u).then(function(r){return r.json();}).then(function(j){ if(!j.ok) throw new Error(j.error); return j; }); }
function openForm(id){ window.FORM_ID=id; return getJson(CONFIG.API_URL+'?form='+encodeURIComponent(id)).then(function(j){ renderForm(app,j.form,sendResponse); }); }
function home(list){
  app.textContent=''; document.body.style.background='';
  app.append(h('div',{class:'card head'},h('h1',{},'Forms By Fuad'),h('p',{},list.length?'Choose a form to fill in.':'No forms are open right now.')));
  list.forEach(function(f){ app.append(h('a',{class:'card formlink',href:'?form='+encodeURIComponent(f.id)},h('b',{},f.title),f.description?h('div',{class:'desc'},f.description):null)); });
}
if(!CONFIG.API_URL) app.textContent='Setup needed: add the Apps Script URL in config.js.';
else {
  var id=new URLSearchParams(location.search).get('form');
  (id?openForm(id):getJson(CONFIG.API_URL).then(function(j){ if(!j.forms){ if(j.form){ window.FORM_ID=''; return renderForm(app,j.form,sendResponse); } throw new Error('old backend'); } return (j.total===undefined?j.forms.length:j.total)===1&&j.forms.length===1?openForm(j.forms[0].id):home(j.forms); }))
    .catch(function(){ app.textContent='The form could not be loaded. Please refresh and try again.'; });
}
