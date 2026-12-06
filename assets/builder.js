/* Google Forms style editor. renderBuilder(root, form, save, extraPanel) */
/* Resizes pictures in the browser so the form stays fast */
function shrinkImage(file){
  return new Promise(function(res,rej){
    if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return rej(new Error('Use a JPG, PNG, WebP or GIF picture.'));
    var url=URL.createObjectURL(file), img=new Image();
    img.onerror=function(){rej(new Error('Could not read this picture.'));};
    img.onload=function(){ var k=Math.min(1,1280/Math.max(img.width,img.height)), c=document.createElement('canvas'); c.width=Math.max(1,Math.round(img.width*k)); c.height=Math.max(1,Math.round(img.height*k)); var x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url); var d=c.toDataURL('image/jpeg',0.78); if(d.length>700000) return rej(new Error('Picture is too detailed. Use a smaller one.')); res(d); };
    img.src=url;
  });
}
function renderBuilder(root,form,save,extra,opts){
  var own=!(opts&&opts.schedule===false); /* open/close times, limit and closed message belong to the owner */
  var uid=function(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);};
  var status=h('span',{class:'desc'},'');
  var settingsOpen=false;
  function dirty(){ status.textContent='Unsaved changes'; }
  function input(obj,key,ph,cls,type){ var e=h(type==='area'?'textarea':'input',{class:cls||'txt',placeholder:ph,'aria-label':ph,type:type&&type!=='area'?type:null,oninput:function(){obj[key]=type==='number'?(this.value===''?undefined:Number(this.value)):this.value;dirty();}}); e.value=obj[key]==null?'':obj[key]; return e; }
  function imagePicker(obj,key,label){
    var note=h('span',{class:'desc'});
    var file=h('input',{type:'file',accept:'image/png,image/jpeg,image/webp,image/gif','aria-label':label,onchange:function(){ if(!this.files[0])return; note.textContent='Processing…'; shrinkImage(this.files[0]).then(function(d){obj[key]=d;change();},function(e){note.textContent=e.message;}); }});
    return h('div',{class:'imgpick'},h('div',{class:'desc'},label),pic(obj[key],label,'thumb'),h('div',{class:'row wrap'},file,obj[key]?btn('Remove image',function(){delete obj[key];change();},'Remove '+label):null,note));
  }
  function toggle(obj,key,label,after){ return h('label',{class:'opt'},h('input',{type:'checkbox',checked:!!obj[key],onchange:function(){obj[key]=this.checked;dirty();if(after)after();}}),label); }
  function select(value,pairs,fn,label){ return h('select',{class:'sel','aria-label':label,onchange:function(){fn(this.value);dirty();}},pairs.map(function(p){return h('option',{value:p[0],selected:String(value)===String(p[0])},p[1]);})); }
  function btn(t,fn,title){ return h('button',{type:'button',class:'mini',title:title||t,'aria-label':title||t,onclick:fn},t); }
  function change(){ dirty(); draw(); }
  function move(a,i,d){ var j=i+d; if(j<0||j>=a.length) return; var t=a[i];a[i]=a[j];a[j]=t; change(); }
  function gotos(){ return [['next','Continue to next section']].concat(form.sections.map(function(s,i){return [s.id,'Go to section '+(i+1)+' ('+(s.title||'Untitled')+')'];}),[['submit','Submit form']]); }
  function prepare(q){
    if(['radio','checkbox','dropdown'].indexOf(q.type)>=0&&!q.options) q.options=[{label:'Option 1'}];
    if(q.type==='grid'||q.type==='checkgrid'){ q.rows=q.rows||['Row 1']; q.columns=q.columns||['Column 1']; }
    if(q.type==='file'){ q.fileTypes=q.fileTypes||[]; q.maxFiles=q.maxFiles||1; q.maxSizeMB=q.maxSizeMB||10; }
    if(q.type==='scale'){ if(q.min==null)q.min=1; q.max=q.max||5; }
    if(q.type==='rating'){ q.max=q.max||5; q.icon=q.icon||'star'; }
  }
  function lines(q,key,label){ var e=h('textarea',{class:'txt',rows:3,'aria-label':label,oninput:function(){q[key]=this.value.split('\n').map(function(x){return x.trim();}).filter(Boolean);dirty();}}); e.value=(q[key]||[]).join('\n'); return h('div',{},h('div',{class:'desc'},label+' (one per line)'),e); }
  function body(q){
    var d=h('div',{});
    if(['radio','checkbox','dropdown'].indexOf(q.type)>=0){
      var branch=q.type!=='checkbox';
      q.options.forEach(function(o,i){ d.append(h('div',{class:'row'},h('span',{},q.type==='checkbox'?'☐':q.type==='radio'?'○':(i+1)+'.'),input(o,'label','Option','txt grow'),
        branch&&q.branching?select(o.goto||'next',gotos(),function(v){o.goto=v;},'Go to section'):null,btn('↑',function(){move(q.options,i,-1);},'Move option up'),btn('↓',function(){move(q.options,i,1);},'Move option down'),btn('✕',function(){q.options.splice(i,1);change();},'Remove option'))); });
      d.append(h('div',{class:'row'},btn('+ Add option',function(){q.options.push({label:'Option '+(q.options.length+1)});change();}),q.type!=='dropdown'&&!q.other?btn('+ Add "Other"',function(){q.other=true;change();}):null,q.other?btn('Remove "Other"',function(){q.other=false;change();}):null));
      if(branch) d.append(toggle(q,'branching','Go to section based on answer',function(){ if(!q.branching) q.options.forEach(function(o){delete o.goto;}); draw(); }));
      d.append(toggle(q,'shuffle','Shuffle option order'));
      if(q.type==='checkbox') d.append(h('div',{class:'row'},'Min',input(q,'minSelect','Min selections','txt num','number'),'Max',input(q,'maxSelect','Max selections','txt num','number')));
    }
    if(q.type==='inline') d.append(h('div',{class:'desc'},'Shown inside the section text, in place of the first "____" (or {{sign}}) in that section\'s description. If the text has no blank, it appears as a normal box.'));
    if(q.type==='short'||q.type==='paragraph'){
      q.validation=q.validation||{};
      d.append(h('div',{class:'row'},'Response validation',select(q.validation.kind||'',[['','None'],['number','Is number'],['integer','Whole number'],['numberBetween','Number between'],['email','Email'],['url','URL'],['contains','Text contains'],['minLength','Minimum characters'],['maxLength','Maximum characters'],['regex','Regular expression (matches)']],function(v){q.validation.kind=v;draw();},'Validation')),
        q.validation.kind?h('div',{class:'row'},input(q.validation,'value','Value'),q.validation.kind==='numberBetween'?input(q.validation,'value2','And'):null,input(q.validation,'message','Custom error text')):null);
    }
    if(q.type==='grid'||q.type==='checkgrid') d.append(lines(q,'rows','Rows'),lines(q,'columns','Columns'));
    if(q.type==='scale') d.append(h('div',{class:'row'},select(q.min,[[0,'0'],[1,'1']],function(v){q.min=Number(v);},'From'),'to',select(q.max,[2,3,4,5,6,7,8,9,10].map(function(n){return [n,n];}),function(v){q.max=Number(v);},'To')),h('div',{class:'row'},input(q,'lowLabel','Low label'),input(q,'highLabel','High label')));
    if(q.type==='rating') d.append(h('div',{class:'row'},'Levels',select(q.max,[3,4,5,6,7,8,9,10].map(function(n){return [n,n];}),function(v){q.max=Number(v);},'Levels'),select(q.icon,[['star','Star'],['heart','Heart'],['thumb','Thumb up']],function(v){q.icon=v;},'Icon')));
    if(q.type==='file') d.append(h('div',{class:'row wrap'},Object.keys(Core.EXT).map(function(t){return h('label',{class:'opt'},h('input',{type:'checkbox',checked:q.fileTypes.indexOf(t)>=0,onchange:function(){q.fileTypes=q.fileTypes.filter(function(x){return x!==t;});if(this.checked)q.fileTypes.push(t);dirty();}}),t);})),
      h('div',{class:'row'},'Max files',select(q.maxFiles,[[1,1],[5,5],[10,10]],function(v){q.maxFiles=Number(v);},'Max files'),'Max MB each',select(q.maxSizeMB,[[1,1],[5,5],[10,10],[20,20]],function(v){q.maxSizeMB=Number(v);},'Max size')),h('div',{class:'row'},input(q,'fileName','File name (e.g. CV or Signature). Empty = question title')),h('div',{class:'desc'},'Saved as "Id - File name". No type ticked = any file type.'));
    return d;
  }
  function card(sec,q,i){
    var tools=h('div',{class:'row end'},btn('↑',function(){move(sec.items,i,-1);},'Move up'),btn('↓',function(){move(sec.items,i,1);},'Move down'),
      select(sec.id,form.sections.map(function(s,n){return [s.id,'In section '+(n+1)];}),function(v){ if(v===sec.id)return; sec.items.splice(i,1); form.sections.filter(function(s){return s.id===v;})[0].items.push(q); draw(); },'Move to section'),
      btn('Duplicate',function(){var c=JSON.parse(JSON.stringify(q));c.id=uid('q');delete c.role;sec.items.splice(i+1,0,c);change();}),btn('Delete',function(){sec.items.splice(i,1);change();}));
    if(Core.STATIC[q.type]) return h('div',{class:'card q'},h('b',{},{title:'Title and description',image:'Image',video:'Video'}[q.type]),input(q,'title','Title'),input(q,'description','Description','txt','area'),q.type==='video'?input(q,'url','YouTube link'):imagePicker(q,'image','Picture'),tools);
    prepare(q);
    var types=Object.keys(Core.TYPES).map(function(k){return [k,Core.TYPES[k]];});
    return h('div',{class:'card q'},h('div',{class:'row wrap'},input(q,'title','Question','txt grow'),select(q.type,types,function(v){q.type=v;delete q.validation;if(v!=='radio'&&v!=='dropdown'){q.branching=false;(q.options||[]).forEach(function(o){delete o.goto;});}draw();},'Question type')),
      input(q,'description','Description (optional)'),imagePicker(q,'image','Question picture (optional)'),body(q),
      h('div',{class:'row wrap'},'Special use',select(q.role||'',[['','None'],['operatorId','Folder name, e.g. Operator ID (names the Drive folder)'],['name','Full name'],['email','Respondent email']],function(v){ if(v) Core.questions(form).forEach(function(x){if(x.role===v)delete x.role;}); q.role=v||undefined; draw(); },'Special use'),toggle(q,'required','Required')),tools);
  }
  function draw(){
    var y=window.scrollY; root.textContent='';
    form.sections.forEach(function(s){s.items.forEach(function(q){ if((q.options||[]).some(function(o){return o.goto;})) q.branching=true; });});
    var s=form.settings; if(s.listed===undefined) s.listed=true; if(s.showSummary===undefined) s.showSummary=true;
    root.append(h('div',{class:'card head'},input(form,'title','Form title','txt big'),input(form,'description','Form description','txt','area')),
      h('details',{class:'card',open:settingsOpen,ontoggle:function(){settingsOpen=this.open;}},h('summary',{},'Settings and theme'),h('div',{class:'row'},'Theme colour',input(s,'themeColor','Theme colour','color','color')),imagePicker(s,'headerImage','Header banner'),imagePicker(s,'backgroundImage','Page background picture'),
        h('div',{class:'row'},'Background colour',input(s,'backgroundColor','Background colour','color','color')),
        own?toggle(s,'accepting','Accepting responses'):null,toggle(s,'listed','Show on the home page list'),toggle(s,'showSummary','Show responders their answers after they submit'),toggle(s,'progressBar','Show progress bar'),toggle(s,'shuffle','Shuffle question order'),toggle(s,'anotherLink','Show "Submit another response"'),own?[h('div',{class:'row wrap'},'Open from',input(s,'openFrom','Open from','txt grow','datetime-local'),'Close at',input(s,'closeAt','Close at','txt grow','datetime-local')),h('div',{class:'desc'},'Bangladesh time. Leave empty for no schedule.')]:null,
        own?h('div',{class:'row wrap'},'Response limit',input(s,'maxResponses','No limit','txt num','number')):null,toggle(s,'onePerId','Only one response per Operator Id'),input(s,'confirmation','Confirmation message'),own?input(s,'closedMessage','Message when closed'):null));
    if(extra) root.append(extra);
    form.sections.forEach(function(sec,si){
      root.append(h('div',{class:'card sec'},h('div',{class:'bar'},'Section '+(si+1)+' of '+form.sections.length),input(sec,'title','Section title'),input(sec,'description','Section description','txt','area'),imagePicker(sec,'image','Section title picture (optional)'),
        h('div',{class:'row end'},btn('↑ Section',function(){if(si>0)move(form.sections,si,-1);},'Move section up'),btn('↓ Section',function(){move(form.sections,si,1);},'Move section down'),
        btn('Duplicate section',function(){var c=JSON.parse(JSON.stringify(sec));c.id=uid('s');c.items.forEach(function(q){q.id=uid('q');delete q.role;});form.sections.splice(si+1,0,c);change();}),
        form.sections.length>1?btn('Delete section',function(){ if(!confirm('Delete this section and its questions?'))return; form.sections.splice(si,1); form.sections.forEach(function(x){ if(x.after===sec.id)x.after='next'; x.items.forEach(function(q){(q.options||[]).forEach(function(o){if(o.goto===sec.id)delete o.goto;});});}); change(); }):null)));
      /* Add buttons sit right under each question and insert the new item there (like Google Forms) */
      var addBar=function(pos){
        var put=function(type){ sec.items.splice(pos,0,Core.STATIC[type]?{id:uid('t'),type:type,title:''}:{id:uid('q'),type:type,title:'Untitled question',required:false}); change(); };
        var split=function(){ var tail=sec.items.splice(pos), ns={id:uid('s'),title:'Untitled section',description:'',after:sec.after||'next',items:tail}; sec.after='next'; form.sections.splice(si+1,0,ns); change(); };
        return h('div',{class:'row wrap add'},btn('+ Question',function(){put('radio');},'Add question here'),btn('+ Title',function(){put('title');},'Add title here'),btn('+ Image',function(){put('image');},'Add image here'),btn('+ Video',function(){put('video');},'Add video here'),btn('+ Section',split,'Add section here'));
      };
      if(!sec.items.length) root.append(addBar(0));
      sec.items.forEach(function(q,i){root.append(card(sec,q,i),addBar(i+1));});
      root.append(h('div',{class:'row wrap'},'After section '+(si+1),select(sec.after||'next',gotos(),function(v){sec.after=v;},'After section')));
    });
    root.append(h('div',{class:'savebar'},h('button',{class:'btn',onclick:function(){ var b=this; if(!Core.questions(form).some(function(q){return q.role==='operatorId';})){status.textContent='Set one question as "Folder name (Operator ID)" first.';return;} b.disabled=true; status.textContent='Saving…'; save(form).then(function(){status.textContent='Saved ✓';},function(e){status.textContent=e.message;}).then(function(){b.disabled=false;}); }},'Save form'),status));
    window.scrollTo(0,y);
  }
  draw();
}
