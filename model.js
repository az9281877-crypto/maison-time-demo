import {PRODUCTS,COLLECTIONS,TIERS} from './catalog.js';
const KEY='maison-time-demo:v1';
export const ORDER_STATUSES={new:'Новая',confirmed:'Подтверждена',packing:'Собирается',shipped:'Отправлена',completed:'Выполнена',cancelled:'Отменена'};
const clones=x=>JSON.parse(JSON.stringify(x));
const idOf=x=>String(x ?? '');
const find=(s,id)=>s.products.find(x=>idOf(x.id)===idOf(id));
const priceOf=x=>Math.max(0,Math.floor(Number(x) || 0));
const fee=(subtotal,discount)=>Math.round(subtotal*discount/100);
const bad=error=>({ok:false,error});
const overstock='Недостаточно часов в наличии.';
function fixtures(){
 const rows=[['Мария','Москва','completed',1,2],['Артём','Казань','completed',3,1],['Дарья','Санкт-Петербург','shipped',8,5],['Никита','Москва','packing',21,2],['Анна','Екатеринбург','confirmed',10,1],['Илья','Самара','completed',18,10],['Ольга','Санкт-Петербург','new',16,1],['Роман','Пермь','cancelled',25,2]];
 return rows.map(([name,city,status,i,quantity],j)=>{
   const p=PRODUCTS[i], discount=TIERS.filter(t=>t.minimum<=quantity).at(-1)?.discount??0, subtotal=p.price*quantity, savings=fee(subtotal,discount);
   return {id:'MT-DEMO-'+String(j+1).padStart(3,'0'),date:new Date(Date.now()-(rows.length-j)*86400000).toISOString(),name,phone:'',city,method:'Доставка',comment:'Учебный пример',status,demo:true,items:[{id:p.id,name:p.name,sku:p.sku,quantity,price:p.price,variantIndex:0}],total:subtotal-savings,savings,discount};
 });
}
export function createState(){return {products:clones(PRODUCTS),collections:[...COLLECTIONS],tiers:clones(TIERS),orders:fixtures(),cart:[],favorites:[],profile:{name:'',phone:'',city:'',method:''},recent:[]};}
export function loadState(){
 const initial=createState();
 try {
  const saved=JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null');
  if(!saved || typeof saved!=='object') return initial;
  for(const key of ['products','collections','tiers','orders','cart','favorites','recent']) if(Array.isArray(saved[key])) initial[key]=saved[key];
  if(saved.profile && typeof saved.profile==='object' && !Array.isArray(saved.profile)) initial.profile={...initial.profile,...saved.profile};
 } catch {}
 return initial;
}
export function saveState(state){try{if(!globalThis.localStorage) return false;globalThis.localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
function validVariant(p,index){return Number.isSafeInteger(index)&&index>=0&&index<Math.max(1,p.variants?.length || 0);}
const variantOf=l=>Number.isSafeInteger(l.variantIndex)?l.variantIndex:0;
const stock=p=>priceOf(p.stock);
const tiers=s=>s.tiers.map(t=>({minimum:Number(t.minimum),discount:Number(t.discount)})).filter(t=>Number.isSafeInteger(t.minimum)&&t.minimum>0&&Number.isFinite(t.discount)&&t.discount>=0&&t.discount<=100).sort((a,b)=>a.minimum-b.minimum);
export function getCartSummary(state){
 const items=state.cart.map(line=>{
  const product=find(state,line.id),variantIndex=variantOf(line),variant=product?.variants?.[variantIndex];
  const price=priceOf(product?.price),quantity=priceOf(line.quantity);
  return {...line,id:idOf(line.id),variantIndex,quantity,price,product,variant,name:product?.name??'Товар недоступен',sku:product?.sku??'',subtotal:price*quantity,available:!!product&&!product.hidden&&validVariant(product,variantIndex)&&stock(product)>=quantity};
 });
 const quantity=items.reduce((a,x)=>a+x.quantity,0),subtotal=items.reduce((a,x)=>a+x.subtotal,0);
 const levels=tiers(state),discount=levels.filter(t=>t.minimum<=quantity).at(-1)?.discount??0,nextTier=levels.find(t=>t.minimum>quantity)??null;
 const savings=fee(subtotal,discount);
 return {items,quantity,subtotal,discount,savings,total:subtotal-savings,nextTier,missingToNextTier:nextTier?nextTier.minimum-quantity:0};
}
export function setCartQuantity(state,id,quantity,variantIndex=0){
 id=idOf(id);quantity=Number(quantity);variantIndex=Number(variantIndex);
 if(!Number.isSafeInteger(quantity)||quantity<0) return bad('Укажите целое количество.');
 const ix=state.cart.findIndex(x=>idOf(x.id)===id&&variantOf(x)===variantIndex);
 if(quantity===0){if(ix>=0)state.cart.splice(ix,1);saveState(state);return {ok:true};}
 const product=find(state,id);
 if(!product||product.hidden||!validVariant(product,variantIndex))return bad('Эта модель недоступна.');
 const elsewhere=state.cart.reduce((n,x,i)=>i!==ix&&idOf(x.id)===id?n+priceOf(x.quantity):n,0);
 if(elsewhere+quantity>stock(product))return bad(overstock);
 const line={id,quantity,variantIndex};
 if(ix>=0)state.cart[ix]=line; else state.cart.push(line);
 saveState(state);return {ok:true};
}
export function addToCart(state,id,quantity=1,variantIndex=0){
 const line=state.cart.find(x=>idOf(x.id)===idOf(id)&&variantOf(x)===Number(variantIndex));
 quantity=Number(quantity);
 if(!Number.isSafeInteger(quantity)||quantity<1)return bad('Укажите целое количество.');
 return setCartQuantity(state,id,priceOf(line?.quantity)+quantity,variantIndex);
}
export const removeFromCart=(state,id,variantIndex=0)=>setCartQuantity(state,id,0,variantIndex);
export function toggleFavorite(state,id){
 id=idOf(id);let enabled=false;
 if(state.favorites.some(x=>idOf(x)===id))state.favorites=state.favorites.filter(x=>idOf(x)!==id);
 else if(find(state,id)&&!find(state,id).hidden){state.favorites.push(id);enabled=true;}
 saveState(state);return enabled;
}
export function markRecent(state,id){
 id=idOf(id);
 if(find(state,id)&&!find(state,id).hidden)state.recent=[id,...state.recent.filter(x=>idOf(x)!==id)].slice(0,12);
 saveState(state);
}
function checkedItems(state,items){
 const totals=new Map();
 for(const x of items){
  const p=find(state,x.id);
  if(!p||p.hidden||!validVariant(p,x.variantIndex))return 'Одна из моделей больше недоступна.';
  if(!Number.isSafeInteger(x.quantity)||x.quantity<1)return 'Проверьте количество часов.';
  const sum=(totals.get(p)||0)+x.quantity;
  if(sum>stock(p))return overstock;
  totals.set(p,sum);
 }
 return totals;
}
export function placeOrder(state,details={}){
 const clean=k=>String(details[k]??'').trim();
 const name=clean('name'),phone=clean('phone'),city=clean('city'),method=clean('method'),comment=clean('comment');
 if(!name||!phone||!city||!method)return bad('Заполните имя, телефон, город и способ получения.');
 if(phone.replace(/\D/g,'').length<7)return bad('Проверьте номер телефона.');
 const summary=getCartSummary(state);
 if(!summary.items.length)return bad('Корзина пуста.');
 const reserved=checkedItems(state,summary.items);
 if(typeof reserved==='string')return bad(reserved);
 let sequence=state.orders.length+1,id='MT-'+String(sequence).padStart(5,'0');
 while(state.orders.some(o=>o.id===id))id='MT-'+String(++sequence).padStart(5,'0');
 const items=summary.items.map(({id,name,sku,quantity,price,variantIndex})=>({id,name,sku,quantity,price,variantIndex}));
 const order={id,date:new Date().toISOString(),name,phone,city,method,comment,status:'new',items,total:summary.total,savings:summary.savings,discount:summary.discount};
 for(const [product,quantity] of reserved)product.stock=stock(product)-quantity;
 state.orders.unshift(order);state.cart=[];state.profile={...state.profile,name,phone,city,method};
 saveState(state);return {ok:true,order};
}
export function repeatOrder(state,orderId){
 const order=state.orders.find(o=>idOf(o.id)===idOf(orderId));
 if(!order||!order.items?.length)return bad('Заявка не найдена.');
 const merged=state.cart.map(x=>({...x,id:idOf(x.id),variantIndex:variantOf(x)}));
 for(const item of order.items){
  const id=idOf(item.id),variantIndex=variantOf(item),quantity=item.quantity;
  if(!Number.isSafeInteger(quantity)||quantity<1)return bad('Проверьте количество часов.');
  const line=merged.find(x=>x.id===id&&x.variantIndex===variantIndex);
  if(line)line.quantity+=quantity;else merged.push({id,quantity,variantIndex});
 }
 const reserved=checkedItems(state,merged);
 if(typeof reserved==='string')return bad(reserved);
 state.cart=merged;saveState(state);return {ok:true};
}
