import {loadState,saveState,createState,getCartSummary,addToCart,setCartQuantity,removeFromCart,toggleFavorite,markRecent,placeOrder,repeatOrder,ORDER_STATUSES} from './model.js';
import {ownerView,ownerBind} from './owner.js';

const $=(s,root=document)=>root.querySelector(s);
const main=$('#main'), dlg=$('#dialog');
let state=loadState(), page='home', id='', group='', lastPage='home', variant=0, quantity=1, picture=0, lastOrder='', toastTimer, dialogOrigin;
let filters={}, sort='popular', search='', compared=[];
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const money=v=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(Number(v)||0);
const encoded=encodeURIComponent;
const icons={
 search:'<circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/>',
 heart:'<path d="M20.2 9a4.4 4.4 0 0 0-8.2-2.1A4.4 4.4 0 0 0 3.8 9c0 3.7 3.4 6 8.2 9.5 4.8-3.5 8.2-5.8 8.2-9.5Z"/>',
 bag:'<path d="M5 8h14l1.5 12h-17L5 8Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
 home:'<path d="M3 10.2 12 3l9 7.2M5 9.4V21h14V9.4M9 21v-7h6v7"/>',
 grid:'<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>',
 person:'<circle cx="12" cy="8" r="3.2"/><path d="M4.6 20v-1.6c0-2.8 3.1-4.9 7.4-4.9s7.4 2.1 7.4 4.9V20Z"/>',
 arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',
 back:'<path d="M20 12H5m5-5-5 5 5 5"/>',
 tune:'<path d="M4 6h16M4 12h16M4 18h16M9 3v6m6 0v6m-5 0v6"/>',
 share:'<path d="M12 15V3m-4 4 4-4 4 4M6 11H4v9h16v-9h-2"/>',
 zoom:'<circle cx="10" cy="10" r="6"/><path d="M10 7v6M7 10h6m2 5 5 5"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',chev:'<path d="m9 6 6 6-6 6"/>',
 compare:'<path d="M4 5h5v14H4zm11 4h5v10h-5zM2 19h20"/>'
};
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+(icons[k]||'')+'</svg>';
const photo=v=>/^(?:assets\/[a-z\d][a-z\d_.-]*\.(?:webp|jpg|jpeg|png|svg)|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/i.test(String(v))?String(v):'assets/monogram.svg';
const image=(src,alt='',more='')=>'<img src="'+esc(photo(src))+'" alt="'+esc(alt)+'" '+more+'>';
const productBy=id=>state.products.find(p=>String(p.id)===String(id)&&!p.hidden);
const products=()=>state.products.filter(p=>!p.hidden);
const fromIds=ids=>ids.map(productBy).filter(Boolean);
const cart=()=>getCartSummary(state);
const tiers=()=>[...state.tiers].sort((a,b)=>a.minimum-b.minimum);
const orderMethod=['Самовывоз','Транспортная компания'];
const plural=n=>n%100>=11&&n%100<=14?'часов':n%10===1?'экземпляр':n%10>=2&&n%10<=4?'экземпляра':'экземпляров';
const count=n=>n+' '+plural(n);
const testDefaults={name:'Тестовый покупатель',phone:'+7 (000) 000-00-00',city:'Москва',method:orderMethod[1]};
const choices=[
 ['men','Мужские','09'],['women','Женские','07'],['new','Новинки','31'],['popular','Популярные','14'],
 ['classic','Классика','03'],['sport','Спортивные','19']
];
const bullets={home:['Главная','home'],catalog:['Каталог','grid'],favorites:['Избранное','heart'],cart:['Корзина','bag'],profile:['Профиль','person']};
function notify(t){const el=$('#toast');el.textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.textContent=''},2600)}
function empty(title,body,href='#catalog',label='Открыть каталог'){
 return '<div class="empty"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p><a class="button outline" href="'+href+'">'+esc(label)+'</a></div>';
}
const title=(label,kicker)=>'<div class="page-title"><p class="eyebrow">'+esc(kicker)+'</p><h1>'+esc(label)+'</h1></div>';
function button(action, label, content, cls='', attr=''){
 return '<button type="button" class="'+cls+'" data-action="'+action+'" '+attr+' aria-label="'+esc(label)+'">'+content+'</button>';
}
const favorite=p=>button('favorite','Избранное: '+p.name,icon('heart'),'iconb fav'+(state.favorites.includes(p.id)?' active':''), 'data-id="'+esc(p.id)+'" aria-pressed="'+state.favorites.includes(p.id)+'"');
function card(p) {
 const href='#product/'+encoded(p.id);
 return '<article class="product"><a class="product-media" href="'+href+'" aria-label="'+esc(p.name)+'">'+image(p.images?.[0],p.name,'loading="lazy" decoding="async"')+'</a>'+
 (p.new?'<span class="badge">Новинка</span>':'')+favorite(p)+'<div class="product-copy"><div class="collection">'+esc(p.collection)+'</div><h3><a href="'+href+'">'+esc(p.name)+'</a></h3>'+
 '<div class="price">'+money(p.price)+'</div><p class="meta">'+esc(p.sku)+' · '+esc(p.diameter)+' мм'+(p.stock>0?'':' · Под заказ')+'</p></div></article>';
}
const cards=rows=>'<div class="grid">'+rows.map(card).join('')+'</div>';
function sectionHead(kicker,h,href='',link='Смотреть все'){
 return '<div class="spread sectionhead"><div><p class="eyebrow">'+esc(kicker)+'</p><h2>'+esc(h)+'</h2></div>'+(href?'<a class="textlink" href="'+href+'">'+esc(link)+'</a>':'')+'</div>';
}
function selectedHero(){return image(window.maisonHero || 'assets/hero.webp','Часы Maison Time на графитовом фоне','class="hero-media" fetchpriority="high"')}
function home() {
 const all=products(), best=[...all].sort((a,b)=>(b.popularity||0)-(a.popularity||0)).slice(0,4);
 const newRows=all.filter(x=>x.new).slice(0,4), recent=fromIds(state.recent).slice(0,4);
 const rows=choices.map(([g,name,id])=>[g,name,productBy(id)??all[0]]).filter(x=>x[2]);
 return `<section class="hero">${selectedHero()}<div class="wrap"><div class="hero-copy"><p class="eyebrow">Часовой ассортимент для бизнеса</p><h1>Точность<br>в деталях</h1><p>Мужские и женские коллекции. Соберите смешанную партию из разных моделей и получите оптовую цену.</p><a class="button light" href="#catalog">Открыть коллекции ${icon('arrow')}</a></div></div><div class="hero-no">MAISON TIME / COLLECTION 01</div></section>
 <div class="service-line"><div class="wrap"><span>Смешанные партии</span><span>Скидка по общему количеству</span><span>Самовывоз и ТК</span></div></div>
 <div class="wrap"><section class="section">${sectionHead('Ассортимент','Выберите направление','#catalog','Весь каталог')}<div class="category-grid">${rows.map(([g,name,p])=>'<a class="category" href="#catalog/'+g+'">'+image(p.images?.[0],'','loading="lazy"')+'<small>Смотреть подборку</small><h3>'+esc(name)+'</h3>'+icon('arrow')+'</a>').join('')}</div></section>
 <section class="section">${sectionHead('Коллекции','Разные характеры')}<nav class="chips" aria-label="Коллекции">${state.collections.map(c=>'<a class="chip" href="#catalog/'+encoded('col:'+c)+'">'+esc(c)+'</a>').join('')}</nav></section>
 ${newRows.length?'<section class="section">'+sectionHead('Недавние поступления','Новинки','#catalog/new')+cards(newRows)+'</section>':''}
 ${best.length?'<section class="section">'+sectionHead('Выбор покупателей','Популярные модели','#catalog/popular')+cards(best)+'</section>':''}
 <section class="section wholesale" id="wholesale"><div><p class="eyebrow">Оптовым покупателям</p><h2>Одна партия.<br>Любые модели.</h2><p>Соберите ассортимент для своей витрины. Скидка считается от общего количества часов, а не от количества одной модели.</p><a href="#catalog" class="button light">Собрать партию ${icon('arrow')}</a></div><div class="tiergrid">${tiers().map(t=>'<div><strong>'+ (t.discount?'−'+esc(t.discount)+' %':'База')+'</strong><small>от '+esc(t.minimum)+' шт.</small></div>').join('')}</div></section>
 ${recent.length?'<section class="section">'+sectionHead('Ваш выбор','Недавно смотрели')+cards(recent)+'</section>':''}</div>`;
}
const FILTERS=[['collection','Коллекция'],['gender','Для кого'],['priceMin','Цена от, ₽'],['priceMax','Цена до, ₽'],['dial','Циферблат'],['material','Материал корпуса'],['movement','Механизм'],['diameter','Диаметр'],['strap','Ремешок / браслет'],['stock','Наличие']];
const genderLabel={men:'Мужские',women:'Женские'};
function groupTitle(){return choices.find(x=>x[0]===group)?.[1]??(group.startsWith('col:')?group.slice(4):'Каталог часов')}
function results(){
 const q=search.trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
 let out=products().filter(p=>{
  const gh=group.startsWith('col:')?p.collection===group.slice(4):
   group==='men'||group==='women'?p.gender===group:group==='new'?p.new:
   group==='sport'||group==='classic'?p.style===group:true;
  return gh && (!q || (p.name+' '+p.sku+' '+p.collection).toLocaleLowerCase('ru').replace(/ё/g,'е').includes(q))
   && FILTERS.every(([k])=>!filters[k]||(k==='priceMin'?p.price>=Number(filters[k]):k==='priceMax'?p.price<=Number(filters[k]):
    k==='stock'?(filters[k]==='in'?p.stock>0:p.stock<=0):k==='diameter'?String(p.diameter)===filters[k]||p.variants?.some(v=>String(v.diameter)===filters[k]):k==='dial'?p.dial===filters[k]||p.variants?.some(v=>v.color===filters[k]):String(p[k])===filters[k]));
 });
 const sorting={popular:(a,b)=>(b.popularity||0)-(a.popularity||0),new:(a,b)=>Number(b.new)-Number(a.new)||String(b.id).localeCompare(String(a.id)),low:(a,b)=>a.price-b.price,high:(a,b)=>b.price-a.price};
 return out.sort(sorting[sort]??sorting.popular);
}
function catalog(){
 const labels={popular:'По популярности',new:'Сначала новые',low:'Цена: по возрастанию',high:'Цена: по убыванию'};
 return `<div class="wrap page">${title(groupTitle(),'Коллекции Maison Time')}<div class="catalog-tools"><label class="searchbox">${icon('search')}<span class="sr">Поиск по названию или артикулу</span><input id="search" type="search" placeholder="Название или артикул" value="${esc(search)}" autocomplete="off"></label>
 <select id="sort" aria-label="Сортировка">${Object.entries(labels).map(([v,label])=>'<option value="'+v+'" '+(sort===v?'selected':'')+'>'+label+'</option>').join('')}</select></div>
 <div class="chips"><a class="chip ${!group?'active':''}" href="#catalog">Все</a>${choices.map(([g,n])=>'<a class="chip '+(g===group?'active':'')+'" href="#catalog/'+g+'">'+n+'</a>').join('')}</div>
 <div class="catalog-line spread"><span class="muted" id="results-count" aria-live="polite"></span><div class="flex">${compared.length>=2?button('compare-view','Сравнить',icon('compare')+' '+compared.length,'button outline'):''}${button('filter','Фильтры',icon('tune')+' Фильтры'+(Object.values(filters).filter(Boolean).length?' · '+Object.values(filters).filter(Boolean).length:''),'button outline')}</div></div>
 <div id="results"></div></div>`;
}
function refreshResults(){
 const el=$('#results');if(!el)return;
 const rows=results();
 $('#results-count').textContent=rows.length+' моделей';
 el.innerHTML=rows.length?cards(rows):'<div class="empty"><h3>Ничего не найдено</h3><p>Попробуйте другой артикул или сбросьте фильтры.</p>'+button('clear-filters','Сбросить фильтры','Сбросить фильтры','button outline')+'</div>';
}
function filterDialog() {
 const rows=products(), options=(k)=>k==='gender'?Object.entries(genderLabel):k==='stock'?[['in','В наличии'],['out','Нет в наличии']]:
  [...new Set(k==='diameter'?rows.flatMap(p=>[p.diameter,...(p.variants||[]).map(v=>v.diameter)]):k==='dial'?rows.flatMap(p=>[p.dial,...(p.variants||[]).map(v=>v.color)]):rows.map(p=>p[k]))].filter(v=>v!==undefined&&v!=='').sort((a,b)=>typeof a==='number'?a-b:String(a).localeCompare(String(b),'ru')).map(v=>[v,String(v)+(k==='diameter'?' мм':'')]);
 openDialog('Фильтры','<form id="filters" class="filter-grid">'+FILTERS.map(([k,label])=>'<label>'+label+(k.startsWith('price')?'<input type="number" min="0" name="'+k+'" value="'+esc(filters[k]||'')+'">':
 '<select name="'+k+'"><option value="">Любой вариант</option>'+options(k).map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===filters[k]?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>')+'</label>').join('')+
 '<button class="button" type="submit">Показать модели</button>'+button('clear-filters','Сбросить','Сбросить','button outline')+'</form>');
}
const variantsOf=p=>p?.variants?.length?p.variants:[{color:p?.dial,diameter:p?.diameter}];
const stepper=(value,prefix,pid='',vi=0)=>'<div class="qty" aria-label="Количество">'+button(prefix+'-minus','Уменьшить','−','', 'data-id="'+esc(pid)+'" data-variant="'+vi+'" '+(prefix==='product'&&value<=1?'disabled':''))+'<output aria-live="polite">'+esc(value)+'</output>'+button(prefix+'-plus','Увеличить','+','', 'data-id="'+esc(pid)+'" data-variant="'+vi+'"')+'</div>';
const picturesFor=p=>variantsOf(p)[variant]?.images?.length?variantsOf(p)[variant].images:p?.images||[];
function detail(){
 const p=productBy(id);if(!p)return '<div class="wrap page">'+empty('Модель недоступна','Вернитесь в каталог и выберите другие часы.')+'</div>';
 const localPictures=picturesFor(p), im=localPictures.length?localPictures:['assets/monogram.svg'], vs=variantsOf(p), v=vs[variant]??vs[0];
 const similar=products().filter(x=>x.id!==p.id).sort((a,b)=>Number(b.collection===p.collection)-Number(a.collection===p.collection)).slice(0,4);
 const bulk=tiers().find(t=>t.discount>0);
 const specs=[['Механизм',p.movement],['Корпус',p.material],['Диаметр',v.diameter+' мм'],['Циферблат',v.color||p.dial],['Ремешок / браслет',p.strap],['Подборка',genderLabel[p.gender]||'Унисекс']];
 return `<div class="wrap page"><nav class="crumb"><a href="#home">Главная</a>${icon('chev')}<a href="#catalog">Каталог</a>${icon('chev')}<span>${esc(p.sku)}</span></nav>
 <div class="details"><div><button class="details-media" type="button" data-action="zoom" aria-label="Увеличить фото">${image(im[picture]??im[0],p.name)}<span class="zoom-indicator">${icon('zoom')}</span></button>
 ${im.length>1?'<div class="thumbs" aria-label="Фотографии">'+button('prev-photo','Предыдущее фото',icon('back'),'iconb')+im.map((src,i)=>button('set-photo','Фото '+(i+1),image(src,''),'thumb'+(i===picture?' active':''),'data-index="'+i+'" aria-pressed="'+(i===picture)+'"')).join('')+button('next-photo','Следующее фото',icon('arrow'),'iconb')+'</div>':''}</div>
 <div class="details-copy"><div class="spread"><p class="eyebrow">Коллекция ${esc(p.collection)}</p><div class="flex">${favorite(p)}${button('share','Поделиться карточкой',icon('share'),'iconb')}</div></div>
 <h1>${esc(p.name)}</h1><p class="sku">АРТИКУЛ ${esc(p.sku)}</p><div class="price-large">${money(p.price)}</div>
 ${bulk?'<p class="muted">От '+bulk.minimum+' шт. в смешанной партии: '+money(Math.round(p.price*(1-bulk.discount/100)))+' за шт.</p>':''}
 <div class="buy-box stack"><p class="${p.stock?'good':'negative'}">${p.stock?'На складе: '+p.stock+' шт.':'Нет в наличии'}</p>
 ${vs.length>1?'<label>Цвет и диаметр<select id="variant" aria-label="Цвет и диаметр">'+vs.map((item,i)=>'<option value="'+i+'" '+(i===variant?'selected':'')+'>'+esc(item.color||p.dial)+' · '+esc(item.diameter)+' мм</option>').join('')+'</select></label>':''}</div>
 <div class="buy-anchor">${stepper(quantity,'product')}${button('add','В корзину','<span>В корзину</span><small class="buy-price">'+money(p.price)+'</small>'+icon('arrow'),'button',p.stock>0?'':'disabled')}</div>
 <dl class="specs">${specs.map(([k,a])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(a||'По запросу')+'</dd></div>').join('')}</dl>
 <div class="flex">${button('compare','Добавить или убрать из сравнения',icon('compare')+' '+(compared.includes(p.id)?'Убрать из сравнения':'Сравнить'),'button outline')}
 ${compared.length>=2?button('compare-view','Открыть сравнение','Открыть сравнение ('+compared.length+')','textlink'):''}</div></div></div>
 ${similar.length?'<section class="section">'+sectionHead('Подборка','Похожие модели','#catalog/'+encoded('col:'+p.collection))+cards(similar)+'</section>':''}</div>`;
}
function summary(s,link=true){
 const next=s.nextTier;
 const highest=tiers().at(-1)?.minimum || 1;
 return `<aside class="panel summary stack"><p class="eyebrow">Смешанный опт</p><h3>Итого по партии</h3><div>
 <p>${next?'Ещё '+esc(count(s.missingToNextTier))+' до скидки '+esc(next.discount)+'%':'Максимальная скидка'}</p>
 <div class="progressbar" role="progressbar" aria-label="Количество до верхней ступени" aria-valuenow="${Math.min(highest,s.quantity)}" aria-valuemin="0" aria-valuemax="${highest}"><i style="width:${Math.min(100,s.quantity/highest*100)}%"></i></div></div>
 <dl><div><dt>Количество</dt><dd>${s.quantity} шт.</dd></div><div><dt>Без скидки</dt><dd>${money(s.subtotal)}</dd></div>
 <div><dt>Оптовая скидка</dt><dd class="good">${s.discount}%</dd></div><div><dt>Экономия</dt><dd class="good">${money(s.savings)}</dd></div>
 <div class="summary-total"><dt>К оплате*</dt><dd>${money(s.total)}</dd></div></dl><small>* Сумма учебной заявки, без списания денег.</small>
 ${link?(s.items.some(x=>!x.available)?'<p class="negative">Удалите недоступные позиции перед оформлением.</p>':'<a class="button" href="#checkout">Оформить заявку '+icon('arrow')+'</a>')+button('copy-cart','Скопировать заявку','Скопировать список','button outline'):''}</aside>`;
}
function shoppingCart(){
 const s=cart();
 return '<div class="wrap page">'+title('Корзина','Ваш оптовый заказ')+(!s.items.length?empty('Корзина пока пуста','Добавьте часы из разных коллекций, чтобы собрать свою партию.'):
 '<div class="columns"><section aria-label="Товары">'+s.items.map(l=>{
  const href='#product/'+encoded(l.id);
  return `<article class="cartrow"><a href="${href}">${image(l.product?.images?.[0],l.name)}</a><div><h3><a href="${href}">${esc(l.name)}</a></h3>
  <p>${esc(l.sku)} ${l.variant?'· '+esc(l.variant.color)+' · '+esc(l.variant.diameter)+' мм':''}</p>
  ${!l.available?'<p class="negative">Эта позиция или количество недоступны</p>':''}${stepper(l.quantity,'cart',l.id,l.variantIndex)}</div>
  <div class="stack"><strong>${money(l.subtotal)}</strong>${button('remove','Удалить '+l.name,'Удалить','bare','data-id="'+esc(l.id)+'" data-variant="'+l.variantIndex+'"')}</div></article>`;
 }).join('')+'</section>'+summary(s)+'</div>')+'</div>';
}
const methodOptions=value=>orderMethod.map(t=>'<option value="'+t+'" '+(t===value?'selected':'')+'>'+t+'</option>').join('');
function checkout(){
 const s=cart();
 if(!s.items.length||s.items.some(x=>!x.available))return '<div class="wrap page">'+empty('Сначала проверьте корзину','Убедитесь, что все позиции доступны.','#cart','Открыть корзину')+'</div>';
 const p={...testDefaults,...Object.fromEntries(Object.entries(state.profile||{}).filter(([,v])=>v))};
 return `<div class="wrap page">${title('Оформление','Данные для учебной заявки')}<div class="columns">
 <form id="checkout-form" class="panel form-grid"><p class="full muted">Заявка учебная и никуда не отправляется. Для проверки оставьте тестовые данные, не вводите реальные контакты.</p>
 <label>Имя<input name="name" required maxlength="70" value="${esc(p.name)}" autocomplete="off"></label>
 <label>Телефон<input name="phone" type="tel" required maxlength="25" value="${esc(p.phone)}" autocomplete="off"></label>
 <label>Город<input name="city" required maxlength="65" value="${esc(p.city)}" autocomplete="off"></label>
 <label>Способ получения<select name="method" required>${methodOptions(p.method)}</select></label>
 <label class="full">Комментарий<textarea name="comment" maxlength="400" placeholder="Например, уточнить сроки отгрузки"></textarea></label>
 <p class="full negative" data-error role="alert"></p><button class="button full" type="submit">Подтвердить учебную заявку ${icon('arrow')}</button>
 <a href="#cart" class="textlink full">Вернуться в корзину</a></form>${summary(s,false)}</div></div>`;
}
function date(iso){try{return new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'}).format(new Date(iso))}catch{return ''}}
function orders(){
 const rows=state.orders.filter(o=>!o.demo);
 return `<div class="wrap page">${title('Мои заявки','Кабинет покупателя')}${lastOrder?'<p class="panel good" role="status">Заявка № '+esc(lastOrder)+' создана в этом браузере. Ничего не отправлено.</p>':''}
 ${rows.length?rows.map(o=>'<article class="order-card"><div class="spread"><div><h3>№ '+esc(o.id)+'</h3><p>'+esc(date(o.date))+'</p></div><span class="order-status">'+esc(ORDER_STATUSES[o.status]||'Новая')+'</span></div><ul>'+o.items.map(l=>'<li>'+esc(l.name)+' · '+esc(l.sku)+' × '+esc(l.quantity)+'</li>').join('')+'</ul><div class="spread"><strong>'+money(o.total)+'</strong>'+button('repeat','Повторить заявку', 'Повторить заявку','button outline','data-id="'+esc(o.id)+'"')+'</div></article>').join(''):empty('Заявок ещё нет','Оформите учебную заявку, затем проверьте её статус в кабинете.')}</div>`;
}
function profile(){
 const p=state.profile||{}, s=cart();
 return `<div class="wrap page">${title('Профиль','Кабинет покупателя')}<div class="columns"><div class="panel stack"><h3>Данные покупателя</h3><p class="muted">Всё хранится в этом браузере. Для просмотра не нужны реальные персональные данные.</p><form class="form-grid" id="profile-form">
 <label>Имя<input name="name" maxlength="70" value="${esc(p.name||'')}" autocomplete="off"></label><label>Телефон<input type="tel" name="phone" maxlength="25" value="${esc(p.phone||'')}" autocomplete="off"></label><label>Город<input name="city" maxlength="65" value="${esc(p.city||'')}" autocomplete="off"></label><label>Способ получения<select name="method"><option value="">Не выбран</option>${methodOptions(p.method)}</select></label><button class="button full" type="submit">Сохранить данные</button></form></div>
 <aside class="panel stack"><h3>Ваш оптовый уровень: ${s.discount}%</h3><p class="muted">Скидка определяется текущим общим количеством часов в корзине.</p><a class="button outline" href="#orders">Мои заявки</a><a class="button outline" href="#favorites">Избранное</a><a href="#owner" class="textlink">Кабинет владельца</a>${button('reset','Сбросить учебные данные','Сбросить учебные данные','bare')}</aside></div></div>`;
}
function compare(){
 const rows=fromIds(compared);
 if(rows.length<2){notify('Добавьте в сравнение хотя бы две модели.');return}
 const attrs=[['Цена',x=>money(x.price)],['Диаметр',x=>x.diameter+' мм'],['Механизм',x=>x.movement],['Корпус',x=>x.material],['Ремешок',x=>x.strap]];
 openDialog('Сравнение моделей','<table class="compare-table"><thead><tr><th>Модель</th>'+rows.map(p=>'<th>'+image(p.images?.[0],'')+esc(p.name)+'</th>').join('')+'</tr></thead><tbody>'+attrs.map(([l,f])=>'<tr><th scope="row">'+l+'</th>'+rows.map(p=>'<td>'+esc(f(p))+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
}
function openDialog(label,content){
 dialogOrigin=document.activeElement;
 dlg.innerHTML='<header class="dialog-head"><h2>'+esc(label)+'</h2>'+button('close','Закрыть',icon('close'),'iconb')+'</header>'+content;
 if(!dlg.open)dlg.showModal();
}
dlg.addEventListener('close',()=>{if(dialogOrigin?.isConnected)dialogOrigin.focus({preventScroll:true});});
dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();}});
function top(){
 const n=cart().quantity;
 const b=n?'<span class="small-count" aria-hidden="true">'+n+'</span>':'';
 $('#header').innerHTML=`<div class="wrap bar"><nav aria-label="Верхняя навигация" class="bar-links"><a href="#catalog">Каталог</a><a href="#catalog/new">Новинки</a><a href="#wholesale" class="hide-small">Покупателям</a></nav>
 ${page==='home'?'<span class="back"></span>':button('back','Назад',icon('back'),'iconb back')}
 <a class="brand" href="#home" aria-label="Maison Time, главная">${image('assets/monogram.svg','')}<span>MAISON TIME<small class="brand-sub">Часовые коллекции</small></span></a>
 <div class="bar-actions">${button('search','Поиск',icon('search'),'iconb')}<a href="#favorites" class="iconb bar-fav" aria-label="Избранное">${icon('heart')}</a><a href="#cart" class="iconb" aria-label="Корзина: ${n} шт.">${icon('bag')+b}</a></div></div>
 ${page==='home'?'<div class="blackline">Бутик наручных часов · оптовая витрина</div>':''}`;
 const selected=['orders','owner'].includes(page)?'profile':page==='product'?'catalog':page==='checkout'?'cart':page;
 $('#nav').innerHTML='<div class="nav-mobile">'+Object.entries(bullets).map(([k,[name,i]])=>'<a href="#'+k+'" '+(selected===k?'aria-current="page"':'')+'>'+icon(i)+'<span>'+name+'</span>'+(k==='cart'?b:'')+'</a>').join('')+'</div>';
 $('#footer').innerHTML='<div class="wrap foot"><a href="#home"><strong>MAISON TIME</strong></a><span>Учебная витрина · вымышленные коллекции и цены</span><div class="flex"><a href="#orders">Мои заявки</a><a href="#owner">Кабинет владельца</a></div></div>';
}
function render(){
 top();
 const pages={home,catalog,product:detail,cart:shoppingCart,checkout,orders,profile,
   favorites:()=>'<div class="wrap page">'+title('Избранное','Ваша коллекция')+(fromIds(state.favorites).length?cards(fromIds(state.favorites)):empty('Здесь будут избранные часы','Нажмите на сердце рядом с моделью.'))+'</div>',
   owner:()=>ownerView({state,esc,money,ordersStatuses:ORDER_STATUSES})};
 main.innerHTML=(pages[page]||home)();
 if(page==='catalog')refreshResults();
 if(page==='owner')ownerBind({root:main,state,save(){if(!saveState(state))throw new Error('В браузере нет места для сохранения.');},render,notify,esc,money,ordersStatuses:ORDER_STATUSES});
}
function route({scroll=true}={}){
 const hash=location.hash.slice(1) || 'home';
 const [next,...arg]=hash.split('/');
 let part='';try{part=decodeURIComponent(arg.join('/'))}catch{}
 const current=next==='wholesale'?'home':Object.hasOwn(bullets,next)||['owner','product','orders','checkout'].includes(next)?next:'home';
 if(current!==page)lastPage=page;
 if(current==='product'&&(page!==current||id!==part)){
  id=part;variant=0;quantity=1;picture=0;
  if(productBy(id))markRecent(state,id);
 }
 if(current==='catalog'&&group!==part){
  group=part;search='';filters={};sort=group==='new'?'new':'popular';
 }
 page=current;
 document.title=page==='product'&&productBy(id)?productBy(id).name+' / MAISON TIME':'MAISON TIME / '+({owner:'Кабинет владельца',orders:'Мои заявки'}[page]||bullets[page]?.[0]||'Коллекции');
 if(dlg.open)dlg.close();
 render();
 if(next==='wholesale')requestAnimationFrame(()=>$('#wholesale')?.scrollIntoView());
 else if(scroll)window.scrollTo({top:0,behavior:'instant'});
 setTelegramBack();
}
function navigate(h){
 if(location.hash===h) route();
 else location.hash=h;
}
function goBack() {
 if(page==='product')navigate('#catalog'+(group?'/'+encoded(group):''));
 else if(page==='checkout')navigate('#cart');
 else if(['orders','owner'].includes(page))navigate('#profile');
 else navigate('#home');
}
function setTelegramBack() {
 const tg=window.Telegram?.WebApp;
 if(!tg?.initData)return;
 try{
  tg.ready();tg.expand();
  const top=Math.max(tg.safeAreaInset?.top||0,tg.contentSafeAreaInset?.top||0);
  const bottom=Math.max(tg.safeAreaInset?.bottom||0,tg.contentSafeAreaInset?.bottom||0);
  document.documentElement.style.setProperty('--tg-safe-top',top+'px');
  document.documentElement.style.setProperty('--tg-safe-bottom',bottom+'px');
  tg.BackButton?.offClick(goBack);tg.BackButton?.onClick(goBack);
  if(page==='home')tg.BackButton?.hide();else tg.BackButton?.show();
 }catch{}
}
async function copyText(text){
 try {await navigator.clipboard.writeText(text);notify('Скопировано');}
 catch {openDialog('Скопируйте текст','<textarea aria-label="Текст для копирования" readonly>'+esc(text)+'</textarea>'); const el=$('textarea',dlg);el?.select();}
}
function changePicture(n){
 const pictures=picturesFor(productBy(id));if(!pictures.length)return;
 picture=(n+pictures.length)%pictures.length;
 if(dlg.open && $('.zoom-image',dlg))$('.zoom-image',dlg).src=photo(pictures[picture]);
 else render();
}
function action(b){
 const a=b.dataset.action, x=b.dataset.id, vi=Number(b.dataset.variant||0);
 if(a==='back')return goBack();
 if(a==='search'){
  if(!['catalog'].includes(page)){group='';navigate('#catalog');setTimeout(()=>$('#search')?.focus(),70);}
  else $('#search')?.focus();return;
 }
 if(a==='close')return dlg.close();
 if(a==='filter')return filterDialog();
 if(a==='clear-filters'){filters={};search='';if(dlg.open)dlg.close();render();return;}
 if(a==='favorite'){
  const enabled=toggleFavorite(state,x);
  if(page==='favorites')render();else{b.classList.toggle('active',enabled);b.setAttribute('aria-pressed',String(enabled));}
  return notify(enabled?'Сохранено в избранном':'Убрано из избранного');
 }
 if(a==='zoom'){const p=productBy(id);if(p)openDialog(p.name,image(picturesFor(p)[picture],p.name,'class="zoom-image"')+
  (picturesFor(p).length>1?'<div class="spread">'+button('prev-photo','Предыдущее фото',icon('back'),'iconb')+button('next-photo','Следующее фото',icon('arrow'),'iconb')+'</div>':''));return;}
 if(a==='set-photo')return changePicture(Number(b.dataset.index||0));
 if(a==='prev-photo'||a==='next-photo')return changePicture(picture+(a==='next-photo'?1:-1));
 if(a==='share'){
  const p=productBy(id);if(!p)return;
  if(navigator.share){navigator.share({title:p.name,text:p.sku,url:location.href}).catch(e=>{if(e?.name!=='AbortError')void copyText(location.href)});}
  else void copyText(location.href);return;
 }
 if(a==='product-minus'||a==='product-plus'){
  const p=productBy(id);if(!p)return;
  const max=Math.max(1,p.stock-state.cart.filter(l=>l.id===p.id).reduce((sum,l)=>sum+l.quantity,0));
  const next=quantity+(a==='product-plus'?1:-1);
  quantity=Math.max(1,Math.min(max,next));return render();
 }
 if(a==='add'){
  const result=addToCart(state,id,quantity,variant);if(!result.ok)return notify(result.error);
  notify('В корзине: '+count(cart().quantity));quantity=1;return render();
 }
 if(a==='cart-minus'||a==='cart-plus'||a==='remove'){
  const ln=cart().items.find(l=>l.id===x&&l.variantIndex===vi);if(!ln)return;
  const result=a==='remove'?removeFromCart(state,x,vi):setCartQuantity(state,x,ln.quantity+(a==='cart-plus'?1:-1),vi);
  if(!result.ok)return notify(result.error);return render();
 }
 if(a==='copy-cart'){
  const s=cart();
  return void copyText('MAISON TIME · учебная заявка\n'+s.items.map(l=>l.name+' ('+l.sku+') × '+l.quantity+' шт.').join('\n')+'\nСкидка '+s.discount+'% · Итого '+money(s.total));
 }
 if(a==='repeat'){
  const r=repeatOrder(state,x);if(!r.ok)return notify(r.error);notify('Заявка добавлена в корзину');return navigate('#cart');
 }
 if(a==='compare'){
  const p=productBy(id);if(!p)return;
  if(compared.includes(id))compared=compared.filter(x=>x!==id);
  else if(compared.length>=3)return notify('Для сравнения можно выбрать не больше трёх моделей.');
  else compared.push(id);
  notify('Выбрано для сравнения: '+compared.length);return render();
 }
 if(a==='compare-view')return compare();
 if(a==='reset')return openDialog('Сбросить данные?','<p>Корзина, заявки, фотографии и изменения владельца удалятся только из этого браузера.</p><div class="flex" style="margin-top:1rem">'+button('reset-yes','Сбросить данные','Сбросить данные','button')+button('close','Отмена','Отмена','button outline')+'</div>');
 if(a==='reset-yes'){
  const restored=createState();
  if(!saveState(restored))return notify('Не удалось сохранить данные.');
  state=restored;compared=[];lastOrder='';dlg.close();render();notify('Исходные данные восстановлены');
 }
}
document.addEventListener('click',e=>{
 const skip=e.target.closest('.skip');if(skip){e.preventDefault();main.focus();return;}
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;e.preventDefault();action(b);
});
document.addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;refreshResults();}});
document.addEventListener('change',e=>{
 if(e.target.id==='sort'){sort=e.target.value;refreshResults();}
 if(e.target.id==='variant'){variant=Number(e.target.value)||0;picture=0;quantity=1;render();}
});
document.addEventListener('submit',e=>{
 const form=e.target;if(!['filters','checkout-form','profile-form'].includes(form.id))return;
 e.preventDefault();const values=Object.fromEntries(new FormData(form));
 if(form.id==='filters'){
  filters=values;dlg.close();render();
 }else if(form.id==='profile-form'){
  state.profile=values;if(!saveState(state))return notify('Не удалось сохранить данные.');
  return notify('Данные сохранены в этом браузере');
 }else{
  const result=placeOrder(state,values);
  if(!result.ok){$('[data-error]',form).textContent=result.error;return;}
  lastOrder=result.order.id;navigate('#orders');
 }
});
let startSwipe;
main.addEventListener('touchstart',e=>{startSwipe=e.target.closest('.details-media')?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
main.addEventListener('touchend',e=>{if(startSwipe&&e.changedTouches.length){const dx=e.changedTouches[0].clientX-startSwipe.x,dy=e.changedTouches[0].clientY-startSwipe.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)changePicture(picture+(dx<0?1:-1));}startSwipe=null;},{passive:true});
window.addEventListener('hashchange',()=>route());
window.addEventListener('load',setTelegramBack);
window.addEventListener('storage',e=>{if(e.key==='maison-time-demo:v1'){state=loadState();render();}});
route();
