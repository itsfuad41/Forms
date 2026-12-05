/* Shared rules. Used by the website AND by Apps Script (Core.gs is a copy). */
var Core = (function () {
  var TYPES = {short:'Short answer',inline:'Name box inside section text',paragraph:'Paragraph',radio:'Multiple choice',checkbox:'Checkboxes',dropdown:'Dropdown',file:'File upload',scale:'Linear scale',rating:'Rating',grid:'Multiple choice grid',checkgrid:'Checkbox grid',date:'Date',time:'Time'};
  var STATIC = {title:1,image:1,video:1};
  var EXT = {pdf:['pdf'],image:['jpg','jpeg','png','gif','webp','heic'],document:['doc','docx','odt','txt','rtf'],spreadsheet:['xls','xlsx','csv','ods'],presentation:['ppt','pptx','odp'],drawing:['svg'],video:['mp4','mov','avi','mkv','webm'],audio:['mp3','wav','m4a','ogg']};
  var MAX_TOTAL_MB = 30;
  function empty(v){ if(v==null||v==='') return true; if(Array.isArray(v)) return !v.length; if(typeof v==='object') return !Object.keys(v).some(function(k){return !empty(v[k]);}); return !String(v).trim(); }
  function nextSection(form,i,answers){
    var sec=form.sections[i], go=sec.after||'next';
    sec.items.forEach(function(q){
      if(q.type!=='radio'&&q.type!=='dropdown') return;
      (q.options||[]).forEach(function(o){ if(o.goto&&answers[q.id]===o.label) go=o.goto; });
    });
    if(go==='submit') return -1;
    if(go!=='next') for(var j=0;j<form.sections.length;j++) if(form.sections[j].id===go) return j;
    return i+1<form.sections.length?i+1:-1;
  }
  /* Sections the person really passes through */
  function path(form,answers){ var out=[],seen={},i=0; while(i>=0&&!seen[i]){seen[i]=1;out.push(i);i=nextSection(form,i,answers);} return out; }
  function textError(q,s){
    var r=q.validation; if(!r||!r.kind) return '';
    var ok=true,a=Number(r.value),b=Number(r.value2),n=Number(s);
    if(r.kind==='email') ok=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
    if(r.kind==='url') ok=/^https?:\/\/\S+\.\S+$/.test(s);
    if(r.kind==='number') ok=!isNaN(n);
    if(r.kind==='integer') ok=/^-?\d+$/.test(s);
    if(r.kind==='numberBetween') ok=!isNaN(n)&&n>=a&&n<=b;
    if(r.kind==='minLength') ok=s.length>=a;
    if(r.kind==='maxLength') ok=s.length<=a;
    if(r.kind==='contains') ok=s.indexOf(r.value||'')>=0;
    if(r.kind==='regex'){ try{ ok=new RegExp('^(?:'+r.value+')$').test(s); }catch(e){ ok=true; } }
    return ok?'':(r.message||'Please enter a valid value.');
  }
  function check(q,v){
    if(STATIC[q.type]) return '';
    if(empty(v)) return q.required?'This is a required question':'';
    if(q.type==='short'||q.type==='inline'||q.type==='paragraph') return textError(q,String(v).trim());
    var labels=(q.options||[]).map(function(o){return o.label;});
    if(q.type==='radio'||q.type==='dropdown'||q.type==='checkbox'){
      var list=[].concat(v);
      if(q.type!=='checkbox'&&list.length>1) return 'Choose one option';
      if(list.some(function(x){return labels.indexOf(x)<0&&!(q.other&&String(x).indexOf('Other: ')===0);})) return 'Invalid option';
      if(q.minSelect&&list.length<q.minSelect) return 'Select at least '+q.minSelect;
      if(q.maxSelect&&list.length>q.maxSelect) return 'Select at most '+q.maxSelect;
    }
    if((q.type==='grid'||q.type==='checkgrid')&&q.required&&(q.rows||[]).some(function(r){return empty(v[r]);})) return 'This question requires one response per row';
    if(q.type==='file'){
      if(v.length>(q.maxFiles||1)) return 'Maximum files: '+(q.maxFiles||1);
      for(var i=0;i<v.length;i++){
        var ext=String(v[i].name).split('.').pop().toLowerCase();
        if(q.fileTypes&&q.fileTypes.length&&!q.fileTypes.some(function(t){return (EXT[t]||[]).indexOf(ext)>=0;})) return 'Allowed: '+q.fileTypes.join(', ');
        if(v[i].size>(q.maxSizeMB||10)*1048576) return 'Each file must be under '+(q.maxSizeMB||10)+' MB';
      }
    }
    return '';
  }
  function questions(form){ var a=[]; form.sections.forEach(function(s){s.items.forEach(function(q){if(!STATIC[q.type])a.push(q);});}); return a; }
  function toText(q,v){
    if(empty(v)) return '';
    if(q.type==='file') return v.map(function(f){return f.url||f.name;}).join('\n');
    if(q.type==='grid'||q.type==='checkgrid') return Object.keys(v).map(function(r){return r+': '+[].concat(v[r]).join(', ');}).join('\n');
    return [].concat(v).join(', ');
  }
  /* Only https links or small embedded pictures (no SVG) */
  function safeImg(u){ return typeof u==='string'&&(/^https:\/\/[^\s"'\\()<>]+$/i.test(u)||/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(u))?u:''; }
  return {safeImg:safeImg,TYPES:TYPES,STATIC:STATIC,EXT:EXT,MAX_TOTAL_MB:MAX_TOTAL_MB,empty:empty,nextSection:nextSection,path:path,check:check,questions:questions,toText:toText};
})();
