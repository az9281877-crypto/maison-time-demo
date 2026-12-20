let tab = 'dashboard';
let editing = null;
const tabs = [
  ['dashboard','Обзор'], ['products','Товары'], ['collections','Коллекции'],
  ['discounts','Скидки'], ['orders','Заказы'],
];
const fallbackStatuses = {new:'Новый',confirmed:'Подтверждён',packing:'Собирается',
  shipped:'Отправлен',completed:'Завершён',cancelled:'Отменён'};
const statusKeys = Object.keys(fallbackStatuses);
const regionDate = new Intl.DateTimeFormat('ru-RU', {day:'2-digit', month:'long', year:'numeric',
  hour:'2-digit', minute:'2-digit'});
const number = new Intl.NumberFormat('ru-RU');
const getRows = (v) => Array.isArray(v) ? v : [];
const valueOf = (v, max=200) => String(v ?? '').trim().slice(0,max);
const fallbackEsc = (v) => String(v ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fallbackMoney = (v) => number.format(Number(v) || 0) + ' ₽';
const statusLabel = (labels, key) => {
  const value = labels?.[key];
  return typeof value === 'string' ? value : value?.label ?? fallbackStatuses[key] ?? 'Не указан';
};
const dateDisplay = (value) => {
  const date = value == null ? null : new Date(value);
  return date && !Number.isNaN(date.getTime()) ? regionDate.format(date) : 'Дата не указана';
};
function attr(url) {
  const v = valueOf(url,500_000);
  return /^(?:data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+|https?:\/\/[^\s]+|(?:\.\/)?[a-z0-9_\-./]+(?:\?[a-z0-9_\-=&%.]+)?|[a-z0-9_\-./]+\.svg)$/i.test(v) && !v.startsWith('//') ? v : '';
}
function picture(images, esc) {
  const url = attr(getRows(images)[0]);
  return url ? '<img loading="lazy" decoding="async" src="'+esc(url)+'" alt="">'
    : '<span aria-hidden="true">МТ</span>';
}
function options(values, key, esc) {
  return values.map(([v,label])=>'<option value="'+esc(v)+'"'+(String(key ?? '')===String(v)?' selected':'')+'>'+esc(label)+'</option>').join('');
}
function metrics({state, esc, money, ordersStatuses}) {
  const products = getRows(state.products), orders = getRows(state.orders);
  const completed = orders.filter(o=>o.status==='completed');
  const held = orders.filter(o=>!['completed','cancelled'].includes(o.status));
  const revenue = completed.reduce((out,o)=>out+(Number(o.total)||0),0);
  const stockWarning = products.filter(p=>!p.hidden && Number(p.stock)<=2);
  const cards = [['Заказы',number.format(orders.length),'Все статусы'],['В работе',number.format(held.length),'Без завершённых и отменённых'],
    ['Продажи',money(revenue),'Сумма завершённых заказов'],['Остатки до 2 шт.',number.format(stockWarning.length),'Видимые товары']];
  const chart = statusKeys.map(key=>[key,orders.filter(o=>o.status===key).length]);
  const chartMax = Math.max(1,...chart.map(([,count])=>count));
  return '<div class="own-stats">'+cards.map(([label,count,help])=>
    '<article class="own-stat"><span>'+esc(label)+'</span><strong>'+esc(count)+'</strong><small>'+esc(help)+'</small></article>').join('')+
    '</div><div class="own-colsplit"><section class="own-block"><h3>Заказы по статусам</h3>'+(orders.length ?
      '<ul class="own-chart">'+chart.map(([key,count])=>'<li><span>'+esc(statusLabel(ordersStatuses,key))+
        '</span><progress max="'+chartMax+'" value="'+count+'" aria-label="'+esc(statusLabel(ordersStatuses,key))+'"></progress><b>'+count+'</b></li>').join('')+'</ul>'
      :'<p class="own-empty">Пока заказов нет. Диаграмма появится после оформления.</p>')+
    '</section><section class="own-block"><h3>Низкий остаток</h3>'+(stockWarning.length?
      '<ul class="own-stockwarn">'+stockWarning.slice(0,8).map(p=>'<li><span>'+esc(p.name)+'</span><b>'+esc(p.stock ?? 0)+' шт.</b></li>').join('')+
        '</ul>'+(stockWarning.length>8?'<p class="own-help">Остальные позиции смотрите в разделе товаров.</p>':'')
      :'<p class="own-empty">Нет видимых товаров с остатком 0–2 шт.</p>')+'</section></div>';
}
const field = (name,label,value,esc,attributes='') => '<label><span>'+esc(label)+'</span><input name="'+
  name+'" value="'+esc(value ?? '')+'" '+attributes+'></label>';
function editor({state,esc}, current) {
  const p = current || {};
  const kinds = [['men','Мужские'],['women','Женские']];
  const styles = [['classic','Классика'],['sport','Спорт']];
  const collections = [...new Set([p.collection,...getRows(state.collections)].filter(Boolean))].map(x=>[x,x]);
  const variants = getRows(p.variants).map(v=>[valueOf(v?.color),valueOf(v?.diameter)].filter(Boolean).join(' · ')).filter(Boolean);
  return '<form data-own-form="product" class="own-block own-editor" aria-label="'+(current?'Редактирование товара':'Новый товар')+
    '"><div class="own-blockhead"><h3>'+(current?'Редактирование товара':'Новый товар')+
    '</h3><button data-own-action="close-editor" type="button" class="own-secondary">Отмена</button></div><div class="own-fields">'+
    field('name','Название',p.name,esc,'required maxlength="100"')+
    field('sku','Артикул',p.sku,esc,'required maxlength="40"')+
    '<label><span>Коллекция</span><select name="collection" required>'+options([['','Выберите коллекцию'],...collections],p.collection,esc)+'</select></label>'+
    '<label><span>Категория</span><select name="gender">'+options(kinds,p.gender || 'men',esc)+'</select></label>'+
    field('price','Цена, ₽',p.price,esc,'type="number" inputmode="numeric" min="1" max="100000000" step="1" required')+
    field('stock','Остаток, шт.',p.stock ?? 0,esc,'type="number" inputmode="numeric" min="0" max="99999" step="1" required')+
    field('dial','Циферблат',p.dial,esc,'maxlength="65"')+
    field('material','Материал',p.material,esc,'maxlength="65"')+
    field('movement','Механизм',p.movement,esc,'maxlength="65"')+
    field('diameter','Диаметр, мм',p.diameter,esc,'type="number" min="10" max="100" step="0.5" inputmode="decimal"')+
    field('strap','Ремешок',p.strap,esc,'maxlength="65"')+
    '<label><span>Стиль</span><select name="style">'+options(styles,p.style || 'classic',esc)+'</select></label>'+
    '<label class="own-full"><span>Варианты</span><textarea rows="3" maxlength="500" name="variants" placeholder="Например: Серебристый · 40">'+
      esc(variants.join('\n'))+'</textarea><small>Один цвет на строку. Диаметр через точку «·» необязателен.</small></label>'+
    '<div class="own-photo own-full"><div class="own-thumb">'+picture(p.images,esc)+'</div><label><span>'+
      (current && getRows(p.images).length?'Заменить основное фото':'Добавить основное фото')+
      '</span><input name="photo" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, WebP до 12 МБ. Сжимаем перед сохранением. Оставьте поле пустым, чтобы не менять фото.</small></label></div>'+
    '<div class="own-checks own-full"><label><input name="hidden" type="checkbox"'+(p.hidden?' checked':'')+'> Скрыть с витрины</label>'+
    '<label><input name="new" type="checkbox"'+(p.new?' checked':'')+'> Пометить как новинку</label></div></div>'+
    '<button type="submit" class="own-primary">Сохранить товар</button><p class="own-error" role="alert" hidden></p></form>';
}
function productsView(ctx) {
  const {state,esc,money} = ctx;
  const rows = getRows(state.products);
  const current = editing !== 'new' ? rows.find(p=>String(p.id)===editing) : null;
  return (editing!==null && (editing==='new' || current)? editor(ctx,current):'')+
    '<section class="own-block"><div class="own-blockhead"><h3>Каталог <span>'+rows.length+'</span></h3>'+
    '<button type="button" data-own-action="new-product" class="own-primary">Добавить товар</button></div>'+
    (rows.length?'<ul class="own-products">'+rows.map(p=>'<li class="own-product"><div class="own-thumb">'+picture(p.images,esc)+
    '</div><div class="own-iteminfo"><b>'+esc(p.name ?? 'Без названия')+'</b><small>'+esc([p.sku,p.collection].filter(Boolean).join(' · '))+
    '</small><span class="own-tag'+(p.hidden?' own-tag-muted':'')+'">'+(p.hidden?'Скрыт':'На витрине')+'</span></div><div class="own-itemvalue"><b>'+
    esc(money(p.price))+'</b><small>'+esc(p.stock ?? 0)+' шт.</small></div><div class="own-itemactions"><button class="own-secondary" data-own-action="edit-product" data-id="'+esc(p.id)+
    '" type="button" aria-label="'+esc('Изменить: '+p.name)+'">Изменить</button><button class="own-secondary" data-own-action="toggle-product" data-id="'+esc(p.id)+
    '" type="button" aria-label="'+esc((p.hidden?'Показать: ':'Скрыть: ')+p.name)+'">'+(p.hidden?'Показать':'Скрыть')+
    '</button></div></li>').join('')+
    '</ul>':'<p class="own-empty">Каталог пуст.</p>')+'</section>';
}
function collectionsView({state,esc}) {
  const collections = getRows(state.collections), rows = getRows(state.products);
  return '<section class="own-block"><h3>Коллекции</h3>'+(collections.length?
    '<ul class="own-stockwarn">'+collections.map(c=>'<li><span>'+esc(c)+'</span><b>'+rows.filter(p=>p.collection===c).length+
    ' шт.</b></li>').join('')+'</ul>':'<p class="own-empty">Коллекций пока нет.</p>')+
    '<form data-own-form="collection" class="own-addline">'+field('name','Название новой коллекции','',esc,'required maxlength="70"')+
    '<button class="own-primary" type="submit">Добавить коллекцию</button><p class="own-error" role="alert" hidden></p></form></section>';
}
function discountsView({state,esc}) {
  const tiers = getRows(state.tiers).map(t=>({minimum:Number(t.minimum),discount:Number(t.discount)}));
  const baseline = {minimum:1,discount:0};
  const others = tiers.filter(t=>t.minimum>1);
  return '<section class="own-block"><h3>Скидки по количеству</h3><p class="own-help">Пороги в штуках. Для одного изделия скидки нет.</p>'+
    '<ul class="own-tierlist">'+[baseline,...others].map(t=>t.minimum===1?'<li class="own-tier-default">От 1 шт. <b>0%</b></li>':
      '<li><form data-own-form="tier" data-original="'+esc(t.minimum)+'" class="own-tier">'+
      field('minimum','От, шт.',t.minimum,esc,'type="number" inputmode="numeric" min="2" max="999" step="1" required')+
      field('discount','Скидка, %',t.discount,esc,'type="number" inputmode="numeric" min="0" max="90" step="1" required')+
      '<button class="own-secondary" type="submit">Сохранить</button><button class="own-danger" type="button" data-own-action="remove-tier" data-id="'+esc(t.minimum)+
      '">Удалить</button><p class="own-error" role="alert" hidden></p></form></li>').join('')+'</ul>'+
    '<form data-own-form="tier" class="own-tier own-newtier">'+field('minimum','Новый порог, шт.','',esc,'type="number" inputmode="numeric" min="2" max="999" step="1" required')+
    field('discount','Скидка, %','',esc,'type="number" inputmode="numeric" min="0" max="90" step="1" required')+
    '<button class="own-primary" type="submit">Добавить порог</button><p class="own-error" role="alert" hidden></p></form></section>';
}
function ordersView({state,esc,money,ordersStatuses}) {
  const orders = [...getRows(state.orders)].sort((a,b)=>(new Date(b.date).getTime()||0)-(new Date(a.date).getTime()||0));
  return '<section class="own-block"><h3>Заказы <span>'+orders.length+'</span></h3>'+(orders.length ?
    '<div class="own-orders">'+orders.map(o=>{
      const items = getRows(o.items);
      return '<article class="own-order"><div class="own-orderhead"><div><h4>Заказ '+esc(o.id)+'</h4><small>'+esc(dateDisplay(o.date))+
       '</small></div><div class="own-itemvalue"><strong>'+esc(money(o.total))+'</strong>'+(Number(o.savings)>0?'<small>Экономия '+esc(money(o.savings))+'</small>':'')+
       '</div></div><dl class="own-order-meta">'+[['Покупатель',o.name],['Телефон',o.phone],['Город',o.city],['Получение',o.method],['Комментарий',o.comment]]
          .filter(([,v])=>v).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+
        '</dl><ul class="own-orderlines">'+items.map(item=>'<li><span>'+esc(item.name ?? item.sku ?? item.id)+'</span><b>'+esc(item.quantity ?? 0)+
        ' × '+esc(money(item.price))+'</b></li>').join('')+'</ul><form data-own-form="order" data-id="'+esc(o.id)+'" class="own-addline">'+
        '<label><span>Статус заказа</span><select name="status" required>'+options(statusKeys.map(k=>[k,statusLabel(ordersStatuses,k)]),o.status,esc)+
        '</select></label><button class="own-secondary" type="submit">Сохранить статус</button><p class="own-error" role="alert" hidden></p></form></article>';
    }).join('')+'</div>':'<p class="own-empty">Заказов пока нет. Они появятся после оформления покупателем.</p>')+'</section>';
}
export function ownerView({state,esc=fallbackEsc,money=fallbackMoney,ordersStatuses={}}) {
  const ctx = {state,esc,money,ordersStatuses};
  const view = {dashboard:metrics,products:productsView,collections:collectionsView,discounts:discountsView,orders:ordersView}[tab];
  return '<section class="owner-ui" aria-labelledby="own-title"><header class="own-title"><p>MAISON TIME</p><h1 id="own-title">Кабинет владельца</h1>'+
    '<div class="own-local">Демонстрационные данные · изменения сохраняются только в этом браузере</div></header>'+
    '<nav aria-label="Разделы кабинета" class="own-tabs">'+tabs.map(([key,label])=>
      '<button type="button" data-own-action="tab" data-id="'+key+'"'+(key===tab?' aria-current="page"':'')+'>'+label+'</button>').join('')+
    '</nav><div class="own-content">'+view(ctx)+'</div></section>';
}

const bound = new WeakSet();
function intval(data, key, min, max) {
  const raw = valueOf(data.get(key)), value = Number(raw);
  if (!raw || !Number.isInteger(value) || value<min || value>max) return null;
  return value;
}
function issue(form, message) {
  const area = form.querySelector('.own-error');
  if (area) { area.textContent = message || ''; area.hidden = !message; }
}
function parseVariants(text) {
  return valueOf(text,500).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,12).map(row=>{
    const [color,size] = row.split('·').map(x=>x.trim());
    const diameter = size ? Number(size.replace(',','.')) : null;
    if (!color || color.length>70 || (size && (!Number.isFinite(diameter)||diameter<10||diameter>100))) {
      throw new Error('В вариантах укажите цвет и, при желании, диаметр от 10 до 100 мм.');
    }
    return {color,...(diameter === null ? {} : {diameter})};
  });
}
async function loadPhoto(file) {
  if (!file?.size) return '';
  if (!/^image\/(?:jpeg|png|webp)$/i.test(file.type) || file.size>12*1024*1024) {
    throw new Error('Выберите фото JPG, PNG или WebP размером до 12 МБ.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve,reject)=>{
      const candidate = new Image();
      candidate.onload = ()=>resolve(candidate);
      candidate.onerror = ()=>reject(new Error('Не удалось открыть выбранное фото.'));
      candidate.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('У изображения нет допустимого размера.');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d',{alpha:false});
    if (!ctx) throw new Error('Браузер не смог обработать фото.');
    for (const [max,q] of [[900,.79],[760,.70],[580,.64],[420,.58]]) {
      const ratio = Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width = Math.max(1,Math.round(img.naturalWidth*ratio));
      canvas.height = Math.max(1,Math.round(img.naturalHeight*ratio));
      ctx.fillStyle = '#f8f6f0';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const encoded = canvas.toDataURL('image/jpeg',q);
      if (encoded.startsWith('data:image/jpeg;base64,') && encoded.length<=260000) return encoded;
    }
    throw new Error('Не удалось уменьшить фото. Попробуйте изображение поменьше.');
  } finally { URL.revokeObjectURL(url); }
}
export function ownerBind({root,state,save,render,notify}) {
  const ui = root?.querySelector('.owner-ui');
  if (!ui || bound.has(ui)) return;
  bound.add(ui);
  const flash = (message) => { if (typeof notify === 'function') notify(message); };
  const rerender = (selector) => {
    render();
    if (selector) root?.querySelector(selector)?.focus();
  };
  function commit(changes, message, focus) {
    const prev = Object.fromEntries(Object.keys(changes).map(key=>[key,state[key]]));
    Object.assign(state,changes);
    try { save(); }
    catch {
      Object.assign(state,prev);
      throw new Error('Не удалось сохранить изменения. Проверьте свободное место в хранилище браузера.');
    }
    rerender(focus);
    flash(message);
  }
  ui.addEventListener('click', event=>{
    const button = event.target.closest('button[data-own-action]');
    if (!button || !ui.contains(button)) return;
    const {ownAction:action,id} = button.dataset;
    const editorIsBusy = ui.querySelector('form[data-own-form="product"][aria-busy="true"]');
    if (editorIsBusy) return;
    try {
      if (action === 'tab' && tabs.some(([key])=>key===id)) {
        if (tab===id) return;
        tab=id;
        editing=null;
        rerender('.own-tabs [aria-current="page"]');
      } else if (action==='new-product' || action==='edit-product') {
        editing=action==='new-product'?'new':id;
        rerender('.own-editor input[name="name"]');
      } else if (action==='close-editor') {
        editing=null;
        rerender('[data-own-action="new-product"]');
      } else if (action==='toggle-product') {
        const products=getRows(state.products), current=products.find(p=>String(p.id)===id);
        if (!current) return;
        commit({products:products.map(p=>p===current?{...p,hidden:!p.hidden}:p)},
          current.hidden?'Товар показан на витрине.':'Товар скрыт с витрины.');
      } else if (action==='remove-tier') {
        const remove=Number(id);
        if (remove<=1) return;
        commit({tiers:getRows(state.tiers).filter(t=>Number(t.minimum)!==remove)},'Порог скидки удалён.');
      }
    } catch (error) { flash(error.message); }
  });
  ui.addEventListener('submit',async event=>{
    const form=event.target;
    if (!form.matches('form[data-own-form]')) return;
    event.preventDefault();
    if (form.getAttribute('aria-busy')==='true') return;
    issue(form,'');
    const data=new FormData(form);
    const submit=form.querySelector('button[type="submit"]');
    try {
      const kind=form.dataset.ownForm;
      if (kind==='collection') {
        const name = valueOf(data.get('name'),70);
        const collections=getRows(state.collections);
        if (!name) throw new Error('Введите название коллекции.');
        if (collections.some(n=>String(n).toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))) throw new Error('Коллекция с таким названием уже есть.');
        commit({collections:[...collections,name]},'Коллекция добавлена.','[data-own-form="collection"] input');
      } else if (kind==='tier') {
        const minimum=intval(data,'minimum',2,999), discount=intval(data,'discount',0,90);
        const original=Number(form.dataset.original);
        if (minimum===null||discount===null) throw new Error('Проверьте порог и размер скидки.');
        const tiers=getRows(state.tiers).filter(t=>Number(t.minimum)>1 && Number(t.minimum)!==original);
        if (tiers.some(t=>Number(t.minimum)===minimum)) throw new Error('Порог с таким количеством уже есть.');
        const next=[{minimum:1,discount:0},...tiers,{minimum,discount}].sort((a,b)=>a.minimum-b.minimum);
        if (next.some((t,i)=>i>0 && Number(t.discount)<Number(next[i-1].discount))) throw new Error('Следующий порог не должен уменьшать скидку.');
        commit({tiers:next},'Скидки обновлены.');
      } else if (kind==='order') {
        const id=form.dataset.id, status=valueOf(data.get('status'));
        if (!statusKeys.includes(status)) throw new Error('Выберите допустимый статус.');
        const orders=getRows(state.orders), current=orders.find(o=>String(o.id)===id);
        if (!current) throw new Error('Заказ не найден.');
        if (current.status===status) { flash('Статус не изменился.'); return; }
        const change={orders:orders.map(o=>o===current?{...o,status}:o)};
        if (!current.demo && (current.status==='cancelled')!==(status==='cancelled')) {
          const quantities=new Map();
          for (const item of getRows(current.items)) {
            const id=String(item.id); quantities.set(id,(quantities.get(id)||0)+Number(item.quantity||0));
          }
          if (current.status==='cancelled' && [...quantities].some(([id,n])=>
            !getRows(state.products).some(p=>String(p.id)===id && !p.hidden && Number(p.stock)>=n))) {
            throw new Error('Для возобновления заявки не хватает доступного остатка.');
          }
          change.products=getRows(state.products).map(p=>quantities.has(String(p.id))
            ? {...p,stock:Number(p.stock)+(status==='cancelled'?1:-1)*quantities.get(String(p.id))}:p);
        }
        commit(change,'Статус заказа сохранён.');
      } else if (kind==='product') {
        const name=valueOf(data.get('name'),100), sku=valueOf(data.get('sku'),40), collection=valueOf(data.get('collection'),70);
        const gender=valueOf(data.get('gender')), style=valueOf(data.get('style'));
        const price=intval(data,'price',1,100000000), stock=intval(data,'stock',0,99999);
        const diameterRaw=valueOf(data.get('diameter')), diameter=diameterRaw?Number(diameterRaw):null;
        const products=getRows(state.products), current=products.find(p=>String(p.id)===editing);
        if (!name||!sku||!getRows(state.collections).includes(collection)) throw new Error('Заполните название, артикул и коллекцию.');
        if (price===null||stock===null) throw new Error('Проверьте цену и остаток.');
        if (!['men','women'].includes(gender)||!['classic','sport'].includes(style)) throw new Error('Выберите категорию и стиль.');
        if (diameter!==null&&(!Number.isFinite(diameter)||diameter<10||diameter>100)) throw new Error('Диаметр должен быть от 10 до 100 мм.');
        if (products.some(p=>p!==current && String(p.sku ?? '').toLocaleLowerCase('ru')===sku.toLocaleLowerCase('ru'))) throw new Error('Товар с таким артикулом уже существует.');
        const variants=parseVariants(data.get('variants')).map(v=>{
          const original=getRows(current?.variants).find(item=>item.color===v.color&&Number(item.diameter)===Number(v.diameter));
          return original?.images?.length?{...v,images:[...original.images]}:v;
        });
        form.setAttribute('aria-busy','true');
        if (submit) { submit.disabled=true; submit.textContent='Сохранение…'; }
        const photo=await loadPhoto(data.get('photo'));
        if (!form.isConnected) return;
        const id=current?.id ?? ('mt-'+(globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)));
        const item={...current,id,name,sku,collection,gender,price,stock,style,
          dial:valueOf(data.get('dial'),65),material:valueOf(data.get('material'),65),movement:valueOf(data.get('movement'),65),
          diameter,strap:valueOf(data.get('strap'),65),hidden:data.has('hidden'),new:data.has('new'),variants,
          images:photo?[photo,...getRows(current?.images).slice(1)]:getRows(current?.images),
          popularity:Number(current?.popularity)||0};
        const previousEditing=editing;
        editing=null;
        try {
          commit({products:current?products.map(p=>p===current?item:p):[item,...products]},
            current?'Товар обновлён.':'Товар добавлен.','[data-own-action="new-product"]');
        } catch (error) { editing=previousEditing; throw error; }
      }
    } catch (error) { issue(form,error.message || 'Не удалось сохранить изменения.'); }
    finally {
      if (form.getAttribute('aria-busy')==='true') form.removeAttribute('aria-busy');
      if (submit?.disabled) { submit.disabled=false; submit.textContent='Сохранить товар'; }
    }
  });
}
