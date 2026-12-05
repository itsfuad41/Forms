/* Staff area: login, form switcher, editor, responses, batches, forms and users. call(body) talks to the backend. */
function startAdmin(app,call){
  var openSched='', token='', me=null, data=null, cur='', fd=null, tab='', viewBatch;
  var CAN={owner:['editor','responses','storage','forms','users','account'],manager:['editor','responses','storage','account'],editor:['editor','account'],viewer:['responses','account']};
  var NAMES={editor:'Edit form',responses:'Responses',storage:'Batch and storage',forms:'Forms',users:'Users',account:'Account'};
  function can(t){ return CAN[me.role].indexOf(t)>=0; }
  function tabsFor(){ return CAN[me.role].filter(function(t){ return cur||t==='forms'||t==='users'||t==='account'; }); }
  function send(b){ b.token=token; if(b.formId===undefined&&cur) b.formId=cur; return call(b).catch(function(e){ if(/log in again/i.test(e.message)) login(e.message); throw e; }); }
  function text(label,type,value){ var e=h('input',{class:'txt',type:type||'text',placeholder:label,'aria-label':label}); e.value=value||''; return e; }
  function action(label,fn){ var note=h('span',{class:'desc',role:'status'}); var b=h('button',{type:'button',class:'btn',onclick:function(){ b.disabled=true; note.textContent='Working…'; Promise.resolve().then(fn).then(function(m){note.textContent=m||'Done ✓';},function(e){note.textContent=e.message;}).then(function(){b.disabled=false;}); }},label); return h('div',{class:'row wrap'},b,note); }
  function login(msg){
    token=''; me=null; data=null; cur=''; fd=null; app.textContent=''; applyTheme(app,{});
    var u=text('Username'), p=text('Password','password');
    var go=function(){ return call({action:'login',username:u.value.trim(),password:p.value}).then(function(j){ if(!j.data||!j.data.forms) throw new Error('The Google Apps Script is an older version. Paste the new Code.gs, Core.gs and DefaultForm.gs, run setup, then Deploy > Manage deployments > Edit > New version.'); token=j.token; me=j.user; data=j.data; return openForm(data.forms[0]?data.forms[0].id:''); }); };
    p.onkeydown=function(e){ if(e.key==='Enter') go().catch(function(x){login(x.message);}); };
    app.append(h('div',{class:'card head'},h('h1',{},'Staff login'),u,p,h('div',{class:'err'},msg||''),action('Log in',go),h('div',{class:'desc'},'Owner: username "owner", password = your admin key.')));
  }
  /* Load one form's data (form, settings, config). Access is checked again on the server. */
  function openForm(id,t){
    if(!id){ cur=''; fd=null; return show(me.role==='owner'?'forms':'account'); }
    cur=id; viewBatch=undefined;
    return send({action:'loadForm'}).then(function(j){ fd=j.data; show(t&&can(t)?t:CAN[me.role][0]); });
  }
  function show(t){
    if(!tabsFor().length||tabsFor().indexOf(t)<0) t=tabsFor()[0];
    tab=t; app.textContent=''; applyTheme(app,fd&&fd.form?fd.form.settings:{});
    var pick=data.forms.length?h('div',{class:'row wrap'},h('b',{},'Form:'),h('select',{class:'sel grow','aria-label':'Choose form',onchange:function(){ var v=this.value; openForm(v,tab).catch(function(e){alert(e.message);}); }},data.forms.map(function(f){return h('option',{value:f.id,selected:f.id===cur},f.name);}))):h('div',{class:'desc'},'No forms assigned to you yet. Ask the owner.');
    app.append(h('div',{class:'card tabs'},tabsFor().map(function(k){return h('button',{type:'button',class:'mini'+(k===t?' on':''),onclick:function(){show(k);}},NAMES[k]);}),
      h('button',{type:'button',class:'mini',onclick:function(){ send({action:'logout'}).catch(function(){}); login(); }},'Log out ('+me.name+')'),pick,fd&&fd.config?batchSwitch():null));
    var root=h('div',{}); app.append(root); ({editor:editor,responses:responses,storage:storage,forms:formsTab,users:users,account:account})[t](root);
  }
  /* Training Batch quick switch: this is the main Drive folder for new responses of the current form */
  function batchSwitch(){
    var c=fd.config, note=h('span',{class:'desc',role:'status'});
    if(!c.sheet||((c.drive||'folder')!=='off'&&!c.folder)) return h('div',{class:'desc'},'Set the Google Sheet (and Drive folder if used) in "Batch and storage" and press Save settings first. Then you can pick the Training Batch here.');
    var sel=h('select',{class:'sel','aria-label':'Current Training Batch',onchange:function(){ apply(this.value); }},h('option',{value:''},c.batches.length?'No batch':'No batch yet'),c.batches.map(function(b){return h('option',{value:b,selected:c.batch===b},b);}));
    function apply(batch){ var cfg=Object.assign({},c,{batch:batch}); send({action:'saveConfig',config:cfg}).then(function(j){fd.config=j.config;note.textContent='Saved ✓';},function(e){note.textContent=e.message;}); }
    return h('div',{class:'row wrap'},h('b',{},'Training Batch (main folder):'),sel,h('button',{type:'button',class:'mini',onclick:function(){ var v=(prompt('New Training Batch name')||'').trim(); if(!v)return; var cfg=Object.assign({},c,{batches:c.batches.concat(v),batch:v}); send({action:'saveConfig',config:cfg}).then(function(j){fd.config=j.config;show(tab);},function(e){alert(e.message);}); }},'+ New batch'),note);
  }
  function detail(root,row){ var vb=viewBatch;
    root.textContent=''; var box=h('div',{class:'card'},'Loading…'); root.append(h('div',{class:'row'},h('button',{type:'button',class:'mini',onclick:function(){show('responses');}},'← Back'),h('button',{type:'button',class:'mini',onclick:function(){window.print();}},'Print')),box);
    send({action:'detail',row:row,batch:vb}).then(function(j){ box.textContent=''; box.append(h('table',{class:'qa'},j.pairs.map(function(x){ var lines=String(x[1]).split('\n').map(function(t){return /^https:\/\/\S+$/.test(t)?h('div',{},h('a',{href:t,target:'_blank',rel:'noopener'},'Open file / folder')):h('div',{},t);}); return h('tr',{},h('td',{},x[0]),h('td',{},lines)); }))); },function(e){box.textContent=e.message;});
  }
  function editor(root){
    var tools=h('div',{class:'card'},h('div',{class:'row wrap'},
      h('button',{type:'button',class:'mini',onclick:function(){ var box=h('div',{}), copy=JSON.parse(JSON.stringify(fd.form)); copy.settings.accepting=true; app.textContent=''; app.append(h('button',{type:'button',class:'mini',onclick:function(){show('editor');}},'← Back to editor'),box); renderForm(box,copy,function(){return Promise.resolve(h('div',{class:'card'},'Preview only. Nothing was saved.'));}); }},'Preview'),
      h('button',{type:'button',class:'mini',onclick:function(){ var a=h('a',{href:URL.createObjectURL(new Blob([JSON.stringify(fd.form)],{type:'application/json'})),download:'form-backup.json'}); a.click(); }},'Download backup'),
      h('label',{class:'desc'},'Restore backup ',h('input',{type:'file',accept:'.json',onchange:function(){ var f=this.files[0]; if(!f)return; f.text().then(function(s){ var x=JSON.parse(s); if(!x.sections||!x.sections.length||!x.settings) throw 0; fd.form=x; show('editor'); }).catch(function(){alert('This is not a valid form backup.');}); }}))));
    var box=h('div',{}); root.append(tools,box);
    renderBuilder(box,fd.form,function(form){ return send({action:'saveForm',form:form,version:fd.version}).then(function(j){fd.version=j.version;}); },null,{schedule:me.role==='owner'});
  }
  function responses(root){
    var list=h('div',{class:'card'},'Loading…'), search=text('Search ID, name or batch'), rows=[], bsel=h('div',{});
    function draw(){
      var q=search.value.toLowerCase(), found=rows.filter(function(r){return (r.id+' '+r.name+' '+r.batch).toLowerCase().indexOf(q)>=0;});
      list.textContent=''; list.append(h('b',{},found.length+' response(s)'),h('div',{class:'scroll'},h('table',{},h('tr',{},['Time','Batch','Operator Id','Name','Folder'].map(function(c){return h('th',{},c);})),
        found.map(function(r){return h('tr',{class:'clickrow',onclick:function(){detail(root,r.row);}},h('td',{},r.time),h('td',{},r.batch),h('td',{},r.id),h('td',{},r.name),h('td',{},/^https:\/\//.test(r.folder)?h('a',{href:r.folder,target:'_blank',rel:'noopener',onclick:function(e){e.stopPropagation();}},'Open'):'-'));}))));
    }
    function drawBatches(j){ bsel.textContent=''; if(!j.tabPerBatch) return; bsel.append(h('div',{class:'row wrap'},h('b',{},'Batch tab:'),h('select',{class:'sel','aria-label':'Batch tab',onchange:function(){viewBatch=this.value;load();}},[''].concat(j.batches).map(function(b){return h('option',{value:b,selected:b===j.batch},b||'No batch (main tab)');})))); }
    function load(){ list.textContent='Loading…'; send({action:'responses',batch:viewBatch}).then(function(j){rows=j.rows;viewBatch=j.batch;drawBatches(j);draw();},function(e){list.textContent=e.message;}); }
    search.oninput=draw; root.append(h('div',{class:'card'},bsel,search,h('div',{class:'desc'},'Click a row to see all answers. Shows the latest 500. Folder links open only for Google accounts you shared the Drive folder with.')),list);
    load();
  }
  function storage(root){
    var c=fd.config, batches=c.batches.slice(), box=h('div',{}), v={sheet:c.sheet,tab:c.tab,folder:c.folder,notify:c.notify};
    var st={drive:c.drive||'folder',folderBy:(c.folderBy||[]).slice(),info:c.infoMode||'both',perTab:!!c.tabPerBatch};
    var all=fd.form?Core.questions(fd.form):[], qs=all.filter(function(q){return q.type!=='file';}), hasFiles=all.some(function(q){return q.type==='file';}), hasIdQ=all.some(function(q){return q.role==='operatorId';});
    function field(k,label,type){ var e=text(label,type||'text',v[k]); e.oninput=function(){v[k]=this.value;}; return e; }
    function opts(list,cur){ return list.map(function(o){return h('option',{value:o[0],selected:String(cur)===String(o[0])},o[1]);}); }
    function render(){
      box.textContent='';
      var name=text('New Training Batch name, e.g. Training Batch 12'), pick=h('div',{});
      function drawPick(){ pick.textContent=''; [''].concat(batches).forEach(function(b){ pick.append(h('div',{class:'row'},h('label',{class:'opt grow'},h('input',{type:'radio',name:'batch',checked:c.batch===b,onchange:function(){c.batch=b;}}),b||'No batch (no batch folder or tab)'),b?h('button',{type:'button',class:'mini','aria-label':'Remove '+b,onclick:function(){batches.splice(batches.indexOf(b),1); if(c.batch===b)c.batch=''; drawPick();}},'✕'):null)); }); }
      drawPick();
      box.append(h('div',{class:'card'},h('b',{},'Current Training Batch'),h('div',{class:'desc'},'Used for the Drive batch folder and, if ticked below, the Sheet tab.'),pick,h('div',{class:'row'},name,h('button',{type:'button',class:'mini',onclick:function(){ var x=name.value.trim(); if(x&&batches.indexOf(x)<0){batches.push(x);c.batch=x;name.value='';drawPick();} }},'Add'))));
      /* Drive decisions */
      var drive=h('select',{class:'sel','aria-label':'Drive storage',onchange:function(){st.drive=this.value;render();}},opts([['off','No Drive: save answers in the Google Sheet only'],['flat','Drive: save files and answers directly in the parent folder (no individual folders)'],['folder','Drive: make an individual folder for each response']],st.drive));
      var dc=h('div',{class:'card'},h('b',{},'Drive storage for this form'),h('div',{},drive));
      if(st.drive==='off'){ dc.append(h('div',{class:'desc'},'No Drive folder or link is needed. File-upload questions are not allowed in this mode.')); if(hasFiles) dc.append(h('div',{class:'err'},'This form has file-upload questions. Remove them, or choose a Drive option, before saving.')); }
      else {
        dc.append(h('div',{class:'desc'},'Parent Drive folder link'),field('folder','Parent Drive folder link'));
        if(st.drive==='folder'){
          dc.append(h('div',{class:'desc'},'Name each folder by this answer (add up to 3 to join them, like "017 - Rahim")'));
          [0,1,2].forEach(function(n){ var list=[[ '', n===0?(hasIdQ?'Default: the "Folder name / unique ID" question':'— choose a question —'):'— none —' ]].concat(qs.map(function(q){return [q.id,q.title];}),[['_time','Date and time (automatic)']]);
            dc.append(h('div',{},h('select',{class:'sel','aria-label':'Folder name part '+(n+1),onchange:function(){st.folderBy[n]=this.value;}},opts(list,st.folderBy[n]||''))));});
          dc.append(h('div',{class:'desc'},'Parent folder / Training Batch / folder named by the answers above. A repeated name reuses the same folder.'));
        } else dc.append(h('div',{class:'desc'},'Files go straight into: Parent folder / Training Batch. Each file name starts with the response name (the answer below, or the date and time).'),
          h('div',{class:'desc'},'Name files by this answer (optional)'),h('div',{},h('select',{class:'sel','aria-label':'File name part',onchange:function(){st.folderBy=this.value?[this.value]:[];}},opts([['','Date and time (automatic)']].concat(qs.map(function(q){return [q.id,q.title];})),st.folderBy[0]||''))));
        dc.append(h('div',{class:'desc'},'Answers file saved with each response'),h('div',{},h('select',{class:'sel','aria-label':'Answer file',onchange:function(){st.info=this.value;}},opts([['both','Excel and text'],['excel','Excel (.xlsx)'],['text','Text (.txt)'],['none','No answers file (uploaded files only)']],st.info))));
      }
      box.append(dc);
      var tabBox=h('input',{type:'checkbox',checked:st.perTab,onchange:function(){st.perTab=this.checked;}});
      box.append(h('div',{class:'card'},h('b',{},'Where responses of this form are saved'),field('sheet','Google Sheet link'),field('tab','Sheet tab name'),h('label',{class:'opt'},tabBox,'Create a separate Sheet tab for each Training Batch'),h('div',{class:'desc'},'With this on, each batch gets its own tab named after it, created on its first response. The tab name above is used when no batch is selected.'),field('notify','Email alert to (optional)','email'),h('div',{class:'desc'},'The alert email has only the response name, batch and folder link. Each form has its own settings.')));
      box.append(action('Save settings',function(){ var cfg={sheet:v.sheet,tab:v.tab,folder:st.drive==='off'?'':v.folder,notify:v.notify.trim(),batches:batches,batch:c.batch,infoMode:st.info,tabPerBatch:st.perTab,drive:st.drive,folderBy:st.folderBy.filter(String).slice(0,3)}; return send({action:'saveConfig',config:cfg}).then(function(j){fd.config=j.config;c=j.config;return 'Saved ✓';}); }));
    }
    render(); root.append(box);
  }
  /* Owner only: public links, names, new and deleted forms */
  function formsTab(root){
    var base=location.href.replace(/[?#].*$/,'').replace(/[^\/]*$/,'');
    var list=h('div',{class:'card'}), name=text('New form name, e.g. Staff Feedback'), from=h('select',{class:'sel','aria-label':'Start from'},h('option',{value:''},'Blank form (Operator Id + Full Name)'),data.forms.map(function(f){return h('option',{value:f.id},'Copy of: '+f.name);}));
    list.append(h('b',{},'Your forms'),h('div',{class:'desc'},'Share each form\'s own link. The home link lists all forms that are set to "Show on the home page".'));
    function link(l){ return h('div',{class:'row wrap'},h('code',{class:'grow'},l),h('button',{type:'button',class:'mini',onclick:function(){ if(navigator.clipboard) navigator.clipboard.writeText(l); this.textContent='Copied'; }},'Copy')); }
    list.append(h('div',{class:'desc'},'Home page (all listed forms):'),link(base));
    data.forms.forEach(function(f){
      var n=text('Form name','text',f.name);
      list.append(h('div',{class:'card q'},h('div',{class:'row wrap'},n,h('button',{type:'button',class:'mini',onclick:function(){ send({action:'renameForm',formId:f.id,name:n.value}).then(function(j){data.forms=j.forms;show('forms');},function(e){alert(e.message);}); }},'Save name'),
        h('button',{type:'button',class:'mini',onclick:function(){ if(confirm('Delete "'+f.name+'"? The form is removed from the site. Existing Sheets and Drive folders are kept.')) send({action:'deleteForm',formId:f.id}).then(function(j){data.forms=j.forms;data.users=j.users; var n2=f.id===cur?(j.forms[0]&&j.forms[0].id):cur; return openForm(n2,'forms');},function(e){alert(e.message);}); }},'Delete')),link(base+'?form='+f.id),schedule(f)));
    });
    root.append(list,h('div',{class:'card'},h('b',{},'Add a new form'),name,from,h('div',{class:'desc'},'After creating it, open "Batch and storage" for that form and add its Google Sheet and Drive folder.'),action('Create form',function(){ return send({action:'createForm',formId:'',name:name.value,copyFrom:from.value}).then(function(j){ data.forms=j.forms; return openForm(j.id,'storage').then(function(){return 'Created ✓';}); }); })));
  }
  function when(s){ return s?new Date(s+':00+06:00').getTime():0; }
  function statusOf(s){ s=s||{accepting:true}; var now=Date.now(); if(!s.accepting) return ['Closed','#d93025']; if(s.openFrom&&now<when(s.openFrom)) return ['Opens '+s.openFrom.replace('T',' '),'#b06000']; if(s.closeAt&&now>=when(s.closeAt)) return ['Closed (time ended)','#d93025']; return [s.closeAt?'Open · closes '+s.closeAt.replace('T',' '):'Open','#188038']; }
  /* Owner: open/close times per form */
  function schedule(f){
    var s=Object.assign({accepting:true,openFrom:'',closeAt:'',maxResponses:0,closedMessage:''},f.sched||{}), st=statusOf(s), badge=h('b',{style:'color:'+st[1]});
    badge.textContent=st[0];
    var acc=h('input',{type:'checkbox',checked:s.accepting,onchange:function(){s.accepting=this.checked;}}), o=h('input',{class:'txt grow',type:'datetime-local','aria-label':'Open from'}), c=h('input',{class:'txt grow',type:'datetime-local','aria-label':'Close at'}), mx=h('input',{class:'txt num',type:'number',min:'0',placeholder:'No limit','aria-label':'Response limit'}), msg=h('input',{class:'txt','aria-label':'Message when closed',placeholder:'Message when closed'});
    o.value=s.openFrom; c.value=s.closeAt; mx.value=s.maxResponses||''; msg.value=s.closedMessage;
    function save(over){ var b=Object.assign({action:'setSchedule',formId:f.id,accepting:acc.checked,openFrom:o.value,closeAt:c.value,maxResponses:mx.value,closedMessage:msg.value},over||{}); return send(b).then(function(j){ f.sched=j.sched; openSched=f.id; if(f.id===cur&&fd&&fd.form){ Object.assign(fd.form.settings,j.settings); fd.version=j.version; } show('forms'); }); }
    return h('details',{class:'card',open:openSched===f.id},h('summary',{},'Open and close times: ',badge),h('div',{class:'desc'},'Bangladesh time. Leave a time empty for no limit. Only the owner can change this.'),
      h('label',{class:'opt'},acc,'Accepting responses'),h('div',{class:'row wrap'},'Open from',o,'Close at',c),h('div',{class:'row wrap'},'Response limit',mx,msg),
      h('div',{class:'row wrap'},h('button',{type:'button',class:'btn',onclick:function(){ save().catch(function(e){alert(e.message);}); }},'Save times'),
        h('button',{type:'button',class:'mini',onclick:function(){ save({accepting:true,openFrom:'',closeAt:''}).catch(function(e){alert(e.message);}); }},'Open now, no end'),
        h('button',{type:'button',class:'mini',onclick:function(){ save({accepting:false}).catch(function(e){alert(e.message);}); }},'Close now')));
  }
  function users(root){
    var list=h('div',{class:'card'}), name=text('Username (letters, numbers, . _ -)'), pass=text('Password (10+ characters)','password');
    var role=h('select',{class:'sel','aria-label':'Role'},[['editor','Editor: edit the form only'],['viewer','Viewer: see responses only'],['manager','Manager: form, responses, batch and storage']].map(function(r){return h('option',{value:r[0]},r[1]);}));
    var allBox=h('input',{type:'radio',name:'fa',checked:true,onchange:sync}), someBox=h('input',{type:'radio',name:'fa',onchange:sync}), checks=data.forms.map(function(f){ return {id:f.id,el:h('input',{type:'checkbox',disabled:true})}; });
    function sync(){ checks.forEach(function(c){c.el.disabled=allBox.checked; if(allBox.checked)c.el.checked=false;}); }
    var access=h('div',{},h('b',{},'Forms this user can open'),h('label',{class:'opt'},allBox,'All forms (including forms added later)'),h('label',{class:'opt'},someBox,'Only these forms:'),data.forms.map(function(f,i){return h('label',{class:'opt',style:'margin-left:24px'},checks[i].el,f.name);}));
    function formNames(u){ return u.forms==='all'?'All forms':u.forms.map(function(id){var f=data.forms.filter(function(x){return x.id===id;})[0];return f?f.name:id;}).join(', ')||'No forms'; }
    function draw(){ list.textContent=''; list.append(h('b',{},'Staff users')); if(!data.users.length) list.append(h('div',{class:'desc'},'No users yet.')); data.users.forEach(function(u){ list.append(h('div',{class:'row wrap'},h('span',{class:'grow'},h('b',{},u.name),' — '+u.role+' — '+formNames(u)),
      h('button',{type:'button',class:'mini',onclick:function(){ name.value=u.name; role.value=u.role; if(u.forms==='all'){allBox.checked=true;}else{someBox.checked=true;} sync(); checks.forEach(function(c){c.el.checked=u.forms!=='all'&&u.forms.indexOf(c.id)>=0;}); pass.focus(); }},'Edit'),
      h('button',{type:'button',class:'mini',onclick:function(){ if(confirm('Remove '+u.name+'?')) send({action:'deleteUser',username:u.name}).then(function(j){data.users=j.users;draw();},function(e){alert(e.message);}); }},'Remove'))); }); }
    draw();
    root.append(list,h('div',{class:'card'},h('b',{},'Add user, change access or reset password'),h('div',{class:'desc'},'To change an existing user: press Edit, set a new password, then Save user.'),name,pass,h('div',{},role),access,action('Save user',function(){ return send({action:'saveUser',formId:'',username:name.value.trim(),password:pass.value,role:role.value,allForms:allBox.checked,forms:checks.filter(function(c){return c.el.checked;}).map(function(c){return c.id;})}).then(function(j){data.users=j.users;pass.value='';draw();return 'Saved ✓';}); })));
  }
  function account(root){
    if(me.role==='owner'){ root.append(h('div',{class:'card'},'The owner password is the ADMIN_KEY script property. Change it in Apps Script > Project Settings.')); return; }
    var a=text('Current password','password'), b=text('New password (10+ characters)','password');
    root.append(h('div',{class:'card'},h('b',{},'Change password'),a,b,action('Change password',function(){ return send({action:'changePassword',formId:'',oldPassword:a.value,newPassword:b.value}).then(function(){ login('Password changed. Please log in again.'); }); })));
  }
  login();
}
