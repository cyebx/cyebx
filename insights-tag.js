(()=>{
 const id=window.kaizenAuthConfig?.measurementId, key='kaizen.ga.choice';
 let started=false;
 function choice(){try{return localStorage.getItem(key)}catch{return 'no'}}
 const blocked=()=>navigator.globalPrivacyControl||navigator.doNotTrack==='1';
 window.startUsage=function start(){
  if(started||!id||!user?.uid||choice()==='no'||blocked()||location.hash||/[?&](code|oobCode|token|email)=/i.test(location.search))return;
  started=true;
  window.dataLayer=window.dataLayer||[];
  function tag(){window.dataLayer.push(arguments)}
  tag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:choice()==='yes'?'granted':'denied'});
  tag('js',new Date());
  tag('config',id,{page_location:location.origin+location.pathname,page_title:'KAIZEN Study Workspace',page_referrer:'',allow_google_signals:false,allow_ad_personalization_signals:false});
  window.studyEvent=(name,mode)=>{
   if(user?.uid&&choice()!=='no'&&!blocked())tag('event',name,{send_to:id,...(mode===undefined?{}:{study_mode:mode?'timer':'stopwatch'})})
  };
  const script=document.createElement('script');
  script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+id;
  document.head.append(script);
 }
 window.analyticsChoice=(settings=false)=>{
  if(!settings||!user?.uid)return '';
  if(blocked())return '<p>Analytics off by browser preference</p>';
  const on=choice()!=='no';
  return '<h3>Google Analytics</h3><p>Measures visits and feature usage on this browser.</p><button onclick="setUsage('+(!on)+')">'+(on?'Turn off analytics':'Resume analytics')+'</button>'
 };
 window.setUsage=on=>{
  try{localStorage.setItem(key,on?'auto':'no')}catch{return}
  window['ga-disable-'+id]=!on;
  if(on)window.startUsage();
  dataPanel()
 };
 addEventListener('storage',e=>{if(e.key===key)window['ga-disable-'+id]=choice()==='no'||blocked()});
})();
