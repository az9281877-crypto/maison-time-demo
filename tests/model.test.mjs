import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,addToCart,setCartQuantity,removeFromCart,getCartSummary,placeOrder,repeatOrder,loadState,saveState,toggleFavorite,markRecent} from '../model.js';

test('32 unique catalog models and recognizable categories',()=>{
 const s=createState();
 assert.equal(s.products.length,32);
 assert.equal(new Set(s.products.map(p=>p.sku)).size,32);
 assert.equal(s.products.filter(p=>p.collection==='Épure').length,8);
 assert.deepEqual(s.products[31].images,['assets/32.webp','assets/32-detail.webp']);
 assert.equal(s.orders.length,8);
});
test('tier aggregation and rounding use total quantity across SKUs',()=>{
 const s=createState();
 assert.equal(getCartSummary(s).total,0);
 addToCart(s,'01',2); addToCart(s,'02',3);
 const a=getCartSummary(s);
 assert.equal(a.quantity,5); assert.equal(a.discount,10);
 assert.equal(a.savings,Math.round(a.subtotal*.10)); assert.equal(a.total,a.subtotal-a.savings);
 assert.equal(a.missingToNextTier,5);
 addToCart(s,'01',5);
 assert.equal(getCartSummary(s).discount,15);
 addToCart(s,'03',10);
 assert.equal(getCartSummary(s).discount,20);
 removeFromCart(s,'03');
 removeFromCart(s,'02');
 assert.equal(getCartSummary(s).discount,10);
});
test('variants share stock and checkout checks current stock again',()=>{
 const s=createState();
 s.products[0].stock=3;
 assert.equal(addToCart(s,'01',2,0).ok,true);
 assert.equal(addToCart(s,'01',2,1).ok,false);
 assert.equal(addToCart(s,'01',1,1).ok,true);
 assert.equal(setCartQuantity(s,'01',-1,1).ok,false);
 s.products[0].stock=2;
 assert.equal(placeOrder(s,{name:'Тест',phone:'+70000000000',city:'Москва',method:'Доставка'}).ok,false);
 assert.equal(s.cart.length,2);
});
test('placing reserves stock, stores snapshots and resets cart',()=>{
 const s=createState(), original=s.products[0].stock;
 addToCart(s,'01',2,1);
 const result=placeOrder(s,{name:' Тест ',phone:'+70000000000',city:'Москва',method:'Доставка',comment:' Демо '});
 assert.equal(result.ok,true); assert.equal(result.order.name,'Тест');
 assert.equal(result.order.items[0].variantIndex,1); assert.equal(s.products[0].stock,original-2);
 assert.equal(s.cart.length,0); assert.equal(s.orders[0].status,'new');
 assert.equal(repeatOrder(s,result.order.id).ok,true); assert.equal(s.cart[0].quantity,2);
 s.products[0].stock=3;
 assert.equal(repeatOrder(s,result.order.id).ok,false); assert.equal(s.cart[0].quantity,2);
});
test('storage persistence, corrupt storage fallback, favorites and recent',()=>{
 const values=new Map();
 globalThis.localStorage={setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)};
 const s=createState();
 toggleFavorite(s,'01'); markRecent(s,'02'); addToCart(s,'03',1);
 assert.equal(loadState().favorites[0],'01');
 assert.equal(loadState().recent[0],'02');
 assert.equal(loadState().cart[0].id,'03');
 values.set('maison-time-demo:v1','broken');
 assert.equal(loadState().products.length,32);
 assert.equal(saveState(s),true);
 delete globalThis.localStorage;
});
