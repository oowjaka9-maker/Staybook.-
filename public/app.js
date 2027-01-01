const $=s=>document.querySelector(s);let token=localStorage.getItem('staybook_token');let currentUser=null;let hotels=[];
const today=new Date();const plus=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};$('#checkIn').value=plus(7);$('#checkOut').value=plus(9);$('#checkOut').min=plus(8);$('#checkIn').min=plus(0);
async function api(path,opts={}){const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||'Произошла ошибка');return d}
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3500)}
function money(n){return new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n)}
function showModal(html){$('#modalContent').innerHTML=html;$('#modal').classList.remove('hidden')}
function closeModal(){$('#modal').classList.add('hidden')}
$('#closeModal').onclick=closeModal;$('#modal').onclick=e=>{if(e.target===$('#modal'))closeModal()};

function updateAccount(){
  const a=$('#account');
  if(currentUser){
    const isHost=currentUser.role==='host'||currentUser.role==='admin';
    const isAdmin=currentUser.role==='admin';
    a.innerHTML=`
      ${isAdmin?'<button class="btn btn-outline" id="adminBtn">Админка</button>':''}
      ${isHost?'<button class="btn btn-outline" id="hostBtn">Добавить отель</button>':''}
      <button class="btn btn-outline" id="myBookings">Мои брони</button>
      <button class="btn btn-dark" id="logout">Выйти</button>
    `;
    $('#adminBtn')?.addEventListener('click',adminPanel);
    $('#hostBtn')?.addEventListener('click',hostPanel);
    $('#logout')?.addEventListener('click',()=>{token=null;currentUser=null;localStorage.removeItem('staybook_token');updateAccount();toast('Вы вышли из аккаунта.')});
    $('#myBookings')?.addEventListener('click',bookings);
  }else{
    a.innerHTML=`<button class="btn btn-outline" id="loginBtn">Войти</button><button class="btn btn-dark" id="registerBtn">Регистрация</button>`;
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
    <div class="eyebrow">${reg?'ПРИСОЕДИНЯЙТЕСЬ К STAYBOOK':'С ВОЗВРАЩЕНИЕМ'}</div>
    <h2>${reg?'Создать аккаунт':'Вход в аккаунт'}</h2>
    <p>${reg?'Бронируйте отели или разместите свой объект.':'Управляйте бронированиями и объектами.'}</p>
    <form id="authForm">
      ${reg?`
        <div class="field"><label>ТИП АККАУНТА</label>
          <select name="role">
            <option value="guest" ${defaultRole==='guest'?'selected':''}>Гость (хочу бронировать отели)</option>
            <option value="host" ${defaultRole==='host'?'selected':''}>Владелец отеля / жилья (хочу разместить объект)</option>
          </select>
        </div>
        <div class="field"><label>ВАШЕ ИМЯ</label><input name="name" required autocomplete="name"></div>
      `:''}
      <div class="field"><label>ЭЛЕКТРОННАЯ ПОЧТА</label><input name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label>ПАРОЛЬ (МИНИМУМ 8 СИМВОЛОВ)</label><input name="password" type="password" minlength="8" required></div>
      <button class="btn btn-dark">${reg?'Зарегистрироваться':'Войти'}</button>
    </form>
    <p style="text-align:center">${reg?'Уже есть аккаунт?':'Впервые в Staybook?'} <a href="#" id="switchAuth"><b>${reg?'Войти':'Регистрация'}</b></a></p>
  `);
  $('#switchAuth').onclick=e=>{e.preventDefault();authForm(reg?'login':'register',defaultRole)};
  $('#authForm').onsubmit=async e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.target));
    try{
      const r=await api('/api/'+mode,{method:'POST',body:JSON.stringify(data)});
      token=r.token;currentUser=r.user;localStorage.setItem('staybook_token',token);
      updateAccount();closeModal();
      toast(reg?`Добро пожаловать, ${currentUser.name}!`:'Вы успешно вошли.');
      if(reg&&(currentUser.role==='host'||currentUser.role==='admin')) hostPanel();
    }catch(err){toast(err.message)}
  }
}

async function hostPanel(){
  try{
    const myHotels=await api('/api/my-hotels');
    const stMap={approved:'Одобрен',pending:'На проверке',rejected:'Отклонён'};
    showModal(`
      <div class="eyebrow">КАБИНЕТ ПАРТНЁРА</div>
      <h2>Добавить новый объект</h2>
      <p>Заполните данные отеля или апартаментов. После проверки модератором объект появится на сайте.</p>
      <form id="addHotelForm">
        <div class="field"><label>НАЗВАНИЕ ОТЕЛЯ *</label><input name="name" placeholder="Например: Гранд Отель Морской" required></div>
        <div class="field"><label>ГОРОД *</label><input name="city" placeholder="Например: Дербент" required></div>
        <div class="field"><label>РАЙОН / АДРЕС *</label><input name="area" placeholder="Например: Набережная" required></div>
        <div class="field"><label>ЦЕНА ЗА НОЧЬ (₽) *</label><input name="price" type="number" min="1" placeholder="5000" required></div>
        <div class="field"><label>ЗВЁЗДЫ (1-5)</label><select name="stars"><option value="5">5 звёзд</option><option value="4" selected>4 звезды</option><option value="3">3 звезды</option><option value="2">2 звезды</option><option value="1">1 звезда</option></select></div>
        <div class="field"><label>КОЛИЧЕСТВО НОМЕРОВ</label><input name="rooms" type="number" min="1" value="5" required></div>
        <div class="field"><label>ССЫЛКА НА ФОТО (НЕОБЯЗАТЕЛЬНО)</label><input name="image" type="url" placeholder="https://..."></div>
        <div class="field"><label>ОПИСАНИЕ *</label><input name="description" placeholder="Краткое описание условий и расположения..." required></div>
        <button class="btn btn-dark">Отправить на публикацию ↗</button>
      </form>
      ${myHotels.length?`<hr style="margin:20px 0;border:none;border-top:1px solid #eee"><h3>Мои объекты (${myHotels.length})</h3>${myHotels.map(h=>`<div class="booking-summary"><b>${h.name}</b> · ${h.city}<br>${money(h.price)}/ночь · Статус: <b>${stMap[h.status]||h.status}</b></div>`).join('')}`:''}
    `);
    $('#addHotelForm').onsubmit=async e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(e.target));
      try{
        const r=await api('/api/hotels',{method:'POST',body:JSON.stringify(data)});
        toast(r.status==='approved'?'Объект опубликован!':'Объект отправлен на проверку модератору.');
        await loadHotels();
        hostPanel();
      }catch(err){toast(err.message)}
    };
  }catch(e){toast(e.message)}
}

async function adminPanel(){
  try{
    const [sum,allHotels,allBookings]=await Promise.all([api('/api/admin/summary'),api('/api/admin/hotels'),api('/api/bookings')]);
    const stHotel={approved:'ОДОБРЕН',pending:'НА ПРОВЕРКЕ',rejected:'ОТКЛОНЁН'};
    const stBook={confirmed:'Подтверждено',cancelled:'Отменено',pending_payment:'Новая заявка'};
    const hotelsHtml=allHotels.map(h=>'<div class="booking-summary"><b>'+h.name+'</b> ('+h.city+', '+h.area+') · '+money(h.price)+'/ночь<br>Статус: <b>'+(stHotel[h.status]||h.status)+'</b><div style="margin-top:8px;display:flex;gap:8px">'+(h.status!=='approved'?'<button class="btn btn-dark" onclick="setHotelStatus(\''+h.id+'\',\'approved\')">Одобрить</button>':'')+(h.status!=='rejected'?'<button class="btn btn-outline" onclick="setHotelStatus(\''+h.id+'\',\'rejected\')">Отклонить</button>':'')+'</div></div>').join('');
    const bookingsHtml=allBookings.length?allBookings.map(b=>'<div class="booking-summary"><b>'+(b.hotel&&b.hotel.name?b.hotel.name:'Отель')+'</b> — '+(b.guest||'Гость')+'<br>Телефон: <b>'+(b.phone||'Не указан')+'</b>'+(b.comment?'<br>Комментарий: '+b.comment:'')+'<br>'+b.checkIn+' → '+b.checkOut+' · Всего: '+money(b.total)+' (Ваша комиссия: <b>'+money(b.commission)+'</b>)<br>Статус: <b>'+(stBook[b.status]||b.status)+'</b><div style="margin-top:8px;display:flex;gap:8px">'+(b.status!=='confirmed'?'<button class="btn btn-dark" onclick="setBookingStatus(\''+b.id+'\',\'confirmed\')">Подтвердить</button>':'')+(b.status!=='cancelled'?'<button class="btn btn-outline" onclick="setBookingStatus(\''+b.id+'\',\'cancelled\')">Отменить</button>':'')+'</div></div>').join(''):'<p class="muted">Заявок пока нет.</p>';
    showModal('<div class="eyebrow">АДМИНИСТРИРОВАНИЕ</div><h2>Обзор платформы</h2><div class="booking-summary">Пользователей: <b>'+sum.users+'</b> · Отелей: <b>'+sum.hotels+'</b> (На проверке: <b>'+sum.pendingHotels+'</b>)<br>Заявок: <b>'+sum.bookings+'</b> · Комиссия с подтверждённых: <b>'+money(sum.revenue)+'</b></div><h3>Модерация отелей</h3>'+hotelsHtml+'<h3>Заявки на бронирование</h3>'+bookingsHtml);
  }catch(e){toast(e.message);}
}

window.setHotelStatus=async(id,status)=>{try{await api('/api/admin/hotels/'+id,{method:'PUT',body:JSON.stringify({status})});toast('Статус отеля обновлён');await loadHotels();adminPanel();}catch(e){toast(e.message);}};
window.setBookingStatus=async(id,status)=>{try{await api('/api/admin/bookings/'+id,{method:'PUT',body:JSON.stringify({status})});toast('Статус заявки обновлён');adminPanel();}catch(e){toast(e.message);}};

async function loadHotels(query=''){try{hotels=await api('/api/hotels'+(query?'?city='+encodeURIComponent(query):''));renderHotels(hotels);}catch(e){$('#hotels').innerHTML='<p>Не удалось загрузить отели. Обновите страницу.</p>';}}
function renderHotels(items){
  $('#resultCount').textContent='Найдено вариантов: '+items.length;
  const grid=$('#hotels');
  grid.innerHTML='';
  if(!items.length){grid.innerHTML='<p class="muted">Ничего не найдено. Попробуйте другой город.</p>';return;}
  items.forEach(h=>{
    const art=document.createElement('article');
    art.className='hotel';
    art.innerHTML='<div class="hotel-img"><img src="'+h.image+'" alt="'+h.name+'" loading="lazy"><span class="stars">'+'★'.repeat(h.stars)+'</span></div><div class="hotel-meta"><div><h3>'+h.name+'</h3><div class="place">'+h.area+', '+h.city+'</div></div><div class="price">'+money(h.price)+'<small> / ночь</small></div></div><p class="hotel-desc">'+h.description+'</p><button class="book">Забронировать ↗</button>';
    art.querySelector('.book').onclick=()=>booking(h.id);
    grid.appendChild(art);
  });
}

$('#searchForm').onsubmit=e=>{
  e.preventDefault();
  const a=$('#checkIn').value,b=$('#checkOut').value;
  if(b<=a){toast('Дата выезда должна быть позже даты заезда.');return;}
  loadHotels($('#destination').value.trim());
  $('#stays').scrollIntoView({behavior:'smooth'});
};

function booking(id){
  const h=hotels.find(x=>x.id===id);if(!h)return;
  const ci=$('#checkIn').value,co=$('#checkOut').value,n=Math.max(1,Math.round((new Date(co)-new Date(ci))/86400000)),g=$('#guests').value;
  const total=h.price*n;
  let opts='';for(let i=1;i<=8;i++)opts+='<option '+(i==g?'selected':'')+'>'+i+'</option>';
  showModal('<div class="eyebrow">БРОНИРОВАНИЕ БЕЗ ПРЕДОПЛАТЫ</div><h2>'+h.name+'</h2><p>'+h.area+', '+h.city+' · '+h.stars+' ★</p><div class="booking-summary"><b>'+ci+'</b> — <b>'+co+'</b> · ночей: '+n+' · гостей: '+g+'<br>Итого к оплате при заселении: <b>'+money(total)+'</b></div><form id="bookForm"><div class="field"><label>ДАТА ЗАЕЗДА</label><input name="checkIn" type="date" value="'+ci+'" required></div><div class="field"><label>ДАТА ВЫЕЗДА</label><input name="checkOut" type="date" value="'+co+'" required></div><div class="field"><label>ГОСТЕЙ</label><select name="guests">'+opts+'</select></div><div class="field"><label>ВАШ ТЕЛЕФОН ДЛЯ СВЯЗИ *</label><input name="phone" type="tel" placeholder="+7 (999) 000-00-00" required></div><div class="field"><label>ПОЖЕЛАНИЯ (НЕОБЯЗАТЕЛЬНО)</label><input name="comment" placeholder="Время заезда, вопросы..."></div><button class="btn btn-dark">Оставить заявку на бронь</button></form><p class="muted">Оплата производится напрямую в отеле при заселении.</p>');
  $('#bookForm').onsubmit=async e=>{
    e.preventDefault();
    if(!currentUser){closeModal();authForm('login');toast('Войдите в аккаунт для отправки заявки.');return;}
    const data=Object.fromEntries(new FormData(e.target));
    try{const r=await api('/api/bookings',{method:'POST',body:JSON.stringify({...data,hotelId:id})});closeModal();toast('Заявка '+r.booking.id+' отправлена! Ожидайте звонка.');bookings();}catch(err){toast(err.message);}
  };
}

async function bookings(){
  try{
    const rows=await api('/api/bookings');
    const stBook={confirmed:'Подтверждено',cancelled:'Отменено',pending_payment:'Новая заявка'};
    const list=rows.length?rows.map(b=>'<div class="booking-summary"><b>'+(b.hotel&&b.hotel.name?b.hotel.name:'Отель')+'</b>'+(b.guest?' · Гость: '+b.guest:'')+(b.phone?' ('+b.phone+')':'')+'<br>'+b.checkIn+' → '+b.checkOut+'<br>Стоимость: <b>'+money(b.total)+'</b> · Статус: <b>'+(stBook[b.status]||b.status)+'</b><br><small class="muted">Номер заявки: '+b.id+'</small></div>').join(''):'<p>У вас пока нет заявок.</p>';
    showModal('<div class="eyebrow">ЛИЧНЫЙ КАБИНЕТ</div><h2>Мои заявки и брони</h2>'+list);
  }catch(e){toast(e.message);}
}

async function init(){
  if(token){try{currentUser=await api('/api/me');}catch{token=null;localStorage.removeItem('staybook_token');}}
  updateAccount();
  await loadHotels();
}
init();
function openContract(e){
  if(e)e.preventDefault();
  showModal(
    '<div class="eyebrow">ДЛЯ ВЛАДЕЛЬЦЕВ ОТЕЛЕЙ</div>'+
    '<h2>Агентский договор (комиссия 12%)</h2>'+
    '<p>Размещение объекта на платформе Staybook бесплатное. Комиссия 12% оплачивается только за фактически состоявшиеся заезды.</p>'+
    '<div class="booking-summary" style="max-height:280px;overflow-y:auto;font-size:13px;line-height:1.5">'+
    '<b>ДОГОВОР ОКАЗАНИЯ УСЛУГ ПО ПРИВЛЕЧЕНИЮ КЛИЕНТОВ № ____</b><br>'+
    'г. (Название) · «___» __________ 2027 г.<br><br>'+
    '<b>1. Предмет договора:</b> Агент (платформа Staybook) обязуется за вознаграждение размещать информацию об объекте Принципала (Отеля) и передавать заявки от гостей. Оплата проживания производится гостем непосредственно в отеле при заселении.<br><br>'+
    '<b>2. Обязанности сторон:</b> Агент публикует объект после проверки и передаёт контакты гостей. Отель обязуется связываться с гостями, обеспечивать заселение по ценам сайта и сообщать о фактическом заезде в течение 24 часов.<br><br>'+
    '<b>3. Вознаграждение (12%):</b> Комиссия Агента составляет <b>12%</b> от стоимости проживания по каждой состоявшейся заявке. Сверка проводится до 5-го числа следующего месяца, оплата комиссии — в течение 3 рабочих дней.<br><br>'+
    '<b>4. Срок действия:</b> Договор действует бессрочно и может быть расторгнут любой стороной с уведомлением за 10 дней после полного взаиморасчёта.'+
    '</div>'+
    '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">'+
    '<button class="btn btn-dark" onclick="closeModal();if(currentUser&&(currentUser.role===\'host\'||currentUser.role===\'admin\'))hostPanel();else authForm(\'register\',\'host\');">Зарегистрировать отель ↗</button>'+
    '<button class="btn btn-outline" onclick="window.print()">Распечатать / Сохранить PDF</button>'+
    '</div>'
  );
}
['contractNav','contractStep','contractBtn','contractFoot'].forEach(id=>{
  const el=document.getElementById(id);
  if(el)el.onclick=openContract;
});

