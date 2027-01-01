const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, 'data.json');
const PUBLIC = path.join(__dirname, 'public');
const SECRET = process.env.SESSION_SECRET || 'change-this-secret-before-production';
const COMMISSION = Number(process.env.COMMISSION_RATE || 12);

function load() {
  if (!fs.existsSync(DATA)) fs.writeFileSync(DATA, JSON.stringify({users:[], hotels:seedHotels(), bookings:[]}, null, 2));
  return JSON.parse(fs.readFileSync(DATA, 'utf8'));
}
function save(db) { fs.writeFileSync(DATA, JSON.stringify(db, null, 2)); }
function seedHotels() {
 return [
  {id:'h1',name:'The Rowan House',city:'London',country:'United Kingdom',area:'Covent Garden',stars:4,price:189,description:'A calm boutique stay in the heart of the city, close to theatres, cafés and galleries.',amenities:['Wi-Fi','Breakfast','Air conditioning'],image:'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200',rooms:8},
  {id:'h2',name:'Northbank Studio Hotel',city:'London',country:'United Kingdom',area:'South Bank',stars:4,price:145,description:'Contemporary rooms, thoughtful details and easy access to the river.',amenities:['Wi-Fi','Gym','Restaurant'],image:'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1200',rooms:12},
  {id:'h3',name:'Maison Alder',city:'Bath',country:'United Kingdom',area:'City Centre',stars:5,price:225,description:'An intimate heritage hotel with elegant interiors and a peaceful courtyard.',amenities:['Wi-Fi','Breakfast','Spa'],image:'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200',rooms:5},
  {id:'h4',name:'Harbour & Pine',city:'Edinburgh',country:'United Kingdom',area:'Old Town',stars:4,price:162,description:'Warm hospitality and beautiful views, moments from the historic centre.',amenities:['Wi-Fi','Breakfast','Parking'],image:'https://images.unsplash.com/photo-1564501049412-61c2a3083791?w=1200',rooms:7}
 ];
}
function hash(p,s=crypto.randomBytes(16).toString('hex')) { return s+':'+crypto.scryptSync(p,s,64).toString('hex'); }
function verify(p,h) { const [s,v]=String(h||'').split(':'); return !!v && crypto.timingSafeEqual(Buffer.from(v,'hex'),crypto.scryptSync(p,s,64)); }
function token(payload) { const body=Buffer.from(JSON.stringify(payload)).toString('base64url'); const sig=crypto.createHmac('sha256',SECRET).update(body).digest('base64url'); return body+'.'+sig; }
function readToken(t) { try { const [b,s]=t.split('.'); const x=crypto.createHmac('sha256',SECRET).update(b).digest('base64url'); if(s!==x)return null; const p=JSON.parse(Buffer.from(b,'base64url')); return p.exp>Date.now()?p:null; } catch{return null;} }
function send(res,status,obj) { res.writeHead(status,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}); res.end(JSON.stringify(obj)); }
function body(req) { return new Promise((resolve,reject)=>{let s='';req.on('data',d=>s+=d);req.on('end',()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(Error('Invalid JSON'));}});}); }
function auth(req,db) { const t=(req.headers.authorization||'').replace(/^Bearer /,''); const p=readToken(t); return p?db.users.find(u=>u.id===p.id)||null:null; }
function safe(u) { const {password,...x}=u; return x; }
function dateNights(a,b) { return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000); }

