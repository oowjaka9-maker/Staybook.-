const $=s=>document.querySelector(s);let token=localStorage.getItem('staybook_token');let currentUser=null;let hotels=[];
const today=new Date();const plus=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};$('#checkIn').value=plus(7);$('#checkOut').value=plus(9);$('#checkOut').min=plus(8);$('#checkIn').min=plus(0);
async function api(path,opts={}){const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||'Something went wrong');return d}
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3500)}
function money(n){return new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:0}).format(n)}
function showModal(html){$('#modalContent').innerHTML=html;$('#modal').classList.remove('hidden')}
function closeModal(){$('#modal').classList.add('hidden')}
$('#closeModal').onclick=closeModal;$('#modal').onclick=e=>{if(e.target===$('#modal'))closeModal()};

function updateAccount(){
  const a=$('#account');
  if(currentUser){
    const isHost=currentUser.role==='host'||currentUser.role==='admin';
    const isAdmin=currentUser.role==='admin';
    a.innerHTML=`
      ${isAdmin?'<button class="btn btn-outline" id="adminBtn">Admin</button>':''}
      ${isHost?'<button class="btn btn-outline" id="hostBtn">List your hotel</button>':''}
      <button class="btn btn-outline" id="myBookings">My bookings</button>
      <button class="btn btn-dark" id="logout">Log out</button>
    `;
    $('#adminBtn')?.addEventListener('click',adminPanel);
    $('#hostBtn')?.addEventListener('click',hostPanel);
    $('#logout')?.addEventListener('click',()=>{token=null;currentUser=null;localStorage.removeItem('staybook_token');updateAccount();toast('You have signed out.')});
    $('#myBookings')?.addEventListener('click',bookings);
  }else{
    a.innerHTML=`<button class="btn btn-outline" id="loginBtn">Sign in</button><button class="btn btn-dark" id="registerBtn">Create account</button>`;
    $('#loginBtn')?.addEventListener('click',()=>authForm('login'));
    $('#registerBtn')?.addEventListener('click',()=>authForm('register'));
  }
}

$('#partnerBtn')?.addEventListener('click',()=>{
  if(currentUser&&(currentUser.role==='host'||currentUser.role==='admin')) hostPanel();
  else authForm('register','host');
});

function authForm(mode,defaultRole='guest'){
  const reg=mode==='register';
  showModal(`
    <div class="eyebrow">${reg?'JOIN STAYBOOK':'WELCOME BACK'}</div>
    <h2>${reg?'Create your account':'Sign in'}</h2>
    <p>${reg?'Book stays or list your own property.':'Access your reservations and properties.'}</p>
    <form id="authForm">
      ${reg?`
        <div class="field"><label>ACCOUNT TYPE</label>
          <select name="role">
            <option value="guest" ${defaultRole==='guest'?'selected':''}>Guest (I want to book stays)</option>
            <option value="host" ${defaultRole==='host'?'selected':''}>Hotel / Property owner (I want to list stays)</option>
          </select>
        </div>
        <div class="field"><label>YOUR NAME</label><input name="name" required autocomplete="name"></div>
      `:''}
      <div class="field"><label>EMAIL ADDRESS</label><input name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label>PASSWORD (8+ CHARACTERS)</label><input name="password" type="password" minlength="8" required></div>
      <button class="btn btn-dark">${reg?'Create account':'Sign in'}</button>
    </form>
    <p style="text-align:center">${reg?'Already have an account?':'New to Staybook?'} <a href="#" id="switchAuth"><b>${reg?'Sign in':'Create account'}</b></a></p>
  `);
  $('#switchAuth').onclick=e=>{e.preventDefault();authForm(reg?'login':'register',defaultRole)};
  $('#authForm').onsubmit=async e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.target));
    try{
      const r=await api('/api/'+mode,{method:'POST',body:JSON.stringify(data)});
      token=r.token;currentUser=r.user;localStorage.setItem('staybook_token',token);
      updateAccount();closeModal();
      toast(reg?`Welcome, ${currentUser.name} (${currentUser.role})!`:'Signed in successfully.');
      if(reg&&(currentUser.role==='host'||currentUser.role==='admin')) hostPanel();
    }catch(err){toast(err.message)}
  }
}

