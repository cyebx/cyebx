// The shared site is browser-local. It never contacts the private workspace.
glyphs.phone = '<rect x="5.5" y="2" width="13" height="20" rx="3"/><path d="M11 18.5h2"/>';
glyphs.windows = '<path fill="currentColor" stroke="none" d="M2 4.5 11 3.2V11H2zm10.5-1.6L22 1.5V11h-9.5zM2 12.5h9v8L2 19.2zm10.5 0H22v10l-9.5-1.7z"/>';
const installedHere = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const publicHome = () => new URL('./',location.href).href;
function getAppLinks(){
  return '<div class="deviceLinks" aria-label="Install KAIZEN">'+
    btn("Download for Phone", "deviceInstall('phone')", "phone")+
    btn("Download for Windows", "deviceInstall('windows')", "windows")+"</div>";
}
function accountLink(){
 return user.uid?btn("Sign out","leaveAccount()","log-out","entryAccount"):btn("Sign in","showLogin()","user-round","entryAccount");
}
function releaseReports(){
  return '<nav class="reportLinks" aria-label="Release report">'+[
    ["Measurements","PERFORMANCE","chart-no-axes-combined"],
    ["Tests","TESTS","list-checks"],
    ["Feature status","CHECKLIST","layers"]
  ].map(([name,id,glyph])=>'<a href="performance.html#'+id+'">'+icon(glyph)+name+'</a>').join("")+'</nav>';
}
function workspaceWelcome() {
  const replay=matchMedia("(prefers-reduced-motion: reduce)").matches?"":btn("Replay intro","playIntro(true)","rotate-ccw","introReplay");
  panel("",'<div class="welcome"><div class="sceneArt">'+replay+'</div>'+brandAbout()+
    '<div class="entryChoices">'+accountLink()+
    btn("Continue without signing in","startGuest()","monitor","primary entryChoice")+'</div>'+
    '<p class="guestHint">You can study without an account. Progress stays in this browser.</p>'+
    (window.analyticsChoice?.()||"")+releaseReports()+'</div>',"setup");
  dlg.setAttribute("aria-label","KAIZEN workspace");
  dlg.querySelector(".entryChoice")?.focus({preventScroll:true});
}
const installNoticeKey = "kaizen.install.seen";
function installSuggestion(){
  if (!entered || installedHere() || S.run || S.summary || dlg.open) return;
  try {
    if (localStorage.getItem(installNoticeKey)) return;
    localStorage.setItem(installNoticeKey,"1");
  } catch { return; }
  showDownloads();
}
function showDownloads(){
  panel("Get the app",
    '<div class="installPitch"><p>Open KAIZEN from your home screen or Start menu. You can also keep studying here.</p>'+
    getAppLinks()+btn("Not now","dismiss()","","entryBack")+"</div>","install");
}
function entryMenu(){
  if (S.run || S.summary) return toast("Session in progress","Finish this session before returning to the welcome screen.");
  location.assign("./?entry=menu");
}
function accountOptions(){
  return '<div class="entryOptions">'+accountLink()+
    btn("Welcome screen","entryMenu()","arrow-left")+"</div>";
}
function profileView(){
  panel("My device",brandAbout() + (user.uid?"<p>Signed in as <b>"+esc(user.profile.name)+"</b></p>":"")+
    "<p>Manage study sync and local backups below. Export a backup before clearing your browser data or switching devices.</p>"+
    btn("Manage local data", "dataPanel()", "archive-restore", "wide primary")+
    accountOptions()+getAppLinks());
}
async function copyStudyLink(){
  const field=$('#shareLink');
  if (!field) return;
  try {
    await navigator.clipboard.writeText(publicHome());
    if ($('#copyStatus')) $('#copyStatus').textContent="Link copied";
  } catch {
    field.focus();field.select();
    $('#copyStatus').textContent="Link selected. Use Copy to share it.";
  }
}
function showInstallTip(device, result=''){
  const phone=device==="phone", title=phone?"Download for Phone":"Download for Windows";
  let help=phone?
    '<p><b>Android</b> · In Chrome, open the ⋮ menu and choose Add to Home screen, then Install.</p><p><b>iPhone or iPad</b> · Open this link in Safari. Tap Share, then Add to Home Screen. If shown, turn on Open as Web App and tap Add.</p>':
    '<p><b>Windows</b> · Open this link in Edge or Chrome and click the install icon in the address bar.</p><p>In Edge you can also open the ⋯ menu, choose Apps, then Install this site as an app. Open KAIZEN from the Start menu.</p>';
  const qr=phone && !isPhoneBrowser();
  panel(title,'<div class="installInfo">'+
    (result?'<p class="result" role="status">'+esc(result)+'</p>':'')+
    (qr?'<div id="scanCode"></div>':'')+help+
    '<label for="shareLink">Website link</label><div class="copyRow"><input readonly id="shareLink" value="'+esc(publicHome())+'" onclick="this.select()">'+
    btn("Copy link","copyStudyLink()","copy")+'</div><small role="status" id="copyStatus"></small>'+
    '<p class="tip">KAIZEN installs through your browser. Each device keeps its own study data.</p></div>'+
    btn("Back", installOrigin==="settings"?"settings()":installOrigin==="install"?"showDownloads()":entered?"dismiss()":"workspaceWelcome()", "arrow-left","entryBack"),entered?"":"setup");
  if(qr) feature('qr','drawStudyQR',publicHome());
}
function isPhoneBrowser(){
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints>1);
}
let installOrigin="";
async function deviceInstall(device){
  installOrigin=panelKind;
  const here=device==='phone'?isPhoneBrowser():/Windows/i.test(navigator.userAgent);
  if(here && installedHere())return showInstallTip(device,"KAIZEN is already running as an app on this device.");
  if(!here || !promptInstall)return showInstallTip(device);
  const event=promptInstall;
  promptInstall=null;
  try{
    await event.prompt();
    const choice=await event.userChoice;
    if(choice.outcome==='accepted')return showInstallTip(device,"Installation accepted. You can keep studying here.");
  }catch{}
  showInstallTip(device);
}
addEventListener('appinstalled',()=>{promptInstall=null});

function inbox() {
  panel(
    "Notifications",
    pills(
      btn("Alert preferences", "notifications()", "bell") +
        btn("Read all", "S.inbox.forEach(n=>n.read=true);save();inbox()"),
    ) +
      grid(
        input(
          "Quiet from",
          "quietStart",
          S.p.quietStart,
          "time",
          'onchange="S.p.quietStart=this.value;save()"',
        ) +
          input(
            "Until",
            "quietEnd",
            S.p.quietEnd,
            "time",
            'onchange="S.p.quietEnd=this.value;save()"',
          ),
      ) +
      (S.inbox
        .map(
          (n, i) =>
            "<article><div>" +
            esc(n.title) +
            caption(n.body + " · " + new Date(n.t).toLocaleString()) +
            "</div>" +
            (!n.read
              ? tool(
                  "Mark read",
                  "S.inbox[" + i + "].read=true;save();inbox()",
                  "check",
                )
              : "") +
            "</article>",
        )
        .join("") || caption("Timer and study reminders will appear here.")),
  );
}
