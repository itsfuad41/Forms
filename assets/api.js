/* Talks to your Apps Script web app */
function api(body){
  return fetch(CONFIG.API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)})
    .then(function(r){return r.json();}).then(function(j){ if(!j.ok) throw new Error(j.error||'Server error'); return j; });
}
/* Big photos are shrunk in the browser (max 1600px) so the upload is much faster */
function shrink(f){
  var file=f.file, keep={blob:file,name:f.name,type:f.type};
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size<400000||!window.createImageBitmap) return Promise.resolve(keep);
  return createImageBitmap(file,{imageOrientation:'from-image'}).then(function(bm){
    var k=Math.min(1,1600/Math.max(bm.width,bm.height)), c=document.createElement('canvas'); c.width=Math.max(1,Math.round(bm.width*k)); c.height=Math.max(1,Math.round(bm.height*k));
    var x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(bm,0,0,c.width,c.height);
    return new Promise(function(res){ c.toBlob(function(b){ res(b&&b.size<file.size?{blob:b,name:f.name.replace(/\.[^.]+$/,'')+'.jpg',type:'image/jpeg'}:keep); },'image/jpeg',0.85); });
  }).catch(function(){ return keep; });
}
function readFile(f){ return shrink(f).then(function(s){ return new Promise(function(res,rej){ var r=new FileReader(); r.onload=function(){res({name:s.name,size:s.blob.size,type:s.type,data:String(r.result).split(',')[1]||''});}; r.onerror=function(){rej(new Error('Could not read '+f.name));}; r.readAsDataURL(s.blob); }); }); }
function sendResponse(p){
  var jobs=[],answers=Object.assign({},p.answers);
  Object.keys(answers).forEach(function(k){ var v=answers[k]; if(Array.isArray(v)&&v[0]&&v[0].file) jobs.push(Promise.all(v.map(readFile)).then(function(l){answers[k]=l;})); });
  return Promise.all(jobs).then(function(){ return api({action:'submit',formId:window.FORM_ID,answers:answers,submissionId:p.submissionId,website:p.website}); }).then(function(){return null;});
}
