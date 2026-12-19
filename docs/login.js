'use strict';
// UI preview only: this flag is not authentication or access control.
const DEMO_SESSION='perumdam-hse-ui-session';
let hseDemoAccess=false;
try{hseDemoAccess=sessionStorage.getItem(DEMO_SESSION)==='demo'}catch{}
const loginForm=document.getElementById('loginForm'),loginUser=document.getElementById('loginUser'),loginPassword=document.getElementById('loginPassword'),loginError=document.getElementById('loginError');
window.showDemoLoginIfNeeded=function(){
 const show=!hseDemoAccess||location.hash==='#login';
 document.getElementById('loginScreen').hidden=!show;
 document.querySelector('.workspace').hidden=show;
 if(show)document.title='Masuk · PDAM Makassar HSE';
 return show;
};
function clearLoginError(){loginError.textContent='';loginUser.removeAttribute('aria-invalid');loginPassword.removeAttribute('aria-invalid')}
loginUser.addEventListener('input',clearLoginError);loginPassword.addEventListener('input',clearLoginError);
document.getElementById('togglePassword').onclick=function(){
 const show=loginPassword.type==='password';loginPassword.type=show?'text':'password';this.textContent=show?'Sembunyikan':'Lihat';this.setAttribute('aria-label',show?'Sembunyikan kata sandi':'Tampilkan kata sandi');this.setAttribute('aria-pressed',String(show));
};
document.getElementById('loginHelp').onclick=function(){const help=document.getElementById('loginHelpText');help.hidden=!help.hidden;this.setAttribute('aria-expanded',String(!help.hidden))};
document.getElementById('fillDemo').onclick=()=>{loginUser.value='demo';loginPassword.value='demo123';clearLoginError();document.querySelector('.login-submit').focus()};
loginForm.onsubmit=e=>{
 e.preventDefault();clearLoginError();
 if(loginUser.value.trim()!=='demo'||loginPassword.value!=='demo123'){
  loginError.textContent='Gunakan ID demo dan kata sandi demo123 untuk mencoba tampilan.';
  loginUser.setAttribute('aria-invalid','true');loginPassword.setAttribute('aria-invalid','true');loginUser.focus();return;
 }
 hseDemoAccess=true;try{sessionStorage.setItem(DEMO_SESSION,'demo')}catch{}
 loginPassword.value='';loginPassword.type='password';
 document.getElementById('togglePassword').textContent='Lihat';document.getElementById('togglePassword').setAttribute('aria-pressed','false');document.getElementById('togglePassword').setAttribute('aria-label','Tampilkan kata sandi');
 location.hash='#beranda';route();document.getElementById('pageTitle').setAttribute('tabindex','-1');document.getElementById('pageTitle').focus();
};
document.getElementById('logoutDemo').onclick=()=>{
 hseDemoAccess=false;try{sessionStorage.removeItem(DEMO_SESSION)}catch{}
 loginForm.reset();clearLoginError();location.hash='#login';route();loginUser.focus();
};
