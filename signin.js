// Only the Firebase SDK handles session persistence and OAuth responses.
let authProvider, authLoad, authWorking=false;
const loginHint="kaizen.auth.resume";
const hasConfig=()=>["apiKey","authDomain","projectId","appId"].every(k=>!!window.kaizenAuthConfig?.[k]);
function loadLogin(){
 if(!hasConfig())return Promise.reject({code:"setup"});
 if(!authLoad)authLoad=import('./providers.js').then(m=>m.connect(window.kaizenAuthConfig))
   .then(client=>{authProvider=client;return client})
   .catch(reason=>{authLoad=null;throw reason});
 return authLoad;
}
function authMessage(reason){
 const map={
  "setup":"Sign-in isn’t connected yet. You can continue without signing in.",
  "auth/popup-closed-by-user":"Sign-in cancelled. Choose an option to try again.",
  "auth/popup-blocked":"Allow pop-ups for KAIZEN and try again.",
  "auth/cancelled-popup-request":"Another sign-in window is already open.",
  "auth/invalid-credential":"Check your email and password or reset your password.",
  "auth/invalid-login-credentials":"Check your email and password or reset your password.",
  "auth/user-not-found":"Check your email and password or create an account.",
  "auth/wrong-password":"Check your email and password or reset your password.",
  "auth/email-already-in-use":"Try signing in or resetting your password.",
  "auth/invalid-email":"Enter a valid email address.",
  "auth/weak-password":"Choose a longer password with letters and numbers.",
  "auth/too-many-requests":"Too many attempts. Please try again later.",
  "auth/unauthorized-domain":"This website hasn’t been authorised for sign-in yet.",
  "auth/operation-not-allowed":"This method isn’t enabled yet. Choose another option.",
  "auth/account-exists-with-different-credential":"Use the method you originally chose for this email.",
  "auth/network-request-failed":"Check your internet connection and try again."
 };
 return map[reason?.code]||"Couldn’t connect to sign-in. Please try again.";
}
const googleMark='<svg viewBox="0 0 24 24" aria-hidden="true" stroke="none"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.29-2.66l-3.57-2.76c-1 .66-2.28 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9Z"/><path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"/></svg>';
const msMark='<svg viewBox="0 0 24 24" aria-hidden="true" stroke="none"><path fill="#f25022" d="M1 1h10.5v10.5H1z"/><path fill="#7fba00" d="M12.5 1H23v10.5H12.5z"/><path fill="#00a4ef" d="M1 12.5h10.5V23H1z"/><path fill="#ffb900" d="M12.5 12.5H23V23H12.5z"/></svg>';
const mailMark='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/></svg>';
function loginPanel(title,markup){
 panel(title,'<section class="loginBox">'+markup+'<p class="loginStatus" role="status"></p></section>',entered?'auth':'setup');
}
function loginStatus(message){
 const target=dlg.querySelector('.loginStatus');
 if(target)target.textContent=message;
}
function unconnected(){
 loginPanel("Sign-in unavailable",
  '<p>KAIZEN is not connected to Firebase yet. You can still use your study tools and save your progress on this device.</p>'+
  (entered ? btn('Back to Settings','settings()','arrow-left','entryBack') :
   btn('Continue without signing in','startGuest()','monitor','primary wide')+btn('Back','workspaceWelcome()','arrow-left','entryBack')));
}
function showLogin(){
 if(authWorking)return;
 if(entered && (S.run||S.summary))return toast("Session in progress","Finish this session before switching workspaces.");
 if(!hasConfig())return unconnected();
 const option=(which,logo,title)=>'<button type="button" data-provider="'+which+'">'+logo+title+'</button>';
 loginPanel("Sign in",'<p class="loginSub">Choose how to sign in to KAIZEN.</p><div class="loginChoices">'+
 option('google',googleMark,'Continue with Google')+option('microsoft',msMark,'Continue with Microsoft')+
 '<div class="authOr">or</div>'+option('email',mailMark,'Continue with email')+'</div>'+
 '<p class="loginHint">Signed-in sessions and notes sync across devices. Google Analytics measures usage. Manage both in Settings → Data.</p>'+
 btn(entered?'Back to Settings':'Back',entered?'settings()':'workspaceWelcome()','arrow-left','entryBack'));
 const box=dlg.querySelector('.loginBox');
 box.querySelectorAll('[data-provider]').forEach(b=>{
   b.onclick=()=>b.dataset.provider==='email'?emailLogin():loginAction(b.dataset.provider);
 });

 loginStatus('Connecting…');
 const slow=setTimeout(()=>{if(box.isConnected)loginStatus('Still connecting. Check your network or go back to study without signing in.')},7000);
 loadLogin().then(()=>{
   clearTimeout(slow);
   if(box.isConnected && !authWorking)loginStatus('');
   if(box.isConnected && authProvider.current()) {
    const resume=document.createElement('button');
    resume.textContent="Continue as "+(authProvider.current().email||"current account");
    resume.className="wide primary";
    resume.onclick=()=>loginAction("resume");
    box.prepend(resume);
   }
 }).catch(e=>{clearTimeout(slow);if(box.isConnected)loginStatus(authMessage(e))});
}
function emailLogin(mode="signin"){
 if(!hasConfig())return unconnected();
 const signup=mode==="signup",reset=mode==="reset";
 const label=reset?"Send reset link":signup?"Create account":"Sign in";
 const old=dlg.querySelector('#authEmail')?.value||'';
 loginPanel(reset?"Reset password":signup?"Create account":"Sign in with email",
  '<form class="emailLogin"><label>Email address<input id="authEmail" type="email" required maxlength="254" autocomplete="username" placeholder="you@example.com"></label>'+
  (reset?'':'<label>Password<input id="authPassword" type="password" required '+(signup?'minlength="8" ':'')+'autocomplete="'+(signup?'new-password':'current-password')+'" placeholder="'+(signup?'At least 8 characters':'Enter your password')+'"></label>')+
  '<button type="submit" class="primary wide">'+label+'</button></form><div class="loginLinks">'+
  (signup||reset?btn("Sign in","emailLogin()"):btn("Create account","emailLogin(\'signup\')")+btn("Forgot password?","emailLogin(\'reset\')"))+
  '</div>'+btn("Back to options","showLogin()","arrow-left","entryBack"));
 $('#authEmail').value=old;
 $('#authEmail').focus();
 dlg.querySelector('.emailLogin').onsubmit=event=>{
   event.preventDefault();
   const pass=$('#authPassword');
   loginAction(mode,$('#authEmail').value.trim(),pass?.value);
   if(pass)pass.value="";
 };

}
function useAccount(client,person,first){
 if(!person?.uid || client.current()?.uid!==person.uid)throw Error("No session");
 localStorage.setItem(loginHint,"1");
 if(entered){location.replace('./');return;}
 user={uid:person.uid,profile:{name:person.displayName||person.email?.split('@')[0]||"Student"}};
 if(!prepareWorkspace('kaizen.3.firebase.'+person.uid)) S.p.theme="dusk";
 S.daily??=60; S.configured=true;
 net();dlg.removeAttribute("aria-label");enter();
 window.studyStart?.(); window.startUsage?.(); if(first)installSuggestion();
 client.observe(current=>{if(current?.uid!==person.uid)location.replace('./?entry=menu')});
}
async function loginAction(method,email,password){
 if(authWorking)return;
 if(!hasConfig())return unconnected();
 authWorking=true;
 const box=dlg.querySelector('.loginBox');
 const controls=box?.querySelectorAll('button,input')||[];
 controls.forEach(b=>b.disabled=true);
 loginStatus(method==='reset'?'Requesting email…':'Signing in…');
 try{
   const client=authProvider||await Promise.race([loadLogin(),new Promise((_,reject)=>setTimeout(reject,12000))]);
   if(!box?.isConnected||!dlg.open)return;
   if(['google','microsoft'].includes(method) && navigator.userActivation && !navigator.userActivation.isActive){
     loginStatus('Ready. Click Continue with '+(method==='google'?'Google':'Microsoft')+' to open the sign-in window.');return;
   }
   if(method==='reset'){
     await client.reset(email);
     loginStatus("If this email is registered, check your inbox for a reset link.");
     return;
   }
   const person=method==='resume'?client.current():(await client[method](email,password)).user;
   if(box?.isConnected && dlg.open)useAccount(client,person,true);
 }catch(e){if(box?.isConnected)loginStatus(authMessage(e))}
 finally{authWorking=false;controls.forEach(b=>b.disabled=false)}
}
async function restoreAccount(){
 loginPanel("Opening your workspace",'<p>Checking your sign-in…</p>'+btn('Back','workspaceWelcome()','arrow-left','entryBack'));
 const box=dlg.querySelector('.loginBox');
 try {
   const client=await Promise.race([loadLogin(),new Promise((_,reject)=>setTimeout(reject,12000))]);
   if(!box.isConnected)return;
   if(client.current())return useAccount(client,client.current(),false);
   localStorage.removeItem(loginHint);
 }catch{ if(!box.isConnected)return; }
 workspaceWelcome();
}
async function leaveAccount(){
 if(authWorking)return;
 localStorage.removeItem(loginHint);
 try{await authProvider.logout();location.replace('./?entry=menu')}
 catch{toast('Could not sign out','Try again in a moment.')}
}
