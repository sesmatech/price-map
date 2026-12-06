(function(root){
'use strict';
const SPEC=Array.from({length:10},(_,i)=>'SPEC_'+(i+1));
const common=['PRICE_EGP','PRICE_URL','PRICE_DATE','PRICE_STATUS','IMAGE_URL','SPEC_URL','ORIGIN_URL','SECOND_PRICE_URL','NOTE_AR','NOTE_EN',...SPEC];
const PRICE_SOURCE='PRICE_SOURCE', INTERNAL='INTERNAL_PRICE_LIST';
const templates={
 Products:['SKU','GROUP_ID','CATEGORY_ID','MODEL','PRODUCT_NAME',...common,PRICE_SOURCE],
 Competitors:['SKU','OUR_MODEL','CATEGORY_ID','BRAND_ID','BRAND','SLOT','ACTION','MODEL','PRODUCT_NAME',...common],
 Brands:['BRAND_ID','NAME_AR','NAME_EN'],
 _Snapshot:['KEY','BASELINE_JSON']
};
const props={PRICE_EGP:'price',PRICE_URL:'site',PRICE_DATE:'date',PRICE_STATUS:'priceStatus',IMAGE_URL:'img',SPEC_URL:'specSite',ORIGIN_URL:'originSite',SECOND_PRICE_URL:'extraSite'};
const trim=v=>v==null?'':String(v).trim(), own=(o,k)=>Object.hasOwn(o,k), clone=o=>JSON.parse(JSON.stringify(o));
const stable=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}'):JSON.stringify(x);
const same=(a,b)=>trim(a)===trim(b);
const codeOk=x=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(x)&&!['constructor','prototype'].includes(x.toLowerCase());
const brandOk=x=>codeOk(x)&&!x.endsWith('__2');
const slotKey=(id,n)=>n===2?id+'__2':id;
const modelKey=s=>trim(s).normalize('NFKC').toLowerCase().replace(/[\s-]+/g,'');
const fieldsBy={Products:['GROUP_ID','CATEGORY_ID','MODEL','PRODUCT_NAME',...common,PRICE_SOURCE], Competitors:['MODEL','PRODUCT_NAME',...common], Brands:['NAME_AR','NAME_EN']};
const allowedPricing=['VERIFIED','UNVERIFIED','OUT_OF_STOCK'];
const key=(type,sku,b='',slot='')=>type==='Products'?'P:'+sku:type==='Brands'?'B:'+sku:'C:'+sku+':'+b+':'+slot;
function catalog(base,s){
 const m=new Map(base.map(r=>[r[2],r]));
 for(const it of s.items||[])if(!m.has(it.code))m.set(it.code,[it.group,it.category,it.code,it.model,it.name]);
 for(const [sku,it] of Object.entries(s.catalog||{}))if(m.has(sku))m.set(sku,[it.group,it.category,sku,it.model,it.name]);
 return [...m.values()];
}
function data(x={},isComp=false){
 const out={};
 for(const [col,prop] of Object.entries(props)){
  let a=x[prop]??'';
  if(col==='IMAGE_URL'&&!/^https?:\/\//i.test(trim(a)))a='';
  if(col==='PRICE_EGP'&&a===0)a='';
  if(col==='PRICE_STATUS')a=trim(a).toUpperCase();
  out[col]=a;
 }
 out.NOTE_AR=x.note?.[0]??'';out.NOTE_EN=x.note?.[1]??'';
 SPEC.forEach((k,i)=>out[k]=x.sp?.[i]??'');
 if(isComp){out.MODEL=x.model??'';out.PRODUCT_NAME=x.name??'';}
 return out;
}
const prod=(r,x)=>({...data(x),PRICE_SOURCE:x?.priceSource??'',GROUP_ID:r?.[0]??'',CATEGORY_ID:r?.[1]??'',MODEL:r?.[3]??'',PRODUCT_NAME:r?.[4]??''});
function brand(o){
 if(!o)return {};
 const p=String(o.n||'').split('|');
 return {NAME_AR:p[0]||p[1]||'',NAME_EN:p[1]||p[0]||''};
}
function workbookTabs(base,s,sp,groups,cats){
 const tabs={};
 for(const [name,h] of Object.entries(templates))tabs[name]=[h];
 const definitions=[['CATEGORY_ID','الفئة / Category','FIELD_ID','المواصفة / Specification']];
 Object.entries(sp).forEach(([cat,cols])=>cols.forEach((label,i)=>definitions.push([cat,cats[cat].join(' / '),SPEC[i],label.replace('|',' / ')])));
 const guide=[['Price Map | ملف المبيعات الموحّد','التعليمات'],
 ['١ | فريق المبيعات','افتح Competitors. كل صف = صنف من عندنا × ماركة × موديل ١ أو ٢. اكتب الموديل والبيانات في الصف الفاضي، أو عدّل الصف الموجود.'],
 ['٢ | الحذف','اكتب DELETE في ACTION. حذف صف Excel أو تركه فارغًا لا يمسح بيانات الموقع. لمسح خانة اختيارية بعينها اكتب [CLEAR].'],
 ['٣ | استبدال الموديل','لو هتغيّر موديل موجود لموديل آخر، اكتب REPLACE في ACTION وعدّل حقول الموديل الجديد. الحقول القديمة غير المعدلة لن تُنقل تلقائيًا.'],
 ['٤ | أعمدة التعريف','لا تغيّر SKU أو BRAND_ID أو SLOT في صف موجود. OUR_MODEL وBRAND في Competitors للقراءة فقط.'],
 ['٥ | السعر','PRICE_EGP بالجنيه. PRICE_DATE بصيغة YYYY-MM-DD. للمنافسين: السعر الموثّق يحتاج رابطًا وتاريخًا. لأصنافنا في Products: استخدم رابط السعر أو اختر INTERNAL_PRICE_LIST في PRICE_SOURCE. الحالتان تحتاجان رقم السعر وتاريخه وحالة VERIFIED للمقارنة.'],
 ['٦ | المواصفات','استخدم تبويب Spec Guide لمعرفة معنى SPEC_1 إلى SPEC_10 حسب الفئة. اترك الخانة فارغة إن لم تعرفها.'],
 ['٧ | تعديل أصنافنا','تبويب Products يدعم التعديل والإضافة. للصنف الجديد: SKU فريد، GROUP_ID وCATEGORY_ID من Codes، MODEL والاسم. لن يتم حذف أصنافنا من الملف.'],
 ['٨ | الماركات','تبويب Brands يسمح بتعديل الاسم أو إضافة ماركة بـ BRAND_ID جديد (مثل cHitachi). بعدها أضف الصف المطلوب في Competitors، أو نزّل قالبًا حديثًا بعد الاستيراد.'],
 ['٩ | دورة التحديث','الأدمن ينزّل أحدث Excel من الموقع، يشارك الملف مع الفريق، ثم يرفع نسخة موحّدة ويؤكد المعاينة. لا تعدّل تبويب _Snapshot أو أسماء الأعمدة.'],
 ['١٠ | الصور','ضع رابط صورة HTTPS في IMAGE_URL. الصور المرفوعة سابقًا داخل الموقع تظل كما هي ما لم تضف رابطًا أو تكتب [CLEAR]؛ لن تظهر كروابط في الملف.'],
 ['١١ | المصادر','السعر من صفحة المنتج أو من قائمة الأسعار المعتمدة لأصنافنا. لتوثيق سعر من القائمة وإزالة رابط سابق، اكتب INTERNAL_PRICE_LIST في PRICE_SOURCE و[CLEAR] في PRICE_URL مع إبقاء VERIFIED وتاريخ السعر. اكتب URL في PRICE_SOURCE عند الرجوع لمصدر ويب.'],
 ['١٢ | الملفات الأقدم','ملفات Excel السابقة تظل صالحة. لو كنت تعدل ملفًا قديمًا بالفعل، أضف PRICE_SOURCE كآخر عمود في Products فقط، أو ابدأ من ملف Excel الحالي من الموقع.']];
 const codes=[['TYPE','ID','English','العربية'],...Object.entries(groups).map(([k,z])=>['GROUP',k,z[0]+' '+z[2],z[1]+' '+z[3]]),...Object.entries(cats).map(([k,z])=>['CATEGORY',k,z[1],z[0]])];
 tabs._Snapshot.push(['PRICE_MAP_EXCEL','2']);
 function row(type,k,x,fixed){
   tabs[type].push(templates[type].map(h=>fixed[h]??x[h]??''));
   if(Object.values(x).some(a=>trim(a)))tabs._Snapshot.push([k,JSON.stringify(x)]);
 }
 for(const b of s.comps||[])row('Brands',key('Brands',b.id),brand(b),{BRAND_ID:b.id});
 for(const r of catalog(base,s)){
  const sku=r[2],d=s.d?.[sku];row('Products',key('Products',sku),prod(r,d),{SKU:sku});
  for(const b of s.comps||[])for(const n of [1,2]){
   const x=data(d?.c?.[slotKey(b.id,n)],true);
   row('Competitors',key('Competitors',sku,b.id,n),x,{SKU:sku,OUR_MODEL:r[3],CATEGORY_ID:r[1],BRAND_ID:b.id,BRAND:brand(b).NAME_EN,SLOT:n,ACTION:''});
  }
 }
 return {Instructions:guide,Competitors:tabs.Competitors,Products:tabs.Products,Brands:tabs.Brands,'Spec Guide':definitions,Codes:codes,_Snapshot:tabs._Snapshot};
}
function parsedRows(matrix,type){
 const heads=templates[type], cols=matrix?.[0]||[];
 if(cols[0]!==heads[0]||new Set(cols.filter(Boolean)).size!==cols.filter(Boolean).length||heads.some(h=>h!==PRICE_SOURCE&&!cols.includes(h)))throw Error(type+': Missing or duplicate headers / عناوين الأعمدة غير مطابقة للقالب');
 return matrix.slice(1).map((values,i)=>({line:i+2, ...Object.fromEntries(heads.map(h=>[h,values[cols.indexOf(h)]]))})).filter(r=>heads.some(h=>trim(r[h])));
}
const errs={
 key:'Invalid SKU, brand ID or slot / كود الصنف أو الماركة أو رقم الموديل غير صحيح',
 dup:'Duplicate key / المفتاح مكرر في الملف',
 stale:'Changed since export. Download the latest workbook / البيانات تغيّرت بعد التصدير، نزّل ملفًا أحدث',
 cat:'Unknown category/group or changing an existing category / المجموعة أو الفئة غير صالحة أو تغيّرت فئة صنف موجود',
 act:'Action must be blank, UPSERT, REPLACE or DELETE / اختر أمرًا صالحًا',
 model:'A model is required / اكتب كود الموديل',
 rep:'Changing a model code requires REPLACE / لتغيير كود موديل موجود اكتب REPLACE',
 cclear:'Cannot clear a required field / ممنوع مسح خانة أساسية',
 url:'Use a valid HTTP(S) URL / استخدم رابط HTTP أو HTTPS صالح',
 price:'Enter a positive EGP amount / أدخل سعرًا موجبًا بالجنيه',
 date:'Use a valid date YYYY-MM-DD / اكتب تاريخًا بصيغة YYYY-MM-DD',
 source:'Use URL or INTERNAL_PRICE_LIST / مصدر سعر صنفنا: URL أو INTERNAL_PRICE_LIST',
 verifiedProduct:'VERIFIED needs price, a valid date and a URL or INTERNAL_PRICE_LIST / سعر صنفنا الموثّق يحتاج السعر والتاريخ ورابطًا أو قائمة أسعار داخلية',
 status:'Use VERIFIED, UNVERIFIED or OUT_OF_STOCK / حالة السعر غير صحيحة',
 spec:'This specification column is not used for this category / خانة المواصفة ليست لهذه الفئة',
 req:'Name and valid identifiers are required / الاسم والأكواد الأساسية مطلوبة',
 duplicateModel:'Same model is entered in both slots for this brand / نفس الموديل موجود في الخانتين للماركة',
 verified:'VERIFIED needs price, price URL and a valid observation date / التحقق يتطلب سعرًا ورابطًا وتاريخًا',
 format:'Text is too long / النص أطول من الحد المسموح به'
};
function dateNorm(x,serial){
 if(typeof x==='number'&&serial){const d=serial(x);if(d)x=[d.y,d.m,d.d].map((n,i)=>String(n).padStart(i===0?4:2,'0')).join('-');}
 const v=trim(x);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error(errs.date);
 return v;
}
function clean(col,x,serial){
 const s=trim(x);
 if(s==='[CLEAR]')return null;
 if(s.length>(col.includes('URL')?2048:col.startsWith('NOTE')?1500:col.startsWith('SPEC')?320:250))throw Error(errs.format);
 if(col.endsWith('_URL')&&s){try{const u=new URL(s);if(!/^https?:$/.test(u.protocol)||!u.hostname||u.username||u.password)throw Error();return s;}catch{throw Error(errs.url);}}
 if(col==='PRICE_EGP'&&s){const a=s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,]/g,'').replace('٫','.');if(!/^\d+(\.\d{1,2})?$/.test(a)||!(+a>0&&+a<=1000000000))throw Error(errs.price);return +a;}
 if(col==='PRICE_DATE'&&s)return dateNorm(x,serial);
 if(col===PRICE_SOURCE&&s){
  const kind=s.toUpperCase();
  if(kind!==INTERNAL&&kind!=='URL')throw Error(errs.source);
  return kind;
 }
 if(col==='PRICE_STATUS'&&s){if(!allowedPricing.includes(s.toUpperCase()))throw Error(errs.status);return s.toUpperCase();}
 return s;
}
function plan(base,state,tabs,sp,groups,cats,serial){
 const dataCopy=clone(state);
 dataCopy.d ||= {}; dataCopy.comps ||= [];
 const mark=new Map(), seen=new Set(), operations=[],errors=[], touched=new Set();
 let baseline;
 try{
  baseline=parsedRows(tabs._Snapshot,'_Snapshot');
  if(baseline.shift()?.KEY!=='PRICE_MAP_EXCEL'||trim(tabs._Snapshot[1][1])!=='2')throw Error('Please use a Price Map V2 template / استخدم قالب Price Map الصحيح');
  for(const row of baseline){
   const k=trim(row.KEY),obj=JSON.parse(row.BASELINE_JSON);
   if(!/^[PBC]:/.test(k)||mark.has(k)||!obj||Array.isArray(obj)||typeof obj!=='object')throw Error('Invalid template snapshot / صفحة القالب الأساسية غير سليمة');
   mark.set(k,obj);
  }
 }catch(e){return {errors:[e.message],operations:[]};}
 const rows=new Map(catalog(base,dataCopy).map(r=>[r[2],r]));
 const brands=new Map(dataCopy.comps.map(b=>[b.id,b]));
 const previous=(k)=>mark.get(k)||{};
 const sameField=(n,x,y)=>same(x,y)||((n==='PRICE_STATUS'||n===PRICE_SOURCE)&&trim(x).toUpperCase()===trim(y).toUpperCase());
 function delta(type,r,k,current,replacing=false){
  const old=previous(k), changes={};
  for(const n of fieldsBy[type]){
   if(!trim(r[n]))continue; // Empty cells never clear existing data.
   if(sameField(n,r[n],old[n]))continue;
   const input=clean(n,r[n],serial), value=input??'';
   if(!replacing&&sameField(n,current[n],value)&&!(n==='IMAGE_URL'&&input===null))continue;
   const auditedHB05=type==='Competitors'&&k==='C:1MARHOBIAHPN97FLP098:c6:1'&&modelKey(current.MODEL)===modelKey('ST-HB05 / 500021683')&&(
    (n==='SPEC_1'&&current[n]==='Pyramid wall chimney'&&input==='T-shaped wall chimney')||
    (n==='NOTE_AR'&&current[n]==='هرمي بمدخنة 90 سم. الفارق بين الأرقام المعلنة صغير (750 مقابل 757)، لكن مرحلة قياس الشفط غير مؤكدة.'&&typeof input==='string'&&input.startsWith('بديل في قوة الشفط'))
   );
   if(!sameField(n,current[n],old[n])&&!auditedHB05)throw Error(errs.stale+' ['+n+']');
   changes[n]=input;
  }
  return changes;
 }
 function assign(x,changes,limit,isProduct=false){
  const before=x.price;
  x.sp||={};
  for(const [col,y] of Object.entries(changes)){
   if(col===PRICE_SOURCE&&isProduct){if(y===null)delete x.priceSource;else x.priceSource=y;}
   else if(own(props,col)){
    if(col==='PRICE_STATUS'){x.priceStatus=y==='VERIFIED'?'verified':y==='OUT_OF_STOCK'?'out_of_stock':'unverified';continue;}
    if(y===null)delete x[props[col]];else x[props[col]]=y;
    if(col==='IMAGE_URL'){if(y===null)x.imageDisabled=true;else delete x.imageDisabled;}
   }else if(col.startsWith('SPEC_')){
    const i=SPEC.indexOf(col);if(i>=limit)throw Error(errs.spec);
    if(y===null)delete x.sp[i];else x.sp[i]=y;
   }else if(col.startsWith('NOTE_')){x.note||=['',''];x.note[col==='NOTE_AR'?0:1]=y||'';}
  }
  if(own(changes,'PRICE_EGP')&&before!==x.price){
   if(!own(changes,'PRICE_DATE'))delete x.date;
   if(!own(changes,'PRICE_STATUS'))x.priceStatus='unverified';
   if(x.price&&x.date&&x.priceStatus==='verified'){x.h||=[];x.h.push([x.date,x.price]);x.h=x.h.slice(-60);}
  }
  if(['PRICE_EGP','PRICE_DATE','PRICE_URL','PRICE_STATUS',PRICE_SOURCE].some(k=>own(changes,k))){
   const internal=isProduct&&x.priceSource===INTERNAL;
   if(x.priceStatus==='verified'){
    if(!(x.price>0&&x.date&&(x.site||internal)))throw Error(isProduct?errs.verifiedProduct:errs.verified);
    dateNorm(x.date,serial);
    if(x.site)clean('PRICE_URL',x.site,serial);
   }
   if(!x.price&&!own(changes,'PRICE_STATUS'))delete x.priceStatus;
  }
 }
 const identified=(k)=>{if(seen.has(k))throw Error(errs.dup);seen.add(k);};
 const add=(type,kind,sku,model,b,slot,changes,old={})=>operations.push({type,kind,sku,model,b,slot,fields:Object.keys(changes),diff:Object.entries(changes).map(([field,value])=>[field,old[field]??'',value??''])});
 for(const type of ['Brands','Products','Competitors']){
  let list;
  try{list=parsedRows(tabs[type],type);}catch(e){errors.push(e.message);continue;}
  for(const r of list){
   try{
    if(type==='Brands'){
     const b=trim(r.BRAND_ID);if(!brandOk(b))throw Error(errs.key);
     const k=key(type,b);identified(k);
     const x=brands.get(b), old=brand(x), c=delta(type,r,k,old);
     if(!Object.keys(c).length)continue;
     const ar=own(c,'NAME_AR')?c.NAME_AR:old.NAME_AR, en=own(c,'NAME_EN')?c.NAME_EN:old.NAME_EN;
     if(!ar||!en||ar.includes('|')||en.includes('|'))throw Error(errs.req);
     if(x)x.n=ar+'|'+en;else {const n={id:b,n:ar+'|'+en};brands.set(b,n);dataCopy.comps.push(n);}
     add(type,x?'update':'add',b,en,'','',c,old);continue;
    }
    const sku=trim(r.SKU);
    if(!codeOk(sku))throw Error(errs.key);
    const meta=rows.get(sku);
    if(type==='Products'){
     const k=key(type,sku);identified(k);
     const x=dataCopy.d[sku]||{sp:{},c:{}}, old=prod(meta,x), c=delta(type,r,k,old);
     if(!Object.keys(c).length)continue;
     const next={...old,...c};
     if(!own(groups,next.GROUP_ID)||!own(cats,next.CATEGORY_ID)||!next.MODEL||!next.PRODUCT_NAME)throw Error(errs.req);
     if(meta&&meta[1]!==next.CATEGORY_ID)throw Error(errs.cat);
     const n=[next.GROUP_ID,next.CATEGORY_ID,sku,next.MODEL,next.PRODUCT_NAME];
     if(!meta||['GROUP_ID','MODEL','PRODUCT_NAME'].some(k=>own(c,k))){
      const a={group:n[0],category:n[1],code:sku,model:n[3],name:n[4]};
      dataCopy.catalog||={}; dataCopy.catalog[sku]=a;
      if(!meta){dataCopy.items||=[];dataCopy.items.push({...a});}
     }
     // Retain explicit verified intent on own price edits when a valid observation
     // date was supplied; do not silently overwrite a verification edited elsewhere.
     if(own(c,'PRICE_EGP')&&c.PRICE_EGP!==null&&trim(r.PRICE_STATUS).toUpperCase()==='VERIFIED'){
      if(!own(c,'PRICE_STATUS')){
       if(old.PRICE_STATUS!=='VERIFIED')throw Error(errs.stale+' [PRICE_STATUS]');
       c.PRICE_STATUS='VERIFIED';
      }
      if(!own(c,'PRICE_DATE')&&trim(r.PRICE_DATE)){
       const date=dateNorm(r.PRICE_DATE,serial);
       if(date!==old.PRICE_DATE)throw Error(errs.stale+' [PRICE_DATE]');
       c.PRICE_DATE=date;
      }
     }
     assign(x,c,sp[next.CATEGORY_ID].length,true);dataCopy.d[sku]=x;rows.set(sku,n);
     add(type,meta?'update':'add',sku,next.MODEL,'','',c,old);continue;
    }
    const b=trim(r.BRAND_ID), slot=Number(r.SLOT), act=trim(r.ACTION).toUpperCase(), k=key(type,sku,b,slot);
    if(!meta||!brandOk(b)||!brands.has(b)||![1,2].includes(slot))throw Error(errs.key);
    identified(k);
    if(!['','UPSERT','REPLACE','DELETE'].includes(act))throw Error(errs.act);
    const x=dataCopy.d[sku]||{sp:{},c:{}}, id=slotKey(b,slot), prev=x.c?.[id], old=data(prev,true);
    if(act==='DELETE'){
     if(!prev||!Object.values(old).some(x=>trim(x)))continue;
     // A stale row cannot silently delete a changed record or a different model.
     if(!trim(previous(k).MODEL)||(trim(r.MODEL)&&modelKey(r.MODEL)!==modelKey(old.MODEL))||fieldsBy[type].some(f=>!sameField(f,old[f],previous(k)[f])))throw Error(errs.stale);
     delete x.c[id]; dataCopy.d[sku]=x;
     add(type,'delete',sku,old.MODEL,b,slot,{},old);touched.add(sku+'|'+b);continue;
    }
    const replacing=!!(act==='REPLACE'&&old.MODEL&&trim(r.MODEL)&&modelKey(r.MODEL)!==modelKey(old.MODEL));
    const changes=delta(type,r,k,old,replacing);
    if(!Object.keys(changes).length)continue;
    // An image/spec edit from an old workbook must never land on another model in the slot.
    if(old.MODEL&&!own(changes,'MODEL')&&trim(r.MODEL)&&modelKey(r.MODEL)!==modelKey(old.MODEL))throw Error(errs.stale+' [MODEL]');
    if(own(changes,'MODEL')&&old.MODEL&&modelKey(old.MODEL)!==modelKey(changes.MODEL)&&!replacing)throw Error(errs.rep);
    const entry=replacing?{sp:{}}:(prev||{sp:{}});
    if(own(changes,'MODEL'))entry.model=changes.MODEL;
    if(!trim(entry.model))throw Error(errs.model);
    if(own(changes,'PRODUCT_NAME')){if(changes.PRODUCT_NAME===null)delete entry.name;else entry.name=changes.PRODUCT_NAME;}
    assign(entry,changes,sp[meta[1]].length);
    x.c||={};x.c[id]=entry;dataCopy.d[sku]=x;
    add(type,replacing?'replace':prev&&trim(old.MODEL)?'update':'add',sku,entry.model,b,slot,changes,old);touched.add(sku+'|'+b);
   }catch(e){errors.push(type+' · '+r.line+': '+e.message);}
  }
 }
 for(const t of touched){
  const [sku,b]=t.split('|'), x=dataCopy.d[sku]?.c||{}, a=modelKey(x[b]?.model), d=modelKey(x[slotKey(b,2)]?.model);
  if(a&&a===d)errors.push(sku+' · '+b+': '+errs.duplicateModel);
 }
 return {next:dataCopy,operations,errors};
}
function coverage(base,state){
 const products=catalog(base,state);
 const ids=new Set((state.comps||[]).flatMap(b=>[b.id,b.id+'__2']));
 let covered=0, comparisonModels=0;
 for(const r of products){
  let found=0;
  for(const [slot,v] of Object.entries(state.d?.[r[2]]?.c||{}))if(ids.has(slot)&&trim(v?.model))found++;
  if(found)covered++;
  comparisonModels+=found;
 }
 return {total:products.length,covered,missing:products.length-covered,comparisonModels};
}
root.PriceMapExcel={templates,workbookTabs,catalog,stable,plan,coverage};
})(typeof module==='object'&&module.exports?module.exports:globalThis);