async function hostPanel(){
  try{
    const myHotels=await api('/api/my-hotels');
    showModal(`
      <div class="eyebrow">PARTNER DASHBOARD</div>
      <h2>List a new property</h2>
      <p>Add your hotel or apartment. New listings appear after moderation.</p>
      <form id="addHotelForm">
        <div class="field"><label>PROPERTY NAME *</label><input name="name" placeholder="e.g. Grand Seaside Hotel" required></div>
        <div class="field"><label>CITY *</label><input name="city" placeholder="e.g. London" required></div>
        <div class="field"><label>NEIGHBOURHOOD / AREA *</label><input name="area" placeholder="e.g. Soho" required></div>
        <div class="field"><label>PRICE PER NIGHT (£) *</label><input name="price" type="number" min="1" placeholder="150" required></div>
        <div class="field"><label>STAR RATING (1-5)</label><select name="stars"><option value="5">5 stars</option><option value="4" selected>4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></div>
        <div class="field"><label>AVAILABLE ROOMS</label><input name="rooms" type="number" min="1" value="5" required></div>
        <div class="field"><label>PHOTO URL (OPTIONAL)</label><input name="image" type="url" placeholder="https://..."></div>
        <div class="field"><label>DESCRIPTION *</label><input name="description" placeholder="Short description of your stay..." required></div>
        <button class="btn btn-dark">Submit property ↗</button>
      </form>
      ${myHotels.length?`<hr style="margin:20px 0;border:none;border-top:1px solid #eee"><h3>My properties (${myHotels.length})</h3>${myHotels.map(h=>`<div class="booking-summary"><b>${h.name}</b> · ${h.city}<br>${money(h.price)}/night · Status: <b>${h.status}</b></div>`).join('')}`:''}
    `);
    $('#addHotelForm').onsubmit=async e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(e.target));
      try{
        const r=await api('/api/hotels',{method:'POST',body:JSON.stringify(data)});
        toast(r.message);
        await loadHotels();
        hostPanel();
      }catch(err){toast(err.message)}
    };
  }catch(e){toast(e.message)}
}

async function adminPanel(){
  try{
    const [sum,allHotels,allBookings]=await Promise.all([api('/api/admin/summary'),api('/api/admin/hotels'),api('/api/bookings')]);
    showModal(`
      <div class="eyebrow">ADMINISTRATION</div>
      <h2>Platform overview</h2>
      <div class="booking-summary">Users: <b>${sum.users}</b> · Hotels: <b>${sum.hotels}</b> (Pending: <b>${sum.pendingHotels}</b>)<br>Bookings: <b>${sum.bookings}</b> · Revenue: <b>${money(sum.revenue)}</b></div>
      <h3>Properties moderation</h3>
      ${allHotels.map(h=>`
        <div class="booking-summary">
          <b>${h.name}</b> (${h.city}, ${h.area}) · ${money(h.price)}/night<br>
          Status: <b>${h.status.toUpperCase()}</b>
          <div style="margin-top:8px;display:flex;gap:8px">
            ${h.status!=='approved'?`<button class="btn btn-dark" onclick="setHotelStatus('${h.id}','approved')">Approve</button>`:''}
            ${h.status!=='rejected'?`<button class="btn btn-outline" onclick="setHotelStatus('${h.id}','rejected')">Reject</button>`:''}
          </div>
        </div>
      `).join('')}
      <h3>Recent bookings</h3>
      ${allBookings.length?allBookings.map(b=>`
        <div class="booking-summary">
          <b>${b.hotel?.name||'Hotel'}</b> (${b.guest||'Guest'})<br>
          ${b.checkIn} → ${b.checkOut} · ${money(b.total)} · <b>${b.status}</b>
          <div style="margin-top:8px;display:flex;gap:8px">
            ${b.status!=='confirmed'?`<button class="btn btn-dark" onclick="setBookingStatus('${b.id}','confirmed')">Confirm</button>`:''}
            ${b.status!=='cancelled'?`<button class="btn btn-outline" onclick="setBookingStatus('${b.id}','cancelled')">Cancel</button>`:''}
          </div>
        </div>
      `).join(''):'<p class="muted">No bookings yet.</p>'}
    `);
  }catch(e){toast(e.message)}
}

