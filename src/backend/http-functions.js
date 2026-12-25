import wixData from 'wix-data';
import { ok, badRequest, serverError } from 'wix-http-functions';
const origin = 'https://plantdoctor-catalog.plantdoctor-2296.chatgpt.site';
const headers = {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'};
const LIMIT = 100;
function imageUrl(value) {
  if (typeof value !== 'string') return '';
  const id = /^wix:image:\/\/v1\/([^/]+)/.exec(value);
  if (id && /^[\w~.-]+$/.test(id[1])) return 'https://static.wixstatic.com/media/' + id[1];
  return /^https:\/\/static\.wixstatic\.com\/media\//.test(value) ? value : '';
}
function publicItem(p) {
  return {id:p._id,n:String(p.name||'').trim(),s:String(p.sku||''),
    u:typeof p.productPageUrl==='string' && p.productPageUrl.startsWith('/product-page/') ? p.productPageUrl : '',
    img:imageUrl(p.mainMedia),desc:String(p.description||'').slice(0,12000),
    p:Number.isFinite(p.discountedPrice)?p.discountedPrice:(Number.isFinite(p.price)?p.price:null),
    r:Number.isFinite(p.price)?p.price:null,stock:p.inStock===true,
    categories:Array.isArray(p.collections)?p.collections.map(c=>({id:c._id,slug:c.slug,name:c.name})).filter(c=>c.id&&c.slug):[]};
}
export async function get_catalogFeed(request) {
  try {
    const raw = request.query.offset || '0';
    if (!/^\d+$/.test(raw)) return badRequest({headers,body:{error:'invalid offset'}});
    const offset=Number(raw);
    if (!Number.isSafeInteger(offset)||offset>10000||offset%LIMIT!==0) return badRequest({headers,body:{error:'invalid offset'}});
    // Public store items only; no elevated permissions or merchant data.
    const result=await wixData.query('Stores/Products').ascending('_id').include('collections').skip(offset).limit(LIMIT).find();
    if(result.items.length && result.items.every(p=>!Array.isArray(p.collections))) return serverError({headers,body:{error:'category data unavailable'}});
    const items=result.items.map(publicItem);
    return ok({headers,body:{version:1,items,offset,total:result.totalCount,hasNext:result.hasNext()}});
  } catch(e) {console.error('PlantDoctor catalog feed failed', String(e&&e.message||e));return serverError({headers,body:{error:'catalog temporarily unavailable'}});}
}
