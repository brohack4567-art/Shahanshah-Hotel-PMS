// Shahanshah PMS — Firebase email authentication + hotel/restaurant workspace.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged, getIdToken } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig={apiKey:"AIzaSyBExiYEbGBH-FPSPhHe9ZSp2TVN8EHbIrU",authDomain:"shanshah-pms.firebaseapp.com",projectId:"shanshah-pms",storageBucket:"shanshah-pms.firebasestorage.app",messagingSenderId:"166829896312",appId:"1:166829896312:web:8d5a14eacb394376c6f38d",measurementId:"G-8VYQ80T53Z"};
const configured=!Object.values(firebaseConfig).some(v=>String(v).includes("YOUR_"));
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const date=()=>new Date().toISOString().slice(0,10), money=n=>"₹"+Number(n||0).toLocaleString("en-IN");
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initial={propertyName:"My Property",propertyAddress:"",propertyPhone:"",rooms:[],guests:[],bookings:[],menu:[],orders:[],inventory:[],tables:[]};
let data=structuredClone(initial),auth=null,db=null,user=null,signup=false,cart=[],active="dashboard",selectedTable="",unsubscribeWorkspace=null;
function normalizeWorkspace(){for(const key of ["rooms","guests","bookings","menu","orders","inventory","tables"])if(!Array.isArray(data[key]))data[key]=[]}
const notify=s=>{$("#toastHost").innerHTML='<div class="toast">'+safe(s)+'</div>';setTimeout(()=>$("#toastHost").innerHTML="",2500)};
const saveLabel=s=>$("#saveState").textContent="● "+s;
const store=()=>user&&localStorage.setItem("shahanshah-"+user.uid,JSON.stringify(data));
async function save(){if(!user)return;store();try{await setDoc(doc(db,"accounts",user.uid,"workspace","main"),{data,updatedAt:serverTimestamp()});saveLabel("Synced");$("#syncLabel").textContent="Cloud data synced"}catch(e){saveLabel("Saved locally");$("#syncLabel").textContent="Cloud unavailable · local copy kept"}}
function dirty(){saveLabel("Saving…");store();clearTimeout(window._saveTimer);window._saveTimer=setTimeout(save,900)}
function authError(e){return ({ "auth/invalid-credential":"Email or password is incorrect.","auth/email-already-in-use":"This email already has an account.","auth/weak-password":"Use at least 6 characters.","auth/unauthorized-domain":"Add this domain to Firebase Authorized domains."})[e.code]||e.message}
const googleProvider=new GoogleAuthProvider();
$("#googleSignIn").onclick=async()=>{
  const btn=$("#googleSignIn"),message=$("#authMessage");
  if(!auth){message.textContent="Firebase is not ready. Refresh and try again.";return}
  btn.disabled=true;btn.textContent="Connecting to Google…";message.textContent="Opening secure Google sign-in…";
  try{
    await signInWithPopup(auth,googleProvider);
    message.textContent="Google sign-in successful. Opening your workspace…";
  }catch(e){
    console.error("Shahanshah Google sign-in failed:",e);
    const messages={
      "auth/popup-closed-by-user":"Google sign-in was cancelled. Try again.",
      "auth/unauthorized-domain":"Add brohack4567-art.github.io to Firebase Authorized domains.",
      "auth/operation-not-allowed":"Enable Google in Firebase Authentication → Sign-in method.",
      "auth/account-exists-with-different-credential":"This email already uses another sign-in method. Sign in with that method first."
    };
    message.textContent=messages[e.code]||authError(e);
  }finally{btn.disabled=false;btn.textContent="Continue with Google"}
};
$("#switchBtn").onclick=()=>{signup=!signup;$("#authSubmit").textContent=signup?"Create account":"Sign in";$("#switchText").textContent=signup?"Already registered?":"New to Shahanshah?";$("#switchBtn").textContent=signup?"Sign in":"Create account";$("#authMessage").textContent=""};
$("#authForm").onsubmit=async e=>{e.preventDefault();const submit=$("#authSubmit"),message=$("#authMessage");if(!auth){message.textContent="Firebase is not ready. Refresh the page and check the Firebase setup.";return}if(submit.disabled)return;submit.disabled=true;submit.textContent=signup?"Creating account…":"Signing in…";message.textContent="Connecting securely…";try{const email=$("#authEmail").value.trim(),pw=$("#authPassword").value;if(!email||!pw)throw new Error("Enter your email and password.");if(signup)await createUserWithEmailAndPassword(auth,email,pw);else await signInWithEmailAndPassword(auth,email,pw);message.textContent="Login successful. Opening your workspace…"}catch(err){console.error("Shahanshah authentication failed:",err);message.textContent=authError(err)}finally{submit.disabled=false;submit.textContent=signup?"Create account":"Sign in"}};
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
  printDocument("RESTAURANT / FOOD BILL",'<div class="meta"><div><b>Bill:</b> '+safe(o.id)+'<br><b>Guest:</b> '+safe(o.guestName||"Walk-in guest")+'<br><b>Service:</b> '+(o.room?"Room service":"Restaurant")+'</div><div><b>Table / Room:</b> '+safe(o.room?"Room "+o.room:(o.table==="Counter"?"Counter":o.table))+'<br><b>Date:</b> '+safe(new Date(o.createdAt||Date.now()).toLocaleString())+'</div></div><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>'+items+'</tbody></table><div class="total"><div><b>Total</b><b>'+money(o.total)+'</b></div></div>');
}
function printRoomBill(bookingId){
  const b=data.bookings.find(x=>String(x.id)===String(bookingId));if(!b)return;
  const payments=(b.payments||[]).map(p=>'<tr><td>'+safe(new Date(p.at||Date.now()).toLocaleString())+'</td><td>'+safe(p.method||"")+'</td><td>'+safe(p.reference||"")+'</td><td>'+money(p.amount)+'</td></tr>').join("");
  const due=Math.max(0,Number(b.amount||0)-Number(b.paid||0));
  printDocument("HOTEL ROOM INVOICE",'<div class="meta"><div><b>Invoice:</b> '+safe(b.id)+'<br><b>Guest:</b> '+safe(b.guest)+'<br><b>Phone:</b> '+safe(b.phone||"")+'<br><b>Room:</b> '+safe(b.room)+'</div><div><b>Check-in:</b> '+safe(b.checkin)+'<br><b>Check-out:</b> '+safe(b.checkout)+'<br><b>Status:</b> '+safe(b.status||"Reserved")+'</div></div><table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>Room accommodation · '+safe(b.checkin)+' to '+safe(b.checkout)+'</td><td>'+money(b.amount)+'</td></tr></tbody></table><div class="total"><div><span>Room total</span><b>'+money(b.amount)+'</b></div><div><span>Paid</span><b>'+money(b.paid)+'</b></div><div><span>Balance due</span><b>'+money(due)+'</b></div></div>'+(payments?'<h3>Payment history</h3><table><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead><tbody>'+payments+'</tbody></table>':""));
}
function dashboard(){
const occupied=data.rooms.filter(r=>r.status==="Occupied").length,paid=data.bookings.reduce((n,b)=>n+(b.paid||0),0),sales=data.orders.reduce((n,o)=>n+o.total,0),available=data.rooms.filter(r=>r.status==="Available").length,inhouse=data.bookings.filter(b=>b.status==="Checked in").length;
return '<section class="home-hero"><div class="hero-copy"><span class="hero-eyebrow">✦ HOTEL MANAGEMENT · OVERVIEW</span><h2>Welcome to<br><em>'+safe(data.propertyName||"Hotel Shahanshah")+'</em></h2><p>Your property at a glance. Manage stays, dining and daily operations from one place.</p><div class="hero-actions">'+button("＋ New reservation","new-booking","hero-primary")+button("＋ Create food order","pos","hero-secondary")+'</div></div><div class="hero-mark"><div class="hero-monogram">S</div><span>HOSPITALITY<br>REDEFINED</span></div><div class="hero-bottom"><span>● SYSTEM OVERVIEW</span><span>'+new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</span></div></section>'+
'<div class="home-section-title"><div><span>PROPERTY SNAPSHOT</span><h3>Today at a glance</h3></div><span class="home-live"><i></i> Live workspace</span></div>'+
'<div class="stats home-stats">'+stat("Room occupancy",Math.round(occupied/Math.max(1,data.rooms.length)*100)+"%",occupied+" occupied · "+available+" available","⌂")+stat("Reservations",data.bookings.length,inhouse+" guests currently in-house","▣")+stat("Hotel payments",money(paid),"Payments recorded","₹")+stat("Restaurant sales",money(sales),data.orders.length+" restaurant orders","▤")+'</div>'+
'<div class="home-section-title"><div><span>QUICK ACCESS</span><h3>Daily operations</h3></div></div><div class="quick-grid"><button class="quick-card" data-action="new-booking"><b>＋</b><span><strong>New reservation</strong><small>Book a guest stay</small></span><i>→</i></button><button class="quick-card" data-page="rooms"><b>⌂</b><span><strong>Rooms & housekeeping</strong><small>Room status and rates</small></span><i>→</i></button><button class="quick-card" data-page="pos"><b>▤</b><span><strong>Restaurant POS</strong><small>Take food orders</small></span><i>→</i></button><button class="quick-card" data-page="kitchen"><b>♨</b><span><strong>Kitchen orders</strong><small>Track KOT preparation</small></span><i>→</i></button></div>'+
'<div class="grid-two home-lower">'+panel("Recent reservations",table(["ID","Guest","Room","Check-in","Amount"],data.bookings.slice(-5).reverse().map(b=>'<tr><td>'+safe(b.id)+'</td><td>'+safe(b.guest)+'</td><td>'+safe(b.room)+'</td><td>'+safe(b.checkin)+'</td><td>'+money(b.amount)+'</td></tr>')))+panel("Room inventory",'<div class="room-grid">'+(data.rooms.length?data.rooms.slice(0,8).map(room=>'<div class="room-card"><b>Room '+safe(room.id)+'</b><small>'+safe(room.type)+' · '+money(room.price)+'</small>'+safe(room.status)+'</div>').join(""):'<p class="empty">No rooms added yet. Add rooms in Rooms & housekeeping.</p>')+'</div>')+'</div>'+
panel("Restaurant floor snapshot",'<div class="floor-toolbar"><div><b>'+data.tables.length+' tables configured</b><small>'+data.tables.filter(t=>(t.status||"Available")==="Occupied"||(t.status||"Available")==="Reserved").length+' occupied or reserved · '+data.tables.filter(t=>(t.status||"Available")==="Available").length+' available</small></div>'+button("Manage tables","tables","light-btn")+'</div>'+(data.tables.length?'<div class="dining-grid">'+data.tables.slice(0,6).map(t=>'<div class="dining-table '+safe((t.status||"Available").toLowerCase())+'"><div class="dining-top"><b>Table '+safe(t.id)+'</b><span class="tag">'+safe(t.status||"Available")+'</span></div><small>'+safe(t.seats)+' seats</small></div>').join("")+'</div>':'<p class="empty">No restaurant tables yet. Configure tables in Restaurant tables.</p>'));
}
function rooms(){return heading("Rooms & housekeeping","Add your actual room numbers, set room types and rates.",button("＋ Add room","add-room"))+'<div class="room-grid">'+(data.rooms.length?data.rooms.map(r=>'<div class="room-card"><b>Room '+safe(r.id)+'</b><small>'+safe(r.type)+' · '+money(r.price)+'/night</small><div class="room-bottom"><span class="tag">'+safe(r.status)+'</span><div class="actions"><button class="btn light-btn" data-edit="'+safe(r.id)+'">Edit</button><button class="btn outline-btn" data-remove-room="'+safe(r.id)+'">Remove</button></div></div></div>').join(""):'<div class="panel empty">No rooms configured. Add your first room using your own room number.</div>')+'</div>'}
function bookings(){const rows=data.bookings.map(b=>{const status=b.status||"Reserved";const controls=status==="Reserved"?'<button class="btn light-btn" data-booking-action="checkin" data-booking-id="'+safe(b.id)+'">Check in</button>':status==="Checked in"?'<button class="btn light-btn" data-booking-action="checkout" data-booking-id="'+safe(b.id)+'">Check out</button>':'<span class="tag green">Completed</span>';return '<tr><td>'+safe(b.id)+'</td><td>'+safe(b.guest)+'</td><td>'+safe(b.phone)+'</td><td>'+safe(b.room)+'</td><td>'+safe(b.checkin)+'</td><td>'+safe(b.checkout)+'</td><td>'+money(b.amount)+'</td><td>'+money(b.paid)+'</td><td><span class="tag">'+safe(status)+'</span></td><td><div class="actions">'+controls+'<button class="btn outline-btn" data-booking-action="payment" data-booking-id="'+safe(b.id)+'">Payment</button><button class="btn gold-btn" data-print-room="'+safe(b.id)+'">Print bill</button></div></td></tr>'});return heading("Reservations","Front desk · arrivals, in-house guests, departures and payments.",button("＋ New reservation","new-booking"))+panel("Reservation register",table(["Booking","Guest","Phone","Room","Arrival","Departure","Total","Paid","Status","Actions"],rows))}
function guests(){return heading("Guests","Guest directory and contact details.",button("＋ Add guest","add-guest"))+panel("Guest directory",table(["Name","Phone","Email","Bookings"],data.guests.map(g=>'<tr><td>'+safe(g.name)+'</td><td>'+safe(g.phone)+'</td><td>'+safe(g.email)+'</td><td>'+data.bookings.filter(b=>b.guest===g.name).length+'</td></tr>')))}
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
function billing(){return heading("Billing & payments","Hotel balances and restaurant receipts.")+panel("Outstanding hotel balances",table(["Booking","Guest","Total","Paid","Due"],data.bookings.map(b=>'<tr><td>'+safe(b.id)+'</td><td>'+safe(b.guest)+'</td><td>'+money(b.amount)+'</td><td>'+money(b.paid)+'</td><td>'+money(b.amount-b.paid)+'</td></tr>')))}
function reports(){return heading("Reports","Simple business totals.")+'<div class="stats">'+stat("Reservations",data.bookings.length,"All time","▣")+stat("Hotel revenue",money(data.bookings.reduce((n,b)=>n+b.paid,0)),"Payments received","₹")+stat("Food orders",data.orders.length,"All orders","▤")+stat("Food sales",money(data.orders.reduce((n,o)=>n+o.total,0)),"Order totals","₹")+'</div>'}
function settings(){return heading("Settings & data","Property details, backup and recovery.")+panel("Property profile",'<div class="field-grid"><label class="field">PROPERTY NAME<input id="propertyName" value="'+safe(data.propertyName)+'"></label><label class="field">PHONE<input id="propertyPhone" value="'+safe(data.propertyPhone)+'"></label><label class="field full">ADDRESS<input id="propertyAddress" value="'+safe(data.propertyAddress)+'"></label></div>'+button("Save property","save-settings")+' '+button("Download JSON backup","backup","light-btn")+' <label class="btn light-btn">Restore backup<input id="restoreFile" type="file" accept="application/json" hidden></label>')+'<p class="setting-note">Cloud saving requires your Firebase project configuration. Keep regular backups and do not enter payment card details.</p>'}
const pages={dashboard,bookings,rooms,guests,pos,kitchen,menu,inventory,tables,billing,reports,settings};
function render(p,remember=true){if(!Object.prototype.hasOwnProperty.call(pages,p))p="dashboard";if(remember&&active&&active!==p)pageHistory.push(active);active=p;updatePageNav();const names={dashboard:"Dashboard",bookings:"Reservations",rooms:"Rooms & housekeeping",guests:"Guests",pos:"Restaurant POS",kitchen:"Kitchen orders",menu:"Food menu",inventory:"Food inventory",tables:"Restaurant tables",billing:"Billing & payments",reports:"Reports",settings:"Settings & data"};$("#pageTitle").textContent=names[p]||"Dashboard";$("#pageSubtitle").textContent="Shahanshah Hotel · Restaurant Management";$("#page").innerHTML=(pages[p]||dashboard)();document.querySelectorAll(".nav-item[data-page]").forEach(b=>{b.classList.toggle("active",b.dataset.page===p);b.onclick=e=>{e.preventDefault();const next=b.dataset.page;if(Object.prototype.hasOwnProperty.call(pages,next)){render(next)}}});wire()}
function modal(title,html){$("#modalHost").innerHTML='<div class="modal-backdrop" id="modalBack"><div class="modal"><div class="modal-head"><h3>'+title+'</h3><button class="close" id="modalClose">×</button></div><div class="modal-body">'+html+'</div></div></div>';$("#modalClose").onclick=()=>$("#modalHost").innerHTML="";$("#modalBack").onclick=e=>{if(e.target.id==="modalBack")$("#modalHost").innerHTML=""}}
function form(title,fields,done){modal(title,'<form id="dataForm"><div class="field-grid">'+fields+'</div><div class="modal-actions"><button type="button" class="btn light-btn" id="cancelForm">Cancel</button><button class="btn gold-btn">Save</button></div></form>');$("#cancelForm").onclick=()=>$("#modalHost").innerHTML="";$("#dataForm").onsubmit=e=>{e.preventDefault();done(new FormData(e.target));$("#modalHost").innerHTML="";dirty();render(active)}}
function wire(){ 
  const posTable=$("#posTable");if(posTable)posTable.onchange=e=>{selectedTable=e.target.value;const wrap=$("#posRoomWrap");if(wrap)wrap.style.display=e.target.value==="RoomService"?"flex":"none"};
  $("[data-booking-action]").forEach(b=>b.onclick=()=>bookingAction(b.dataset.bookingAction,b.dataset.bookingId));
  $("[data-print-kot]").forEach(b=>b.onclick=()=>printKOT(b.dataset.printKot));
  $("[data-print-food]").forEach(b=>b.onclick=()=>printFoodBill(b.dataset.printFood));
  $("[data-print-room]").forEach(b=>b.onclick=()=>printRoomBill(b.dataset.printRoom));
  $$("[data-table-action]").forEach(b=>b.onclick=()=>tableAction(b.dataset.tableAction,b.dataset.tableId));
  $$("[data-remove-room]").forEach(b=>b.onclick=()=>{const id=b.dataset.removeRoom;if(data.bookings.some(x=>String(x.room)===String(id)))return notify("This room has reservations; cannot remove it.");if(confirm("Remove room "+id+"?")){data.rooms=data.rooms.filter(x=>String(x.id)!==String(id));dirty();render("rooms")}});
  $$("[data-action]").forEach(b=>b.onclick=()=>action(b.dataset.action));$$("[data-add-cart]").forEach(b=>b.onclick=()=>{const f=data.menu.find(x=>x.id===b.dataset.addCart),c=cart.find(x=>x.id===f.id);if(c)c.qty++;else cart.push({...f,qty:1});render("pos")});$$("[data-edit]").forEach(b=>b.onclick=()=>{const r=data.rooms.find(x=>x.id===b.dataset.edit);form("Edit room",'<label class="field">Type<input name="type" value="'+safe(r.type)+'" required></label><label class="field">Rate<input name="price" type="number" value="'+r.price+'"></label><label class="field full">Status<select name="status">'+["Available","Occupied","Cleaning","Maintenance"].map(s=>'<option '+(s===r.status?"selected":"")+'>'+s+'</option>').join("")+'</select></label>',f=>Object.assign(r,{type:f.get("type"),price:+f.get("price"),status:f.get("status")}))});$$("[data-edit-food]").forEach(b=>b.onclick=()=>{const x=data.menu.find(y=>y.id===b.dataset.editFood);form("Edit menu item",'<label class="field">Name<input name="name" value="'+safe(x.name)+'"></label><label class="field">Price<input name="price" type="number" value="'+x.price+'"></label>',f=>Object.assign(x,{name:f.get("name"),price:+f.get("price")}))});$$("[data-order-status]").forEach(el=>el.onchange=()=>{const o=data.orders.find(x=>x.id===el.dataset.orderStatus);if(o){o.status=el.value;dirty();if(["Paid","Completed","Cancelled"].includes(o.status)&&o.table!=="Counter"){const t=data.tables.find(x=>String(x.id)===String(o.table));if(t&&!data.orders.some(x=>String(x.table)===String(t.id)&&!["Paid","Completed","Cancelled"].includes(x.status)))t.status="Available"}render(active)}});const restore=$("#restoreFile");if(restore)restore.onchange=e=>{const f=e.target.files[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{try{data={...structuredClone(initial),...JSON.parse(reader.result).data};dirty();render("settings");notify("Backup restored")}catch{notify("Invalid backup file")}};reader.readAsText(f)}}
function bookingAction(kind,id){const b=data.bookings.find(x=>String(x.id)===String(id));if(!b)return;if(kind==="checkin"){const room=data.rooms.find(r=>String(r.id)===String(b.room));if(room&&room.status==="Occupied")return notify("This room is already occupied.");b.status="Checked in";b.actualCheckin=new Date().toISOString();if(room)room.status="Occupied";dirty();render("bookings");notify("Guest checked in");return}if(kind==="checkout"){if(!confirm("Confirm checkout for "+b.guest+"?"))return;b.status="Checked out";b.actualCheckout=new Date().toISOString();const room=data.rooms.find(r=>String(r.id)===String(b.room));if(room)room.status="Cleaning";dirty();render("bookings");notify("Checkout completed · room marked for cleaning");return}if(kind==="payment"){form("Record payment · "+b.id,'<label class="field">Amount received ₹<input name="amount" type="number" min="1" max="'+Math.max(0,Number(b.amount)-Number(b.paid||0))+'" step="0.01" required></label><label class="field">Payment method<select name="method"><option>Cash</option><option>Card</option><option>UPI</option><option>Bank transfer</option><option>Credit / later settlement</option></select></label><label class="field">Reference / note<input name="reference"></label>',f=>{const amount=Number(f.get("amount"));const due=Math.max(0,Number(b.amount)-Number(b.paid||0));if(!Number.isFinite(amount)||amount<=0||amount>due)return notify("Enter a valid amount within the outstanding balance.");b.paid=Number(b.paid||0)+amount;b.payments=Array.isArray(b.payments)?b.payments:[];b.payments.push({amount,method:f.get("method"),reference:f.get("reference"),at:new Date().toISOString()});dirty();render("bookings");notify("Payment recorded")})}}
function tableAction(kind,id){
  const t=data.tables.find(x=>String(x.id)===String(id));if(!t)return;
  if(kind==="order"){selectedTable=String(t.id);render("pos");return}
  if(kind==="remove"){if(data.orders.some(o=>String(o.table)===String(id)&&!["Paid","Completed","Cancelled"].includes(o.status)))return notify("Close the active order before removing this table.");if(confirm("Remove table "+id+"?")){data.tables=data.tables.filter(x=>String(x.id)!==String(id));dirty();render("tables")}return}
  if(kind==="edit"){form("Customize table "+id,'<label class="field">Table number<input name="newId" type="number" min="1" value="'+safe(t.id)+'" required></label><label class="field">Seats<input name="seats" type="number" min="1" value="'+safe(t.seats)+'" required></label>',f=>{const next=Number(f.get("newId"));if(data.tables.some(x=>x!==t&&String(x.id)===String(next))){notify("That table number already exists.");return}t.id=next;t.seats=Number(f.get("seats"))});return}
  if(kind==="clear"){t.status="Available";delete t.guestName;delete t.guestCount;delete t.reservationTime;dirty();render("tables");notify("Table marked available");return}
  form("Seat or reserve table "+id,'<label class="field">Guest name<input name="guest" value="'+safe(t.guestName||"")+'" required></label><label class="field">Party size<input name="count" type="number" min="1" max="'+Math.max(1,t.seats)+'" value="'+(t.guestCount||2)+'" required></label><label class="field">Service status<select name="status">'+["Occupied","Reserved","Cleaning","Available"].map(v=>'<option '+((t.status||"Available")===v?"selected":"")+'>'+v+'</option>').join("")+'</select></label><label class="field">Reservation time<input name="time" type="datetime-local" value="'+safe(t.reservationTime||"")+'"></label>',f=>{t.guestName=f.get("guest");t.guestCount=+f.get("count");t.status=f.get("status");t.reservationTime=f.get("time")});
}
function action(a){if(a==="pos")render("pos");else if(a==="new-booking")form("New reservation",'<label class="field">Guest name<input name="guest" required></label><label class="field">Phone<input name="phone" inputmode="tel"></label><label class="field">Room<select name="room" required>'+data.rooms.filter(r=>r.status==="Available").map(r=>'<option value="'+safe(r.id)+'">'+safe(r.id)+' · '+safe(r.type)+'</option>').join("")+'</select></label><label class="field">Check-in<input name="checkin" type="date" value="'+date()+'" required></label><label class="field">Check-out<input name="checkout" type="date" required></label><label class="field">Total ₹<input name="amount" type="number" min="0" step="0.01" required></label>',f=>{const guest=f.get("guest").trim(),room=f.get("room"),checkin=f.get("checkin"),checkout=f.get("checkout"),amount=Number(f.get("amount"));if(!room)return notify("Add an available room before creating a reservation.");if(!checkin||!checkout||checkout<=checkin)return notify("Check-out must be later than check-in.");if(!Number.isFinite(amount)||amount<0)return notify("Enter a valid reservation amount.");const conflict=data.bookings.some(b=>String(b.room)===String(room)&&["Reserved","Checked in"].includes(b.status||"Reserved")&&checkin<b.checkout&&checkout>b.checkin);if(conflict)return notify("This room is already reserved for overlapping dates.");data.bookings.push({id:"SH-"+Date.now(),guest,phone:f.get("phone"),room,checkin,checkout,amount,paid:0,status:"Reserved"});if(!data.guests.some(g=>String(g.name||"").toLowerCase()===guest.toLowerCase()))data.guests.push({id:"g"+Date.now(),name:guest,phone:f.get("phone"),email:""})});else if(a==="add-room")form("Add room",'<label class="field">Room number<input name="id" required></label><label class="field">Room type<input name="type" placeholder="Deluxe, Suite, Standard" required></label><label class="field">Rate ₹<input name="price" type="number" min="0" value="3000" required></label>',f=>{const id=f.get("id").trim();if(data.rooms.some(r=>String(r.id)===id))return notify("Room number already exists.");data.rooms.push({id,type:f.get("type").trim(),price:+f.get("price"),status:"Available"})});else if(a==="add-guest")form("Add guest",'<label class="field">Name<input name="name" required></label><label class="field">Phone<input name="phone"></label><label class="field">Email<input name="email" type="email"></label>',f=>data.guests.push({id:"g"+Date.now(),name:f.get("name"),phone:f.get("phone"),email:f.get("email")}));else if(a==="add-food")form("Add dish",'<label class="field">Dish name<input name="name" required></label><label class="field">Category<input name="category"></label><label class="field">Price ₹<input name="price" type="number"></label>',f=>data.menu.push({id:"m"+Date.now(),name:f.get("name"),category:f.get("category"),price:+f.get("price"),active:true,stock:0}));else if(a==="place-order"){if(!cart.length)return notify("Add a dish first");const table=$("#posTable")?.value||selectedTable||"Counter";const roomId=table==="RoomService"?($("#posRoom")?.value||""):"";if(table==="RoomService"&&!roomId)return notify("Select a room for room service.");const roomBooking=roomId?data.bookings.find(x=>String(x.room)===String(roomId)&&["Checked in","Reserved"].includes(x.status||"Reserved")):null;data.orders.push({id:"FD-"+Date.now(),table:table==="RoomService"?"RoomService":table,room:roomId,guestName:roomBooking?.guest||"",items:cart.map(x=>({...x})),total:cart.reduce((n,x)=>n+x.price*x.qty,0),status:"New",createdAt:new Date().toISOString()});if(table!=="Counter"&&table!=="RoomService"){const t=data.tables.find(x=>String(x.id)===String(table));if(t)t.status="Occupied"}cart=[];selectedTable="";dirty();render("kitchen");notify("Order sent to kitchen · "+(table==="RoomService"?"Room "+roomId:table==="Counter"?"Counter":"Table "+table))}else if(a==="add-stock")form("Add ingredient",'<label class="field">Ingredient<input name="name" required></label><label class="field">Unit<input name="unit"></label><label class="field">Quantity<input name="qty" type="number"></label><label class="field">Minimum<input name="min" type="number"></label>',f=>data.inventory.push({id:"i"+Date.now(),name:f.get("name"),unit:f.get("unit"),qty:+f.get("qty"),min:+f.get("min")}));else if(a==="add-table")form("Add restaurant table",'<label class="field">Table number<input name="id" type="number" min="1" required></label><label class="field">Seats / capacity<input name="seats" type="number" min="1" value="4" required></label>',f=>{const id=Number(f.get("id"));if(data.tables.some(t=>String(t.id)===String(id)))return notify("Table number already exists.");data.tables.push({id,seats:Number(f.get("seats")),status:"Available"})});else if(a==="save-settings"){data.propertyName=$("#propertyName").value;data.propertyPhone=$("#propertyPhone").value;data.propertyAddress=$("#propertyAddress").value;$("#propertyLabel").textContent=data.propertyName;dirty();notify("Property details saved")}else if(a==="backup"){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify({data},null,2)],{type:"application/json"}));a.href=u;a.download="shahanshah-pms-backup.json";a.click();URL.revokeObjectURL(u)}}
let pageHistory=[];
function updatePageNav(){
  const back=$("#backPage");if(back)back.disabled=pageHistory.length===0;
}
$("#backPage").onclick=()=>{if(pageHistory.length){const previous=pageHistory.pop();render(previous,false);updatePageNav()}};
$("#homePage").onclick=()=>{if(active!=="dashboard"){pageHistory.push(active);render("dashboard",false);pageHistory=[];updatePageNav()}};


