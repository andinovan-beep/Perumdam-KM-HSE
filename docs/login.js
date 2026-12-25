'use strict';
// Public UI preview only. Authenticated server mode uses backend authentication.
const DEMO_SESSION='perumdam-hse-ui-session';
let hseDemoAccess=false;
try{hseDemoAccess=sessionStorage.getItem(DEMO_SESSION)==='active'}catch{}
const loginForm=document.getElementById('loginForm');
window.showDemoLoginIfNeeded=function(){
 const show=!hseDemoAccess||location.hash==='#login';
 document.getElementById('loginScreen').hidden=!show;
 document.querySelector('.workspace').hidden=show;
 if(show)document.title='Demo publik · PDAM Makassar HSE';
 return show;
};
loginForm.onsubmit=e=>{
 e.preventDefault();
 hseDemoAccess=true;try{sessionStorage.setItem(DEMO_SESSION,'active')}catch{}
 location.hash='#beranda';route();document.getElementById('pageTitle').setAttribute('tabindex','-1');document.getElementById('pageTitle').focus();
};
document.getElementById('logoutDemo').onclick=()=>{
 hseDemoAccess=false;try{sessionStorage.removeItem(DEMO_SESSION)}catch{}
 location.hash='#login';route();loginForm.querySelector('button').focus();
};
