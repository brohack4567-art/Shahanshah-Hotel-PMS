// Shahanshah PMS — Firebase email authentication + hotel/restaurant workspace.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged, getIdToken } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

window.__shahanshahModuleStarted=true;
window.__shahanshahInitState="module-loaded";
clearTimeout(window.__shahanshahModuleWatchdog);
const firebaseConfig={apiKey:"AIzaSyBExiYEbGBH-FPSPhHe9ZSp2TVN8EHbIrU",authDomain:"shanshah-pms.firebaseapp.com",projectId:"shanshah-pms",storageBucket:"shanshah-pms.firebasestorage.app",messagingSenderId:"166829896312",appId:"1:166829896312:web:8d5a14eacb394376c6f38d",measurementId:"G-8VYQ80T53Z"};
const configured=!Object.values(firebaseConfig).some(v=>String(v).includes("YOUR_"));
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const date=()=>new Date().toISOString().slice(0,10), bookingTotal=b=>Number(b.amount||0)+(Array.isArray(b.extraCharges)?b.extraCharges.reduce((n,x)=>n+Math.max(0,Number(x.amount||0)),0):0), money=n=>"₹"+Number(n||0).toLocaleString("en-IN");
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initial={propertyName:"My Property",propertyAddress:"",propertyPhone:"",rooms:[],guests:[],bookings:[],menu:[],orders:[],inventory:[],tables:[],aiMode:"smart",gst:{registration:"unregistered",gstin:"",legalName:"",state:"Rajasthan",premises:"unknown",priceMode:"inclusive",roomBelow7500Rate:5,roomAbove7500Rate:18}};
let data=structuredClone(initial),auth=null,db=null,user=null,signup=false,cart=[],active="dashboard",selectedTable="",unsubscribeWorkspace=null,migrationRows=[],migrationFileName="",firebaseInitError="";
function normalizeWorkspace(){for(const key of ["rooms","guests","bookings","menu","orders","inventory","tables"])if(!Array.isArray(data[key]))data[key]=[];if(!["smart","trusted","maximum"].includes(data.aiMode))data.aiMode="smart";data.gst={...initial.gst,...(data.gst||{})}}
const notify=s=>{$("#toastHost").innerHTML='<div class="toast">'+safe(s)+'</div>';setTimeout(()=>$("#toastHost").innerHTML="",2500)};
const saveLabel=s=>$("#saveState").textContent="● "+s;
const store=()=>user&&localStorage.setItem("shahanshah-"+user.uid,JSON.stringify(data));
async function save(){if(!user)return;store();try{await setDoc(doc(db,"accounts",user.uid,"workspace","main"),{data,updatedAt:serverTimestamp()});saveLabel("Synced");$("#syncLabel").textContent="Cloud data synced"}catch(e){saveLabel("Saved locally");$("#syncLabel").textContent="Cloud unavailable · local copy kept"}}
function dirty(){saveLabel("Saving…");store();clearTimeout(window._saveTimer);window._saveTimer=setTimeout(save,900)}
function authError(e){return ({ "auth/invalid-credential":"Email or password is incorrect.","auth/email-already-in-use":"This email already has an account.","auth/weak-password":"Use at least 6 characters.","auth/unauthorized-domain":"Add this domain to Firebase Authorized domains."})[e.code]||e.message}
const googleProvider=new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt:"select_account"});
function googleAuthMessage(e){
  const messages={
    "auth/unauthorized-domain":"This website domain is not authorized. Add shahanshah-hotel-pms.vercel.app under Firebase Console → Authentication → Settings → Authorized domains.",
    "auth/operation-not-allowed":"Google sign-in is disabled. Enable Google under Firebase Console → Authentication → Sign-in method.",
    "auth/account-exists-with-different-credential":"This email already has an account with another sign-in method. Sign in with that method first.",
    "auth/popup-blocked":"The browser blocked the Google sign-in popup. Allow popups for this site and try again.",
    "auth/popup-closed-by-user":"The Google sign-in window was closed before authentication finished.",
    "auth/cancelled-popup-request":"Another sign-in window was already open. Close it and try again.",
    "auth/operation-not-supported-in-this-environment":"This browser cannot complete popup sign-in. Try Chrome or use email/password sign-in.",
    "auth/network-request-failed":"Network error during Google sign-in. Check your connection and try again."
  };
  return messages[e?.code]||((e?.code?e.code+": ":"")+(e?.message||"Google sign-in failed. Please try again."));
}
$("#googleSignIn").onclick=async()=>{
  const btn=$("#googleSignIn"),message=$("#authMessage");
  if(!auth){message.textContent=firebaseInitError?"Firebase initialization failed: "+firebaseInitError:"Firebase is still initializing. Wait a few seconds and try again.";return}
  btn.disabled=true;btn.textContent="Connecting to Google…";message.textContent="Choose your Google account and wait for sign-in to finish…";
  try{
    await signInWithPopup(auth,googleProvider);
    message.textContent="Google sign-in successful. Opening your workspace…";
  }catch(e){
    console.error("Shahanshah Google popup sign-in failed:",e);
    if(["auth/popup-blocked","auth/operation-not-supported-in-this-environment"].includes(e.code)){
      try{
        btn.textContent="Redirecting to Google…";
        message.textContent="Opening secure Google redirect…";
        await signInWithRedirect(auth,googleProvider);
        return;
      }catch(redirectError){
        console.error("Shahanshah Google redirect fallback failed:",redirectError);
        message.textContent=googleAuthMessage(redirectError);
      }
    }else{
      message.textContent=googleAuthMessage(e);
    }
  }finally{
    btn.disabled=false;btn.textContent="Continue with Google";
  }
};
$("#signOutBtn").onclick=async()=>{const btn=$("#signOutBtn");if(btn.disabled)return;btn.disabled=true;btn.textContent="Signing out…";try{if(unsubscribeWorkspace){unsubscribeWorkspace();unsubscribeWorkspace=null}await signOut(auth);user=null;data=structuredClone(initial);localStorage.removeItem("shahanshah-"+(auth.currentUser?.uid||""));$("#appView").classList.add("hidden");$("#authView").classList.remove("hidden");$("#authMessage").textContent="Signed out successfully."}catch(e){console.error("Shahanshah sign-out failed:",e);$("#authMessage").textContent="Sign out failed: "+(e.message||"Please refresh and try again.")}finally{btn.disabled=false;btn.textContent="Sign out"}};
$("#switchBtn").onclick=()=>{signup=!signup;$("#authSubmit").textContent=signup?"Create account":"Sign in";$("#switchText").textContent=signup?"Already registered?":"New to Shahanshah?";$("#switchBtn").textContent=signup?"Sign in":"Create account";$("#authMessage").textContent=""};
$("#authForm").onsubmit=async e=>{e.preventDefault();const submit=$("#authSubmit"),message=$("#authMessage");if(!auth){message.textContent=firebaseInitError?"Firebase initialization failed: "+firebaseInitError:"Firebase is still initializing. Wait a few seconds and try again.";return}if(submit.disabled)return;submit.disabled=true;submit.textContent=signup?"Creating account…":"Signing in…";message.textContent="Connecting securely…";try{const email=$("#authEmail").value.trim(),pw=$("#authPassword").value;if(!email||!pw)throw new Error("Enter your email and password.");if(signup)await createUserWithEmailAndPassword(auth,email,pw);else await signInWithEmailAndPassword(auth,email,pw);message.textContent="Login successful. Opening your workspace…"}catch(err){console.error("Shahanshah authentication failed:",err);message.textContent=authError(err)}finally{submit.disabled=false;submit.textContent=signup?"Create account":"Sign in"}};
$("#forgotBtn").onclick=async()=>{if(!auth||!$("#authEmail").value.trim()){ $("#authMessage").textContent="Enter your email first.";return}try{await sendPasswordResetEmail(auth,$("#authEmail").value.trim());$("#authMessage").textContent="Password reset email sent."}catch(e){$("#authMessage").textContent=authError(e)}};
async function enter(u){
  user=u;
  installShahanshahAI();
  $("#authView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  const display=(u.email||"account").split("@")[0];
  $("#userName").textContent=display;
  $("#userEmail").textContent=u.email||"";
  $("#userAvatar").textContent=display[0].toUpperCase();
  const localKey="shahanshah-"+u.uid;
  // Render immediately so a slow/offline Firestore request never leaves a blank workspace.
  try{
    const local=localStorage.getItem(localKey);
    if(local)data={...structuredClone(initial),...JSON.parse(local)};
    normalizeWorkspace();
  }catch(e){console.warn("Local workspace recovery failed",e)}
  $("#propertyLabel").textContent=data.propertyName||"My Property";
  $("#syncLabel").textContent="Loading cloud data…";
  render("dashboard");
  try{
    const snap=await getDoc(doc(db,"accounts",u.uid,"workspace","main"));
    if(snap.exists()){
      const cloud=snap.data()?.data;
      if(cloud&&typeof cloud==="object")data={...structuredClone(initial),...cloud};
    normalizeWorkspace();
    }else{
      await save();
    }
    $("#propertyLabel").textContent=data.propertyName||"My Property";
    $("#syncLabel").textContent="Cloud data synced";
    render("dashboard");
    // Keep this account's workspace live across devices. The UID-scoped path
    // ensures one account never subscribes to another account's records.
    if(unsubscribeWorkspace)unsubscribeWorkspace();
    unsubscribeWorkspace=onSnapshot(doc(db,"accounts",u.uid,"workspace","main"),snap=>{
      if(!snap.exists())return;
      // Do not replace edits that are still waiting in the debounce queue.
      if(window._saveTimer)return;
      const cloud=snap.data()?.data;
      if(cloud&&typeof cloud==="object"){
        data={...structuredClone(initial),...cloud};
        normalizeWorkspace();
        $("#propertyLabel").textContent=data.propertyName||"My Property";
        $("#syncLabel").textContent="Live sync · cloud updated";
        render(active);
      }
    },err=>{
      console.error("Live workspace sync failed",err);
      $("#syncLabel").textContent="Live sync unavailable · local data kept";
    });
  }catch(e){
    console.error("Cloud workspace load failed",e);
    $("#syncLabel").textContent="Cloud unavailable · local recovery";
    render("dashboard");
  }
}

function gstSnapshot(category,amount,rate){const cfg=data.gst||initial.gst,value=Math.max(0,Number(amount)||0);if(cfg.registration!=="registered")return {status:"not_registered",category,grandTotal:value};if(!cfg.gstin||cfg.premises==="unknown")return {status:"setup_pending",category,grandTotal:value};rate=Number(rate);if(!Number.isFinite(rate)||rate<0)return {status:"setup_pending",category,grandTotal:value};const taxable=Math.round((value/(1+rate/100))*100)/100,tax=Math.round((value-taxable)*100)/100,half=Math.round((tax/2)*100)/100;return {status:"calculated",category,rate,taxableValue:taxable,cgst:half,sgst:Math.round((tax-half)*100)/100,igst:0,taxTotal:tax,grandTotal:value,priceMode:"inclusive",capturedAt:new Date().toISOString(),gstin:cfg.gstin,state:cfg.state}}
function gstForRoom(room,amount){const rate=Number(room?.price||0)>7500?Number(data.gst.roomAbove7500Rate||18):Number(data.gst.roomBelow7500Rate||5);return gstSnapshot("accommodation",amount,rate)}
function gstSummary(x){if(!x)return "";if(x.status==="not_registered")return '<div class="total"><div><span>GST status</span><b>Unregistered · no GST charged</b></div></div>';if(x.status==="setup_pending")return '<div class="total"><div><span>GST status</span><b>Setup pending · no tax calculated</b></div></div>';return '<div class="total"><div><span>Taxable value</span><b>'+money(x.taxableValue)+'</b></div><div><span>CGST ('+x.rate/2+'%)</span><b>'+money(x.cgst)+'</b></div><div><span>SGST ('+x.rate/2+'%)</span><b>'+money(x.sgst)+'</b></div></div>'}
function stat(label,value,note,icon){return '<div class="stat"><div class="stat-top"><span>'+label+'</span><b class="stat-icon">'+icon+'</b></div><strong>'+value+'</strong><small>'+note+'</small></div>'}
function heading(t,d,action=""){return '<div class="page-head"><div><h3>'+t+'</h3><p>'+d+'</p></div><div class="actions">'+action+'</div></div>'}
function button(label,act,cls="gold-btn"){return '<button class="btn '+cls+'" data-action="'+act+'">'+label+'</button>'}
function table(headers,rows){return '<div class="table-wrap"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+(rows.length?rows.join(""):'<tr><td class="empty" colspan="'+headers.length+'">No records yet.</td></tr>')+'</tbody></table></div>'}
function panel(title,body){return '<div class="panel"><div class="panel-head"><h4>'+title+'</h4></div>'+body+'</div>'}
function printDocument(title,body){
  const w=window.open("","_blank","width=900,height=700");
  if(!w){notify("Allow pop-ups to print this document.");return}
  const header='<header><h1>'+safe(data.propertyName||"Shahanshah PMS")+'</h1><p>'+safe(data.propertyAddress||"")+(data.propertyPhone?" · "+safe(data.propertyPhone):"")+'</p><h2>'+safe(title)+'</h2></header>';
  w.document.open();w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+safe(title)+'</title><style>*{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#111;margin:24px}header{text-align:center;border-bottom:2px solid #222;padding-bottom:12px;margin-bottom:18px}h1{font-size:22px;margin:0}header p{font-size:11px;margin:5px 0}h2{font-size:17px;margin:12px 0 0}.meta{display:flex;justify-content:space-between;gap:12px;margin:12px 0;font-size:12px}.meta div{margin:4px 0}table{width:100%;border-collapse:collapse;margin:15px 0}th,td{border:1px solid #999;padding:8px;text-align:left;font-size:12px}th{background:#eee}.total{margin-left:auto;width:260px}.total div{display:flex;justify-content:space-between;padding:5px;border-bottom:1px solid #ddd}.note{font-size:11px;margin-top:22px}.center{text-align:center}@page{margin:12mm} @media print{body{margin:0}}</style></head><body>'+header+body+'<p class="note center">Thank you · Generated by Shahanshah PMS</p><script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>');
  w.document.close();
}
function printKOT(orderId){
  const o=data.orders.find(x=>String(x.id)===String(orderId));if(!o)return;
  const items=(o.items||[]).map(i=>'<tr><td>'+safe(i.name)+'</td><td>'+safe(i.qty)+'</td><td>'+safe(i.note||"")+'</td></tr>').join("");
  printDocument("KITCHEN ORDER TICKET",'<div class="meta"><div><b>Order:</b> '+safe(o.id)+'<br><b>Service:</b> '+(o.room?"Room service":"Restaurant")+'<br><b>Table / Room:</b> '+safe(o.room||o.table||"Counter")+'</div><div><b>Time:</b> '+safe(new Date(o.createdAt||Date.now()).toLocaleString())+'<br><b>Status:</b> '+safe(o.status||"New")+'</div></div><table><thead><tr><th>Item</th><th>Qty</th><th>Kitchen notes</th></tr></thead><tbody>'+items+'</tbody></table><h3 class="center">PREPARE ORDER</h3>');
}
function printFoodBill(orderId){
  const o=data.orders.find(x=>String(x.id)===String(orderId));if(!o)return;
  const items=(o.items||[]).map(i=>'<tr><td>'+safe(i.name)+'</td><td>'+safe(i.qty)+'</td><td>'+money(i.price)+'</td><td>'+money(Number(i.price||0)*Number(i.qty||0))+'</td></tr>').join("");
  printDocument(o.gstSnapshot?.status==="calculated"?"GST TAX INVOICE · RESTAURANT":"RESTAURANT / FOOD BILL",'<div class="meta"><div><b>Bill:</b> '+safe(o.id)+'<br><b>Guest:</b> '+safe(o.guestName||"Walk-in guest")+'<br><b>Service:</b> '+(o.room?"Room service":"Restaurant")+'</div><div><b>Table / Room:</b> '+safe(o.room?"Room "+o.room:(o.table==="Counter"?"Counter":o.table))+'<br><b>Date:</b> '+safe(new Date(o.createdAt||Date.now()).toLocaleString())+'</div></div><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>'+items+'</tbody></table>'+gstSummary(o.gstSnapshot)+'<div class="total"><div><b>Amount payable</b><b>'+money(o.total)+'</b></div></div>');
}
function printRoomBill(bookingId){
  const b=data.bookings.find(x=>String(x.id)===String(bookingId));if(!b)return;
  const payments=(b.payments||[]).map(p=>'<tr><td>'+safe(new Date(p.at||Date.now()).toLocaleString())+'</td><td>'+safe(p.method||"")+'</td><td>'+safe(p.reference||"")+'</td><td>'+money(p.amount)+'</td></tr>').join("");
  const charges=(b.extraCharges||[]).map(c=>'<tr><td>'+safe(c.description)+'</td><td>'+money(c.amount)+'</td></tr>').join("");
  const due=Math.max(0,bookingTotal(b)-Number(b.paid||0));
  printDocument(b.gstSnapshot?.status==="calculated"&&!(b.extraCharges||[]).length?"GST TAX INVOICE · HOTEL ACCOMMODATION":"HOTEL ROOM INVOICE",'<div class="meta"><div><b>Invoice:</b> '+safe(b.id)+'<br><b>Guest:</b> '+safe(b.guest)+'<br><b>Phone:</b> '+safe(b.phone||"")+'<br><b>Room:</b> '+safe(b.room)+'</div><div><b>Check-in:</b> '+safe(b.checkin)+'<br><b>Check-out:</b> '+safe(b.checkout)+'<br><b>Status:</b> '+safe(b.status||"Reserved")+'</div></div><table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>Room accommodation · '+safe(b.checkin)+' to '+safe(b.checkout)+'</td><td>'+money(b.amount)+'</td></tr>'+charges+'</tbody></table><div class="total"><div><span>Grand total</span><b>'+money(bookingTotal(b))+'</b></div><div><span>Paid</span><b>'+money(b.paid)+'</b></div><div><span>Balance due</span><b>'+money(due)+'</b></div></div>'+gstSummary((b.extraCharges||[]).length&&b.gstSnapshot?.status==="calculated"?{status:"setup_pending"}:b.gstSnapshot)+(payments?'<h3>Payment history</h3><table><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead><tbody>'+payments+'</tbody></table>':""));
}
function dashboard(){
const occupied=data.rooms.filter(r=>r.status==="Occupied").length,paid=data.bookings.reduce((n,b)=>n+(b.paid||0),0),sales=data.orders.reduce((n,o)=>n+o.total,0),available=data.rooms.filter(r=>r.status==="Available").length,inhouse=data.bookings.filter(b=>b.status==="Checked in").length;
return '<section class="home-hero"><div class="hero-copy"><span class="hero-eyebrow">✦ HOTEL MANAGEMENT · OVERVIEW</span><h2>Welcome to<br><em>'+safe(data.propertyName||"Hotel Shahanshah")+'</em></h2><p>Your property at a glance. Manage stays, dining and daily operations from one place.</p><div class="hero-actions">'+button("＋ New reservation","new-booking","hero-primary")+button("＋ Create food order","pos","hero-secondary")+'</div></div><div class="hero-mark"><div class="hero-monogram">S</div><span>HOSPITALITY<br>REDEFINED</span></div><div class="hero-bottom"><span>● SYSTEM OVERVIEW</span><span>'+new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</span></div></section>'+
'<div class="home-section-title"><div><span>PROPERTY SNAPSHOT</span><h3>Today at a glance</h3></div><span class="home-live"><i></i> Live workspace</span></div>'+
'<div class="stats home-stats">'+stat("Room occupancy",Math.round(occupied/Math.max(1,data.rooms.length)*100)+"%",occupied+" occupied · "+available+" available","⌂")+stat("Reservations",data.bookings.length,inhouse+" guests currently in-house","▣")+stat("Hotel payments",money(paid),"Payments recorded","₹")+stat("Restaurant sales",money(sales),data.orders.length+" restaurant orders","▤")+'</div>'+
'<div class="home-section-title"><div><span>QUICK ACCESS</span><h3>Daily operations</h3></div><span class="home-live">13 modules</span></div><div class="quick-grid"><button class="quick-card" data-action="new-booking"><b>＋</b><span><strong>New reservation</strong><small>Book a guest stay</small></span><i>→</i></button><button class="quick-card" data-page="bookings"><b>▣</b><span><strong>Reservations</strong><small>Arrivals, stays and checkout</small></span><i>→</i></button><button class="quick-card" data-page="rooms"><b>⌂</b><span><strong>Rooms & housekeeping</strong><small>Room status and rates</small></span><i>→</i></button><button class="quick-card" data-page="guests"><b>♙</b><span><strong>Guest directory</strong><small>Guest profiles and contacts</small></span><i>→</i></button><button class="quick-card" data-page="pos"><b>▤</b><span><strong>Restaurant POS</strong><small>Take food orders</small></span><i>→</i></button><button class="quick-card" data-page="kitchen"><b>♨</b><span><strong>Kitchen orders</strong><small>Track KOT preparation</small></span><i>→</i></button><button class="quick-card" data-page="menu"><b>☷</b><span><strong>Food menu</strong><small>Dishes, categories and prices</small></span><i>→</i></button><button class="quick-card" data-page="inventory"><b>▦</b><span><strong>Food inventory</strong><small>Ingredients and stock levels</small></span><i>→</i></button><button class="quick-card" data-page="tables"><b>▤</b><span><strong>Restaurant tables</strong><small>Manage dining tables</small></span><i>→</i></button><button class="quick-card" data-page="billing"><b>₹</b><span><strong>Billing & payments</strong><small>Invoices and balances</small></span><i>→</i></button><button class="quick-card" data-page="reports"><b>▥</b><span><strong>Reports</strong><small>Hotel and restaurant totals</small></span><i>→</i></button><button class="quick-card" data-page="settings"><b>⚙</b><span><strong>Settings & data</strong><small>Property profile and backup</small></span><i>→</i></button><button class="quick-card" data-page="migration"><b>⇄</b><span><strong>StayEzee import</strong><small>Import hotel data from CSV</small></span><i>→</i></button></div>'+
'<div class="grid-two home-lower">'+panel("Recent reservations",table(["ID","Guest","Room","Check-in","Amount"],data.bookings.slice(-5).reverse().map(b=>'<tr><td>'+safe(b.id)+'</td><td>'+safe(b.guest)+'</td><td>'+safe(b.room)+'</td><td>'+safe(b.checkin)+'</td><td>'+money(b.amount)+'</td></tr>')))+panel("Room inventory",'<div class="room-grid">'+(data.rooms.length?data.rooms.slice(0,8).map(room=>'<div class="room-card"><b>Room '+safe(room.id)+'</b><small>'+safe(room.type)+' · '+money(room.price)+'</small>'+safe(room.status)+'</div>').join(""):'<p class="empty">No rooms added yet. Add rooms in Rooms & housekeeping.</p>')+'</div>')+'</div>'+
panel("Restaurant floor snapshot",'<div class="floor-toolbar"><div><b>'+data.tables.length+' tables configured</b><small>'+data.tables.filter(t=>(t.status||"Available")==="Occupied"||(t.status||"Available")==="Reserved").length+' occupied or reserved · '+data.tables.filter(t=>(t.status||"Available")==="Available").length+' available</small></div>'+button("Manage tables","tables","light-btn")+'</div>'+(data.tables.length?'<div class="dining-grid">'+data.tables.slice(0,6).map(t=>'<div class="dining-table '+safe((t.status||"Available").toLowerCase())+'"><div class="dining-top"><b>Table '+safe(t.id)+'</b><span class="tag">'+safe(t.status||"Available")+'</span></div><small>'+safe(t.seats)+' seats</small></div>').join("")+'</div>':'<p class="empty">No restaurant tables yet. Configure tables in Restaurant tables.</p>'));
}
function rooms(){return heading("Rooms & housekeeping","Add your actual room numbers, set room types and rates.",button("＋ Add room","add-room"))+'<div class="room-grid">'+(data.rooms.length?data.rooms.map(r=>'<div class="room-card"><b>Room '+safe(r.id)+'</b><small>'+safe(r.type)+' · '+money(r.price)+'/night</small><div class="room-bottom"><span class="tag">'+safe(r.status)+'</span><div class="actions"><button class="btn light-btn" data-edit="'+safe(r.id)+'">Edit</button><button class="btn outline-btn" data-remove-room="'+safe(r.id)+'">Remove</button></div></div></div>').join(""):'<div class="panel empty">No rooms configured. Add your first room using your own room number.</div>')+'</div>'}
function bookings(){const rows=data.bookings.map(b=>{const status=b.status||"Reserved",guestRecord=data.guests.find(g=>String(g.name||"").toLowerCase()===String(b.guest||"").toLowerCase()),idStatus=guestRecord?.idSubmitted?"Submitted":"Pending";const controls=status==="Reserved"?'<button class="btn light-btn" data-booking-action="checkin" data-booking-id="'+safe(b.id)+'">Check in</button>':status==="Checked in"?'<button class="btn light-btn" data-booking-action="checkout" data-booking-id="'+safe(b.id)+'">Check out</button>':'<span class="tag green">Completed</span>';return '<tr><td>'+safe(b.id)+'</td><td>'+safe(b.guest)+'</td><td>'+safe(b.phone)+'</td><td>'+safe(b.room)+'</td><td>'+safe(b.checkin)+'</td><td>'+safe(b.checkout)+'</td><td>'+money(bookingTotal(b))+'</td><td>'+money(b.paid)+'</td><td><span class="tag">'+safe(status)+'</span></td><td><span class="tag '+(guestRecord?.idSubmitted?"green":"")+'">'+idStatus+'</span></td><td><div class="actions">'+controls+'<button class="btn outline-btn" data-booking-action="payment" data-booking-id="'+safe(b.id)+'">Payment</button><button class="btn gold-btn" data-print-room="'+safe(b.id)+'">Print bill</button></div></td></tr>'});return heading("Reservations","Front desk · arrivals, in-house guests, departures and payments.",button("＋ New reservation","new-booking"))+panel("Reservation register",table(["Booking","Guest","Phone","Room","Arrival","Departure","Total","Paid","Status","Guest ID","Actions"],rows))}
function guestIdStatus(g){return g.idSubmitted===true?"Submitted":"Pending"}
function guests(){return heading("Guests","Guest directory · track identity document submission for every guest.",button("＋ Add guest","add-guest"))+panel("Guest identity register",table(["Guest","Phone","Email","Bookings","ID type","ID status","Action"],data.guests.map(g=>'<tr><td>'+safe(g.name)+'</td><td>'+safe(g.phone)+'</td><td>'+safe(g.email)+'</td><td>'+data.bookings.filter(b=>b.guest===g.name).length+'</td><td>'+safe(g.idType||"—")+'</td><td><span class="tag '+(g.idSubmitted?"green":"")+'">'+guestIdStatus(g)+'</span></td><td><button class="btn light-btn" data-guest-kyc="'+safe(g.id||g.name)+'">Update ID</button></td></tr>')))}
function menu(){return heading("Food menu","Manage dishes, categories and prices.",button("＋ Add dish","add-food"))+'<div class="food-grid">'+data.menu.map(f=>'<div class="food-card"><b>'+safe(f.name)+'</b><small>'+safe(f.category)+'</small><div class="food-meta"><strong>'+money(f.price)+'</strong><button class="btn light-btn" data-edit-food="'+safe(f.id)+'">Edit</button></div></div>').join("")+'</div>'}
function pos(){return heading("Restaurant POS","Create restaurant, takeaway or room-service orders. Kitchen tickets print without prices.")+'<div class="pos-layout"><div><div class="pos-table-select"><label class="field">SERVICE TYPE<select id="posTable"><option value="Counter">Counter / takeaway</option>'+data.tables.map(t=>'<option value="'+safe(t.id)+'" '+(String(selectedTable)===String(t.id)?'selected':'')+'>Table '+safe(t.id)+' · '+safe(t.status||"Available")+'</option>').join("")+'<option value="RoomService">Room service</option></select></label><label class="field" id="posRoomWrap" style="display:none">ROOM NUMBER<select id="posRoom"><option value="">Select room</option>'+data.rooms.map(r=>'<option value="'+safe(r.id)+'">Room '+safe(r.id)+' · '+safe(r.status||"")+'</option>').join("")+'</select></label></div><div class="food-grid">'+data.menu.filter(f=>f.active).map(f=>'<div class="food-card"><b>'+safe(f.name)+'</b><small>'+safe(f.category)+'</small><div class="food-meta"><strong>'+money(f.price)+'</strong><button class="btn gold-btn" data-add-cart="'+f.id+'">Add</button></div></div>').join("")+'</div></div>'+panel("Current order",'<div id="cartItems">'+cart.map(c=>'<div class="order-item">'+safe(c.name)+' × '+c.qty+' <b>'+money(c.price*c.qty)+'</b></div>').join("")+'</div><div class="order-total"><span>Total</span><span>'+money(cart.reduce((n,c)=>n+c.price*c.qty,0))+'</span></div><div class="actions">'+button("Place order","place-order","dark-btn")+'</div>')+'</div>'}
function kitchen(){return heading("Kitchen orders","Track preparation and table service. KOT prints without prices.",'')+panel("Orders",table(["Order","Table / Room","Items","Status","Print KOT","Food bill","Action"],data.orders.map(o=>'<tr><td>'+safe(o.id)+'</td><td>'+(o.room?"Room "+safe(o.room):(o.table==="Counter"?"Counter":"Table "+safe(o.table)))+'</td><td>'+(o.items||[]).map(i=>safe(i.name)+" × "+i.qty).join(", ")+'</td><td>'+safe(o.status)+'</td><td><button class="btn gold-btn" data-print-kot="'+safe(o.id)+'">Print KOT</button></td><td><button class="btn light-btn" data-print-food="'+safe(o.id)+'">Print bill</button></td><td><select data-order-status="'+safe(o.id)+'">'+["New","Preparing","Ready","Completed","Paid","Cancelled"].map(v=>'<option '+(o.status===v?'selected':'')+'>'+v+'</option>').join("")+'</select></td></tr>')))}
function inventory(){return heading("Food inventory","Monitor ingredient quantities.",button("＋ Add ingredient","add-stock"))+panel("Stock levels",table(["Ingredient","Quantity","Minimum","Status"],data.inventory.map(i=>'<tr><td>'+safe(i.name)+'</td><td>'+i.qty+' '+safe(i.unit)+'</td><td>'+i.min+'</td><td>'+(i.qty<=i.min?"Low stock":"In stock")+'</td></tr>')))}
function tables(){
  const counts=["Available","Occupied","Reserved","Cleaning"].map(status=>({status,count:data.tables.filter(t=>(t.status||"Available")===status).length}));
  const cards=data.tables.map(t=>{
    const status=t.status||"Available",order=data.orders.find(o=>String(o.table)===String(t.id)&&!["Completed","Paid","Cancelled"].includes(o.status));
    const tag=status==="Available"?"green":status==="Occupied"?"red":status==="Reserved"?"amber":"blue";
    return '<div class="dining-table '+status.toLowerCase()+'"><div class="dining-top"><span class="table-number">T-'+safe(t.id)+'</span><span class="tag '+tag+'">'+safe(status)+'</span></div><div class="table-visual"><span>◯</span><b>'+safe(t.seats)+' seats</b></div><div class="dining-meta"><small>'+ (t.guestName?'Guest: '+safe(t.guestName):'Ready for service')+'</small><small>'+ (order?'Order '+safe(order.id)+' · '+money(order.total):'No active order')+'</small></div><div class="dining-actions"><button class="btn light-btn" data-table-action="seat" data-table-id="'+safe(t.id)+'">Seat / reserve</button><button class="btn dark-btn" data-table-action="order" data-table-id="'+safe(t.id)+'">New order</button><button class="btn outline-btn" data-table-action="edit" data-table-id="'+safe(t.id)+'">Customize</button><button class="btn outline-btn" data-table-action="clear" data-table-id="'+safe(t.id)+'">Clear</button><button class="btn outline-btn" data-table-action="remove" data-table-id="'+safe(t.id)+'">Remove</button></div></div>';
  }).join("");
  return heading("Floor & table management","Live dining-room overview · seating, reservations and table service.",button("＋ Add table","add-table"))+'<div class="stats">'+counts.map(x=>stat(x.status,x.count,"Dining tables","▦")).join("")+'</div><div class="floor-toolbar"><div><b>Dining room</b><small>Tap a table to manage its service status.</small></div><span class="tag green">'+data.tables.length+' total tables</span></div><div class="dining-grid">'+(cards||'<div class="panel">No tables yet. Add your first dining table.</div>')+'</div>';
}
function billing(){return heading("Billing & payments","Hotel balances and restaurant receipts.")+panel("Outstanding hotel balances",table(["Booking","Guest","Total","Paid","Due"],data.bookings.map(b=>'<tr><td>'+safe(b.id)+'</td><td>'+safe(b.guest)+'</td><td>'+money(bookingTotal(b))+'</td><td>'+money(b.paid)+'</td><td>'+money(Math.max(0,bookingTotal(b)-Number(b.paid||0)))+'</td></tr>')))}
function reports(){return heading("Reports","Simple business totals.")+'<div class="stats">'+stat("Reservations",data.bookings.length,"All time","▣")+stat("Hotel revenue",money(data.bookings.reduce((n,b)=>n+b.paid,0)),"Payments received","₹")+stat("Food orders",data.orders.length,"All orders","▤")+stat("Food sales",money(data.orders.reduce((n,o)=>n+o.total,0)),"Order totals","₹")+'</div>'}

function parseMigrationCSV(text){const firstLine=String(text).split(/\r?\n/,1)[0],commas=(firstLine.match(/,/g)||[]).length,semicolons=(firstLine.match(/;/g)||[]).length,tabs=(firstLine.match(/\t/g)||[]).length,delimiter=tabs>commas&&tabs>semicolons?"\t":semicolons>commas?";":",";const rows=[];let row=[],cell="",quoted=false;for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];if(quoted){if(ch==='"'&&next==='"'){cell+='"';i++}else if(ch==='"')quoted=false;else cell+=ch}else if(ch==='"')quoted=true;else if(ch===delimiter){row.push(cell);cell=""}else if(ch==="\n"){row.push(cell.replace(/\r$/,""));if(row.some(x=>x.trim()))rows.push(row);row=[];cell=""}else cell+=ch}row.push(cell.replace(/\r$/,""));if(row.some(x=>x.trim()))rows.push(row);if(rows.length<2)throw new Error("CSV needs a header row and at least one data row.");const headers=rows.shift().map(x=>x.trim().replace(/^\uFEFF/,""));return rows.map(values=>Object.fromEntries(headers.map((h,i)=>[h,String(values[i]??"").trim()])))}
function migrationValue(row,aliases){const keys=Object.keys(row),norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,"");for(const alias of aliases){const key=keys.find(k=>norm(k)===norm(alias));if(key&&row[key]!=="")return row[key]}return ""}
function migrationDate(value){if(!value)return "";const v=String(value).trim();if(/^\d{4}-\d{2}-\d{2}/.test(v))return v.slice(0,10);let m=v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);if(m){let y=Number(m[3]);if(y<100)y+=2000;return y+"-"+String(m[2]).padStart(2,"0")+"-"+String(m[1]).padStart(2,"0")}const d=new Date(v);return Number.isNaN(d.getTime())?"":d.toISOString().slice(0,10)}
function migrationPage(){return heading("StayEzee Migration Centre","Import your StayEzee exports one module at a time. No live StayEzee API connection is assumed.")+
panel("Step 1 · Prepare your files",'<p>Export a module from StayEzee as CSV or Excel. If StayEzee gives you Excel, save that sheet as <b>CSV UTF-8</b>. You can send the original exports here and have them converted into the templates below.</p><p class="setting-note">Import one module at a time. Keep the original StayEzee export and download a Shahanshah JSON backup before a large import.</p>')+
panel("Step 2 · Choose module and upload CSV",'<div class="field-grid"><label class="field">DATA TYPE<select id="migrationType"><option value="bookings">Reservations / Check-ins</option><option value="guests">Guest profiles</option><option value="rooms">Rooms & rates</option><option value="menu">Restaurant menu</option><option value="inventory">Inventory / stock</option></select></label><label class="field">CSV FILE<input id="migrationFile" type="file" accept=".csv,text/csv"></label></div><div class="actions">'+button("Download CSV template","migration-template","light-btn")+' '+button("Export this module as CSV","migration-export","light-btn")+'</div><p id="migrationFileLabel" class="setting-note">'+(migrationFileName?safe(migrationFileName):"No file selected")+'</p><div id="migrationPreview" class="setting-note">Upload a CSV file to preview its rows before importing.</div><div class="actions">'+button("Import previewed data","run-migration-import","gold-btn")+'</div>')+
panel("Supported CSV columns",'<ul><li><b>Rooms:</b> room, room type, rate</li><li><b>Guests:</b> guest name, phone, email</li><li><b>Reservations:</b> booking id, guest name, phone, room, check in, check out, total, paid, status</li><li><b>Menu:</b> item name, category, price</li><li><b>Inventory:</b> item name, unit, quantity, minimum</li></ul><p class="setting-note">Column names can vary; the importer recognises common alternatives. Dates should preferably use YYYY-MM-DD. Unknown columns are retained in your original source file but are not added to PMS records yet.</p>')+
panel("Import safety",'<ul><li>Imports only into the currently signed-in hotel account.</li><li>Existing records are not overwritten or deleted.</li><li>Duplicates and invalid rows are counted in the import result.</li><li>Imported reservations may create missing room and guest entries.</li><li>Use Settings → Download JSON backup before importing large batches.</li></ul>');}
function csvCell(value){const v=String(value??"");return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function downloadMigrationCSV(filename,rows,headers){if(!rows.length)return notify("There is no data to export in this module yet.");const cols=headers||[...new Set(rows.flatMap(x=>Object.keys(x)))];const csv="\uFEFF"+[cols.map(csvCell).join(","),...rows.map(row=>cols.map(key=>csvCell(row[key])).join(","))].join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function migrationTemplate(){const kind=$("#migrationType")?.value||"bookings",templates={rooms:[{room:"101",room_type:"Deluxe",rate:"2500"}],guests:[{guest_name:"Sample Guest",phone:"9876543210",email:"guest@example.com"}],bookings:[{booking_id:"STZ-1001",guest_name:"Sample Guest",phone:"9876543210",room:"101",check_in:"2026-12-20",check_out:"2026-12-21",total:"2500",paid:"1000",status:"Reserved"}],menu:[{item_name:"Tea",category:"Beverages",price:"40"}],inventory:[{item_name:"Sugar",unit:"kg",quantity:"10",minimum:"2"}]};downloadMigrationCSV("shahanshah-"+kind+"-template.csv",templates[kind])}
function exportMigrationModule(){const kind=$("#migrationType")?.value||"bookings",map={rooms:data.rooms,guests:data.guests,bookings:data.bookings,menu:data.menu,inventory:data.inventory};downloadMigrationCSV("shahanshah-"+kind+"-export.csv",map[kind]||[])}
function renderMigrationPreview(){const box=$("#migrationPreview");if(!box)return;if(!migrationRows.length){box.textContent="No preview loaded.";return}const kind=$("#migrationType")?.value||"bookings",sample=migrationRows.slice(0,5),headers=Object.keys(migrationRows[0]||{});box.innerHTML='<b>'+migrationRows.length+' rows detected · '+safe(kind)+'</b><div class="table-wrap"><table><thead><tr>'+headers.slice(0,6).map(x=>'<th>'+safe(x)+'</th>').join("")+'</tr></thead><tbody>'+sample.map(row=>'<tr>'+headers.slice(0,6).map(x=>'<td>'+safe(row[x])+'</td>').join("")+'</tr>').join("")+'</tbody></table></div><small>Showing first '+sample.length+' rows. Import will skip duplicate records and will not replace existing data.</small>'}
function migrationNumber(value){if(value===null||value===undefined||String(value).trim()==="")return null;const cleaned=String(value).replace(/[₹,\s]/g,"").replace(/[()]/g,"");const n=Number(cleaned);return Number.isFinite(n)&&n>=0?n:null}
function migrationStatus(value){const v=String(value||"").trim().toLowerCase().replace(/[_-]+/g," ");if(/checked in|check ?in|in house|occupied|arrived/.test(v))return "Checked in";if(/checked out|check ?out|departed|completed|closed/.test(v))return "Checked out";if(/cancel|void|no show/.test(v))return "Cancelled";return "Reserved"}
function migrationRowsImportable(kind){return migrationRows.map((row,index)=>({row,index})).filter(x=>Object.keys(x.row).length)}
function importMigrationRows(){
  if(!migrationRows.length)return notify("Choose and preview a StayEzee CSV file first.");
  const kind=$("#migrationType")?.value||"bookings";
  if(!["rooms","guests","bookings","menu","inventory"].includes(kind))return notify("Choose a supported import module.");
  if(!confirm("Import "+migrationRows.length+" "+kind+" rows from "+migrationFileName+" into this hotel account? Existing records will not be overwritten."))return;
  let added=0,skipped=0,invalid=0,linked=0;
  const now=Date.now();
  const norm=s=>String(s??"").trim().toLowerCase();
  const digits=s=>String(s??"").replace(/\D/g,"");
  const findGuest=(name,phone)=>data.guests.find(g=>(phone&&digits(g.phone)===digits(phone))||norm(g.name)===norm(name));
  const findRoom=id=>data.rooms.find(r=>norm(r.id)===norm(id));
  for(let i=0;i<migrationRows.length;i++){
    const row=migrationRows[i],get=(...a)=>migrationValue(row,a);
    const external=get("booking id","reservation id","confirmation no","confirmation number","reservation no","booking no","voucher no","reference","id","code");
    if(kind==="rooms"){
      const id=get("room","room no","room number","room name","room id","number","unit no");
      if(!id){invalid++;continue}
      if(findRoom(id)){skipped++;continue}
      const rate=migrationNumber(get("rate","price","tariff","room rate","rack rate","daily rate"));
      const statusRaw=get("status","room status","housekeeping status");
      const status=/occupied|in house|checked in/i.test(statusRaw)?"Occupied":/clean|dirty|housekeeping/i.test(statusRaw)?"Cleaning":/maint|out of order/i.test(statusRaw)?"Maintenance":"Available";
      data.rooms.push({id,type:get("room type","type","category","room category","accommodation type")||"Imported · verify type",price:rate??0,status,source:"StayEzee",sourceId:external||""});added++;
    }else if(kind==="guests"){
      const name=get("guest name","name","customer name","guest","customer","contact person","first name");
      if(!name){invalid++;continue}
      const phone=get("phone","mobile","mobile no","mobile number","contact","contact no","telephone","whatsapp");
      const email=get("email","email id","e mail","mail id");
      const existing=findGuest(name,phone);
      if(existing){let changed=false;if(!existing.phone&&phone){existing.phone=phone;changed=true}if(!existing.email&&email){existing.email=email;changed=true}if(changed)linked++;else skipped++;continue}
      data.guests.push({id:"IMP-G-"+(now+i),name,phone,email,source:"StayEzee",sourceId:external||""});added++;
    }else if(kind==="bookings"){
      const guest=get("guest name","guest","customer","customer name","primary guest","lead guest","name");
      const room=get("room","room no","room number","room id","room name","unit");
      const checkin=migrationDate(get("check in","checkin","arrival","arrival date","from date","date of arrival"));
      const checkout=migrationDate(get("check out","checkout","departure","departure date","to date","date of departure"));
      const amount=migrationNumber(get("total","amount","total amount","bill amount","room amount","booking amount","grand total","net amount","tariff"));
      const paid=migrationNumber(get("paid","advance","amount paid","deposit","received","advance amount","paid amount"))??0;
      if(!guest||!room||!checkin||!checkout||checkout<=checkin||amount===null){invalid++;continue}
      if(data.bookings.some(x=>(external&&String(x.sourceId||x.id)===external)||(norm(x.room)===norm(room)&&norm(x.guest)===norm(guest)&&x.checkin===checkin&&x.checkout===checkout))){skipped++;continue}
      let roomObj=findRoom(room);
      if(!roomObj){roomObj={id:room,type:"Imported · verify type",price:0,status:"Available",source:"StayEzee"};data.rooms.push(roomObj);linked++}
      let guestObj=findGuest(guest,get("phone","mobile","mobile no","contact"));
      if(!guestObj){guestObj={id:"IMP-G-"+(now+i),name:guest,phone:get("phone","mobile","mobile no","contact"),email:get("email","email id"),source:"StayEzee"};data.guests.push(guestObj);linked++}
      const status=migrationStatus(get("status","booking status","reservation status","stay status"));
      const booking={id:external||"IMP-"+(now+i),sourceId:external||"",source:"StayEzee",guest:guestObj.name,phone:guestObj.phone||get("phone","mobile","mobile no","contact"),room:roomObj.id,checkin,checkout,amount,paid:Math.min(paid,amount),status};
      data.bookings.push(booking);
      if(status==="Checked in")roomObj.status="Occupied";
      added++;
    }else if(kind==="menu"){
      const name=get("item name","dish name","item","name","product","menu item","food item");
      if(!name){invalid++;continue}
      if(data.menu.some(x=>norm(x.name)===norm(name))){skipped++;continue}
      const price=migrationNumber(get("price","rate","selling price","sale price","unit price"));
      if(price===null){invalid++;continue}
      data.menu.push({id:"IMP-M-"+(now+i),name,category:get("category","group","item category","food category")||"Imported",price,active:true,stock:0,source:"StayEzee"});added++;
    }else if(kind==="inventory"){
      const name=get("item name","ingredient","item","name","stock item","product","material");
      if(!name){invalid++;continue}
      const existing=data.inventory.find(x=>norm(x.name)===norm(name));
      const qty=migrationNumber(get("quantity","qty","stock","closing stock","current stock","available quantity"));
      const min=migrationNumber(get("minimum","min stock","reorder level","minimum quantity","reorder point"))??0;
      if(qty===null){invalid++;continue}
      if(existing){skipped++;continue}
      data.inventory.push({id:"IMP-I-"+(now+i),name,unit:get("unit","uom","measurement unit")||"unit",qty,min,source:"StayEzee"});added++;
    }
  }
  if(!Array.isArray(data.migrationLog))data.migrationLog=[];
  data.migrationLog.push({source:"StayEzee",type:kind,file:migrationFileName,added,linked,skipped,invalid,at:new Date().toISOString()});
  dirty();migrationRows=[];migrationFileName="";render("migration");
  notify("Import finished · "+added+" added · "+linked+" linked records · "+skipped+" skipped · "+invalid+" invalid");
}
function gst(){const g=data.gst;return heading("GST management","Independent GST settings for this hotel account.")+panel("Registration & invoice profile",'<p class="setting-note">Unregistered accounts do not charge GST. Registered accounts need a verified GSTIN and premises classification before new invoices can calculate tax.</p><div class="field-grid"><label class="field">REGISTRATION STATUS<select id="gstRegistration"><option value="unregistered" '+(g.registration==="unregistered"?"selected":"")+'>Unregistered</option><option value="registered" '+(g.registration==="registered"?"selected":"")+'>GST registered</option></select></label><label class="field">GSTIN<input id="gstin" maxlength="15" value="'+safe(g.gstin)+'" placeholder="15-character GSTIN"></label><label class="field">LEGAL BUSINESS NAME<input id="gstLegalName" value="'+safe(g.legalName)+'"></label><label class="field">STATE<select id="gstState">'+["Rajasthan","Delhi","Haryana","Uttar Pradesh","Madhya Pradesh","Gujarat","Maharashtra","Punjab","Other"].map(x=>'<option '+(g.state===x?"selected":"")+'>'+x+'</option>').join("")+'</select></label><label class="field">PREMISES CLASSIFICATION<select id="gstPremises"><option value="unknown" '+(g.premises==="unknown"?"selected":"")+'>Not verified</option><option value="specified" '+(g.premises==="specified"?"selected":"")+'>Specified premises</option><option value="other" '+(g.premises==="other"?"selected":"")+'>Other than specified premises</option></select></label><label class="field">CUSTOMER PRICE MODE<select id="gstPriceMode"><option value="inclusive" '+(g.priceMode==="inclusive"?"selected":"")+'>GST inclusive</option></select></label></div><div class="actions">'+button("Save GST settings","save-gst")+'</div>')+panel("Accommodation rate profiles",'<div class="field-grid"><label class="field">ROOM ≤ ₹7,500 / unit / day (%)<input id="gstRoomLow" type="number" min="0" max="100" step="0.01" value="'+safe(g.roomBelow7500Rate)+'"></label><label class="field">ROOM > ₹7,500 / unit / day (%)<input id="gstRoomHigh" type="number" min="0" max="100" step="0.01" value="'+safe(g.roomAbove7500Rate)+'"></label></div><p class="setting-note">Reference rates only. Confirm current eligibility, ITC conditions and effective dates with your GST accountant. Restaurant rates depend on premises classification and will not be guessed.</p>')+panel("First-release scope",'<ul><li>GST settings are separate for each hotel account.</li><li>New reservations and food orders capture a tax status snapshot.</li><li>Historical records are not recalculated.</li><li>Unknown premises classification blocks GST calculation rather than guessing.</li><li>IGST, credit notes and GST portal filing are not enabled yet.</li></ul>');}
function settings(){return heading("Settings & data","Property details, backup and recovery.")+panel("Shahanshah AI permissions",'<p class="setting-note">Choose the operating style you want. These are saved with this account. Real PMS actions are not enabled yet; the AI currently provides advice only.</p><label class="field">AI OPERATOR MODE<select id="aiModeSetting"><option value="smart" '+(data.aiMode==="smart"?"selected":"")+' >Smart Operator · Ask before actions</option><option value="trusted" '+(data.aiMode==="trusted"?"selected":"")+' >Trusted Operator · Routine actions after setup</option><option value="maximum" '+(data.aiMode==="maximum"?"selected":"")+' >Maximum Authority · Broad access after setup</option></select></label><small class="setting-note">Smart Operator is the default. Payments, refunds, deletions and sensitive changes will require safeguards even in higher modes.</small>')+panel("Property profile",'<div class="field-grid"><label class="field">PROPERTY NAME<input id="propertyName" value="'+safe(data.propertyName)+'"></label><label class="field">PHONE<input id="propertyPhone" value="'+safe(data.propertyPhone)+'"></label><label class="field full">ADDRESS<input id="propertyAddress" value="'+safe(data.propertyAddress)+'"></label></div>'+button("Save property","save-settings")+' '+button("Download JSON backup","backup","light-btn")+' <label class="btn light-btn">Restore backup<input id="restoreFile" type="file" accept="application/json" hidden></label>')+'<p class="setting-note">Cloud saving requires your Firebase project configuration. Keep regular backups and do not enter payment card details.</p>'}
const pages={dashboard,bookings,rooms,guests,pos,kitchen,menu,inventory,tables,billing,reports,gst,migration:migrationPage,settings};
function render(p,remember=true){if(!Object.prototype.hasOwnProperty.call(pages,p))p="dashboard";if(remember&&active&&active!==p)pageHistory.push(active);active=p;updatePageNav();const names={dashboard:"Dashboard",bookings:"Reservations",rooms:"Rooms & housekeeping",guests:"Guests",pos:"Restaurant POS",kitchen:"Kitchen orders",menu:"Food menu",inventory:"Food inventory",tables:"Restaurant tables",billing:"Billing & payments",reports:"Reports",gst:"GST management",migration:"StayEzee import",settings:"Settings & data"};$("#pageTitle").textContent=names[p]||"Dashboard";$("#pageSubtitle").textContent="Shahanshah Hotel · Restaurant Management";$("#page").innerHTML=(pages[p]||dashboard)();document.querySelectorAll(".nav-item[data-page]").forEach(b=>{b.classList.toggle("active",b.dataset.page===p);b.onclick=e=>{e.preventDefault();const next=b.dataset.page;if(Object.prototype.hasOwnProperty.call(pages,next)){render(next)}}});wire()}
function modal(title,html){$("#modalHost").innerHTML='<div class="modal-backdrop" id="modalBack"><div class="modal"><div class="modal-head"><h3>'+title+'</h3><button class="close" id="modalClose">×</button></div><div class="modal-body">'+html+'</div></div></div>';$("#modalClose").onclick=()=>$("#modalHost").innerHTML="";$("#modalBack").onclick=e=>{if(e.target.id==="modalBack")$("#modalHost").innerHTML=""}}
function form(title,fields,done){modal(title,'<form id="dataForm"><div class="field-grid">'+fields+'</div><div class="modal-actions"><button type="button" class="btn light-btn" id="cancelForm">Cancel</button><button class="btn gold-btn">Save</button></div></form>');$("#cancelForm").onclick=()=>$("#modalHost").innerHTML="";$("#dataForm").onsubmit=e=>{e.preventDefault();done(new FormData(e.target));$("#modalHost").innerHTML="";dirty();render(active)}}
function wire(){ 
  const migrationFile=$("#migrationFile");if(migrationFile)migrationFile.onchange=e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>10*1024*1024){migrationRows=[];notify("For safety, import CSV files smaller than 10 MB at a time.");return}migrationFileName=file.name;const reader=new FileReader();reader.onload=()=>{try{migrationRows=parseMigrationCSV(String(reader.result||""));renderMigrationPreview();const label=$("#migrationFileLabel");if(label)label.textContent=file.name}catch(err){migrationRows=[];notify(err.message||"Could not read this CSV file.")}};reader.readAsText(file)};const migrationType=$("#migrationType");if(migrationType)migrationType.onchange=renderMigrationPreview;const aiModeSetting=$("#aiModeSetting");if(aiModeSetting)aiModeSetting.onchange=()=>{data.aiMode=aiModeSetting.value;dirty();notify("AI mode preference saved")};
  const posTable=$("#posTable");if(posTable)posTable.onchange=e=>{selectedTable=e.target.value;const wrap=$("#posRoomWrap");if(wrap)wrap.style.display=e.target.value==="RoomService"?"flex":"none"};
  document.querySelectorAll("[data-booking-action]").forEach(b=>b.onclick=()=>bookingAction(b.dataset.bookingAction,b.dataset.bookingId));
  document.querySelectorAll("[data-guest-kyc]").forEach(btn=>btn.onclick=()=>{const g=data.guests.find(x=>String(x.id||x.name)===String(btn.dataset.guestKyc));if(!g)return;form("Guest ID verification · "+g.name,'<label class="field">ID DOCUMENT TYPE<select name="idType"><option value="">Not provided</option>'+["Aadhaar","Passport","Driving Licence","Voter ID","Other"].map(x=>'<option '+(g.idType===x?"selected":"")+'>'+x+'</option>').join("")+'</select></label><label class="field">DOCUMENT SUBMITTED<select name="idSubmitted"><option value="no" '+(!g.idSubmitted?"selected":"")+'>Not submitted</option><option value="yes" '+(g.idSubmitted?"selected":"")+'>Submitted</option></select></label><label class="field">LAST 4 CHARACTERS (OPTIONAL)<input name="idLast4" maxlength="4" value="'+safe(g.idLast4||"")+'" placeholder="Only last 4 · never enter full Aadhaar number"></label><p class="setting-note">For privacy, do not store a full Aadhaar number or unprotected ID image here. Record only the document type, submission status and optional last four characters.</p>',f=>{g.idType=f.get("idType");g.idSubmitted=f.get("idSubmitted")==="yes";g.idLast4=String(f.get("idLast4")||"").trim().slice(0,4);g.idVerifiedAt=g.idSubmitted?new Date().toISOString():"";});});
  document.querySelectorAll("[data-print-kot]").forEach(b=>b.onclick=()=>printKOT(b.dataset.printKot));
  document.querySelectorAll("[data-print-food]").forEach(b=>b.onclick=()=>printFoodBill(b.dataset.printFood));
  document.querySelectorAll("[data-print-room]").forEach(b=>b.onclick=()=>printRoomBill(b.dataset.printRoom));
  $$("[data-table-action]").forEach(b=>b.onclick=()=>tableAction(b.dataset.tableAction,b.dataset.tableId));
  $$("[data-remove-room]").forEach(b=>b.onclick=()=>{const id=b.dataset.removeRoom;if(data.bookings.some(x=>String(x.room)===String(id)))return notify("This room has reservations; cannot remove it.");if(confirm("Remove room "+id+"?")){data.rooms=data.rooms.filter(x=>String(x.id)!==String(id));dirty();render("rooms")}});
  $$("[data-action]").forEach(b=>b.onclick=()=>action(b.dataset.action));$$("[data-add-cart]").forEach(b=>b.onclick=()=>{const f=data.menu.find(x=>x.id===b.dataset.addCart),c=cart.find(x=>x.id===f.id);if(c)c.qty++;else cart.push({...f,qty:1});render("pos")});$$("[data-edit]").forEach(b=>b.onclick=()=>{const r=data.rooms.find(x=>x.id===b.dataset.edit);form("Edit room",'<label class="field">Type<input name="type" value="'+safe(r.type)+'" required></label><label class="field">Rate<input name="price" type="number" value="'+r.price+'"></label><label class="field full">Status<select name="status">'+["Available","Occupied","Cleaning","Maintenance"].map(s=>'<option '+(s===r.status?"selected":"")+'>'+s+'</option>').join("")+'</select></label>',f=>Object.assign(r,{type:f.get("type"),price:+f.get("price"),status:f.get("status")}))});$$("[data-edit-food]").forEach(b=>b.onclick=()=>{const x=data.menu.find(y=>y.id===b.dataset.editFood);form("Edit menu item",'<label class="field">Name<input name="name" value="'+safe(x.name)+'"></label><label class="field">Price<input name="price" type="number" value="'+x.price+'"></label>',f=>Object.assign(x,{name:f.get("name"),price:+f.get("price")}))});$$("[data-order-status]").forEach(el=>el.onchange=()=>{const o=data.orders.find(x=>x.id===el.dataset.orderStatus);if(o){o.status=el.value;dirty();if(["Paid","Completed","Cancelled"].includes(o.status)&&o.table!=="Counter"){const t=data.tables.find(x=>String(x.id)===String(o.table));if(t&&!data.orders.some(x=>String(x.table)===String(t.id)&&!["Paid","Completed","Cancelled"].includes(x.status)))t.status="Available"}render(active)}});const restore=$("#restoreFile");if(restore)restore.onchange=e=>{const f=e.target.files[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{try{data={...structuredClone(initial),...JSON.parse(reader.result).data};dirty();render("settings");notify("Backup restored")}catch{notify("Invalid backup file")}};reader.readAsText(f)}}
function bookingAction(kind,id){const b=data.bookings.find(x=>String(x.id)===String(id));if(!b)return;if(kind==="checkin"){const room=data.rooms.find(r=>String(r.id)===String(b.room));if(room&&room.status==="Occupied")return notify("This room is already occupied.");let guest=data.guests.find(g=>String(g.name||"").trim().toLowerCase()===String(b.guest||"").trim().toLowerCase()&&(!b.phone||String(g.phone||"")===String(b.phone)));if(!guest){guest={id:"g"+Date.now(),name:b.guest||"Guest",phone:b.phone||"",email:""};data.guests.push(guest)}const esc=v=>String(v||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));form("Room check-in · Guest ID · Room "+b.room,'<p class="setting-note">Record the guest ID details before completing check-in.</p><label class="field">ID document type<select name="idType" required><option value="">Select ID type</option>'+["Aadhaar","Passport","Driving Licence","Voter ID","Other"].map(x=>'<option value="'+x+'" '+(guest.idType===x?"selected":"")+'">'+x+'</option>').join("")+'</select></label><label class="field">ID status<select name="idSubmitted"><option value="yes" '+(guest.idSubmitted?"selected":"")+">Submitted / checked</option><option value="no" '+(!guest.idSubmitted?"selected":"")+">Not submitted</option></select></label><label class="field">Guest phone number<input name="phone" type="tel" inputmode="tel" value="'+esc(b.phone||guest.phone||"")+'" placeholder="Enter guest mobile number" required></label><label class="field">ID number / reference (last 4 only)<input name="idLast4" maxlength="4" value="'+esc(guest.idLast4||"")+'" placeholder="Last 4 characters"></label><p class="setting-note">Do not enter the full Aadhaar number. Store only the last 4 digits/characters.</p>',f=>{const status=f.get("idSubmitted")==="yes";const ref=String(f.get("idLast4")||"").trim().slice(0,4);const phone=String(f.get("phone")||"").trim();if(!phone)return notify("Enter guest phone number.");guest.phone=phone;b.phone=phone;guest.idType=String(f.get("idType")||"Other");guest.idSubmitted=status;guest.idLast4=ref;guest.idVerifiedAt=status?new Date().toISOString():"";b.idType=guest.idType;b.idSubmitted=status;b.idLast4=ref;b.idCheckedAt=new Date().toISOString();b.status="Checked in";b.actualCheckin=new Date().toISOString();if(room)room.status="Occupied";dirty();render("bookings");notify("Guest ID status saved and room checked in")});return}if(kind==="checkout"){form("Checkout & extra charges · "+b.id,'<label class="field">Late checkout charge ₹<input name="lateFee" type="number" min="0" step="0.01" value="0"></label><label class="field">Extra mattresses (quantity)<input name="mattressQty" type="number" min="0" max="20" step="1" value="0"></label><label class="field">Charge per mattress ₹<input name="mattressRate" type="number" min="0" step="0.01" value="0"></label><label class="field">Other charge description<input name="otherDescription" placeholder="Laundry, damage, room service, etc."></label><label class="field">Other charge ₹<input name="otherAmount" type="number" min="0" step="0.01" value="0"></label><p class="setting-note">Charges are added to the room invoice and outstanding balance.</p>',f=>{const late=Number(f.get("lateFee")||0),qty=Number(f.get("mattressQty")||0),rate=Number(f.get("mattressRate")||0),other=Number(f.get("otherAmount")||0);if([late,qty,rate,other].some(x=>!Number.isFinite(x)||x<0)||qty>20)return notify("Enter valid non-negative charges and mattress quantity.");b.extraCharges=Array.isArray(b.extraCharges)?b.extraCharges:[];if(late>0)b.extraCharges.push({description:"Late checkout charge",amount:late,at:new Date().toISOString()});if(qty>0&&rate>0)b.extraCharges.push({description:"Extra mattress × "+qty+" @ "+money(rate),amount:qty*rate,quantity:qty,rate,at:new Date().toISOString()});if(other>0)b.extraCharges.push({description:f.get("otherDescription").trim()||"Other extra charge",amount:other,at:new Date().toISOString()});b.status="Checked out";b.actualCheckout=new Date().toISOString();const room=data.rooms.find(r=>String(r.id)===String(b.room));if(room)room.status="Cleaning";dirty();render("bookings");notify("Checkout completed · extra charges added · room marked for cleaning")});return}if(kind==="payment"){form("Record payment · "+b.id,'<label class="field">Amount received ₹<input name="amount" type="number" min="1" max="'+Math.max(0,bookingTotal(b)-Number(b.paid||0))+'" step="0.01" required></label><label class="field">Payment method<select name="method"><option>Cash</option><option>Card</option><option>UPI</option><option>Bank transfer</option><option>Credit / later settlement</option></select></label><label class="field">Reference / note<input name="reference"></label>',f=>{const amount=Number(f.get("amount"));const due=Math.max(0,bookingTotal(b)-Number(b.paid||0));if(!Number.isFinite(amount)||amount<=0||amount>due)return notify("Enter a valid amount within the outstanding balance.");b.paid=Number(b.paid||0)+amount;b.payments=Array.isArray(b.payments)?b.payments:[];b.payments.push({amount,method:f.get("method"),reference:f.get("reference"),at:new Date().toISOString()});dirty();render("bookings");notify("Payment recorded")})}}
function tableAction(kind,id){
  const t=data.tables.find(x=>String(x.id)===String(id));if(!t)return;
  if(kind==="order"){selectedTable=String(t.id);render("pos");return}
  if(kind==="remove"){if(data.orders.some(o=>String(o.table)===String(id)&&!["Paid","Completed","Cancelled"].includes(o.status)))return notify("Close the active order before removing this table.");if(confirm("Remove table "+id+"?")){data.tables=data.tables.filter(x=>String(x.id)!==String(id));dirty();render("tables")}return}
  if(kind==="edit"){form("Customize table "+id,'<label class="field">Table number<input name="newId" type="number" min="1" value="'+safe(t.id)+'" required></label><label class="field">Seats<input name="seats" type="number" min="1" value="'+safe(t.seats)+'" required></label>',f=>{const next=Number(f.get("newId"));if(data.tables.some(x=>x!==t&&String(x.id)===String(next))){notify("That table number already exists.");return}t.id=next;t.seats=Number(f.get("seats"))});return}
  if(kind==="clear"){t.status="Available";delete t.guestName;delete t.guestCount;delete t.reservationTime;dirty();render("tables");notify("Table marked available");return}
  form("Seat or reserve table "+id,'<label class="field">Guest name<input name="guest" value="'+safe(t.guestName||"")+'" required></label><label class="field">Party size<input name="count" type="number" min="1" max="'+Math.max(1,t.seats)+'" value="'+(t.guestCount||2)+'" required></label><label class="field">Service status<select name="status">'+["Occupied","Reserved","Cleaning","Available"].map(v=>'<option '+((t.status||"Available")===v?"selected":"")+'>'+v+'</option>').join("")+'</select></label><label class="field">Reservation time<input name="time" type="datetime-local" value="'+safe(t.reservationTime||"")+'"></label>',f=>{t.guestName=f.get("guest");t.guestCount=+f.get("count");t.status=f.get("status");t.reservationTime=f.get("time")});
}
function action(a){if(a==="migration"){render("migration");return}else if(a==="run-migration-import"){importMigrationRows();return}else if(a==="migration-template"){migrationTemplate();return}else if(a==="migration-export"){exportMigrationModule();return}else if(a==="tables")render("tables");else if(a==="home"){pageHistory=[];render("dashboard",false);updatePageNav();window.scrollTo({top:0,behavior:"smooth"})}else if(a==="pos")render("pos");else if(a==="gst"){render("gst");return}else if(a==="new-booking")form("New reservation",'<label class="field">Guest name<input name="guest" required></label><label class="field">Phone<input name="phone" inputmode="tel"></label><label class="field">Room<select name="room" required>'+data.rooms.filter(r=>r.status==="Available").map(r=>'<option value="'+safe(r.id)+'">'+safe(r.id)+' · '+safe(r.type)+'</option>').join("")+'</select></label><label class="field">Check-in<input name="checkin" type="date" value="'+date()+'" required></label><label class="field">Check-out<input name="checkout" type="date" required></label><label class="field">Total ₹<input name="amount" type="number" min="0" step="0.01" required></label>',f=>{const guest=f.get("guest").trim(),room=f.get("room"),checkin=f.get("checkin"),checkout=f.get("checkout"),amount=Number(f.get("amount"));if(!room)return notify("Add an available room before creating a reservation.");if(!checkin||!checkout||checkout<=checkin)return notify("Check-out must be later than check-in.");if(!Number.isFinite(amount)||amount<0)return notify("Enter a valid reservation amount.");const conflict=data.bookings.some(b=>String(b.room)===String(room)&&["Reserved","Checked in"].includes(b.status||"Reserved")&&checkin<b.checkout&&checkout>b.checkin);if(conflict)return notify("This room is already reserved for overlapping dates.");const roomObj=data.rooms.find(x=>String(x.id)===String(room));data.bookings.push({id:"SH-"+Date.now(),guest,phone:f.get("phone"),room,checkin,checkout,amount,paid:0,status:"Reserved",gstSnapshot:gstForRoom(roomObj,amount)});if(!data.guests.some(g=>String(g.name||"").toLowerCase()===guest.toLowerCase()))data.guests.push({id:"g"+Date.now(),name:guest,phone:f.get("phone"),email:""})});else if(a==="add-room")form("Add room",'<label class="field">Room number<input name="id" required></label><label class="field">Room type<input name="type" placeholder="Deluxe, Suite, Standard" required></label><label class="field">Rate ₹<input name="price" type="number" min="0" value="3000" required></label>',f=>{const id=f.get("id").trim();if(data.rooms.some(r=>String(r.id)===id))return notify("Room number already exists.");data.rooms.push({id,type:f.get("type").trim(),price:+f.get("price"),status:"Available"})});else if(a==="add-guest")form("Add guest",'<label class="field">Name<input name="name" required></label><label class="field">Phone<input name="phone"></label><label class="field">Email<input name="email" type="email"></label>',f=>data.guests.push({id:"g"+Date.now(),name:f.get("name"),phone:f.get("phone"),email:f.get("email")}));else if(a==="add-food")form("Add dish",'<label class="field">Dish name<input name="name" required></label><label class="field">Category<input name="category"></label><label class="field">Price ₹<input name="price" type="number"></label>',f=>data.menu.push({id:"m"+Date.now(),name:f.get("name"),category:f.get("category"),price:+f.get("price"),active:true,stock:0}));else if(a==="place-order"){if(!cart.length)return notify("Add a dish first");const table=$("#posTable")?.value||selectedTable||"Counter";const roomId=table==="RoomService"?($("#posRoom")?.value||""):"";if(table==="RoomService"&&!roomId)return notify("Select a room for room service.");const roomBooking=roomId?data.bookings.find(x=>String(x.room)===String(roomId)&&["Checked in","Reserved"].includes(x.status||"Reserved")):null;const createdOrder={id:"FD-"+Date.now(),table:table==="RoomService"?"RoomService":table,room:roomId,guestName:roomBooking?.guest||"",items:cart.map(x=>({...x})),total:cart.reduce((n,x)=>n+x.price*x.qty,0),status:"New",createdAt:new Date().toISOString()};createdOrder.gstSnapshot=gstSnapshot("restaurant",createdOrder.total,data.gst.premises==="specified"?18:5);data.orders.push(createdOrder);if(table!=="Counter"&&table!=="RoomService"){const t=data.tables.find(x=>String(x.id)===String(table));if(t)t.status="Occupied"}cart=[];selectedTable="";dirty();render("kitchen");setTimeout(()=>printKOT(createdOrder.id),150);notify("Order sent to kitchen · KOT opened for printing · "+(table==="RoomService"?"Room "+roomId:table==="Counter"?"Counter":"Table "+table))}else if(a==="add-stock")form("Add ingredient",'<label class="field">Ingredient<input name="name" required></label><label class="field">Unit<input name="unit"></label><label class="field">Quantity<input name="qty" type="number"></label><label class="field">Minimum<input name="min" type="number"></label>',f=>data.inventory.push({id:"i"+Date.now(),name:f.get("name"),unit:f.get("unit"),qty:+f.get("qty"),min:+f.get("min")}));else if(a==="add-table")form("Add restaurant table",'<label class="field">Table number<input name="id" type="number" min="1" required></label><label class="field">Seats / capacity<input name="seats" type="number" min="1" value="4" required></label>',f=>{const id=Number(f.get("id"));if(data.tables.some(t=>String(t.id)===String(id)))return notify("Table number already exists.");data.tables.push({id,seats:Number(f.get("seats")),status:"Available"})});else if(a==="save-gst"){const registration=$("#gstRegistration").value,gstin=$("#gstin").value.trim().toUpperCase(),premises=$("#gstPremises").value,low=Number($("#gstRoomLow").value),high=Number($("#gstRoomHigh").value);if(registration==="registered"&&(!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)||premises==="unknown"))return notify("Registered mode needs a valid-format GSTIN and verified premises classification.");if(![low,high].every(x=>Number.isFinite(x)&&x>=0&&x<=100))return notify("Enter valid GST rates.");data.gst={...data.gst,registration,gstin:registration==="registered"?gstin:"",legalName:$("#gstLegalName").value.trim(),state:$("#gstState").value,premises,priceMode:$("#gstPriceMode").value,roomBelow7500Rate:low,roomAbove7500Rate:high};dirty();notify("GST settings saved for this hotel account");render("gst")}else if(a==="save-settings"){data.propertyName=$("#propertyName").value;data.propertyPhone=$("#propertyPhone").value;data.propertyAddress=$("#propertyAddress").value;$("#propertyLabel").textContent=data.propertyName;dirty();notify("Property details saved")}else if(a==="backup"){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify({data},null,2)],{type:"application/json"}));a.href=u;a.download="shahanshah-pms-backup.json";a.click();URL.revokeObjectURL(u)}}
let pageHistory=[];
function updatePageNav(){
  const back=$("#backPage");if(back)back.disabled=pageHistory.length===0;
}
document.addEventListener("click",e=>{const home=e.target.closest("#homePage");if(home){e.preventDefault();pageHistory=[];render("dashboard",false);updatePageNav();window.scrollTo({top:0,behavior:"smooth"});return}const back=e.target.closest("#backPage");if(back){e.preventDefault();if(pageHistory.length){const previous=pageHistory.pop();render(previous,false);updatePageNav()}return}const pageButton=e.target.closest("[data-page]");if(pageButton&&!pageButton.classList.contains("nav-item")){const next=pageButton.dataset.page;if(Object.prototype.hasOwnProperty.call(pages,next)){e.preventDefault();render(next)} }});


