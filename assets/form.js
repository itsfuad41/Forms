/* Public form renderer */
function h(tag,attrs){ var e=document.createElement(tag); for(var k in attrs||{}){ var v=attrs[k]; if(k.slice(0,2)==='on') e[k]=v; else if(v===true) e.setAttribute(k,''); else if(v!==false&&v!=null) e.setAttribute(k,v); } for(var i=2;i<arguments.length;i++) [].concat(arguments[i]).forEach(function(c){ if(c!=null&&c!==false) e.append(c); }); return e; }
function shuffled(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;} return a; }
function pic(u,alt,cls){ return Core.safeImg(u)?h('img',{src:u,alt:alt||'',class:cls||'media'}):null; }
function applyTheme(el,s){
  el.style.setProperty('--theme',s.themeColor||'#673ab7');
  var b=document.body.style, img=Core.safeImg(s.backgroundImage);
  b.backgroundColor=s.backgroundColor||'#f0ebf8'; b.backgroundImage=img?'url("'+img+'")':'none'; b.backgroundSize='cover'; b.backgroundAttachment='fixed';
}

function renderForm(root,form,onSubmit){
  var answers={},history=[0],busy=false,orders={},trap=h('input',{class:'trap',tabindex:'-1',autocomplete:'off','aria-hidden':'true'});
  var sid=Date.now().toString(36)+Math.random().toString(36).slice(2,10);
  applyTheme(root,form.settings);
  function order(key,list,on){ if(!on) return list; return orders[key]||(orders[key]=shuffled(list)); }
  function field(q){
    var box=h('div',{class:'card q'}), err=h('div',{class:'err',role:'alert'});
    box.append(h('div',{class:'qt'},q.title,q.required?h('span',{class:'req'},' *'):null));
    if(Core.safeImg(q.image)) box.append(pic(q.image,q.title));
    if(q.description) box.append(h('div',{class:'desc'},q.description));
    var v=answers[q.id], set=function(x){answers[q.id]=x;err.textContent='';};
    function choice(type,name,label,checked,fn){ return h('label',{class:'opt'},h('input',{type:type,name:name,checked:checked,onchange:function(){fn(this.checked);}}),h('span',{},label)); }
    var opts=order(q.id,q.options||[],q.shuffle);
    if(q.type==='short'||q.type==='inline'||q.type==='date'||q.type==='time'){
      box.append(h('input',{class:'txt',type:q.type==='short'||q.type==='inline'?'text':q.type,value:v||'',placeholder:q.type==='short'||q.type==='inline'?'Your answer':null,'aria-label':q.title,oninput:function(){set(this.value);}}));
    } else if(q.type==='paragraph'){
      var ta=h('textarea',{class:'txt',rows:3,placeholder:'Your answer','aria-label':q.title,oninput:function(){set(this.value);}}); ta.value=v||''; box.append(ta);
    } else if(q.type==='dropdown'){
      var sel=h('select',{class:'sel','aria-label':q.title,onchange:function(){set(this.value);}},h('option',{value:''},'Choose'),opts.map(function(o){return h('option',{value:o.label,selected:v===o.label},o.label);})); box.append(sel);
    } else if(q.type==='radio'||q.type==='checkbox'){
      var multi=q.type==='checkbox', cur=[].concat(v||[]);
      var otherVal=(cur.filter(function(x){return String(x).indexOf('Other: ')===0;})[0]||'').slice(7);
      var other=h('input',{class:'txt',value:otherVal,'aria-label':'Other'});
      var inputs=[];
      var read=function(){ var l=inputs.filter(function(i){return i.el.checked;}).map(function(i){return i.label===null?'Other: '+other.value:i.label;}); set(multi?l:(l[0]||'')); };
      opts.forEach(function(o){ var row=choice(multi?'checkbox':'radio',q.id,o.label,cur.indexOf(o.label)>=0,read); inputs.push({el:row.firstChild,label:o.label}); box.append(row); });
      if(q.other){ var r=choice(multi?'checkbox':'radio',q.id,'Other:',cur.some(function(x){return String(x).indexOf('Other: ')===0;}),read); inputs.push({el:r.firstChild,label:null}); r.append(other); other.oninput=function(){r.firstChild.checked=true;read();}; box.append(r); }
      if(!multi&&!q.required) box.append(h('button',{type:'button',class:'link',onclick:function(){inputs.forEach(function(i){i.el.checked=false;});set('');}},'Clear selection'));
    } else if(q.type==='scale'||q.type==='rating'){
      var lo=q.type==='rating'?1:(q.min==null?1:q.min), hi=q.max||5, row=h('div',{class:'scale'},q.lowLabel?h('span',{},q.lowLabel):null);
      for(var n=lo;n<=hi;n++) (function(n){ row.append(h('label',{},q.type==='rating'?({heart:'♥',thumb:'👍'}[q.icon]||'★'):String(n),h('input',{type:'radio',name:q.id,'aria-label':String(n),checked:v===String(n),onchange:function(){set(String(n));}}),q.type==='rating'?String(n):null)); })(n);
      if(q.highLabel) row.append(h('span',{},q.highLabel)); box.append(row);
    } else if(q.type==='grid'||q.type==='checkgrid'){
      var m=q.type==='checkgrid', val=v||{};
      box.append(h('div',{class:'scroll'},h('table',{},h('tr',{},h('th',{}),(q.columns||[]).map(function(c){return h('th',{},c);})),(q.rows||[]).map(function(r){return h('tr',{},h('td',{},r),(q.columns||[]).map(function(c){return h('td',{},h('input',{type:m?'checkbox':'radio',name:q.id+r,'aria-label':r+' '+c,checked:[].concat(val[r]||[]).indexOf(c)>=0,onchange:function(){ if(m){var l=[].concat(val[r]||[]).filter(function(x){return x!==c;}); if(this.checked)l.push(c); val[r]=l;} else val[r]=c; set(val);}}));}));}))));
    } else if(q.type==='file'){
      var names=h('div',{class:'fname'},(v||[]).map(function(f){return f.name;}).join(', ')), thumbs=h('div',{class:'thumbs'});
      var accept=(q.fileTypes||[]).reduce(function(a,t){return a.concat(Core.EXT[t].map(function(x){return '.'+x;}));},[]).join(',');
      var showThumbs=function(l){ thumbs.textContent=''; l.forEach(function(f){ if(/^image\//.test(f.type)&&f.file) thumbs.append(h('img',{src:URL.createObjectURL(f.file),class:'thumb',alt:f.name})); }); };
      var inp=h('input',{type:'file',accept:accept||null,multiple:(q.maxFiles||1)>1,'aria-label':q.title,onchange:function(){ var l=[].slice.call(this.files).map(function(f){return {name:f.name,size:f.size,type:f.type,file:f};}); set(l); names.textContent=l.map(function(f){return f.name;}).join(', '); showThumbs(l); err.textContent=Core.check(q,l); }});
      box.append(h('div',{class:'desc'},'Up to '+(q.maxFiles||1)+' file(s): '+((q.fileTypes||[]).join(', ')||'any type')+'. Max '+(q.maxSizeMB||10)+' MB each.'),h('label',{class:'drop'},h('span',{},'📎 Tap to choose a file'),inp),names,thumbs); showThumbs(v||[]);
    }
    box.append(err); box._check=function(){ err.textContent=Core.check(q,answers[q.id]); return !err.textContent; };
    return box;
  }
  function media(q){
    var c=h('div',{class:'card'},q.title?h('div',{class:'qt'},q.title):null,q.description?h('div',{class:'desc'},q.description):null);
    if(Core.safeImg(q.image||q.url)) c.append(pic(q.image||q.url,q.title));
    if(q.type==='video'){ var m=(q.url||'').match(/(?:youtu\.be\/|[?&]v=)([\w-]{11})/); if(m) c.append(h('iframe',{class:'video',src:'https://www.youtube.com/embed/'+m[1],title:q.title||'Video',allowfullscreen:true})); }
    return c;
  }
  /* The responder sees what he submitted (kept in his browser only) and can print or save it as PDF */
  function summaryCard(clean){
    var rows=[]; history.forEach(function(si){ form.sections[si].items.forEach(function(q){ if(Core.STATIC[q.type]||Core.empty(clean[q.id])) return; rows.push(h('tr',{},h('td',{},q.title),h('td',{},Core.toText(q,clean[q.id])))); }); });
    return h('div',{class:'card printable'},h('b',{},'Your response'),h('div',{class:'desc'},'Submitted '+new Date().toLocaleString()+'. Keep a copy for your records.'),h('div',{class:'scroll'},h('table',{class:'qa'},rows)),h('div',{class:'nav'},h('button',{class:'btn ghost',type:'button',onclick:function(){window.print();}},'Print / Save as PDF')));
  }
  function draw(){
    root.textContent='';
    if(!form.settings.accepting){ root.append(h('div',{class:'card head'},h('h1',{},form.title),h('p',{},form.settings.closedMessage))); return; }
    var i=history[history.length-1], sec=form.sections[i], boxes=[];
    if(Core.safeImg(form.settings.headerImage)) root.append(pic(form.settings.headerImage,'','banner'));
    if(i===0) root.append(h('div',{class:'card head'},h('h1',{},form.title),h('p',{},form.description),h('p',{class:'req'},'* Indicates required question')));
    /* A "name box inside section text" replaces the first ____ (or {{sign}}) in the description */
    var inl=sec.items.filter(function(q){return q.type==='inline';})[0], placed=false;
    function secText(){
      var m=inl&&sec.description?/_{3,}|\{\{sign\}\}/.exec(sec.description):null;
      if(!m) return sec.description?h('p',{},sec.description):null;
      placed=true;
      var e2=h('div',{class:'err',role:'alert'}), inp=h('input',{class:'inline-sign',type:'text',value:answers[inl.id]||'',placeholder:'Type your full name','aria-label':inl.title,oninput:function(){answers[inl.id]=this.value;e2.textContent='';}});
      boxes.push({_check:function(){e2.textContent=Core.check(inl,answers[inl.id]);return !e2.textContent;},scrollIntoView:function(o){inp.scrollIntoView(o);},addEventListener:function(){}});
      return h('div',{},h('p',{},sec.description.slice(0,m.index),inp,sec.description.slice(m.index+m[0].length)),e2);
    }
    if(sec.title||sec.description||sec.image) root.append(h('div',{class:'card sec'},sec.title?h('div',{class:'bar'},sec.title):null,pic(sec.image,sec.title),secText()));
    var items=sec.items;
    if(form.settings.shuffle) items=order('sec'+sec.id,items,true);
    items.forEach(function(q){ if(placed&&q===inl) return; var el=Core.STATIC[q.type]?media(q):field(q); if(el._check) boxes.push(el); root.append(el); });
    var last=Core.nextSection(form,i,answers)<0, status=h('div',{class:'err'});
    if(form.settings.progressBar){ var total=Math.max(Core.path(form,answers).length,history.length), n=history.length;
      root.insertBefore(h('div',{class:'stepper'},h('div',{class:'stepname'},'Step '+n+' of '+total+(sec.title?' · '+sec.title:'')),h('div',{class:'track'},h('i',{style:'width:'+Math.round(n/total*100)+'%'}))),root.firstChild); }
    function go(){
      if(busy) return;
      var bad=boxes.filter(function(b){return !b._check();});
      if(bad.length){ bad[0].scrollIntoView({block:'center'}); return; }
      var nx=Core.nextSection(form,i,answers);
      if(nx>=0&&history.indexOf(nx)<0){ history.push(nx); draw(); window.scrollTo(0,0); return; }
      var clean={},total=0;
      history.forEach(function(s){ form.sections[s].items.forEach(function(q){ if(!Core.STATIC[q.type]&&!Core.empty(answers[q.id])){ clean[q.id]=answers[q.id]; if(q.type==='file') answers[q.id].forEach(function(f){total+=f.size;}); } }); });
      if(total>Core.MAX_TOTAL_MB*1048576){ status.textContent='All files together must be under '+Core.MAX_TOTAL_MB+' MB.'; return; }
      busy=true; btn.disabled=true; btn.textContent='Submitting…'; status.textContent='';
      onSubmit({answers:clean,submissionId:sid,website:trap.value}).then(function(extra){
        root.textContent='';
        root.append(h('div',{class:'card head'},h('h1',{},form.title),h('p',{},form.settings.confirmation),form.settings.anotherLink?h('button',{class:'link',onclick:function(){renderForm(root,form,onSubmit);}},'Submit another response'):null));
        if(form.settings.showSummary!==false) root.append(summaryCard(clean));
        if(extra) root.append(extra);
      }).catch(function(e){ busy=false; btn.disabled=false; btn.textContent='Submit'; status.textContent=e.message||'Submit failed'; });
    }
    var btn=h('button',{class:'btn',type:'button',onclick:go},last?'Submit':'Next');
    boxes.forEach(function(b){ b.addEventListener('change',function(){ if(!busy) btn.textContent=Core.nextSection(form,i,answers)<0?'Submit':'Next'; }); });
    var nav=h('div',{class:'nav'},history.length>1?h('button',{class:'btn ghost',type:'button',onclick:function(){if(!busy){history.pop();draw();}}},'Back'):null,btn);
    root.append(trap,status,nav);
  }
  draw();
}