window.setHotelStatus=async(id,status)=>{try{await api('/api/admin/hotels/'+id,{method:'PUT',body:JSON.stringify({status})});toast('Hotel status updated');await loadHotels();adminPanel()}catch(e){toast(e.message)}};
window.setBookingStatus=async(id,status)=>{try{await api('/api/admin/bookings/'+id,{method:'PUT',body:JSON.stringify({status})});toast('Booking status updated');adminPanel()}catch(e){toast(e.message)}};

async function loadHotels(query=''){try{hotels=await api('/api/hotels'+(query?'?city='+encodeURIComponent(query):''));renderHotels(hotels)}catch(e){$('#hotels').innerHTML='<p>Unable to load stays. Please refresh.</p>'}}
function renderHotels(items){$('#resultCount').textContent=items.length+' stays found';$('#hotels').innerHTML=items.length?items.map(h=>`<article class="hotel"><div class="hotel-img"><img src="${h.image}" alt="${h.name}" loading="lazy"><span class="stars">${'★'.repeat(h.stars)}</span></div><div class="hotel-meta"><div><h3>${h.name}</h3><div class="place">${h.area}, ${h.city}</div></div><div class="price">${money(h.price)}<small> / night</small></div></div><p class="hotel-desc">${h.description}</p><button class="book" data-id="${h.id}">View & book ↗</button></article>`).join(''):'<p class="muted">No stays found. Try another destination.</p>';document.querySelectorAll('.book').forEach(b=>b.onclick=()=>booking(b.dataset.id))}
$('#searchForm').onsubmit=e=>{e.preventDefault();const a=$('#checkIn').value,b=$('#checkOut').value;if(b<=a){toast('Check-out must be after check-in.');return}loadHotels($('#destination').value.trim());$('#stays').scrollIntoView({behavior:'smooth'})};
function booking(id){const h=hotels.find(x=>x.id===id);if(!h)return;const ci=$('#checkIn').value,co=$('#checkOut').value,n=Math.max(1,Math.round((new Date(co)-new Date(ci))/86400000)),g=$('#guests').value;const opts=[1,2,3,4,5,6,7,8].map(x=>'<option '+(x==g?'selected':'')+'>'+x+'</option>').join('');showModal('<div class="eyebrow">YOUR NEXT STAY</div><h2>'+h.name+'</h2><p>'+h.area+', '+h.city+' · '+h.stars+'-star stay</p><div class="booking-summary"><b>'+ci+'</b> to <b>'+co+'</b> · '+n+' nights · '+g+' guests<br>'+money(h.price)+' × '+n+' nights <b style="float:right">'+money(h.price*n)+'</b><br><span class="muted">Taxes or extra charges may apply at the property.</span></div><form id="bookForm"><div class="field"><label>CHECK IN</label><input name="checkIn" type="date" value="'+ci+'" required></div><div class="field"><label>CHECK OUT</label><input name="checkOut" type="date" value="'+co+'" required></div><div class="field"><label>GUESTS</label><select name="guests">'+opts+'</select></div><button class="btn btn-dark">Continue to booking · '+money(h.price*n)+'</button></form><p class="muted">No payment will be taken in this demo.</p>');$('#bookForm').onsubmit=async e=>{e.preventDefault();if(!currentUser){closeModal();authForm('login');toast('Please sign in before booking.');return}const data=Object.fromEntries(new FormData(e.target));try{const r=await api('/api/bookings',{method:'POST',body:JSON.stringify({...data,hotelId:id})});closeModal();toast('Booking '+r.booking.id+' created. Payment is in demo mode.');bookings()}catch(err){toast(err.message)}}}
async function bookings(){try{const rows=await api('/api/bookings');const list=rows.length?rows.map(b=>'<div class="booking-summary"><b>'+(b.hotel?.name||'Hotel')+'</b><br>'+b.checkIn+' → '+b.checkOut+'<br>'+money(b.total)+' · <b>'+b.status.replace('_',' ')+'</b><br><small class="muted">Reference: '+b.id+'</small></div>').join(''):'<p>You have no bookings yet.</p>';showModal('<div class="eyebrow">YOUR ACCOUNT</div><h2>My bookings</h2>'+list)}catch(e){toast(e.message)}}
async function init(){if(token){try{currentUser=await api('/api/me')}catch{token=null;localStorage.removeItem('staybook_token')}}updateAccount();await loadHotels()}init();

