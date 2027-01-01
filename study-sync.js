(() => {
 let stop, owner, db, remote, sending=false, epoch=0, before=new Map(),pending=new Set(),status='Connecting…';
 const enabled=()=>user?.uid && localStorage.getItem(key+'.studySync')!=='no';
 const active=()=>enabled() && owner===user.uid && authProvider?.current()?.uid===owner;
 const rows=()=>new Map(S.log.map(r=>[r.id,JSON.stringify(r)]));
 function show(s){
  status=s;
  const el=document.getElementById('cloudStatus');
  if(el)el.textContent=s;
 }
 function remember(){localStorage.setItem(key+'.studyPending',JSON.stringify([...pending]))}
 window.studyControls=()=>!user?.uid?'<p>Guest history stays on this device.</p>':
 '<h3>Study sync</h3><p>Sync saved sessions, including their notes and deletions, with your account. Live timers, files and settings stay local. </p>'+
 (enabled()?'<p id="cloudStatus">'+esc(status)+'</p>'+btn('Sync now','studyStart(true)','refresh-cw','wide')+btn('Turn off sync on this device','studyToggle(false)','cloud-off','wide'):btn('Resume sync','studyToggle(true)','cloud','primary wide'));
 window.studyToggle=on=>{
  localStorage.setItem(key+'.studySync',on?'yes':'no');
  if(!on){stop?.();epoch++;remote=null;owner=null}
  else studyStart();
  dataPanel();
 };
 window.studyChanged=()=>{
  if(!active())return;
  const next=rows();
  for(const [id,value] of next)if(before.get(id)!==value)pending.add(id);
  for(const id of before.keys())if(!next.has(id)&&S.run?.id!==id)pending.add(id);
  before=next;
  remember();
  if(!navigator.onLine)show('Offline · changes saved locally');
  else if(remote)flush();
 };
 async function flush(){
  if(!remote||sending||!active())return;
  const token=epoch;
  sending=true;
  try{
   while(pending.size&&active()&&epoch===token){
    show('Syncing…');
    const id=pending.values().next().value;
    const value=before.get(id);
    await db.put(id,value?{record:value}:{deleted:true});
    if(epoch!==token||!active())return;
    if(before.get(id)===value){pending.delete(id);remember()}
   }
   if(active()&&epoch===token)show('Last synced · '+new Date().toLocaleString());
  }catch{if(epoch===token)show('Upload failed · check Firestore rules and retry')}
  finally{if(epoch===token)sending=false}
 }
 function merge(data){
  const next=new Map(S.log.map(r=>[r.id,r]));
  let changed=false;
  for(const [id,d] of data){
   if(pending.has(id)||S.run?.id===id)continue;
   if(d.deleted===true){if(next.delete(id))changed=true;continue}
   if(before.get(id)===d.record&&before.has(id))continue;
   const r=JSON.parse(d.record);
   if(r.id!==id||!validStudyRecord(r))throw Error();
   next.set(id,r);changed=true;
  }
  for(const id of next.keys())if(!data.has(id))pending.add(id);
  if(changed){
   const log=[...next.values()].sort((a,b)=>b.end-a.end);
   localStorage.setItem(key,JSON.stringify({...S,log}));
   S.log=log;before=rows();refresh();
   if(dlg.open&&panelKind==='dashboard')dashboard();
  }
  remote=data;remember();flush();
 }
 window.studyStart=(force=false)=>{
  if(!enabled()||authProvider?.current()?.uid!==user.uid||(!force&&active()))return;
  stop?.();const token=++epoch;owner=user.uid;remote=null;sending=false;
  show(navigator.onLine?'Connecting…':'Offline · changes saved locally');
  try{
   pending=new Set(JSON.parse(localStorage.getItem(key+'.studyPending')||'[]'));
   before=rows();db=authProvider.store();
   stop=db.listen(data=>{
    if(token!==epoch||!active())return;
    try{merge(data)}catch{show('Merge paused · check storage and session data')}
   },()=>{if(token===epoch)show('Connection failed · check Firestore rules and retry')});
  }catch{show('Sync unavailable · reload and retry')}
 };
 window.addEventListener('online',()=>{if(enabled())studyStart(true)});
 window.addEventListener('offline',()=>{if(active())show('Offline · changes saved locally')});
})();