const server=http.createServer(async(req,res)=>{
 if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS'});return res.end();}
 const url=new URL(req.url,'http://localhost'); const p=url.pathname;
 if(p.startsWith('/api/')){
  try {
   const db=load();
   if(p==='/api/config'&&req.method==='GET') return send(res,200,{commissionRate:COMMISSION});
   if(p==='/api/hotels'&&req.method==='GET'){
    let items=db.hotels;
    const city=url.searchParams.get('city')?.toLowerCase(), q=url.searchParams.get('q')?.toLowerCase();
    if(city)items=items.filter(h=>h.city.toLowerCase().includes(city)||h.area.toLowerCase().includes(city));
    if(q)items=items.filter(h=>(h.name+' '+h.city+' '+h.area+' '+h.description).toLowerCase().includes(q));
    return send(res,200,items);
   }
   if(p==='/api/register'&&req.method==='POST'){
    const b=await body(req); if(!b.name||!b.email||!b.password||b.password.length<8)return send(res,400,{error:'Enter your name, email and a password of at least 8 characters.'});
    if(db.users.some(u=>u.email.toLowerCase()===b.email.toLowerCase()))return send(res,409,{error:'An account with this email already exists.'});
    const u={id:crypto.randomUUID(),name:b.name,email:b.email.toLowerCase(),password:hash(b.password),role:'guest',createdAt:new Date().toISOString()};
    db.users.push(u);save(db);return send(res,201,{token:token({id:u.id,exp:Date.now()+7*86400000}),user:safe(u)});
   }
   if(p==='/api/login'&&req.method==='POST'){
    const b=await body(req),u=db.users.find(x=>x.email===String(b.email||'').toLowerCase());
    if(!u||!verify(b.password||'',u.password))return send(res,401,{error:'Incorrect email or password.'});
    return send(res,200,{token:token({id:u.id,exp:Date.now()+7*86400000}),user:safe(u)});
   }
   const user=auth(req,db);
   if(p==='/api/me'&&req.method==='GET')return user?send(res,200,safe(user)):send(res,401,{error:'Please sign in.'});
   if(p==='/api/bookings'&&req.method==='POST'){
    if(!user)return send(res,401,{error:'Please sign in to book.'});
    const b=await body(req),hotel=db.hotels.find(h=>h.id===b.hotelId),n=dateNights(b.checkIn,b.checkOut),guests=Number(b.guests||1);
    if(!hotel||!b.checkIn||!b.checkOut||n<1||n>30||!Number.isInteger(guests)||guests<1||guests>8)return send(res,400,{error:'Please choose valid dates and guest count.'});
    const overlap=db.bookings.some(x=>x.hotelId===hotel.id&&x.status!=='cancelled'&&b.checkIn<x.checkOut&&b.checkOut>x.checkIn);
    if(overlap)return send(res,409,{error:'Those dates are no longer available. Please choose other dates.'});
    const total=n*hotel.price,commission=Math.round(total*COMMISSION)/100;
    const booking={id:'SB-'+crypto.randomUUID().slice(0,8).toUpperCase(),userId:user.id,hotelId:hotel.id,checkIn:b.checkIn,checkOut:b.checkOut,guests,total,commission,hostPayout:total-commission,status:'pending_payment',createdAt:new Date().toISOString()};
    db.bookings.push(booking);save(db);return send(res,201,{booking,notice:'Booking created. Payment is in demo mode; connect a payment provider before accepting real payments.'});
   }
   if(p==='/api/bookings'&&req.method==='GET'){
    if(!user)return send(res,401,{error:'Please sign in.'});
    const rows=user.role==='admin'?db.bookings:user.role==='host'?db.bookings:db.bookings.filter(x=>x.userId===user.id);
    return send(res,200,rows.map(x=>({...x,hotel:db.hotels.find(h=>h.id===x.hotelId),guest:db.users.find(u=>u.id===x.userId)?.name})));
   }
   if(p==='/api/admin/summary'&&req.method==='GET'){
    if(!user||user.role!=='admin')return send(res,403,{error:'Admin access required.'});
    return send(res,200,{users:db.users.length,hotels:db.hotels.length,bookings:db.bookings.length,revenue:db.bookings.filter(x=>x.status==='confirmed').reduce((a,x)=>a+x.commission,0),pending:db.bookings.filter(x=>x.status==='pending_payment').length});
   }
   if(p.startsWith('/api/admin/bookings/')&&req.method==='PUT'){
    if(!user||user.role!=='admin')return send(res,403,{error:'Admin access required.'});
    const id=p.split('/').pop(),b=db.bookings.find(x=>x.id===id);if(!b)return send(res,404,{error:'Booking not found.'});
    const data=await body(req);if(!['confirmed','cancelled','pending_payment'].includes(data.status))return send(res,400,{error:'Invalid status.'});
    b.status=data.status;save(db);return send(res,200,b);
   }
   return send(res,404,{error:'API route not found.'});
  } catch(e){return send(res,500,{error:e.message||'Server error'});}
 }
 let file=p==='/'?'/index.html':p; file=path.join(PUBLIC,path.normalize(file).replace(/^(\.\.[/\\])+/,'')); 
 if(!file.startsWith(PUBLIC)){res.writeHead(403);return res.end();}
 fs.readFile(file,(e,d)=>{if(e){res.writeHead(404);res.end('Not found');}else{const ext=path.extname(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'}[ext]||'application/octet-stream')});res.end(d);}});
});
server.listen(PORT,()=>console.log(`Staybook running at http://localhost:${PORT}`));