const SHAHANSHAH_AI_ENDPOINT="https://YOUR-WORKER-NAME.YOUR-CLOUDFLARE-SUBDOMAIN.workers.dev";
let aiHistory=[],aiBusy=false;
function installShahanshahAI(){
  if(!user||$("#shahanshahAI"))return;
  const root=document.createElement("section");
  root.id="shahanshahAI";
  root.innerHTML='<button type="button" id="aiLauncher" aria-label="Open Shahanshah AI">✦ <span>Shahanshah AI</span></button><div id="aiPanel" class="ai-panel" hidden><div class="ai-head"><div><b>✦ Shahanshah AI</b><small>Hotel assistant · Hindi / English / Hinglish</small></div><button type="button" id="aiClose" aria-label="Close AI">×</button></div><div id="aiMessages" class="ai-messages"><div class="ai-bubble ai-bot">Namaste! I’m Shahanshah AI. Ask me hotel operations or PMS questions. मैं हिंदी और English दोनों समझता हूँ।</div></div><form id="aiForm" class="ai-form"><input id="aiInput" maxlength="2000" autocomplete="off" placeholder="Ask Shahanshah AI…" aria-label="Message to Shahanshah AI"><button type="button" id="aiVoice" title="Voice input" aria-label="Voice input">🎙</button><button type="submit" id="aiSend">Send</button></form><div class="ai-foot">AI advice only · It does not change PMS records.</div></div>';
  document.body.appendChild(root);
  const panel=$("#aiPanel"),messages=$("#aiMessages"),input=$("#aiInput");
  $("#aiLauncher").onclick=()=>{panel.hidden=false;input.focus()};
  $("#aiClose").onclick=()=>panel.hidden=true;
  function addBubble(text,who){const el=document.createElement("div");el.className="ai-bubble "+(who==="user"?"ai-user":"ai-bot");el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight}
  async function send(text){
    text=String(text||"").trim();if(!text||aiBusy)return;
    if(SHAHANSHAH_AI_ENDPOINT.includes("YOUR-WORKER")){addBubble("AI backend setup is not finished. Deploy the Cloudflare Worker and add its URL in app.js.", "bot");return}
    aiBusy=true;$("#aiSend").disabled=true;input.value="";addBubble(text,"user");aiHistory.push({role:"user",text});
    const pending=document.createElement("div");pending.className="ai-bubble ai-bot";pending.textContent="Thinking…";messages.appendChild(pending);messages.scrollTop=messages.scrollHeight;
    try{
      const token=await getIdToken(user);
      const response=await fetch(SHAHANSHAH_AI_ENDPOINT,{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+token},body:JSON.stringify({messages:aiHistory.slice(-12)})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"AI request failed.");
      const reply=String(result.reply||"No response.");aiHistory.push({role:"model",text:reply});pending.textContent=reply;
    }catch(e){pending.textContent="Sorry, I couldn't connect: "+e.message}
    finally{aiBusy=false;$("#aiSend").disabled=false;input.focus()}
  }
  $("#aiForm").onsubmit=e=>{e.preventDefault();send(input.value)};
  $("#aiVoice").onclick=()=>{
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){addBubble("Voice input isn't supported in this browser. You can type your message instead.","bot");return}
    const recognition=new SR();recognition.lang="hi-IN";recognition.interimResults=false;recognition.onresult=e=>{input.value=e.results[0][0].transcript;send(input.value)};recognition.onerror=()=>addBubble("Microphone input failed. Check browser microphone permission.","bot");recognition.start();
  };
}

async function init(){if(!configured){$("#authMessage").textContent="Setup required: add Firebase config in app.js. See README.md.";return}try{const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);onAuthStateChanged(auth,u=>{if(u)enter(u);else{$("#appView").classList.add("hidden");$("#authView").classList.remove("hidden")}})}catch(e){$("#authMessage").textContent="Firebase setup error: "+e.message}}
init();
