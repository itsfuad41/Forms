/* Talks to your Apps Script web app */
function api(body){
  return fetch(CONFIG.API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)})
    .then(function(r){return r.json();}).then(function(j){ if(!j.ok) throw new Error(j.error||'Server error'); return j; });
}
function readFile(f){ return new Promise(function(res,rej){ var r=new FileReader(); r.onload=function(){res({name:f.name,size:f.size,type:f.type,data:String(r.result).split(',')[1]||''});}; r.onerror=function(){rej(new Error('Could not read '+f.name));}; r.readAsDataURL(f.file); }); }
function sendResponse(p){
  var jobs=[],answers=Object.assign({},p.answers);
  Object.keys(answers).forEach(function(k){ var v=answers[k]; if(Array.isArray(v)&&v[0]&&v[0].file) jobs.push(Promise.all(v.map(readFile)).then(function(l){answers[k]=l;})); });
  return Promise.all(jobs).then(function(){ return api({action:'submit',formId:window.FORM_ID,answers:answers,submissionId:p.submissionId,website:p.website}); }).then(function(){return null;});
}
