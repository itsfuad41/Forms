/* Staff area: login, editor, responses, batches and users. call(body) talks to the backend. */
function startAdmin(app,call){
  var token='', me=null, data=null, tab='';
  var CAN={owner:['editor','responses','storage','users','account'],manager:['editor','responses','storage','account'],editor:['editor','account'],viewer:['responses','account']};
  var NAMES={editor:'Edit form',responses:'Responses',storage:'Batch and storage',users:'Users',account:'Account'};
  function send(b){ b.token=token; return call(b).catch(function(e){ if(/log in again/i.test(e.message)) login(e.message); throw e; }); }
  function text(label,type,value){ var e=h('input',{class:'txt',type:type||'text',placeholder:label,'aria-label':label}); e.value=value||''; return e; }
  function action(label,fn){ var note=h('span',{class:'desc',role:'status'}); var b=h('button',{type:'button',class:'btn',onclick:function(){ b.disabled=true; note.textContent='Working…'; Promise.resolve().then(fn).then(function(m){note.textContent=m||'Done ✓';},function(e){note.textContent=e.message;}).then(function(){b.disabled=false;}); }},label); return h('div',{class:'row wrap'},b,note); }
  function login(msg){
    token=''; me=null; data=null; app.textContent=''; applyTheme(app,{});
    var u=text('Username'), p=text('Password','password');
    var go=function(){ return call({action:'login',username:u.value.trim(),password:p.value}).then(function(j){ token=j.token; me=j.user; data=j.data; show(CAN[me.role][0]); }); };
    p.onkeydown=function(e){ if(e.key==='Enter') go().catch(function(x){login(x.message);}); };
    app.append(h('div',{class:'card head'},h('h1',{},'Staff login'),u,p,h('div',{class:'err'},msg||''),action('Log in',go),h('div',{class:'desc'},'Owner: username "owner", password = your admin key.')));
  }
  function show(t){
    tab=t; app.textContent=''; applyTheme(app,data.form?data.form.settings:{});
    app.append(h('div',{class:'card tabs'},CAN[me.role].map(function(k){return h('button',{type:'button',class:'mini'+(k===t?' on':''),onclick:function(){show(k);}},NAMES[k]);}),
      data.config?batchSwitch():null,
      h('button',{type:'button',class:'mini',onclick:function(){ send({action:'logout'}).catch(function(){}); login(); }},'Log out ('+me.name+')')));
    var root=h('div',{}); app.append(root); ({editor:editor,responses:responses,storage:storage,users:users,account:account})[t](root);
  }
  /* Training Batch quick switch: this is the main Drive folder for new responses */
  function batchSwitch(){
    var c=data.config, sel=h('select',{class:'sel','aria-label':'Current Training Batch',onchange:function(){ apply(this.value); }},h('option',{value:''},c.batches.length?'No batch':'No batch yet'),c.batches.map(function(b){return h('option',{value:b,selected:c.batch===b},b);}));
    function apply(batch){ var cfg=Object.assign({},c,{batch:batch}); send({action:'saveConfig',config:cfg}).then(function(j){data.config=j.config;note.textContent='Saved ✓';},function(e){note.textContent=e.message;}); }
    var note=h('span',{class:'desc',role:'status'});
    return h('div',{class:'row wrap'},h('b',{},'Training Batch (main folder):'),sel,h('button',{type:'button',class:'mini',onclick:function(){ var v=(prompt('New Training Batch name')||'').trim(); if(!v)return; var cfg=Object.assign({},c,{batches:c.batches.concat(v),batch:v}); send({action:'saveConfig',config:cfg}).then(function(j){data.config=j.config;show(tab);},function(e){alert(e.message);}); }},'+ New batch'),note);
  }
  function detail(root,row){
    root.textContent=''; var box=h('div',{class:'card'},'Loading…'); root.append(h('div',{class:'row'},h('button',{type:'button',class:'mini',onclick:function(){show('responses');}},'← Back'),h('button',{type:'button',class:'mini',onclick:function(){window.print();}},'Print')),box);
    send({action:'detail',row:row}).then(function(j){ box.textContent=''; box.append(h('table',{class:'qa'},j.pairs.map(function(x){ var lines=String(x[1]).split('\n').map(function(t){return /^https:\/\/\S+$/.test(t)?h('div',{},h('a',{href:t,target:'_blank',rel:'noopener'},'Open file / folder')):h('div',{},t);}); return h('tr',{},h('td',{},x[0]),h('td',{},lines)); }))); },function(e){box.textContent=e.message;});
  }
  function editor(root){
    var tools=h('div',{class:'card'},h('div',{class:'row wrap'},
      h('button',{type:'button',class:'mini',onclick:function(){ var box=h('div',{}), copy=JSON.parse(JSON.stringify(data.form)); copy.settings.accepting=true; app.textContent=''; app.append(h('button',{type:'button',class:'mini',onclick:function(){show('editor');}},'← Back to editor'),box); renderForm(box,copy,function(){return Promise.resolve(h('div',{class:'card'},'Preview only. Nothing was saved.'));}); }},'Preview'),
      h('button',{type:'button',class:'mini',onclick:function(){ var a=h('a',{href:URL.createObjectURL(new Blob([JSON.stringify(data.form)],{type:'application/json'})),download:'form-backup.json'}); a.click(); }},'Download backup'),
      h('label',{class:'desc'},'Restore backup ',h('input',{type:'file',accept:'.json',onchange:function(){ var f=this.files[0]; if(!f)return; f.text().then(function(s){ var x=JSON.parse(s); if(!x.sections||!x.sections.length||!x.settings) throw 0; data.form=x; show('editor'); }).catch(function(){alert('This is not a valid form backup.');}); }}))));
    var box=h('div',{}); root.append(tools,box);
    renderBuilder(box,data.form,function(form){ return send({action:'saveForm',form:form,version:data.version}).then(function(j){data.version=j.version;}); });
  }
  function responses(root){
    var list=h('div',{class:'card'},'Loading…'), search=text('Search ID, name or batch'), rows=[];
    function draw(){
      var q=search.value.toLowerCase(), found=rows.filter(function(r){return (r.id+' '+r.name+' '+r.batch).toLowerCase().indexOf(q)>=0;});
      list.textContent=''; list.append(h('b',{},found.length+' response(s)'),h('div',{class:'scroll'},h('table',{},h('tr',{},['Time','Batch','Operator Id','Name','Folder'].map(function(c){return h('th',{},c);})),
        found.map(function(r){return h('tr',{class:'clickrow',onclick:function(){detail(root,r.row);}},h('td',{},r.time),h('td',{},r.batch),h('td',{},r.id),h('td',{},r.name),h('td',{},/^https:\/\//.test(r.folder)?h('a',{href:r.folder,target:'_blank',rel:'noopener',onclick:function(e){e.stopPropagation();}},'Open'):'-'));}))));
    }
    search.oninput=draw; root.append(h('div',{class:'card'},search,h('div',{class:'desc'},'Click a row to see all answers. Shows the latest 500. Folder links open only for Google accounts you shared the Drive folder with.')),list);
    send({action:'responses'}).then(function(j){rows=j.rows;draw();},function(e){list.textContent=e.message;});
  }
  function storage(root){
    var c=data.config;
    var batches=c.batches.slice(), name=text('New Training Batch name, e.g. Training Batch 12'), pick=h('div',{}), mode;
    var sheet=text('Google Sheet link','text',c.sheet), tabName=text('Sheet tab name','text',c.tab), folder=text('Parent Drive folder link','text',c.folder), mail=text('Email alert to (optional)','email',c.notify);
    function drawPick(){ pick.textContent=''; [''].concat(batches).forEach(function(b){ pick.append(h('div',{class:'row'},h('label',{class:'opt grow'},h('input',{type:'radio',name:'batch',checked:c.batch===b,onchange:function(){c.batch=b;}}),b||'No batch (Operator Id folder directly in parent)'),b?h('button',{type:'button',class:'mini','aria-label':'Remove '+b,onclick:function(){batches.splice(batches.indexOf(b),1); if(c.batch===b)c.batch=''; drawPick();}},'✕'):null)); }); }
    drawPick();
    mode=h('select',{class:'sel','aria-label':'Answer file'},[['both','Excel and text'],['excel','Excel (.xlsx)'],['text','Text (.txt)']].map(function(m){return h('option',{value:m[0],selected:c.infoMode===m[0]},m[1]);}));
    root.append(h('div',{class:'card'},h('b',{},'Current Training Batch'),h('div',{class:'desc'},'New responses go to: Parent folder / Batch / Operator Id'),pick,h('div',{class:'row'},name,h('button',{type:'button',class:'mini',onclick:function(){ var v=name.value.trim(); if(v&&batches.indexOf(v)<0){batches.push(v);c.batch=v;name.value='';drawPick();} }},'Add'))),
      h('div',{class:'card'},h('b',{},'Question and answer file in each folder'),h('div',{},mode)),
      h('div',{class:'card'},h('b',{},'Where responses are saved'),sheet,tabName,folder,mail,h('div',{class:'desc'},'The alert email has only the Operator Id, batch and folder link.')),
      action('Save settings',function(){ var cfg={sheet:sheet.value,tab:tabName.value,folder:folder.value,notify:mail.value.trim(),batches:batches,batch:c.batch,infoMode:mode.value}; return send({action:'saveConfig',config:cfg}).then(function(j){data.config=j.config;c=j.config;return 'Saved ✓';}); }));
  }
  function users(root){
    var list=h('div',{class:'card'}), name=text('Username (letters, numbers, . _ -)'), pass=text('Password (10+ characters)','password');
    var role=h('select',{class:'sel','aria-label':'Role'},[['editor','Editor: edit the form only'],['viewer','Viewer: see responses only'],['manager','Manager: form, responses, batch and storage']].map(function(r){return h('option',{value:r[0]},r[1]);}));
    function draw(){ list.textContent=''; list.append(h('b',{},'Staff users')); if(!data.users.length) list.append(h('div',{class:'desc'},'No users yet.')); data.users.forEach(function(u){ list.append(h('div',{class:'row'},h('span',{class:'grow'},u.name+' — '+u.role),h('button',{type:'button',class:'mini',onclick:function(){ if(confirm('Remove '+u.name+'?')) send({action:'deleteUser',username:u.name}).then(function(j){data.users=j.users;draw();},function(e){alert(e.message);}); }},'Remove'))); }); }
    draw();
    root.append(list,h('div',{class:'card'},h('b',{},'Add user or reset password'),name,pass,h('div',{},role),action('Save user',function(){ return send({action:'saveUser',username:name.value.trim(),password:pass.value,role:role.value}).then(function(j){data.users=j.users;pass.value='';draw();return 'Saved ✓';}); })));
  }
  function account(root){
    if(me.role==='owner'){ root.append(h('div',{class:'card'},'The owner password is the ADMIN_KEY script property. Change it in Apps Script > Project Settings.')); return; }
    var a=text('Current password','password'), b=text('New password (10+ characters)','password');
    root.append(h('div',{class:'card'},h('b',{},'Change password'),a,b,action('Change password',function(){ return send({action:'changePassword',oldPassword:a.value,newPassword:b.value}).then(function(){ login('Password changed. Please log in again.'); }); })));
  }
  login();
}