function buildAIWorkspaceContext(){
  const countBy=(items,key)=>items.reduce((out,item)=>{const label=String(item?.[key]||"Unknown");out[label]=(out[label]||0)+1;return out},{});
  return {
    propertyName:String(data.propertyName||"My Property").slice(0,80),
    rooms:{total:data.rooms.length,statuses:countBy(data.rooms,"status")},
    reservations:{total:data.bookings.length,statuses:countBy(data.bookings,"status"),outstandingBalance:Math.round(data.bookings.reduce((n,x)=>n+Math.max(0,bookingTotal(x)-Number(x.paid||0)),0)*100)/100,recentHistory:data.bookings.slice(-10).map(x=>({room:String(x.room||"").slice(0,12),checkin:String(x.checkin||"").slice(0,10),checkout:String(x.checkout||"").slice(0,10),status:String(x.status||"Reserved").slice(0,24),total:bookingTotal(x)}))},
    restaurant:{orders:data.orders.length,foodSales:Math.round(data.orders.reduce((n,x)=>n+Number(x.total||0),0)*100)/100,orderStatuses:countBy(data.orders,"status"),tables:data.tables.length,tableStatuses:countBy(data.tables,"status")},
    inventory:{items:data.inventory.length,lowStock:data.inventory.filter(x=>Number(x.qty||0)<=Number(x.min||0)).length},
    guests:{total:data.guests.length},
    menuItems:data.menu.length
  };
}
function runSmartOperatorCommand(text){
  const value=String(text||"").trim();
  let m=value.match(/^create\\s+room\\s+([a-z0-9-]+)\\s+type\\s+(.+?)\\s+rate\\s+(\\d+(?:\\.\\d{1,2})?)$/i);
  if(m){
    const [,id,type,rateText]=m,rate=Number(rateText);
    if(data.rooms.some(r=>String(r.id).toLowerCase()===id.toLowerCase()))return "That room number already exists.";
    if(!confirm("Smart Operator wants to create room "+id+" · "+type+" · "+money(rate)+"/night. Confirm?"))return "Room creation cancelled.";
    data.rooms.push({id,type:type.trim(),price:rate,status:"Available"});
    data.aiAudit=Array.isArray(data.aiAudit)?data.aiAudit:[];
    data.aiAudit.push({action:"create_room",summary:"Created room "+id,at:new Date().toISOString(),mode:data.aiMode||"smart"});
    dirty();render("rooms");return "Room "+id+" created successfully and marked Available.";
  }
  m=value.match(/^book\\s+room\\s+([a-z0-9-]+)\\s+for\\s+(.+?)\\s+from\\s+(\\d{4}-\\d{2}-\\d{2})\\s+to\\s+(\\d{4}-\\d{2}-\\d{2})\\s+amount\\s+(\\d+(?:\\.\\d{1,2})?)$/i);
  if(m){
    const [,roomId,guest,checkin,checkout,amountText]=m,amount=Number(amountText),room=data.rooms.find(r=>String(r.id).toLowerCase()===roomId.toLowerCase());
    if(!room)return "I couldn't find that room. Create the room first.";
    if(checkout<=checkin||!Number.isFinite(Date.parse(checkin))||!Number.isFinite(Date.parse(checkout)))return "Please provide valid dates. Check-out must be after check-in.";
    if(data.bookings.some(b=>String(b.room)===String(room.id)&&["Reserved","Checked in"].includes(b.status||"Reserved")&&checkin<String(b.checkout)&&checkout>String(b.checkin)))return "That room already has a reservation during those dates.";
    if(!Number.isFinite(amount)||amount<0)return "Please provide a valid booking amount.";
    if(!confirm("Smart Operator wants to reserve Room "+room.id+" for "+guest+" from "+checkin+" to "+checkout+" · "+money(amount)+". Confirm?"))return "Reservation cancelled.";
    const booking={id:"SH-"+Date.now(),guest:guest.trim(),phone:"",room:room.id,checkin,checkout,amount,paid:0,status:"Reserved",gstSnapshot:gstForRoom(room,amount)};
    data.bookings.push(booking);
    if(!data.guests.some(g=>String(g.name||"").toLowerCase()===guest.trim().toLowerCase()))data.guests.push({id:"g"+Date.now(),name:guest.trim(),phone:"",email:""});
    data.aiAudit=Array.isArray(data.aiAudit)?data.aiAudit:[];
    data.aiAudit.push({action:"create_booking",summary:"Reserved room "+room.id+" for "+guest.trim(),at:new Date().toISOString(),mode:data.aiMode||"smart"});
    dirty();render("bookings");return "Reservation "+booking.id+" created for "+guest.trim()+".";
  }
  m=value.match(/^create\\s+table\\s+(\\d+)\\s+seats\\s+(\\d+)$/i);
  if(m){
    const id=Number(m[1]),seats=Number(m[2]);
    if(data.tables.some(t=>Number(t.id)===id))return "That table number already exists.";
    if(!confirm("Smart Operator wants to create table "+id+" with "+seats+" seats. Confirm?"))return "Table creation cancelled.";
    data.tables.push({id,seats,status:"Available"});
    data.aiAudit=Array.isArray(data.aiAudit)?data.aiAudit:[];
    data.aiAudit.push({action:"create_table",summary:"Created table "+id,at:new Date().toISOString(),mode:data.aiMode||"smart"});
    dirty();render("tables");return "Table "+id+" created successfully.";
  }
  m=value.match(/^add\\s+order\\s+(\\d+)\\s*x?\\s+(.+?)\\s+for\\s+table\\s+(\\d+)$/i);
  if(m){
    const qty=Number(m[1]),name=m[2].trim(),tableId=m[3],item=data.menu.find(x=>String(x.name).toLowerCase()===name.toLowerCase()),table=data.tables.find(x=>String(x.id)===String(tableId));
    if(!item)return "I couldn't find that exact dish in your menu. Add it to Food menu first.";
    if(!table)return "That table does not exist. Create it first.";
    if(!Number.isInteger(qty)||qty<1||qty>50)return "Order quantity must be between 1 and 50.";
    if(!confirm("Smart Operator wants to place "+qty+" × "+item.name+" for Table "+tableId+" ("+money(qty*Number(item.price))+"). Confirm and print kitchen KOT?"))return "Order cancelled.";
    const order={id:"FD-"+Date.now(),table:String(tableId),room:"",guestName:table.guestName||"",items:[{...item,qty}],total:qty*Number(item.price),status:"New",createdAt:new Date().toISOString()};
    data.orders.push(order);table.status="Occupied";
    data.aiAudit=Array.isArray(data.aiAudit)?data.aiAudit:[];
    data.aiAudit.push({action:"create_order",summary:"Placed "+qty+" × "+item.name+" for table "+tableId,at:new Date().toISOString(),mode:data.aiMode||"smart"});
    dirty();render("kitchen");setTimeout(()=>printKOT(order.id),150);return "Order "+order.id+" created and KOT opened for printing.";
  }
  return null;
}
const SHAHANSHAH_AI_ENDPOINT="/api/chat";
let aiHistory=[],aiBusy=false;
function installShahanshahAI(){
  if(!user||$("#shahanshahAI"))return;
  const root=document.createElement("section");
  root.id="shahanshahAI";
  root.innerHTML='<button type="button" id="aiLauncher" aria-label="Open Shahanshah AI">✦ <span>Shahanshah AI</span></button><div id="aiPanel" class="ai-panel" hidden><div class="ai-head"><div><b>✦ Shahanshah AI</b><small>Your hotel operations assistant · Hindi / English / Hinglish</small></div><button type="button" id="aiClose" aria-label="Close AI">×</button></div><div class="ai-mode-row"><label for="aiModeSelect">Operator mode</label><select id="aiModeSelect"><option value="smart">Smart Operator</option><option value="trusted">Trusted Operator</option><option value="maximum">Maximum Authority</option></select></div><div id="aiMessages" class="ai-messages"><div class="ai-bubble ai-bot">Hello! 👋 Welcome to Shahanshah AI. How can I assist you today? I can help you with room availability, reservations, guest services, restaurant orders, inventory, billing and hotel reports. आप हिंदी या Hinglish में भी पूछ सकते हैं।</div><div class="ai-quick-prompts"><button type="button" data-ai-prompt="Give me an overview of my hotel today.">Today&#39;s hotel overview</button><button type="button" data-ai-prompt="How many rooms are available and occupied?">Room status</button><button type="button" data-ai-prompt="Summarize my reservations and outstanding balance.">Reservation summary</button></div></div><form id="aiForm" class="ai-form"><input id="aiInput" maxlength="2000" autocomplete="off" placeholder="Ask Shahanshah AI anything…" aria-label="Message to Shahanshah AI"><button type="button" id="aiVoice" title="Voice input" aria-label="Voice input">🎙</button><button type="submit" id="aiSend">Send</button></form><div class="ai-foot" id="aiModeFoot">Connected to your signed-in PMS account · AI answers use your workspace summary.</div></div>';
  document.body.appendChild(root);
  const panel=$("#aiPanel"),messages=$("#aiMessages"),input=$("#aiInput"),modeSelect=$("#aiModeSelect"),modeFoot=$("#aiModeFoot");
  modeSelect.value=data.aiMode||"smart";
  modeSelect.onchange=()=>{data.aiMode=modeSelect.value;dirty();if(modeFoot)modeFoot.textContent="Preference saved · AI answers use your workspace summary.";const setting=$("#aiModeSetting");if(setting)setting.value=data.aiMode};
  $("#aiLauncher").onclick=()=>{panel.hidden=false;input.focus()};
  $("#aiClose").onclick=()=>panel.hidden=true;
  function addBubble(text,who){const el=document.createElement("div");el.className="ai-bubble "+(who==="user"?"ai-user":"ai-bot");el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight;return el}
  async function send(text){
    text=String(text||"").trim();if(!text||aiBusy)return;
    aiBusy=true;$("#aiSend").disabled=true;input.value="";addBubble(text,"user");
    const requestHistory=[...aiHistory,{role:"user",text}].slice(-12);
    const localAction=runSmartOperatorCommand(text);
    if(localAction!==null){addBubble(localAction,"bot");aiHistory=[...requestHistory,{role:"model",text:localAction}].slice(-12);aiBusy=false;$("#aiSend").disabled=false;input.focus();return;}
    const pending=addBubble("","bot");pending.classList.add("ai-thinking");pending.innerHTML='<span class="ai-thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="ai-thinking-label">Shahanshah AI is thinking</span>';pending.setAttribute("role","status");pending.setAttribute("aria-live","polite");
    try{
      const requestBody=JSON.stringify({messages:requestHistory,aiMode:data.aiMode||"smart",workspaceContext:buildAIWorkspaceContext()});
      const callAI=async(forceRefresh=false)=>{
        const activeUser=auth?.currentUser;
        if(!activeUser)throw new Error("Your Firebase session is not active. Sign out and sign in again.");
        const token=await getIdToken(activeUser,forceRefresh);
        if(typeof token!=="string"||!token.trim())throw new Error("Firebase did not provide a sign-in token. Please sign in again.");
        return fetch(SHAHANSHAH_AI_ENDPOINT,{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json","authorization":"Bearer "+token.trim()},body:requestBody,signal:AbortSignal.timeout(45000)});
      };
      let response=await callAI(false);
      if(response.status===401)response=await callAI(true);
      let result={};try{result=await response.json()}catch{throw new Error("The AI server returned a non-JSON response (HTTP "+response.status+"). Check the Vercel deployment logs.");}
      if(!response.ok){
        const detail=result.error||"The AI request failed.";
        const providerInfo=result.providerCode?(" Firebase detail: "+String(result.providerCode).slice(0,160)+"."):"";
        const providerStatus=result.providerStatus?(" Provider HTTP "+String(result.providerStatus)+"."):"";
        throw new Error(detail+providerInfo+providerStatus+" [ "+(result.code||"HTTP_ERROR")+" · HTTP "+response.status+" ]");
      }
      const reply=String(result.reply||"").trim();
      if(!reply)throw new Error("The AI server returned an empty reply. [EMPTY_REPLY]");
      aiHistory=[...requestHistory,{role:"model",text:reply}].slice(-12);
      pending.textContent=reply;
    }catch(e){
      const detail=e.name==="TimeoutError"?"The AI server took too long to respond. Please try once more.":(e.message||"Please check your connection and try again.");
      pending.textContent="I couldn't complete that request. "+detail;
      console.error("Shahanshah AI chat error:",e);
    }finally{aiBusy=false;$("#aiSend").disabled=false;input.focus()}
  }
  $("#aiForm").onsubmit=e=>{e.preventDefault();send(input.value)};
  messages.addEventListener("click",e=>{const button=e.target.closest("[data-ai-prompt]");if(button)send(button.dataset.aiPrompt)});
  $("#aiVoice").onclick=()=>{
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){addBubble("Voice input isn't supported in this browser. You can type your message instead.","bot");return}
    const recognition=new SR();recognition.lang="hi-IN";recognition.interimResults=false;recognition.onresult=e=>{input.value=e.results[0][0].transcript;send(input.value)};recognition.onerror=()=>addBubble("Microphone input failed. Check browser microphone permission.","bot");recognition.start();
  };
}

async function init(){window.__shahanshahInitState="firebase-initializing";if(!configured){window.__shahanshahInitState="config-missing";$("#authMessage").textContent="Setup required: add Firebase config in app.js. See README.md.";return}try{const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);window.__shahanshahInitState="firebase-ready";try{const redirectResult=await getRedirectResult(auth);if(redirectResult?.user)$("#authMessage").textContent="Google sign-in successful. Opening your workspace…"}catch(e){console.error("Google redirect result failed:",e);$("#authMessage").textContent=googleAuthMessage(e)}onAuthStateChanged(auth,u=>{if(u)enter(u);else{$("#appView").classList.add("hidden");$("#authView").classList.remove("hidden")}})}catch(e){firebaseInitError=(e.code?e.code+": ":"")+(e.message||String(e));window.__shahanshahInitState="firebase-failed";console.error("Shahanshah Firebase initialization failed:",e);$("#authMessage").textContent="Firebase initialization failed: "+firebaseInitError}}
init();
