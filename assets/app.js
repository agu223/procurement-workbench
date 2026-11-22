/* ============================================================
   采购工作台 · 前端逻辑（零依赖，file:// 双击可用）
   两种运行形态：
   · local  本地管理版：可编辑分类/物料/供应商、可批量导入导出（默认）
   · public 线上只读版：无编辑模式、无备注、无编辑入口，由 tools/build_site.js 生成
   ============================================================ */
(function () {
  'use strict';

  var CAT = window.WB_CAT, MAT = window.WB_MAT, SUP = window.WB_SUP,
      POL = window.WB_POL, DOC = window.WB_DOC_DICT, NOTES = window.WB_NOTES || [],
      META = window.WB_META || {},
      POOL = window.WB_POOL || {}, SCOPE = window.WB_SCOPE || {},
      NEED = window.WB_NEED || {}, RULE = window.WB_RANK_RULE || {},
      PMETA = window.WB_POOL_META || {}, SMETA = window.WB_SUP_META || {};

  var BUILD = window.WB_BUILD || {};
  var PUBLIC = BUILD.mode === 'public';           /* 线上只读版 */
  var SHOW_NOTES = !PUBLIC && BUILD.notes !== false;
  var SHOW_FLAGS = SHOW_NOTES && BUILD.flags !== false;   /* 页面内联标记，默认关闭避免干扰阅读 */
  var CAN_EDIT = !PUBLIC;
  var TITLE = BUILD.title || '采购与供应商资源工作台';
  var TAG = BUILD.tag || (PUBLIC ? '只读数据版' : '本地管理版');
  var ORG = BUILD.org || META.org || '';

  var LS = 'byd_hu_wb_v1';
  var HT = ['overview','materials','suppliers','policies','dashboard'];
  var OV = loadOV();
  var ST = {
    tab: 'overview', leaf: 'P2-01', open1: { P:true, N:true }, open2: {},
    supOpen: {}, supQ: '', supCountry: '', supStatus: '', supCat: '', supKind: '',
    policySub: 'read', mxCat: 'P2-01', checks: loadChecks(),
    admin: false, back: null
  };
  /* 支持 #suppliers 这类锚点：刷新/收藏/浏览器前进后退都能回到同一板块 */
  (function(){ var h=(location.hash||'').replace(/^#/,''); if(HT.indexOf(h)>=0) ST.tab=h; })();

  function loadOV(){ try{ var o=JSON.parse(localStorage.getItem(LS)||'{}'); return {cat:o.cat||null,mat:o.mat||{},sup:o.sup||{},supNew:o.supNew||[],delSup:o.delSup||[],delMat:o.delMat||[]}; }catch(e){ return {cat:null,mat:{},sup:{},supNew:[],delSup:[],delMat:[]}; } }
  function loadChecks(){ try{ return JSON.parse(localStorage.getItem(LS+'_chk')||'{}'); }catch(e){ return {}; } }
  function saveOV(){ try{ localStorage.setItem(LS, JSON.stringify(OV)); }catch(e){ toast('本地存储不可用，改动仅本次有效'); } }
  function saveChecks(){ try{ localStorage.setItem(LS+'_chk', JSON.stringify(ST.checks)); }catch(e){} }

  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
  function $(id){ return document.getElementById(id); }
  function ce(n){ return document.createElement(n); }
  function arr(v){ return Array.isArray(v)?v:(v?String(v).split(/[；;]/).map(function(x){return x.trim();}).filter(Boolean):[]); }
  function toast(m){ var t=$('toast'); t.textContent=m; t.className='toast show'; clearTimeout(t._t); t._t=setTimeout(function(){t.className='toast';},2200); }
  function getCat(){ return OV.cat || CAT; }
  function getMat(c){
    if((OV.delMat||[]).indexOf(c)>=0) return {};
    var m=Object.assign({}, MAT[c]||{}, OV.mat[c]||{});
    if(!m.n){ var lf=findLeaf(c); if(lf){ m.n=lf.name; m.en=lf.en||''; } }
    return m;
  }
  function getSup(){
    var out=[];
    SUP.forEach(function(s){
      if((OV.delSup||[]).indexOf(s.id)>=0) return;
      out.push(Object.assign({},s,{scope:SCOPE[s.id]||s.scope||[]},OV.sup[s.id]||{}));
    });
    (OV.supNew||[]).forEach(function(s){ if(!s||!s.id)return; out.push(Object.assign({},s,OV.sup[s.id]||{})); });
    return out;
  }
  function supMap(){ var m={}; getSup().forEach(function(s){m[s.id]=s;}); return m; }
  function poolOf(code){ return POOL[code]||[]; }
  function kindLabel(k){ return k===2?'代理商 / 分销商':'生产商'; }
  function needOf(code){ return (NEED[code]||'欧洲').split('/').filter(Boolean); }
  /* 仅挑出与该最小分类相关的工厂：mats 命中，或工厂标签命中核心工艺 */
  function relatedPlants(s, code){
    var need=needOf(code), core=need.slice(0,2);
    var hit=(s.plants||[]).filter(function(p){
      if((p.mats||[]).indexOf(code)>=0) return true;
      var pt=p.tags||[];
      return need.filter(function(t){return pt.indexOf(t)>=0;}).length>=2 || core.some(function(t){return pt.indexOf(t)>=0;});
    });
    return { list: hit.length?hit:(s.plants||[]), exact: !!hit.length };
  }
  function leaves(){ var out=[]; getCat().forEach(function(a){ (a.children||[]).forEach(function(b){ (b.children||[]).forEach(function(c){ out.push({code:c.code,name:c.name,l1:a.code,l1name:a.name,l2:b.code,l2name:b.name,tone:a.tone}); }); }); }); return out; }
  function l2list(){ var out=[]; getCat().forEach(function(a){ (a.children||[]).forEach(function(b){ out.push({code:b.code,name:b.name,n:(b.children||[]).length,l1:a.code,tone:a.tone}); }); }); return out; }
  function findLeaf(code){ var r=null; leaves().forEach(function(x){if(x.code===code)r=x;}); return r; }
  function days(iso){ if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||'')) return null; return Math.ceil((new Date(iso+'T00:00:00')-new Date())/86400000); }
  function fmtD(iso){ return iso||''; }
  function nf(){ return function(){ }; }
  function noteFlag(t){ return SHOW_FLAGS ? '<span class="note-flag">变更记录 · '+esc(t||'补充')+'</span>' : ''; }

  /* ---------------- 物料示意图（内置 SVG 线稿） ---------------- */
  var ICONS = {
    sheet:'<path d="M12 18h40v28H12z"/><path d="M12 27h40M20 18v28M32 18v28M44 18v28"/>',
    coil:'<circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="7"/><path d="M32 12v8M52 32h-8M32 52v-8M12 32h8"/>',
    mold:'<path d="M10 22h44v24H10z"/><path d="M18 22V14h28v8M18 46v6h28v-6"/><path d="M26 30h12v8H26z"/>',
    fluid:'<path d="M22 12h20v6l6 10v24H16V28l6-10z"/><path d="M16 36h32M26 12h12"/>',
    chemical:'<path d="M26 10h12v8l8 14v22H18V32l8-14z"/><path d="M18 40h28M28 10v8M36 10v8"/><circle cx="30" cy="47" r="2"/><circle cx="38" cy="49" r="1.5"/>',
    adhesive:'<path d="M22 14h20v10l6 8v20H16V32l6-8z"/><path d="M22 24h20M42 32l10-8M42 32h10v6H42"/>',
    sealant:'<path d="M14 44c8-4 12-16 18-16s10 12 18 16"/><path d="M14 44h36M20 50h24"/><path d="M26 28l4-8 4 8"/>',
    electrode:'<path d="M26 10h12v18l-4 6v18h-4V34l-4-6z"/><path d="M20 52h24M26 10h12"/><circle cx="32" cy="30" r="2"/>',
    weld:'<path d="M10 44h44"/><circle cx="32" cy="34" r="6"/><path d="M32 28V12M24 20l8 8 8-8M18 34l-6-8M46 34l6-8"/>',
    fixture:'<path d="M12 46h40M18 46V22h10v24M36 46V16h10v30"/><path d="M23 22l13-6M28 30h8"/>',
    spray:'<path d="M18 26h20v26H18z"/><path d="M18 26v-8h12v8M38 30h8v8M30 18V10h8"/><path d="M48 20l6-4M48 28h8M48 36l6 4"/>',
    abrasive:'<path d="M12 40l20-24 20 24-20 12z"/><path d="M12 40h40M32 16v36"/>',
    filter:'<path d="M12 16h40v10L38 38v14l-12 4V38L12 26z"/><path d="M18 21h28M20 30h24"/>',
    waste:'<path d="M16 22h32l-3 30H19z"/><path d="M12 22h40M26 22v-6h12v6M26 32v14M38 32v14"/>',
    trim:'<path d="M10 34c8-10 16-14 22-14s14 4 22 14c-6 8-14 12-22 12S16 42 10 34z"/><path d="M20 34h24M32 24v20"/>',
    cable:'<path d="M10 20c10 0 10 24 22 24s12-24 22-24"/><path d="M8 16h6v8H8zM50 16h6v8h-6zM28 42h8v8h-8z"/>',
    glass:'<path d="M12 18l40 6-5 24-35-6z"/><path d="M17 24l30 5M20 34l24 4"/>',
    tire:'<circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="9"/><path d="M32 11v12M32 41v12M11 32h12M41 32h12"/>',
    seat:'<path d="M20 14h10v22h14v16H20z"/><path d="M30 36h14v8M20 44h24M24 52v4M44 52v4"/>',
    lamp:'<path d="M12 24h20l10 8v8H12z"/><path d="M42 32l10-6M42 38l10 6M18 24v-4h8v4"/>',
    battery:'<path d="M12 20h36v26H12z"/><path d="M48 28h4v10h-4M20 20v-4h8v4M36 20v-4h8v4"/><path d="M30 26l-6 10h7l-2 8 8-12h-7z"/>',
    gear:'<circle cx="32" cy="32" r="10"/><path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6"/>',
    fastener:'<path d="M26 10h12v10l4 6v26l-10 6-10-6V26l4-6z"/><path d="M26 20h12M24 30h16M24 36h16M24 42h16"/>',
    clip:'<path d="M18 14h28v12H18z"/><path d="M22 26v20c0 6 20 6 20 0V26M26 14V8h12v6"/>',
    coating:'<path d="M10 46h44M16 46V30h10v16M38 46V24h10v22"/><path d="M20 30l4-8M42 24l4-8"/><circle cx="32" cy="16" r="3"/>',
    tool:'<path d="M14 50L42 18a8 8 0 00-11-11L14 44z"/><path d="M10 54l8-8M40 18l6 6"/>',
    ppe:'<path d="M20 24c0-8 4-12 12-12s12 4 12 12v10H20z"/><path d="M20 34h24v12H20zM26 46v8h12v-8"/>',
    box:'<path d="M10 22l22-8 22 8v24L32 54 10 46z"/><path d="M10 22l22 8 22-8M32 30v24"/>',
    label:'<path d="M12 16h28l12 12-28 24H12z"/><circle cx="24" cy="26" r="3"/><path d="M20 40h14"/>',
    office:'<path d="M16 12h24l8 8v32H16z"/><path d="M40 12v8h8M22 30h20M22 38h20M22 46h14"/>',
    it:'<path d="M10 14h44v30H10z"/><path d="M6 50h52M24 44h16M20 22h24M20 30h16"/>',
    cleaning:'<path d="M26 10h12v10l8 8v24H18V28l8-8z"/><path d="M18 40h28M42 28l10-6M42 34h10"/>',
    catering:'<path d="M14 28h36c0 14-8 22-18 22s-18-8-18-22z"/><path d="M10 28h44M24 18c0-4 4-4 4-8M36 18c0-4 4-4 4-8"/>',
    measure:'<path d="M12 22h40v20H12z"/><path d="M20 22v20M28 22v14M36 22v14M44 22v20M12 32h40"/>',
    machine:'<path d="M10 46h44V24H10z"/><path d="M18 24V14h28v10M18 34h28M22 40h6M36 40h6"/><circle cx="32" cy="18" r="3"/>',
    robot:'<path d="M18 24h28v20H18z"/><path d="M32 24V14M24 14h16M12 30h6M46 30h6M24 44v8h16v-8"/><circle cx="26" cy="32" r="2"/><circle cx="38" cy="32" r="2"/>',
    jig:'<path d="M12 46h40M18 46V26l14-10 14 10v20"/><path d="M24 46V32h16v14M32 16v14"/>',
    lab:'<path d="M24 10h16v14l10 22H14l10-22z"/><path d="M18 40h28M28 10v10M36 10v10"/><circle cx="30" cy="33" r="2"/>',
    energy:'<path d="M34 8L18 34h12l-2 22 18-28H34z"/>',
    shield:'<path d="M32 8l20 8v16c0 14-10 22-20 26C22 54 12 46 12 32V16z"/><path d="M24 32l6 6 12-12"/>',
    software:'<path d="M10 16h44v32H10z"/><path d="M10 24h44M18 20h2M24 20h2M30 20h2M22 34l-4 4 4 4M42 34l4 4-4 4M34 32l-4 12"/>',
    grease:'<path d="M20 14h24v8l4 8v22H16V30l4-8z"/><path d="M16 38h32M24 14v8M40 14v8"/>',
    wipe:'<path d="M14 26c8-6 14 6 22 0s12 0 14 4v20H14z"/><path d="M14 34h36M20 20h24"/>',
    paint:'<path d="M14 18h36v28H14z"/><path d="M14 18l18-8 18 8M22 46V28h8v18M34 46V28h8v18"/>',
    solvent:'<path d="M24 10h16v8l8 12v22H16V30l8-12z"/><path d="M16 38h32M24 10v8M40 10v8"/>',
    packaging:'<path d="M10 24h44v26H10z"/><path d="M10 32h44M24 24v26M40 24v26M20 16h24v8H20z"/>',
    device:'<path d="M14 12h36v34H14z"/><path d="M8 52h48M22 46h20M20 20h24M20 28h16"/>'
  };
  function iconSvg(t, cls){
    var p = ICONS[t] || ICONS.box;
    return '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" '+(cls?'class="'+cls+'"':'')+'>'+p+'</svg>';
  }

  /* ---------------- 通用导出 ---------------- */
  function dl(name, content, type){
    var b=new Blob([content],{type:type||'text/plain;charset=utf-8'});
    var u=URL.createObjectURL(b), a=ce('a'); a.href=u; a.download=name; document.body.appendChild(a); a.click();
    setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(u);},400);
  }
  function dlb(name, blob){
    var u=URL.createObjectURL(blob), a=ce('a'); a.href=u; a.download=name; document.body.appendChild(a); a.click();
    setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(u);},600);
  }
  function csv(rows){
    return '\ufeff'+rows.map(function(r){ return r.map(function(c){ var s=String(c==null?'':c); return '"'+s.replace(/"/g,'""')+'"'; }).join(','); }).join('\r\n');
  }
  function exportMat(){
    var rows=[['一级','二级','三级编码','最小分类','英文名','供应方式','定义','应用场景','采购注意事项','必备合规文件','HS编码','认证','采购周期','计量单位','参考单价','潜在供应商 Top20（综合分）','已核验','重点填实']];
    leaves().forEach(function(l){ var m=getMat(l.code), sm=supMap();
      var top=poolOf(l.code).map(function(x){ return '#'+ (poolOf(l.code).indexOf(x)+1) +' '+(sm[x[0]]?sm[x[0]].n:x[0])+'('+x[1]+'分'+(x[6]===2?',代理':'')+')'; }).join(' / ');
      rows.push([l.l1name,l.l2name,l.code,m.n,m.en,m.self?'内部自制':'外采',m.def,(m.use||[]).join(' / '),(m.caut||[]).join(' / '),(m.docs||[]).join(' / '),m.hs||'',m.cert||'',m.lt||'',m.unit||'',m.price||'',top,m.v?'是':'否',m.f?'是':'否']); });
    dl('物料分类清单_'+META.updatedAt+'.csv',csv(rows),'text/csv;charset=utf-8'); toast('物料清单已导出（Excel 可直接打开）');
  }
  function exportRank(){
    var sm=supMap();
    var rows=[['一级','二级','三级编码','最小分类','排名','供应商ID','供应商名称','类型','综合分','规模分','价格优势分','供货时效分','品类匹配分','品类相关','人工精选','已核验','来源']];
    leaves().forEach(function(l){ poolOf(l.code).forEach(function(x,i){ var s=sm[x[0]]||{};
      rows.push([l.l1name,l.l2name,l.code,l.name,i+1,x[0],s.n||x[0],kindLabel(x[6]),x[1],x[2],x[3],x[4],x[5],x[7]?'相关':'泛品类兜底',x[8]?'是':'否',s.verified?'是':'否',s.source||'']); }); });
    dl('供应商综合排序_'+META.updatedAt+'.csv',csv(rows),'text/csv;charset=utf-8'); toast('供应商排序已导出（共 '+(rows.length-1)+' 条）');
  }
  function exportSup(){
    var rows=[['供应商ID','名称','英文名','国家','总部','类型','成立','员工规模','营收','官网','邮箱','电话','VAT号','认证','准入状态','风险','账期','币种','供货半径','可供分类','工厂(城市|国家|工艺|产品|可供分类)','已核验','来源','备注']];
    getSup().forEach(function(s){
      var plants=(s.plants||[]).map(function(p){return p.city+'|'+p.country+'|'+(p.proc||'')+'|'+(p.prod||'')+'|'+(p.mats||[]).join(',');}).join(' ; ');
      rows.push([s.id,s.n,s.en,s.ct,s.hq,kindLabel(s.kind),s.founded,s.emp,s.rev,s.web,s.mail,s.tel,s.vat,(s.certs||[]).join(' / '),s.status,s.risk,s.payment,s.currency,s.proximity,(s.scope||[]).join(','),plants,s.verified?'是':'否',s.source,s.note]);
    });
    dl('供应商资源清单_'+META.updatedAt+'.csv',csv(rows),'text/csv;charset=utf-8'); toast('供应商清单已导出');
  }
  function exportPol(){
    var rows=[['编号','法规/主题','中文名','英文名','发布机构','类别','状态','时间线','关键要求','对匈牙利区域影响','建议动作','原文链接','已核验','来源','备注']];
    POL.forEach(function(p){ rows.push([p.id,p.code,p.title,p.en,p.authority,p.cat,p.status,(p.timeline||[]).map(function(t){return t.d+' '+t.t;}).join(' ; '),(p.keyReq||[]).join(' / '),(p.impact||[]).join(' / '),(p.actions||[]).join(' / '),p.url,p.verified?'是':'否',p.source,p.note]); });
    dl('欧盟政策清单_'+META.updatedAt+'.csv',csv(rows),'text/csv;charset=utf-8'); toast('政策清单已导出');
  }
  function exportAll(){
    var data={ meta:META, categories:getCat(), materials:{}, suppliers:getSup(), policies:POL, docDict:DOC,
      supplierRanking:POOL, rankRule:RULE, poolMeta:PMETA, supplierMeta:SMETA, exportedAt:new Date().toISOString() };
    leaves().forEach(function(l){ data.materials[l.code]=getMat(l.code); });
    dl('采购工作台_全量数据_'+META.updatedAt+'.json',JSON.stringify(data,null,2),'application/json'); toast('全量 JSON 已导出');
  }
  function exportOV(){
    dl('采购工作台_本地修改.json',JSON.stringify({note:'由维护者合并入库',overlay:OV},null,2),'application/json'); toast('修改已导出，交由维护者合并入库');
  }
  function showExport(){
    modal('<h3>导出数据</h3><p class="hint" style="margin-bottom:14px">CSV 带 BOM，Excel / WPS 双击直接打开不乱码。导出范围不受当前筛选影响，始终为全量。</p>'+
      '<div class="grid g2">'+
      '<button class="btn" data-act="ex-mat">物料分类清单 · CSV</button>'+
      '<button class="btn" data-act="ex-sup">供应商资源清单 · CSV</button>'+
      '<button class="btn pri" data-act="ex-rank">供应商综合排序 · CSV</button>'+
      '<button class="btn" data-act="ex-pol">欧盟政策清单 · CSV</button>'+
      '<button class="btn" data-act="ex-all">全量数据 · JSON</button>'+
      (ST.admin?'<button class="btn pri" data-act="ex-ov">本地修改 · JSON</button>':'')+
      '</div><div class="divider"></div><button class="btn ghost" data-act="close">关闭</button>');
  }

  /* ---------------- 批量导入：编辑包导出 + CSV 上传合并 ---------------- */
  var CRC_T=(function(){ var t=[],c,n,k; for(n=0;n<256;n++){ c=n; for(k=0;k<8;k++) c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1); t[n]=c>>>0; } return t; })();
  function crc32(u8){ var c=0xFFFFFFFF; for(var i=0;i<u8.length;i++) c=CRC_T[(c^u8[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
  function zipStore(files){
    var enc=new TextEncoder(), parts=[], central=[], offset=0, now=new Date();
    var dTime=((now.getHours()<<11)|(now.getMinutes()<<5)|Math.floor(now.getSeconds()/2))&0xFFFF;
    var dDate=(((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate())&0xFFFF;
    files.forEach(function(f){
      var name=enc.encode(f.name), data=enc.encode(f.text), crc=crc32(data);
      var lh=new Uint8Array(30+name.length), dv=new DataView(lh.buffer);
      dv.setUint32(0,0x04034b50,true); dv.setUint16(4,20,true); dv.setUint16(6,0x0800,true);
      dv.setUint16(8,0,true); dv.setUint16(10,dTime,true); dv.setUint16(12,dDate,true);
      dv.setUint32(14,crc,true); dv.setUint32(18,data.length,true); dv.setUint32(22,data.length,true);
      dv.setUint16(26,name.length,true); dv.setUint16(28,0,true); lh.set(name,30);
      parts.push(lh,data);
      var ch=new Uint8Array(46+name.length), cv=new DataView(ch.buffer);
      cv.setUint32(0,0x02014b50,true); cv.setUint16(4,20,true); cv.setUint16(6,20,true); cv.setUint16(8,0x0800,true);
      cv.setUint16(10,0,true); cv.setUint16(12,dTime,true); cv.setUint16(14,dDate,true);
      cv.setUint32(16,crc,true); cv.setUint32(20,data.length,true); cv.setUint32(24,data.length,true);
      cv.setUint16(28,name.length,true); cv.setUint16(30,0,true); cv.setUint16(32,0,true);
      cv.setUint16(34,0,true); cv.setUint16(36,0,true); cv.setUint32(38,0,true); cv.setUint32(42,offset,true);
      ch.set(name,46); central.push(ch); offset+=lh.length+data.length;
    });
    var csize=central.reduce(function(a,c){return a+c.length;},0);
    var eocd=new Uint8Array(22), ev=new DataView(eocd.buffer);
    ev.setUint32(0,0x06054b50,true); ev.setUint16(8,files.length,true); ev.setUint16(10,files.length,true);
    ev.setUint32(12,csize,true); ev.setUint32(16,offset,true); ev.setUint16(20,0,true);
    return new Blob(parts.concat(central,[eocd]),{type:'application/zip'});
  }
  function exportPackage(){
    var files=[], lf=leaves(), sm=getSup();
    var crows=[['层级','编码','上级编码','中文名称','英文名称']];
    getCat().forEach(function(a){
      crows.push([1,a.code,'',a.name,a.en||'']);
      (a.children||[]).forEach(function(b){
        crows.push([2,b.code,a.code,b.name,b.en||'']);
        (b.children||[]).forEach(function(c){ crows.push([3,c.code,b.code,c.name,c.en||'']); });
      });
    });
    files.push({name:'01_分类.csv',text:csv(crows)});

    var mrows=[['编码','中文名称','英文名','示意类型','定义','应用场景','采购注意事项','必备合规文件','HS编码','认证要求','采购周期','计量单位','参考单价','供应方式','已核验','重点填实','删除标记']];
    lf.forEach(function(l){ var m=getMat(l.code);
      mrows.push([l.code,m.n||l.name,m.en||'',m.icon||'box',m.def||'',(m.use||[]).join(' | '),(m.caut||[]).join(' | '),(m.docs||[]).join(' | '),
        m.hs||'',m.cert||'',m.lt||'',m.unit||'',m.price||'',m.self?'内部配套':'外采',m.v?'是':'否',m.f?'是':'否','']);
    });
    files.push({name:'02_物料.csv',text:csv(mrows)});

    var srows=[['供应商ID','名称','英文名','国家','总部','类型','成立','员工规模','营收','官网','邮箱','电话','VAT号','认证','准入状态','风险','账期','币种','供货半径','可供分类','已核验','来源','备注','删除标记']];
    sm.forEach(function(s){
      srows.push([s.id,s.n,s.en||'',s.ct||'',s.hq||'',kindLabel(s.kind),s.founded||'',s.emp||'',s.rev||'',s.web||'',s.mail||'',s.tel||'',s.vat||'',
        (s.certs||[]).join(' | '),s.status||'',s.risk||'',s.payment||'',s.currency||'',s.proximity||'',(s.scope||[]).join(' | '),
        s.verified?'是':'否',s.source||'',s.note||'','']);
    });
    files.push({name:'03_供应商.csv',text:csv(srows)});

    var prows=[['供应商ID','国家','城市','地址','工艺','产品','可供物料编码','备注']];
    sm.forEach(function(s){ (s.plants||[]).forEach(function(p){
      prows.push([s.id,p.country||'',p.city||'',p.addr||'',p.proc||'',p.prod||'',(p.mats||[]).join(' | '),p.note||'']);
    }); });
    files.push({name:'04_工厂.csv',text:csv(prows)});

    files.push({name:'00_填写说明.txt',text:
      '采购数据编辑包 · '+META.updatedAt+'\r\n\r\n'+
      '一、怎么改\r\n'+
      '1. 解压本压缩包，用 Excel / WPS 打开 01–04 四个 CSV（UTF-8，中文不会乱码）。\r\n'+
      '2. 直接增行、删行、改单元格；不要改动表头文字，不要改文件名。\r\n'+
      '3. 多值字段用半角竖线「 | 」分隔，例如：应用场景「车身 | 底盘」。\r\n'+
      '4. 删除一条记录：在「删除标记」列填「是」（不要只删行，删行不会生效）。\r\n'+
      '5. 供应商类型填「生产商」或「代理商」；新增供应商可留空供应商ID，系统会自动编号。\r\n'+
      '6. 工厂按「一行一个工厂」填写，同一供应商多行即可；某供应商在 04 表出现时，其工厂清单以 04 表为准。\r\n'+
      '7. 分类表按 1/2/3 层级填写，三级为最小分类，上级编码必须存在。\r\n\r\n'+
      '二、怎么上传\r\n'+
      '回到工作台 → 编辑模式 →「批量导入」→ 选择修改后的 CSV（可一次多选，也可只传其中一张）。\r\n'+
      '系统会先显示「新增 / 修改 / 删除」预览，确认后才写入本机，并可一键撤销。\r\n\r\n'+
      '三、注意\r\n'+
      '· 上传只影响当前浏览器；确认无误后用发布脚本生成只读版并推送，线上才会更新。\r\n'+
      '· 已核验、重点填实填「是 / 否」；供应方式填「外采」或「内部配套」。\r\n'+
      '· 编码一旦使用请勿复用，历史数据会串。\r\n'});

    dlb('采购数据编辑包_'+META.updatedAt+'.zip', zipStore(files));
    toast('编辑包已下载：解压后用 Excel 修改 01–04 表');
  }

  function csvParse(text){
    text=String(text||'').replace(/^\uFEFF/,'');
    var rows=[], row=[], cur='', q=false;
    for(var i=0;i<text.length;i++){
      var ch=text[i];
      if(q){
        if(ch==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; }
        else cur+=ch;
      } else {
        if(ch==='"') q=true;
        else if(ch===','){ row.push(cur); cur=''; }
        else if(ch==='\n'){ row.push(cur); rows.push(row); row=[]; cur=''; }
        else if(ch==='\r'){ /* skip */ }
        else cur+=ch;
      }
    }
    if(cur!==''||row.length){ row.push(cur); rows.push(row); }
    return rows.filter(function(r){ return r.some(function(c){ return String(c).trim()!==''; }); });
  }
  function objs(rows){
    if(!rows.length) return [];
    var head=rows[0].map(function(h){ return String(h).replace(/^\uFEFF/,'').trim(); });
    return rows.slice(1).map(function(r){
      var o={}; head.forEach(function(h,i){ o[h]=r[i]==null?'':String(r[i]).trim(); }); return o;
    });
  }
  function gv(o,keys){ for(var i=0;i<keys.length;i++){ var v=o[keys[i]]; if(v!==undefined&&String(v).trim()!=='') return String(v).trim(); } return ''; }
  function splitV(s){ return String(s||'').split(/\s*\|\s*|\n/).map(function(x){return x.trim();}).filter(Boolean); }
  function yn(s){ return /^(是|y|yes|true|1|✓|√)$/i.test(String(s||'').trim()); }
  function kindNo(s){ return /代理|分销|贸易|经销|trader|distributor/i.test(String(s||''))?2:1; }
  function impKind(name,head){
    if(/分类|category/i.test(name)||head.indexOf('层级')>=0) return 'cat';
    if(/工厂|plant|factory/i.test(name)||(head.indexOf('城市')>=0&&head.indexOf('供应商ID')>=0)) return 'plant';
    if(/供应商|supplier/i.test(name)||head.indexOf('供应商ID')>=0||head.indexOf('类型')>=0) return 'sup';
    if(/物料|material/i.test(name)||head.indexOf('定义')>=0) return 'mat';
    return '';
  }

  var IMP=null;
  function openBatch(){
    IMP=null;
    modal('<h3>批量导入数据</h3>'+
      '<p class="hint" style="margin-bottom:6px">适合一次性改多条：下载编辑包 → Excel 里增删改 → 上传 CSV 合并。少量修改仍建议用单条编辑。</p>'+
      '<div class="imp-step"><span class="imp-no">1</span><div class="imp-tx"><b>下载编辑包（ZIP）</b>含分类、物料、供应商、工厂四张 CSV，UTF-8 编码，Excel / WPS 双击打开。</div></div>'+
      '<div class="imp-step"><span class="imp-no">2</span><div class="imp-tx"><b>在表格里修改</b>增行、改值、删行；要删除记录请在「删除标记」列填「是」。别改表头与文件名。</div></div>'+
      '<div class="imp-step"><span class="imp-no">3</span><div class="imp-tx"><b>上传修改后的 CSV</b>可一次多选，也可只传一张。系统先预览变更，确认后再写入本机。</div></div>'+
      '<div class="row" style="margin-top:14px"><button class="btn pri" data-act="pkg">下载编辑包</button><div class="sp"></div><button class="btn ghost" data-act="close">关闭</button></div>'+
      '<div class="imp-drop" data-act="pickimp"><div class="big">选择 CSV 文件（可多选）</div><div class="hint">支持 01_分类 / 02_物料 / 03_供应商 / 04_工厂，按文件名与表头自动识别</div></div>'+
      '<input type="file" id="impFiles" accept=".csv,text/csv" multiple style="display:none">'+
      (localStorage.getItem(LS+'_undo')?'<div class="row"><button class="btn sm" data-act="impundo">撤销上一次导入</button><span class="hint">恢复到上次批量导入前的状态</span></div>':''));
  }

  function readBatch(files){
    var arr=Array.prototype.slice.call(files||[]); if(!arr.length) return;
    var got={}, info=[], done=0, fail=[];
    arr.forEach(function(f){
      var fr=new FileReader();
      fr.onload=function(){
        try{
          var rows=csvParse(fr.result); if(!rows.length) throw new Error('空文件');
          var k=impKind(f.name,rows[0].map(function(x){return String(x).trim();}));
          if(!k) throw new Error('无法识别表类型');
          got[k]=objs(rows); info.push({f:f.name,k:k,n:Math.max(0,rows.length-1)});
        }catch(err){ fail.push(f.name+'：'+err.message); }
        if(++done===arr.length) buildImp(got,info,fail);
      };
      fr.onerror=function(){ fail.push(f.name+'：读取失败'); if(++done===arr.length) buildImp(got,info,fail); };
      fr.readAsText(f,'utf-8');
    });
  }

  function buildImp(got,info,fail){
    var err=[], cur=leaves(), curCodes={}, curSup={}, st={matNew:0,matChg:0,matDel:0,supNew:0,supChg:0,supDel:0,plantN:0,catAdd:0,catDel:0};
    cur.forEach(function(l){curCodes[l.code]=l;}); getSup().forEach(function(s){curSup[s.id]=s;});
    var tone={}; getCat().forEach(function(a){tone[a.code]=a.tone;});
    var I={tree:null,mat:{},delMat:[],sup:{},supNew:[],delSup:[],plants:{},stat:st,info:info,fail:fail,err:err};

    /* 分类：三遍构建，避免行顺序打乱 */
    if(got.cat&&got.cat.length){
      var l1={},l2={},tree=[];
      got.cat.forEach(function(r){ var lv=parseInt(gv(r,['层级','level']),10)||0; if(lv===1){ var c=gv(r,['编码','code']); if(!c)return;
        var nd={code:c,name:gv(r,['中文名称','名称']),en:gv(r,['英文名称','英文名']),tone:tone[c]||'blue',children:[]}; l1[c]=nd; tree.push(nd); } });
      got.cat.forEach(function(r){ var lv=parseInt(gv(r,['层级']),10)||0; if(lv===2){ var c=gv(r,['编码']),p=gv(r,['上级编码']); if(!c)return;
        if(!l1[p]){ err.push('二级 '+c+' 的上级 '+p+' 不存在'); return; } l1[p].children.push({code:c,name:gv(r,['中文名称']),en:gv(r,['英文名称']),children:[]}); l2[c]=l1[p].children[l1[p].children.length-1]; } });
      got.cat.forEach(function(r){ var lv=parseInt(gv(r,['层级']),10)||0; if(lv===3){ var c=gv(r,['编码']),p=gv(r,['上级编码']); if(!c)return;
        if(!l2[p]){ err.push('三级 '+c+' 的上级 '+p+' 不存在'); return; } l2[p].children.push({code:c,name:gv(r,['中文名称']),en:gv(r,['英文名称'])}); } });
      var oldCodes={},newCodes={}; cur.forEach(function(l){oldCodes[l.code]=1;});
      var nl=[]; tree.forEach(function(a){(a.children||[]).forEach(function(b){(b.children||[]).forEach(function(c){newCodes[c.code]=1;nl.push(c);});});});
      st.catAdd=Object.keys(newCodes).filter(function(c){return !oldCodes[c];}).length;
      st.catDel=Object.keys(oldCodes).filter(function(c){return !newCodes[c];}).length;
      if(!nl.length) err.push('分类表解析后没有最小分类，已跳过分类变更'); else I.tree=tree;
    }
    var leafSet={}; (I.tree?[]:cur).forEach(function(l){leafSet[l.code]=1;});
    if(I.tree) I.tree.forEach(function(a){(a.children||[]).forEach(function(b){(b.children||[]).forEach(function(c){leafSet[c.code]=1;});});});

    /* 物料 */
    (got.mat||[]).forEach(function(r){
      var c=gv(r,['编码','code']); if(!c) return;
      if(gv(r,['删除标记'])&&yn(gv(r,['删除标记']))){ I.delMat.push(c); st.matDel++; return; }
      if(!leafSet[c]){ err.push('物料 '+c+' 不在分类树中，已跳过'); return; }
      var m=getMat(c);
      var f={n:gv(r,['中文名称','名称'])||m.n,en:gv(r,['英文名','英文名称']),def:gv(r,['定义']),
        use:splitV(gv(r,['应用场景'])),caut:splitV(gv(r,['采购注意事项'])),docs:splitV(gv(r,['必备合规文件'])),
        hs:gv(r,['HS编码']),cert:gv(r,['认证要求','认证']),lt:gv(r,['采购周期']),unit:gv(r,['计量单位']),price:gv(r,['参考单价']),
        icon:gv(r,['示意类型'])||m.icon||'box',self:/内部/.test(gv(r,['供应方式'])),v:yn(gv(r,['已核验'])),f:yn(gv(r,['重点填实']))};
      var changed=['n','en','def','hs','cert','lt','unit','price','icon'].some(function(k){return String(f[k]||'')!==String(m[k]||'');})||
        ['use','caut','docs'].some(function(k){return f[k].join('|')!==(m[k]||[]).join('|');})||
        !!f.self!==!!m.self||!!f.v!==!!m.v||!!f.f!==!!m.f;
      if(MAT[c]||OV.mat[c]){ st.matChg+=changed?1:0; } else st.matNew++;
      I.mat[c]=f;
    });

    /* 供应商 */
    var seq=0; getSup().forEach(function(s){ var n=parseInt(String(s.id).replace(/\D/g,''),10); if(n>seq)seq=n; });
    (got.sup||[]).forEach(function(r){
      var id=gv(r,['供应商ID','id']);
      if(gv(r,['删除标记'])&&yn(gv(r,['删除标记']))){ if(id){ I.delSup.push(id); st.supDel++; } return; }
      var base=curSup[id]||{};
      if(!id){ id='S'+String(++seq).padStart(3,'0'); }
      var f={n:gv(r,['名称','中文名称'])||base.n||'',en:gv(r,['英文名','英文名称']),ct:gv(r,['国家']),hq:gv(r,['总部']),
        kind:kindNo(gv(r,['类型'])),founded:gv(r,['成立']),emp:gv(r,['员工规模']),rev:gv(r,['营收']),web:gv(r,['官网']),
        mail:gv(r,['邮箱']),tel:gv(r,['电话']),vat:gv(r,['VAT号','VAT']),certs:splitV(gv(r,['认证'])),
        status:gv(r,['准入状态'])||base.status||'潜在',risk:gv(r,['风险','风险评级'])||base.risk||'中',
        payment:gv(r,['账期']),currency:gv(r,['币种'])||'EUR',proximity:gv(r,['供货半径']),
        scope:splitV(gv(r,['可供分类','可供最小分类'])),verified:yn(gv(r,['已核验'])),source:gv(r,['来源']),note:gv(r,['备注'])};
      if(!f.n){ err.push('供应商 '+id+' 缺少名称，已跳过'); return; }
      if(curSup[id]){
        var changed=['n','en','ct','hq','founded','emp','rev','web','mail','tel','vat','status','risk','payment','currency','proximity','source','note'].some(function(k){return String(f[k]||'')!==String(curSup[id][k]||'');})||
          f.kind!==curSup[id].kind||f.verified!==!!curSup[id].verified||f.certs.join('|')!==(curSup[id].certs||[]).join('|')||f.scope.join('|')!==(curSup[id].scope||[]).join('|');
        if(changed) st.supChg++;
      } else {
        st.supNew++;
        I.supNew.push(Object.assign({plants:[],status:'潜在',risk:'中',currency:'EUR',certs:[],scope:[],verified:false,source:'批量导入'},f,{id:id}));
      }
      I.sup[id]=f;
    });

    /* 工厂：某供应商在 04 表出现即以其为准 */
    var bySup={};
    (got.plant||[]).forEach(function(r){
      var id=gv(r,['供应商ID']); if(!id) return;
      if(!bySup[id]) bySup[id]=[];
      bySup[id].push({country:gv(r,['国家']),city:gv(r,['城市']),addr:gv(r,['地址']),proc:gv(r,['工艺']),prod:gv(r,['产品']),
        mats:splitV(gv(r,['可供物料编码','可供物料'])),note:gv(r,['备注'])});
    });
    Object.keys(bySup).forEach(function(id){
      if(!curSup[id]&&!I.supNew.some(function(s){return s.id===id;})){ err.push('工厂表引用未知供应商 '+id+'，已跳过'); return; }
      I.plants[id]=bySup[id]; st.plantN+=bySup[id].length;
    });
    IMP=I; showImportReview();
  }

  function showImportReview(){
    var I=IMP, st=I.stat;
    var h='<h3>导入预览 · 尚未写入</h3>'+
      '<p class="hint">已识别 '+I.info.map(function(x){return esc(x.f)+'（'+x.n+' 行）';}).join('、')+'</p>';
    if(I.fail.length) h+='<div class="note-item t3" style="margin-top:10px">'+I.fail.map(esc).join('<br>')+'</div>';
    h+='<div class="imp-sum">'+
      '<div><b>'+(st.matNew+st.supNew+st.catAdd)+'</b><span>新增（物料 '+st.matNew+' · 供应商 '+st.supNew+' · 分类 '+st.catAdd+'）</span></div>'+
      '<div><b>'+(st.matChg+st.supChg)+'</b><span>修改（物料 '+st.matChg+' · 供应商 '+st.supChg+' · 工厂 '+Object.keys(I.plants).length+' 家）</span></div>'+
      '<div><b>'+(st.matDel+st.supDel+st.catDel)+'</b><span>删除（物料 '+st.matDel+' · 供应商 '+st.supDel+' · 分类 '+st.catDel+'）</span></div>'+
      '</div>';
    if(I.err.length) h+='<div class="imp-list">'+I.err.slice(0,12).map(function(x){return '<div class="imp-row bad"><span class="fn">'+esc(x)+'</span></div>';}).join('')+'</div>';
    h+='<p class="hint">写入后仅影响本机浏览器，可随时「撤销上一次导入」；确认无误再生成只读版发布。</p>'+
      '<div class="row" style="margin-top:14px"><button class="btn pri" data-act="impapply">确认写入本机</button><div class="sp"></div><button class="btn ghost" data-act="close">取消</button></div>';
    modal(h);
  }

  function applyImport(){
    var I=IMP; if(!I){ toast('没有待写入的数据'); return; }
    try{ localStorage.setItem(LS+'_undo', JSON.stringify(OV)); }catch(e){}
    if(I.tree) OV.cat=I.tree;
    Object.keys(I.mat).forEach(function(c){ OV.mat[c]=Object.assign({},OV.mat[c]||{},I.mat[c]); });
    if(I.delMat.length){ OV.delMat=(OV.delMat||[]).concat(I.delMat.filter(function(c){return (OV.delMat||[]).indexOf(c)<0;}));
      I.delMat.forEach(function(c){ delete OV.mat[c]; }); }
    (I.supNew||[]).forEach(function(s){ if(!(OV.supNew||[]).some(function(x){return x.id===s.id;})) { OV.supNew=(OV.supNew||[]).concat([s]); } });
    Object.keys(I.sup).forEach(function(id){ OV.sup[id]=Object.assign({},OV.sup[id]||{},I.sup[id]); });
    if(I.delSup.length){ OV.delSup=(OV.delSup||[]).concat(I.delSup.filter(function(id){return (OV.delSup||[]).indexOf(id)<0;})); }
    Object.keys(I.plants).forEach(function(id){
      OV.sup[id]=Object.assign({},OV.sup[id]||{}, {plants:I.plants[id]});
    });
    saveOV(); IMP=null; closeModal();
    if(!findLeaf(ST.leaf)) ST.leaf=leaves()[0]?leaves()[0].code:'';
    render(); toast('批量修改已写入本机 · 可在「批量导入」中撤销');
  }

  /* ---------------- modal ---------------- */
  function modal(html){ $('moBody').innerHTML=html; $('modal').className='modal open'; }
  function closeModal(){ $('modal').className='modal'; }
  function fld(label,id,val,ta){ return '<div class="fm"><label>'+esc(label)+'</label>'+(ta?'<textarea id="'+id+'">'+esc(val||'')+'</textarea>':'<input id="'+id+'" value="'+esc(val||'')+'">')+'</div>'; }

  /* ---------------- 分类树 ---------------- */
  function treeHtml(){
    var h='<div class="tree-h"><span>三级分类树 · 共 '+leaves().length+' 个最小类</span>'+(ST.admin?'<button class="btn sm" data-act="add2">+ 二级</button>':'')+'</div>';
    getCat().forEach(function(a){
      h+='<div class="l1"><div class="l1-h" data-act="t1" data-code="'+a.code+'"><span class="dot" style="background:'+(a.tone==='blue'?'#007aff':'#e8912a')+'">'+esc(a.code)+'</span>'+esc(a.name)+
         (ST.admin?'<span class="tree-act"><button class="mini" data-act="ren" data-code="'+a.code+'" title="改名">✎</button><button class="mini" data-act="del" data-code="'+a.code+'" title="删除">×</button></span>':'')+
         '<span class="cnt">'+((a.children||[]).reduce(function(s,b){return s+(b.children||[]).length;},0))+'</span></div>';
      if(ST.open1[a.code]) (a.children||[]).forEach(function(b){
        h+='<div class="l2"><div class="l2-h" data-act="t2" data-code="'+b.code+'"><span class="tw">'+(ST.open2[b.code]?'▾':'▸')+'</span>'+esc(b.name)+
           (ST.admin?'<span class="tree-act"><button class="mini" data-act="add3" data-code="'+b.code+'" title="新增最小分类">+</button><button class="mini" data-act="ren" data-code="'+b.code+'">✎</button><button class="mini" data-act="del" data-code="'+b.code+'">×</button></span>':'<span class="en">'+esc(b.en||'')+'</span>')+'</div>';
        if(ST.open2[b.code]) (b.children||[]).forEach(function(c){
          h+='<div class="l3"><div class="l3-i'+(ST.leaf===c.code?' act':'')+'" data-act="leaf" data-code="'+c.code+'"><span class="cd">'+esc(c.code)+'</span><span>'+esc(c.name)+'</span>'+
             (ST.admin?'<span class="tree-act"><button class="mini" data-act="ren" data-code="'+c.code+'">✎</button><button class="mini" data-act="del" data-code="'+c.code+'">×</button></span>':'')+'</div></div>';
        });
        h+='</div>';
      });
      h+='</div>';
    });
    return h;
  }

  /* ---------------- 物料详情 ---------------- */
  function detailHtml(code){
    var m=getMat(code), l=findLeaf(code), sm=supMap();
    if(!l) return '<div class="empty">该分类已不存在或编码未录入物料档案</div>';
    var h='<div class="dtop"><div class="illus">'+iconSvg(m.icon||'box')+'</div><div style="flex:1;min-width:220px">'+
      '<div class="row"><span class="badge b mono">'+esc(code)+'</span><span class="badge">'+esc(l.l1name)+' / '+esc(l.l2name)+'</span>'+(m.self?'<span class="badge b">内部自制·不外采</span>':'')+(m.f?'<span class="badge p">重点填实</span>':'')+(m.v?'<span class="badge g">已核验</span>':'<span class="badge a">待核验</span>')+'</div>'+
      '<h2>'+esc(m.n||l.name)+'</h2><div class="en">'+esc(m.en||'')+'</div>'+
      (ST.admin?'<button class="btn sm pri" data-act="editmat" data-code="'+code+'">编辑本条</button>':'')+
      '</div></div><div class="dbody">';
    h+='<div class="blk"><div class="blk-t"><span class="no">1</span>这是什么</div><p>'+esc(m.def||'（待补充）')+'</p></div>';
    h+='<div class="blk"><div class="blk-t"><span class="no">2</span>用在哪些场景 / 生产环节</div><ul class="ul">'+(m.use||[]).map(function(u){return '<li>'+esc(u)+'</li>';}).join('')+'</ul></div>';
    if(m.self){
      h+='<div class="blk"><div class="blk-t"><span class="no">3</span>供应来源 · 内部自制'+noteFlag('已确认')+'</div><div class="chips"><span class="chip" style="border-color:#cfe6ff;background:var(--blue-soft);color:var(--blue-deep)">集团内部自制，基地不对外采购成品</span></div><p class="hint" style="margin-top:8px">本类保留在分类树中，用于理解整车构成与政策适用范围（电池法规、Euro 7 电池耐久性等仍适用于整车）。若基地后续要本地化采购结构件、热管理件等上游物料，请另建最小分类，避免与本类混算供应商覆盖度。</p></div>';
    } else {
      var pool=poolOf(code), sm2=supMap();
      h+='<div class="blk"><div class="blk-t"><span class="no">3</span>潜在供应商 · 综合排序（20 家）'+noteFlag('本轮扩展')+
         '<div class="sp"></div><button class="btn sm" data-act="rankrule" data-code="'+code+'">评分规则</button></div>'+
         '<p class="hint" style="margin:0 0 10px">按 规模 30% / 价格优势 25% / 供货时效 25% / 认证合规 10% / 品类匹配 10% 综合评分。点供应商名称查看「仅相关工厂」速览，不再跳转到供应商全档。</p>'+
         (pool.length?'<div class="tw" style="max-height:460px"><table class="rank"><thead><tr><th>#</th><th>供应商</th><th>类型</th><th>综合分</th><th>规模</th><th>价格</th><th>时效</th><th>匹配</th></tr></thead><tbody>'+
            pool.map(function(x,i){ var s=sm2[x[0]]||{};
              return '<tr><td class="rk">'+(i+1)+'</td><td><a class="rk-nm" data-act="supquick" data-id="'+x[0]+'" data-code="'+code+'">'+esc(s.n||x[0])+'</a>'+
                (x[8]?'<span class="rk-core">精选</span>':'')+(x[7]?'':'<span class="rk-low">泛品类</span>')+
                (s.verified?'<span class="rk-v">已核验</span>':'')+'</td>'+
                '<td><span class="badge '+(x[6]===2?'p':'b')+'">'+(x[6]===2?'代理商':'生产商')+'</span></td>'+
                '<td><span class="rk-sc">'+x[1]+'</span></td><td>'+x[2]+'</td><td>'+x[3]+'</td><td>'+x[4]+'</td><td>'+x[5]+'</td></tr>';
            }).join('')+'</tbody></table></div>' : '<div class="empty">该分类为内部自制，不生成供应商排序</div>')+
         '<p class="hint" style="margin-top:10px">'+esc(RULE.disclaimer||'综合排序为参考模型，不是商务结论。')+' '+esc(PMETA.correction||'')+'</p></div>';
    }
    h+='<div class="blk"><div class="blk-t"><span class="no">4</span>采购注意事项（4 条）</div><ul class="ul warn">'+(m.caut||[]).map(function(c){return '<li>'+esc(c)+'</li>';}).join('')+'</ul></div>';
    h+='<div class="blk"><div class="blk-t"><span class="no">5</span>必备合规文件 · 下单前核对 '+noteFlag('合规卡口')+'</div>'+
       (m.docs||[]).map(function(d,i){ var k=code+'_'+i, ck=!!ST.checks[k]; return '<div class="doc-i'+(ck?' ck':'')+'" data-act="doc" data-code="'+code+'" data-i="'+i+'"><span class="bx">'+(ck?'✓':'')+'</span><span><span class="nm">'+esc(d)+'</span>'+docWhy(d)+'</span></div>'; }).join('')+
       '<p class="hint" style="margin-top:8px">勾选可保存核对状态（存本机浏览器）。</p></div>';
    h+='<div class="blk"><div class="blk-t"><span class="no">6</span>采购参考字段 '+noteFlag('补充字段')+'</div><div class="flds">'+
       f('HS 编码',m.hs)+f('认证要求',m.cert)+f('典型采购周期',m.lt)+f('计量单位',m.unit)+f('参考单价',m.price)+
       f('是否已核验',m.v?'是（有来源）':'否 · 待核验')+f('适用工艺',(l.l2name||'')+'（'+esc(l.l2||'')+'）')+f('资本化',m.price&&String(m.price).indexOf('€')>=0?(code.charAt(0)==='N'&&/N2/.test(code)?'>550 € 走固资流程':'按金额判断'):'—')+
       '</div></div>';
    h+='<div class="blk"><div class="blk-t">适用欧盟政策</div><div class="chips">'+
       POL.filter(function(p){ var s=(p.code+p.title+(p.keyReq||[]).join('')+(p.actions||[]).join('')); return matchPolicy(s,m); }).slice(0,6).map(function(p){return '<span class="chip click" data-act="gopol" data-id="'+p.id+'">'+esc(p.title)+'</span>';}).join('')+
       '</div></div>';
    h+='</div>';
    return h;
    function f(k,v){ return '<div class="fld"><span class="k">'+esc(k)+'</span><span class="v">'+esc(v||'—')+'</span></div>'; }
  }
  var DOCKEY=[
    [/检定|BFKH|MID|NAWID/,'检定'],[/校准|17025|溯源|不确定度/,'校准'],
    [/CBAM|隐含排放/,'CBAM'],[/电池护照|碳足迹/,'电池'],[/EPR/,'EPR'],
    [/PPWR|包装/,'PPWR'],[/ELV|再生塑料|再生料/,'ELV'],[/F-gas|Fgas/,'Fgas'],
    [/SDS|MSDS|CLP|VOC|ADR|危险/,'SDS'],[/REACH|SVHC|RoHS|IMDS|PFAS|邻苯|WEEE|RED/,'SVHC'],
    [/CE|ECE|ATEX|PED|UN R179|型式认证/,'CE'],[/EN 10204|材质证明|CoA|材质/,'材质'],
    [/IATF|PPAP|ISO 9001|ISO 14001/,'体系'],[/原产地/,'原产地'],[/EUDR|FSC|PEFC/,'EUDR']
  ];
  function docWhy(d){
    var k=null; for(var i=0;i<DOCKEY.length;i++){ if(DOCKEY[i][0].test(d)){ k=DOCKEY[i][1]; break; } }
    var o=k?DOC[k]:null;
    return o?'<span class="wh">依据：'+esc(o.basis)+' · '+esc(o.hu)+'</span>':'';
  }
  function matchPolicy(s,m){
    var t=(m.n||'')+(m.docs||[]).join('')+(m.caut||[]).join('');
    if(/计量|校准|17025|BFKH/.test(t)) return /计量|校准|17025|MID|NAWID/.test(s);
    if(/电池|碳足迹|护照/.test(t)) return /电池|2023\/1542/.test(s);
    if(/包装|PPWR|托盘/.test(t)) return /PPWR|2025\/40/.test(s);
    if(/CBAM|隐含排放/.test(t)) return /CBAM/.test(s);
    if(/再生塑料|ELV|IMDS/.test(t)) return /ELV|循环/.test(s);
    if(/Euro 7|UN R179|轮胎磨损/.test(t)) return /Euro 7/.test(s);
    if(/SDS|SVHC|REACH|CLP/.test(t)) return /REACH|CLP/.test(s);
    return /IATF|PPAP|IMDS/.test(s);
  }

  /* ---------------- 各板块渲染 ---------------- */
  function renderOverview(){
    var lf=leaves(), sm=getSup(), verified=sm.filter(function(s){return s.verified;}).length,
        focus=lf.filter(function(l){return getMat(l.code).f;}).length,
        pending=lf.filter(function(l){return !getMat(l.code).v;}).length,
        selfN=lf.filter(function(l){return getMat(l.code).self;}).length,
        plantN=sm.reduce(function(a,s){return a+(s.plants||[]).length;},0),
        rankN=lf.reduce(function(a,l){return a+poolOf(l.code).length;},0),
        trN=sm.filter(function(s){return s.kind===2;}).length,
        soon=POL.map(function(p){ var n=(p.timeline||[]).filter(function(t){var d=days(t.d);return d!==null&&d>0;})[0]; return n?{p:p,d:days(n.d),t:n}:null; }).filter(Boolean).sort(function(a,b){return a.d-b.d;}).slice(0,6);
    var h='<div class="grid g4 ov-kpi">'+
      kpi('最小物料分类',lf.length,'个','生产性 '+lf.filter(function(x){return x.l1==='P';}).length+' · 非生产性 '+lf.filter(function(x){return x.l1==='N';}).length)+
      kpi('供应商',sm.length,'家','生产商 '+(sm.length-trN)+' · 代理商 '+trN)+
      kpi('工厂 / 基地',plantN,'个','已核验供应商 '+verified+' 家')+
      kpi('欧盟政策',POL.length,'条','含趋势解读 1 条')+
      '</div>';

    /* 四个板块入口：等高卡片，底部信息对齐 */
    h+='<div class="ov-main">';
    h+='<div class="card"><div class="ov-hd"><div><h2>四个板块</h2><p class="desc">从分类科普到供应商资源、政策合规与数据分析，按使用场景进入</p></div><div class="sp"></div><span class="badge b">共 '+lf.length+' 个最小分类</span></div>'+
      '<div class="ents">'+
      ent('materials','box','物料分类及科普','三级分类树可增删改；每个最小类含示意图、定义、应用场景、供应商综合排序与合规文件卡口。',lf.length+' 个最小类 · '+(lf.length-selfN)+' 个可寻源')+
      ent('suppliers','office','供应商资源清单','供应商 × 工厂 × 可供物料三元组；规模、产能、认证、准入状态与联系方式。',sm.length+' 家 · '+plantN+' 个工厂')+
      ent('policies','shield','欧盟政策','汽车行业法规时间线、关键要求与本地影响；按最小分类的合规要求矩阵与下单核对清单。',POL.length+' 条 · '+(POL.reduce(function(a,p){return a+(p.timeline||[]).length;},0))+' 个时间节点')+
      ent('dashboard','software','数据总览与看板','分类分布、国别结构、渠道构成、覆盖风险与政策倒计时，可导出 CSV / JSON。',rankN+' 条供应商排序 · 全量可导出')+
      '</div></div>';

    /* 近期政策节点 */
    h+='<div class="card"><div class="ov-hd"><div><h2>近期政策节点</h2><p class="desc">按政策时间线自动计算，按临近程度排序</p></div></div><div class="pol-list">'+
      (soon.length?soon.map(function(x){
        return '<div class="pol-row"><span class="cd-badge'+(x.d>180?' ok':(x.d>60?' mid':' hot'))+'">'+(x.d<=0?'已生效':x.d+' 天')+'</span>'+
          '<div class="pr-m"><div class="pr-t">'+esc(x.t.t)+'</div><div class="pr-s">'+esc(x.p.code)+' · '+esc(x.p.title)+'</div></div>'+
          '<span class="pr-d">'+esc(x.t.d)+'</span></div>';
      }).join(''):'<div class="empty">暂无待生效节点</div>')+
      '</div><button class="btn sm ov-more" data-act="tab" data-tab="policies">查看政策全文 →</button></div>';
    h+='</div>';

    /* 数据成熟度 + 使用说明 */
    var matV=Math.round((lf.length-pending)/lf.length*100), supV=Math.round(verified/sm.length*100);
    h+='<div class="grid g2 ov-btm">'+
      '<div class="card"><h2>数据成熟度</h2><p class="desc">已核验占比越低，越需要在下单前人工复核</p>'+
      pbar('物料档案已核验',lf.length-pending+' / '+lf.length,matV,'a')+
      pbar('供应商已核验',verified+' / '+sm.length,supV,'b')+
      pbar('每类候选覆盖',rankN+' 条 / '+(lf.length-selfN)+' 类','100','g')+
      '<p class="hint" style="margin-top:10px">重点填实 '+focus+' 个分类 · 内部配套（不对外寻源）'+selfN+' 个分类</p></div>'+
      '<div class="card"><h2>'+(PUBLIC?'使用说明':'使用说明 · 本地管理版')+'</h2><ul class="ul">'+
      (PUBLIC?
        '<li><b>只读查阅</b>：五个板块均可直接浏览、筛选与搜索，不支持在线修改</li>'+
        '<li><b>导出</b>：右上角「导出数据」可下载物料 / 供应商 / 排序 / 政策 CSV 或全量 JSON</li>'+
        '<li><b>更新节奏</b>：数据由维护者每周更新并发布，页面刷新即为最新版</li>'+
        '<li><b>数据说明</b>：标「待核验」的条目为公开渠道整理，商务使用前须复核</li>'
        :
        '<li><b>查阅</b>：五个板块任意切换；筛选、搜索即时生效</li>'+
        '<li><b>单条修改</b>：右上「编辑模式」开启后，分类可增删改，物料/供应商可逐条编辑</li>'+
        '<li><b>批量修改</b>：编辑模式 →「批量导入」→ 下载编辑包 → Excel 改完 → 上传 CSV 合并</li>'+
        '<li><b>导出</b>：右上「导出数据」下载 CSV / JSON；改动默认存本机浏览器</li>'+
        '<li><b>发布</b>：改动确认后用发布脚本生成只读版，再推送仓库更新线上</li>')+
      '</ul><p class="hint" style="margin-top:10px">'+esc(META.dataNote||'')+'</p></div></div>';
    $('sec-overview').innerHTML=h;
    function kpi(l,v,u,f){ return '<div class="kpi"><div class="lb">'+esc(l)+'</div><div class="vl">'+v+'<small>'+esc(u)+'</small></div><div class="ft">'+esc(f)+'</div></div>'; }
    function ent(tab,icon,ti,d,meta){ return '<div class="ent" data-act="tab" data-tab="'+tab+'">'+
      '<div class="ent-h"><span class="ent-ic">'+iconSvg(icon)+'</span><span class="ent-t">'+esc(ti)+'</span><span class="ent-a">→</span></div>'+
      '<p class="ent-d">'+esc(d)+'</p><div class="ent-f">'+esc(meta)+'</div></div>'; }
    function pbar(l,v,p,tone){ return '<div class="pbar"><div class="pb-h"><span>'+esc(l)+'</span><b>'+esc(v)+'</b></div><div class="pb-t"><i class="'+(tone||'')+'" style="width:'+Math.max(2,Math.min(100,p))+'%"></i></div></div>'; }
  }

  function renderMaterials(){
    $('sec-materials').innerHTML='<div class="mat-layout"><div class="tree" id="tree">'+treeHtml()+'</div><div class="detail" id="detail">'+detailHtml(ST.leaf)+'</div></div>';
  }

  /* ---------------- 供应商速览（仅相关工厂）/ 评分规则 ---------------- */
  function rankRuleHtml(code){
    var w=(RULE.weights||[]).map(function(x){ return '<li><b>'+esc(x.k)+' · '+x.w+'%</b> — '+esc(x.note)+'</li>'; }).join('');
    return '<h3>供应商综合评分规则</h3>'+
      '<p class="hint">适用于全部最小分类。'+esc(code||'')+' 的排序由生成脚本计算，每周定时更新时重算。</p>'+
      '<ul class="ul">'+w+'</ul><div class="divider"></div>'+
      '<p class="hint">加成：原人工精选供应商 +'+(RULE.bonusCore||8)+' 分。'+esc(RULE.bonusChannelNote||'')+'</p>'+
      '<p class="hint" style="margin-top:8px">'+esc(SMETA.scaleNote||'')+'</p>'+
      '<p class="hint" style="margin-top:8px;color:#a9630f">'+esc(RULE.disclaimer||'')+'</p>'+
      '<div class="divider"></div><div class="row"><div class="sp"></div><button class="btn" data-act="close">知道了</button></div>';
  }
  function supQuickHtml(id, code){
    var s=supMap()[id]||{}, lf=findLeaf(code)||{name:code}, rows=poolOf(code), row=null, rank=0;
    rows.forEach(function(x,i){ if(x[0]===id){ row=x; rank=i+1; } });
    var rp=relatedPlants(s,code);
    function ff(k,v){ return '<div class="fld"><span class="k">'+esc(k)+'</span><span class="v">'+esc(v||'—')+'</span></div>'; }
    var h='<h3>供应商速览 · '+esc(s.n||id)+'</h3>'+
      '<p class="hint" style="margin-bottom:12px">仅展示与「'+esc(code+' '+lf.name)+'」相关的工厂 / 基地。完整档案（营收、联系方式、全部工厂）在「供应商资源清单」板块查看。</p>'+
      '<div class="row" style="gap:6px"><span class="badge '+(s.kind===2?'p':'b')+'">'+kindLabel(s.kind)+'</span>'+
      '<span class="badge b">'+esc(s.ct||'')+'</span>'+
      (row?'<span class="badge g">综合 '+row[1]+' 分 · 本类第 '+rank+' 名</span>':'')+
      (s.verified?'<span class="badge g">已核验</span>':'<span class="badge a">待核验</span>')+'</div>'+
      '<div class="flds" style="margin-top:12px">'+ff('英文名',s.en)+ff('总部',s.hq)+
      ff('规模分',row?row[2]:'')+ff('价格优势分',row?row[3]:'')+ff('供货时效分',row?row[4]:'')+ff('品类匹配分',row?row[5]:'')+
      ff('官网',s.web)+ff('供货半径',s.proximity)+ff('认证',(s.certs||[]).join(' / '))+ff('数据来源',s.source)+'</div>'+
      '<div class="divider"></div><div class="blk-t" style="font-size:13px">相关工厂 · 工艺与产品'+
      (rp.exact?'':'（该主体未逐厂标注可供物料，以下为全部基地，需按实际确认）')+'</div>';
    if(!rp.list.length) h+='<div class="empty">暂无工厂信息，需补录</div>';
    rp.list.forEach(function(p){
      h+='<div class="plant"><div class="ph"><span class="badge b">'+esc(p.country)+'</span>'+esc(p.city)+
         ((p.mats||[]).indexOf(code)>=0?'<span class="badge g">对应本类</span>':'')+'</div>'+
         '<div class="pa">工艺：'+esc(p.proc||'—')+'</div><div class="pa">产品：'+esc(p.prod||'—')+'</div>'+
         ((p.mats||[]).length?'<div class="pm">可供：'+(p.mats||[]).map(function(c2){var l2=findLeaf(c2);return esc(c2)+(l2?' '+l2.name:'');}).join(' · ')+'</div>':'')+
         (p.note?'<div class="pa">'+esc(p.note)+'</div>':'')+'</div>';
    });
    if(s.note) h+='<p class="hint" style="background:var(--amber-soft);padding:8px 10px;border-radius:8px;margin:8px 0">'+esc(s.note)+'</p>';
    h+='<div class="divider"></div><div class="row"><button class="btn sm" data-act="gosupfull" data-id="'+id+'" data-code="'+code+'">查看完整档案（可选）</button><div class="sp"></div><button class="btn" data-act="close">关闭</button></div>';
    return h;
  }
  function supCardHtml(s){
    var open=!!ST.supOpen[s.id];
    var h='<div class="sup-c'+(open?' open':'')+'"><div class="sup-h" data-act="supopen" data-id="'+s.id+'">'+
      '<div class="av">'+esc(s.n.slice(0,2))+'</div><div style="flex:1;min-width:0"><div class="nm">'+esc(s.n)+'</div><div class="en">'+esc(s.en)+'</div>'+
      '<div class="row" style="margin-top:5px;gap:5px"><span class="badge b">'+esc(s.ct)+'</span><span class="badge '+(s.kind===2?'p':'')+'">'+kindLabel(s.kind)+'</span><span class="badge '+(s.status==='合格'?'g':(s.status==='已接触'?'p':''))+'">'+esc(s.status)+'</span><span class="badge '+(s.risk==='低'?'g':(s.risk==='高'?'r':'a'))+'">风险'+esc(s.risk)+'</span>'+(s.verified?'<span class="badge g">已核验</span>':'<span class="badge a">待核验</span>')+'</div></div>'+
      '<span class="hint">'+(open?'收起 ▴':'展开 ▾')+'</span></div><div class="sup-b">';
    h+='<div class="kv">'+
      kv('总部',s.hq)+kv('成立',s.founded)+kv('员工规模',s.emp)+kv('营收',s.rev)+
      '<div><div class="k">官网</div><div class="v">'+(s.web?('<a href="https://'+esc(s.web.split(' ')[0])+'" target="_blank" rel="noopener">'+esc(s.web)+'</a>'):'—')+'</div></div>'+
      kv('邮箱',s.mail)+kv('电话',s.tel)+kv('VAT 号',s.vat)+
      kv('账期',s.payment)+kv('币种',s.currency)+kv('供货半径',s.proximity)+kv('认证',(s.certs||[]).join(' / '))+
      '</div>';
    if(s.note) h+='<p class="hint" style="background:var(--amber-soft);padding:8px 10px;border-radius:8px;margin:6px 0 10px">'+esc(s.note)+'</p>';
    h+='<div class="blk-t" style="font-size:12.5px">生产工厂 × 可供物料对应关系</div>';
    (s.plants||[]).forEach(function(p){
      h+='<div class="plant"><div class="ph"><span class="badge b">'+esc(p.country)+'</span>'+esc(p.city)+'</div><div class="pa">'+esc(p.addr)+'</div>'+
         (p.proc?'<div class="pa">工艺：'+esc(p.proc)+'</div>':'')+
         (p.prod?'<div class="pa">产品：'+esc(p.prod)+'</div>':'')+
         ((p.mats||[]).length?'<div class="pm">可供：'+(p.mats||[]).map(function(c){var l=findLeaf(c);return esc(c)+(l?' ' + l.name:'');}).join(' · ')+'</div>':'<div class="pa">（销售 / 服务 / 仓储主体，或工厂可供物料待补录）</div>')+
         (p.note?'<div class="pa">'+esc(p.note)+'</div>':'')+'</div>';
    });
    h+='<div class="row" style="margin-top:10px"><span class="hint">可供分类：'+(s.scope||[]).join(', ')+'</span><div class="sp"></div>'+
       (ST.admin?'<button class="btn sm" data-act="editsup" data-id="'+s.id+'">编辑</button>':'')+
       '<span class="hint">来源：'+esc(s.source||'')+'</span></div>';
    h+='</div></div>';
    return h;
    function kv(k,v){ return '<div><div class="k">'+esc(k)+'</div><div class="v">'+esc(v||'—')+'</div></div>'; }
  }
  function supListHtml(){
    var sm=getSup(), q=ST.supQ.toLowerCase(), out=sm.filter(function(s){
      if(ST.supCountry && s.ct.indexOf(ST.supCountry)<0) return false;
      if(ST.supStatus && s.status!==ST.supStatus) return false;
      if(ST.supKind && String(s.kind)!==ST.supKind) return false;
      if(ST.supCat && (s.scope||[]).indexOf(ST.supCat)<0 && !(s.plants||[]).some(function(p){return (p.mats||[]).indexOf(ST.supCat)>=0;})) return false;
      if(q && (s.n+s.en+s.hq+(s.scope||[]).join('')+(s.certs||[]).join('')).toLowerCase().indexOf(q)<0) return false;
      return true;
    });
    return out.length?out.map(supCardHtml).join(''):'<div class="empty">没有匹配的供应商，试试清空筛选条件</div>';
  }
  function renderSuppliers(){
    var countries=[]; getSup().forEach(function(s){ var c=s.ct.split('/')[0]; if(countries.indexOf(c)<0)countries.push(c); }); countries.sort();
    var h='<div class="card"><div class="row"><div><h2>供应商资源清单</h2><p class="desc" style="margin:0">共 '+getSup().length+' 家（代理商 '+getSup().filter(function(s){return s.kind===2;}).length+' 家 / '+ (SMETA.plantTotal||0) +' 个工厂与基地）· 每个最小分类另有 20 家综合排序，见「物料分类及科普」</p></div><div class="sp"></div>'+
      (ST.admin?'<button class="btn sm" data-act="ex-ov">导出本地修改</button>':'')+'<button class="btn sm" data-act="ex-sup">导出 CSV</button></div>'+
      '<div class="row" style="margin-top:14px">'+
      '<input class="srch" id="supQ" data-filter="supQ" placeholder="搜索名称 / 国家 / 分类 / 认证" value="'+esc(ST.supQ)+'">'+
      '<select class="srch" data-filter="supCountry"><option value="">全部国家</option>'+countries.map(function(c){return '<option value="'+esc(c)+'"'+(ST.supCountry===c?' selected':'')+'>'+esc(c)+'</option>';}).join('')+'</select>'+
      '<select class="srch" data-filter="supKind"><option value="">全部类型</option><option value="1"'+(ST.supKind==='1'?' selected':'')+'>生产商</option><option value="2"'+(ST.supKind==='2'?' selected':'')+'>代理商 / 分销商</option></select>'+
      '<select class="srch" data-filter="supStatus"><option value="">全部状态</option>'+['合格','已接触','潜在','战略','淘汰'].map(function(c){return '<option value="'+c+'"'+(ST.supStatus===c?' selected':'')+'>'+c+'</option>';}).join('')+'</select>'+
      '<select class="srch" data-filter="supCat"><option value="">全部分类</option>'+leaves().map(function(l){return '<option value="'+esc(l.code)+'"'+(ST.supCat===l.code?' selected':'')+'>'+esc(l.code)+' '+esc(l.name)+'</option>';}).join('')+'</select>'+
      '<button class="btn sm" data-act="supreset">清空筛选</button></div>'+
      '<p class="hint" style="margin:8px 0 0">'+noteFlag('待核验：营收/规模/联系方式')+' 除标注「已核验」者外，营收、员工规模、邮箱电话均为公开渠道整理，商务使用前须团队复核。</p>'+
      '</div><div class="grid" id="supList" style="margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">'+supListHtml()+'</div>';
    $('sec-suppliers').innerHTML=h;
  }

  function polHtml(p){
    var today=new Date(), tl=p.timeline||[], nextIdx=-1;
    tl.forEach(function(t,i){ if(nextIdx<0 && days(t.d)>0) nextIdx=i; });
    var next=tl[nextIdx], dd=next?days(next.d):null;
    var h='<div class="pol" id="pol-'+esc(p.id)+'"><div class="pol-h"><div style="flex:1;min-width:240px"><div class="cd">'+esc(p.code)+'</div><h3>'+esc(p.title)+'</h3>'+
      '<div class="meta">'+esc(p.en)+' · '+esc(p.authority)+' · '+esc(p.cat)+'</div></div>'+
      '<div class="row" style="gap:6px"><span class="badge '+(p.cat==='趋势提示'?'p':(p.status.indexOf('已')>=0?'g':'b'))+'">'+esc(p.status)+'</span>'+
      (p.id==='T01'?'':(dd!==null?'<span class="countdown'+(dd>180?' ok':'')+'">'+(dd<=0?'已生效':dd+' 天后 · '+esc(next.d))+'</span>':''))+
      (p.verified?'<span class="badge g">时间点已核查</span>':'')+'</div></div>';
    h+='<div class="tl">'+tl.map(function(t,i){
      var d=days(t.d), past=d!==null&&d<=0;
      return '<div class="tl-i '+(past?'past':'')+(i===nextIdx?' next':'')+'"><div class="ln"></div><div class="dt">'+esc(t.d)+'</div><div class="pt"></div><div class="tt">'+esc(t.t)+'</div></div>';
    }).join('')+'</div>';
    h+='<div class="pol-g">'+
      box('关键要求',p.keyReq,'')+
      box('对集团匈牙利区域的采购侧影响',p.impact,'impact')+
      box('建议动作',p.actions,'action')+
      '<div class="pol-box"><div class="bt">来源与核验</div><div style="font-size:12px;color:#3a3a3c">'+esc(p.source||'—')+'</div>'+
      (p.note?'<div style="font-size:12px;color:#a9630f;margin-top:7px;background:var(--amber-soft);padding:7px 9px;border-radius:7px">'+esc(p.note)+'</div>':'')+
      (p.url?'<div style="margin-top:8px"><a href="'+esc(p.url)+'" target="_blank" rel="noopener">查看原文 ↗</a></div>':'')+'</div>'+
      '</div></div>';
    return h;
    function box(t,list,cls){ return '<div class="pol-box '+(cls||'')+'"><div class="bt">'+esc(t)+'</div><ul>'+(list||[]).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>'; }
  }
  var FAM=[
    {k:'材质与批次',re:/材质|EN 10204|CoA|分析证书|材质证明/},
    {k:'化学品 SDS/CLP',re:/SDS|MSDS|CLP|VOC|ADR|危险|安全数据/},
    {k:'REACH/RoHS/IMDS',re:/REACH|SVHC|RoHS|IMDS|PFAS|邻苯|限用物质/},
    {k:'体系与 PPAP',re:/IATF|PPAP|ISO 9001|ISO 14001|准入/},
    {k:'CE/ECE 认证',re:/CE|ECE|型式认证|ATEX|PED|UN R179/},
    {k:'校准与计量',re:/校准|检定|17025|BFKH|MID|NAWID|溯源/},
    {k:'碳与循环',re:/CBAM|碳足迹|电池护照|ELV|再生|PPWR|EPR|F-gas/},
    {k:'原产地与其他',re:/原产地|颜色|包装|试验报告|验证报告|声明/}
  ];
  function mxHtml(){
    var lf=leaves();
    var sel='<div class="row" style="margin-bottom:14px"><label class="hint">选择最小分类，生成下单前核对清单：</label><select class="srch" data-filter="mxCat" style="min-width:280px">'+
      lf.map(function(l){return '<option value="'+esc(l.code)+'"'+(ST.mxCat===l.code?' selected':'')+'>'+esc(l.code)+' · '+esc(l.name)+'</option>';}).join('')+'</select></div>';
    var m=getMat(ST.mxCat), l=findLeaf(ST.mxCat);
    var ck='<div class="card" style="box-shadow:none;background:var(--blue-soft);margin-bottom:16px"><div class="blk-t">'+esc(ST.mxCat)+' '+esc(l?l.name:'')+' · 下单前合规文件核对清单</div>'+
      (m.docs||[]).map(function(d,i){ var k=ST.mxCat+'_'+i, on=!!ST.checks[k]; return '<div class="doc-i'+(on?' ck':'')+'" data-act="doc" data-code="'+ST.mxCat+'" data-i="'+i+'" style="background:#fff"><span class="bx">'+(on?'✓':'')+'</span><span><span class="nm">'+esc(d)+'</span>'+docWhy(d)+'</span></div>'; }).join('')+
      '<p class="hint" style="margin-top:8px;color:var(--blue-deep)">勾选状态保存在本机浏览器，用于下单前自查；换设备不会同步，正式流程请以 SRM 为准。</p></div>';
    var rows='';
    getCat().forEach(function(a){ (a.children||[]).forEach(function(b){
      rows+='<tr><td class="cd" rowspan="'+((b.children||[]).length||1)+'"><b>'+esc(b.code)+'</b><br>'+esc(b.name)+'</td>';
      var kids=b.children||[];
      if(!kids.length) rows+='<td class="cd">—</td>'+FAM.map(function(){return '<td></td>';}).join('')+'</tr>';
      kids.forEach(function(c,idx){
        if(idx>0) rows+='<tr>';
        var m2=getMat(c.code), ds=(m2.docs||[]).join(' | ');
        rows+='<td class="cd">'+esc(c.code)+' '+esc(c.name)+'</td>'+FAM.map(function(f){return '<td style="text-align:center">'+(f.re.test(ds)?'<span class="tick">●</span>':'')+'</td>';}).join('')+'</tr>';
      });
    });});
    var tbl='<div class="tw" style="max-height:560px"><table class="mx"><thead><tr><th style="min-width:110px">二级分类</th><th style="min-width:180px">最小分类</th>'+FAM.map(function(f){return '<th style="min-width:92px">'+esc(f.k)+'</th>';}).join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
    return sel+ck+'<p class="legend">● 表示该最小分类必备该类文件。矩阵由物料档案的 docs 字段自动聚合，分类或文件变更会同步更新。'+noteFlag('合规卡口')+'</p>'+tbl;
  }
  function renderPolicies(){
    var h='<div class="card"><div class="row"><div><h2>欧盟政策</h2><p class="desc" style="margin:0">政策时间线按 2026-11 最新法规文本核对；「还有几天」由前端按当前日期自动计算</p></div><div class="sp"></div><button class="btn sm" data-act="ex-pol">导出 CSV</button></div>'+
      '<div class="subtabs" style="margin-top:14px"><button class="subtab'+(ST.policySub==='read'?' act':'')+'" data-act="psub" data-v="read">① 汽车行业政策及解读</button><button class="subtab'+(ST.policySub==='matrix'?' act':'')+'" data-act="psub" data-v="matrix">② 物料采购要求（按最小分类）</button></div>'+
      '<div id="polBody">'+(ST.policySub==='read'?POL.map(polHtml).join(''):mxHtml())+'</div></div>';
    $('sec-policies').innerHTML=h;
  }

  function renderDashboard(){
    var lf=leaves(), sm=getSup(), l2=l2list(), smMap=supMap();
    var pP=lf.filter(function(x){return x.l1==='P';}).length, pN=lf.length-pP;
    var selfN=lf.filter(function(x){return getMat(x.code).self;}).length;
    var pendSup=sm.filter(function(s){return !s.verified;}).length;
    var pendMat=lf.filter(function(x){return !getMat(x.code).v;}).length;
    var trN=sm.filter(function(s){return s.kind===2;}).length;
    var plantN=sm.reduce(function(a,s){return a+(s.plants||[]).length;},0);
    var rankN=lf.reduce(function(a,l){return a+poolOf(l.code).length;},0);
    var cover=lf.filter(function(l){return !getMat(l.code).self;}).map(function(l){
      var p=poolOf(l.code);
      return { code:l.code, l:l.code+' '+l.name, v:p.length,
        tr:p.filter(function(x){return x[6]===2;}).length,
        avg:p.length?Math.round(p.reduce(function(s,x){return s+x[1];},0)/p.length):0,
        vf:p.filter(function(x){return smMap[x[0]]&&smMap[x[0]].verified;}).length };
    });

    var h='<div class="card"><div class="ov-hd"><div><h2>数据总览与分析</h2><p class="desc">汇总分类、物料、供应商与政策四类数据 · 可视化为参考口径，商务决策前请以明细为准</p></div><div class="sp"></div>'+
      '<button class="btn sm" data-act="ex-mat">物料 CSV</button><button class="btn sm" data-act="ex-sup">供应商 CSV</button><button class="btn sm" data-act="ex-rank">排序 CSV</button><button class="btn sm pri" data-act="ex-all">全量 JSON</button></div></div>';

    h+='<div class="grid g4 ov-kpi">'+
      k('最小分类',lf.length,'生产性 '+pP+' · 非生产性 '+pN+' · 内部配套 '+selfN)+
      k('供应商',sm.length,'生产商 '+(sm.length-trN)+' · 代理商 '+trN)+
      k('工厂 / 基地',plantN,'平均每家 '+(Math.round(plantN/sm.length*10)/10)+' 个')+
      k('供应商排序条目',rankN,'每类 20 家 · 参考模型')+
      '</div>';

    /* 第一行：分类结构 / 渠道构成 / 数据核验 */
    var trPct=Math.round(trN/sm.length*100);
    h+='<div class="grid g3" style="margin-top:16px">'+
      '<div class="card"><h2>分类结构</h2><p class="desc">按最小分类计</p>'+
      donut([{v:pP,c:'#007aff',n:'生产性物料'},{v:pN,c:'#e8912a',n:'非生产性物料'}],pP+pN,'最小类')+
      '<div class="lgd">'+lgd('#007aff','生产性物料',pP+' · '+Math.round(pP/lf.length*100)+'%')+lgd('#e8912a','非生产性物料',pN+' · '+Math.round(pN/lf.length*100)+'%')+
      '<div class="lgd-i"><span class="sw" style="background:#c7c7cc"></span>其中内部配套'+'<span class="n">'+selfN+'</span></div></div></div>'+
      '<div class="card"><h2>供应商渠道构成</h2><p class="desc">生产商直供 vs 代理商 / 分销商</p>'+
      donut([{v:sm.length-trN,c:'#2eaa5e',n:'生产商'},{v:trN,c:'#7d5ce0',n:'代理商'}],sm.length,'家')+
      '<div class="lgd">'+lgd('#2eaa5e','生产商',(sm.length-trN)+' · '+(100-trPct)+'%')+lgd('#7d5ce0','代理商 / 分销商',trN+' · '+trPct+'%')+'</div>'+
      '<p class="hint" style="margin-top:8px">非生产性物料（计量、低耗、固资）以区域代理与本地贸易商为主，属正常渠道结构。</p></div>'+
      '<div class="card"><h2>数据核验进度</h2><p class="desc">标「待核验」的条目不可直接用于定点</p>'+
      pbar('物料档案',(lf.length-pendMat)+' / '+lf.length,Math.round((lf.length-pendMat)/lf.length*100),'a')+
      pbar('供应商',(sm.length-pendSup)+' / '+sm.length,Math.round((sm.length-pendSup)/sm.length*100),'b')+
      pbar('每类候选覆盖',rankN+' 条 / '+(lf.length-selfN)+' 类',100,'g')+
      '<p class="hint" style="margin-top:10px">平均综合分 '+(Math.round(cover.reduce(function(s,x){return s+x.avg;},0)/(cover.length||1)))+' / 100</p></div>'+
      '</div>';

    /* 第二行：二级分类物料数 / 国别分布 */
    var ctry={}; sm.forEach(function(s){var c=String(s.ct||'—').split('/')[0]; ctry[c]=(ctry[c]||0)+1;});
    var cs=Object.keys(ctry).map(function(c){return {l:c,v:ctry[c]};}).sort(function(a,b){return b.v-a.v;}).slice(0,10);
    h+='<div class="grid g2" style="margin-top:16px">'+
      '<div class="card"><h2>各二级分类物料数</h2><p class="desc">共 '+l2.length+' 个二级分类，用于判断覆盖是否均衡</p>'+
      hbars(l2.map(function(x){return {l:x.code+' '+x.name.replace(/ ·.*/,''),v:x.n};}),'blue')+'</div>'+
      '<div class="card"><h2>供应商国别分布</h2><p class="desc">按总部 / 注册国别统计，前 10 位</p>'+
      hbars(cs,'purple')+'</div>'+
      '</div>';

    /* 第三行：准入状态 / 覆盖风险 */
    var stat={}; sm.forEach(function(s){stat[s.status]=(stat[s.status]||0)+1;});
    var order=['合格','战略','已接触','潜在','淘汰'].filter(function(x){return stat[x];});
    var tone={'合格':'#2eaa5e','战略':'#007aff','已接触':'#e8912a','潜在':'#8e8e93','淘汰':'#e5484d'};
    var lowV=cover.filter(function(x){return x.vf<3;}).sort(function(a,b){return a.vf-b.v;});
    h+='<div class="grid g2" style="margin-top:16px">'+
      '<div class="card"><h2>供应商准入状态</h2><p class="desc">合格 / 战略为可用主源，潜在需先审核</p>'+
      seg(order.map(function(s){return {n:s,v:stat[s],c:tone[s]||'#8e8e93'};}),sm.length)+
      '<div class="lgd" style="margin-top:12px">'+order.map(function(s){return lgd(tone[s]||'#8e8e93',s,stat[s]+' 家 · '+Math.round(stat[s]/sm.length*100)+'%');}).join('')+'</div></div>'+
      '<div class="card"><h2>覆盖风险 · 已核验供应商不足</h2><p class="desc">已核验候选少于 3 家的最小分类，定点前须优先做实地审核</p>'+
      '<div class="risk-list">'+(lowV.length?lowV.slice(0,10).map(function(x){
        return '<div class="risk-i"><span class="rk-cd mono">'+esc(x.code)+'</span><span class="rk-n">'+esc(x.l.replace(/^\S+\s/,''))+'</span><span class="risk-v">'+x.vf+' 家已核验</span></div>';
      }).join(''):'<div class="empty">无</div>')+'</div>'+
      (lowV.length>10?'<p class="hint">另有 '+(lowV.length-10)+' 个分类，详见「供应商资源清单」筛选项</p>':'')+
      '</div></div>';

    /* 政策倒计时 */
    var soon=[]; POL.forEach(function(p){ (p.timeline||[]).forEach(function(t){ var d=days(t.d); if(d!==null&&d>0&&d<400) soon.push({d:d,p:p,t:t}); }); });
    soon.sort(function(a,b){return a.d-b.d;});
    h+='<div class="card" style="margin-top:16px"><h2>政策落地倒计时</h2><p class="desc">未来 12 个月内待生效节点，按临近程度排序</p>'+
      (soon.length?'<div class="tw"><table><thead><tr><th>倒计时</th><th>日期</th><th>政策</th><th>节点</th><th>类别</th></tr></thead><tbody>'+
      soon.slice(0,14).map(function(x){return '<tr><td><span class="countdown'+(x.d>90?' ok':'')+'">'+x.d+' 天</span></td><td class="mono">'+esc(x.t.d)+'</td><td class="wrap">'+esc(x.p.title)+'</td><td class="wrap">'+esc(x.t.t)+'</td><td>'+esc(x.p.cat)+'</td></tr>';}).join('')+
      '</tbody></table></div>':'<div class="empty">暂无 12 个月内节点</div>')+'</div>';

    /* 明细 */
    h+='<div class="card" style="margin-top:16px"><div class="ov-hd"><div><h2>物料明细</h2><p class="desc">全量 '+lf.length+' 条 · 可导出后在 Excel 中筛选</p></div></div>'+
      '<div class="tw" style="max-height:460px"><table><thead><tr><th>编码</th><th>最小分类</th><th>英文名</th><th>二级</th><th>合规文件</th><th>候选数</th><th>采购周期</th><th>参考单价</th><th>核验</th></tr></thead><tbody>'+
      lf.map(function(l){var m=getMat(l.code);return '<tr><td class="mono">'+esc(l.code)+'</td><td>'+esc(l.name)+'</td><td class="wrap">'+esc(m.en||'')+'</td><td>'+esc(l.l2name)+'</td><td>'+(m.docs||[]).length+'</td><td>'+(m.self?'—':poolOf(l.code).length)+'</td><td>'+esc(m.lt||'—')+'</td><td>'+esc(m.price||'—')+'</td><td>'+(m.v?'<span class="badge g">已核验</span>':'<span class="badge a">待核验</span>')+'</td></tr>';}).join('')+
      '</tbody></table></div></div>';
    $('sec-dashboard').innerHTML=h;

    function k(l,v,f){return '<div class="kpi"><div class="lb">'+esc(l)+'</div><div class="vl">'+v+'</div><div class="ft">'+esc(f)+'</div></div>';}
    function lgd(c,n,v){return '<div class="lgd-i"><span class="sw" style="background:'+c+'"></span>'+esc(n)+'<span class="n">'+esc(v)+'</span></div>';}
    function donut(items,total,unit){
      var acc=0, segs=items.filter(function(x){return x.v>0;}).map(function(x){
        var a=acc/total*100, b=(acc+x.v)/total*100; acc+=x.v;
        return x.c+' '+a+'% '+b+'%';
      }).join(',');
      return '<div class="donut-wrap"><div class="donut" style="background:conic-gradient('+segs+')"><div class="donut-c">'+total+'<small>'+esc(unit)+'</small></div></div></div>';
    }
    function hbars(data,tone){
      if(!data.length) return '<div class="empty">无数据</div>';
      var mx=Math.max.apply(null,data.map(function(x){return x.v;}))||1;
      return '<div class="hbars">'+data.map(function(x){
        return '<div class="hb"><span class="hb-l" title="'+esc(x.l)+'">'+esc(x.l)+'</span><span class="hb-t"><i class="'+tone+'" style="width:'+Math.max(3,Math.round(x.v/mx*100))+'%"></i></span><b class="hb-v">'+x.v+'</b></div>';
      }).join('')+'</div>';
    }
    function seg(items,total){
      return '<div class="seg">'+items.map(function(x){
        return '<i style="width:'+(x.v/total*100)+'%;background:'+x.c+'" title="'+esc(x.n+' '+x.v)+'"></i>';
      }).join('')+'</div>';
    }
    function pbar(l,v,p,tone){ return '<div class="pbar"><div class="pb-h"><span>'+esc(l)+'</span><b>'+esc(v)+'</b></div><div class="pb-t"><i class="'+(tone||'')+'" style="width:'+Math.max(2,Math.min(100,p))+'%"></i></div></div>'; }
  }

  /* ---------------- 编辑模式编辑 ---------------- */
  function cloneCat(){ OV.cat=JSON.parse(JSON.stringify(getCat())); saveOV(); }
  function walkCat(fn){ (OV.cat||(cloneCat(),OV.cat)).forEach(function(a){ fn(a,null,null); (a.children||[]).forEach(function(b){ fn(b,a,null); (b.children||[]).forEach(function(c){ fn(c,a,b); }); }); }); }
  function findNode(code){ var r=null; walkCat(function(n,a,b){ if(n.code===code) r={n:n,a:a,b:b}; }); return r; }
  function emptyMat(name,en){ return {n:name||'新物料',en:en||'',icon:'box',def:'（待补充：这是什么）',use:['（待补充：应用场景）'],sup:[],caut:['待补充','待补充','待补充','待补充'],docs:['待补充'],hs:'',cert:'',lt:'',unit:'',price:'',v:false,f:false}; }
  function dlgCatAdd(level,code){
    if(!OV.cat) cloneCat();
    var t=level===2?'新增二级分类':'新增最小分类（三级）';
    var psel=level===2?'<div class="fm"><label>归属一级分类</label><select id="f_parent">'+OV.cat.map(function(a){return '<option value="'+esc(a.code)+'">'+esc(a.code)+' · '+esc(a.name)+'</option>';}).join('')+'</select></div>':'';
    modal('<h3>'+t+'</h3>'+psel+fld('编码（如 P7 / P7-01，勿与已有重复）','f_code','')+fld('中文名称','f_n','')+fld('英文名称','f_en','')+
      '<p class="hint">编码一旦使用请勿复用，历史数据会串。新增最小分类会自动生成一份空白物料档案骨架，可在详情页补齐。</p>'+
      '<div class="row" style="margin-top:14px"><button class="btn pri" data-act="cataddsave" data-level="'+level+'" data-code="'+esc(code||'')+'">保存</button><button class="btn ghost" data-act="close">取消</button></div>');
  }
  function dlgCatRen(code){
    var o=findNode(code); if(!o)return;
    modal('<h3>重命名分类</h3>'+fld('中文名称','f_n',o.n.name)+fld('英文名称','f_en',o.n.en||'')+
      '<div class="row" style="margin-top:14px"><button class="btn pri" data-act="catrensave" data-code="'+esc(code)+'">保存</button><button class="btn ghost" data-act="close">取消</button></div>');
  }
  function dlgCatDel(code){
    var o=findNode(code); if(!o)return;
    modal('<h3>删除分类</h3><p>确认删除 <b>'+esc(o.n.name)+'（'+esc(code)+'）</b>？其下所有子分类将一并从分类树移除。</p>'+
      '<p class="hint" style="color:var(--red)">此操作只影响本机浏览器的分类树；导出修改并合并入库后才会对团队生效。</p>'+
      '<div class="row" style="margin-top:14px"><button class="btn pri" style="background:var(--red);border-color:var(--red)" data-act="catdelsave" data-code="'+esc(code)+'">确认删除</button><button class="btn ghost" data-act="close">取消</button></div>');
  }
  function dlgMat(code){
    var m=getMat(code);
    modal('<h3>编辑物料档案 · '+esc(code)+'</h3>'+
      fld('中文名称','f_n',m.n)+fld('英文名 / 示意图类型(icon)','f_en',m.en)+fld('定义','f_def',m.def,true)+
      fld('应用场景（每行一条）','f_use',(m.use||[]).join('\n'),true)+
      fld('采购注意事项（每行一条，建议 4 条）','f_caut',(m.caut||[]).join('\n'),true)+
      fld('必备合规文件（每行一条）','f_docs',(m.docs||[]).join('\n'),true)+
      fld('供应商 ID（逗号分隔，如 S01,S02）','f_sup',(m.sup||[]).join(','))+
      '<div class="grid g2">'+fld('HS 编码','f_hs',m.hs)+fld('认证要求','f_cert',m.cert)+fld('采购周期','f_lt',m.lt)+fld('参考单价','f_price',m.price)+'</div>'+
      fld('示意图类型','f_icon',m.icon||'box')+
      '<div class="row" style="margin-top:14px"><button class="btn pri" data-act="matsave" data-code="'+esc(code)+'">保存</button><button class="btn ghost" data-act="close">取消</button></div>');
  }
  function dlgSup(id){
    var s=getSup().filter(function(x){return x.id===id;})[0]; if(!s)return;
    modal('<h3>编辑供应商 · '+esc(s.n)+'</h3><div class="grid g2">'+
      fld('名称','f_n',s.n)+fld('英文名','f_en',s.en)+fld('国家','f_ct',s.ct)+fld('总部','f_hq',s.hq)+
      fld('成立','f_founded',s.founded)+fld('员工规模','f_emp',s.emp)+fld('营收','f_rev',s.rev)+fld('VAT 号','f_vat',s.vat)+
      fld('官网','f_web',s.web)+fld('邮箱','f_mail',s.mail)+fld('电话','f_tel',s.tel)+fld('准入状态','f_status',s.status)+
      '</div>'+fld('风险评级（低/中/高）','f_risk',s.risk)+fld('认证（逗号分隔）','f_certs',(s.certs||[]).join(','))+fld('备注','f_note',s.note,true)+
      '<p class="hint">提示：核实后请把来源写进备注，并在数据文件中将 verified 置为 true。</p>'+
      '<div class="row" style="margin-top:14px"><button class="btn pri" data-act="supsave" data-id="'+esc(id)+'">保存</button><button class="btn ghost" data-act="close">取消</button></div>');
  }
  function v(id){ var e=$(id); return e?e.value.trim():''; }
  function lines(id){ return v(id).split(/[\n；;]+/).map(function(x){return x.trim();}).filter(Boolean); }

  /* ---------------- 备注面板 ---------------- */
  function renderNotes(){
    if(!SHOW_NOTES) return;
    var cnt=$('noteCnt'), body=$('drBody'), btn=$('btnNotes');
    if(btn) btn.style.display='';
    if(cnt){ cnt.textContent=NOTES.length; cnt.style.display=''; }
    if(!body) return;
    body.innerHTML=NOTES.map(function(n){
      var t=n.t==='待确认'||n.t==='待核验'||n.t==='待补'||n.t==='风险提示'?'t3':(n.t==='更正'||n.t==='接入'||n.t==='结论'?'t2':'');
      return '<div class="note-item '+t+'"><div class="nt"><span class="badge">'+esc(n.s)+'</span><span class="badge '+(t==='t3'?'r':(t==='t2'?'b':'a'))+'">'+esc(n.t)+'</span></div><div class="nx">'+esc(n.x)+'</div></div>';
    }).join('')||'<div class="empty">暂无备注</div>';
  }

  /* ---------------- 渲染调度 ---------------- */
  function render(){
    var ti=$('hdTitle');
    if(ti) ti.innerHTML=esc(TITLE)+'<span class="hd-tag'+(PUBLIC?' pub':'')+'">'+esc(TAG)+'</span>';
    $('hdMeta').textContent=(ORG?ORG+' · ':'')+(META.version||'')+' · 更新 '+(META.updatedAt||'');
    var ba=$('btnAdmin'), bn=$('btnNotes'), bb=$('btnBatch');
    if(ba){ ba.style.display=CAN_EDIT?'':'none'; ba.className='btn'+(ST.admin?' on':''); ba.textContent=ST.admin?'编辑模式 · 开':'编辑模式'; }
    if(bn) bn.style.display=SHOW_NOTES?'':'none';
    if(bb) bb.style.display=(CAN_EDIT&&ST.admin)?'':'none';
    document.querySelectorAll('.tab').forEach(function(t){ t.className='tab'+(t.dataset.tab===ST.tab?' act':''); });
    document.querySelectorAll('.sec').forEach(function(s){ s.className='sec'+(s.id==='sec-'+ST.tab?' act':''); });
    if(ST.tab==='overview')renderOverview(); else if(ST.tab==='materials')renderMaterials();
    else if(ST.tab==='suppliers')renderSuppliers(); else if(ST.tab==='policies')renderPolicies();
    else if(ST.tab==='dashboard')renderDashboard();
    syncBack();
  }
  function go(tab, opts){
    if(HT.indexOf(tab)<0) return;
    ST.tab=tab; render();
    if(('#'+tab)!==location.hash){ try{ location.hash=tab; }catch(e){} }
    if(opts&&opts.scroll) window.scrollTo({top:0,behavior:'auto'});
  }
  /* 跳转定位：扣掉吸顶头部高度，避免目标被 header 盖住 */
  function scrollToEl(el){
    if(!el) return;
    var hd=document.querySelector('.hd');
    var off=(hd?hd.offsetHeight:0)+14;
    var top=el.getBoundingClientRect().top + (window.pageYOffset||document.documentElement.scrollTop||0) - off;
    window.scrollTo({top:Math.max(0,top),behavior:'smooth'});
  }
  function syncBack(){
    var b=$('backBar'); if(!b) return;
    if(ST.back && ST.tab!=='materials'){ b.className='backbar show'; b.innerHTML='<span class="ar">←</span> 返回物料详情：'+esc(ST.back.name); }
    else b.className='backbar';
  }
  function returnToMat(){
    var b=ST.back; if(!b) return;
    ST.leaf=b.leaf; ST.tab='materials'; render();
    if(('#'+ST.tab)!==location.hash){ try{ location.hash=ST.tab; }catch(e){} }
    window.scrollTo({top:b.y||0,behavior:'auto'});
  }
  window.addEventListener('hashchange',function(){
    var t=(location.hash||'').replace(/^#/,''); if(HT.indexOf(t)<0||t===ST.tab) return;
    ST.tab=t; render(); window.scrollTo({top:0,behavior:'auto'});
  });

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click',function(e){
    /* 顶部板块标签：优先按 .tab[data-tab] 识别，不依赖 data-act，避免再次出现点不动 */
    var tb=e.target.closest('.tab[data-tab]');
    if(tb){ go(tb.dataset.tab,{scroll:true}); return; }
    var t=e.target.closest('[data-act]'); if(!t)return;
    var a=t.dataset.act, c=t.dataset.code, id=t.dataset.id;
    if(a==='tab'||a==='entry'){ go(t.dataset.tab); return; }
    if(a==='backmat'){ returnToMat(); return; }
    if(a==='t1'){ ST.open1[c]=!ST.open1[c]; $('tree').innerHTML=treeHtml(); return; }
    if(a==='t2'){ ST.open2[c]=!ST.open2[c]; $('tree').innerHTML=treeHtml(); return; }
    if(a==='leaf'){ ST.leaf=c; $('tree').innerHTML=treeHtml(); $('detail').innerHTML=detailHtml(c); return; }
    /* 点击供应商：只弹「相关工厂」速览，不再跳转全档 */
    if(a==='supquick'||a==='gosup'){ modal(supQuickHtml(id,c||ST.leaf)); return; }
    if(a==='rankrule'){ modal(rankRuleHtml(c||ST.leaf)); return; }
    if(a==='gosupfull'){
      var lf=findLeaf(ST.leaf);
      ST.back={leaf:ST.leaf,name:(lf?lf.name:'物料详情'),y:(window.pageYOffset||0)};
      ST.supQ=''; ST.supCountry=''; ST.supStatus=''; ST.supCat=''; ST.supKind=''; ST.supOpen[id]=true;
      closeModal(); go('suppliers');
      setTimeout(function(){ renderSuppliers(); syncBack(); var el=document.querySelector('[data-act="supopen"][data-id="'+id+'"]'); scrollToEl(el); },60);
      return; }
    if(a==='gopol'){ go('policies'); ST.policySub='read'; renderPolicies();
      setTimeout(function(){ var el=$('pol-'+id); scrollToEl(el); },80); return; }
    if(a==='supopen'){ ST.supOpen[id]=!ST.supOpen[id]; $('supList').innerHTML=supListHtml(); return; }
    if(a==='supreset'){ ST.supQ='';ST.supCountry='';ST.supStatus='';ST.supCat='';ST.supKind=''; renderSuppliers(); return; }
    if(a==='psub'){ ST.policySub=t.dataset.v; renderPolicies(); return; }
    if(a==='doc'){ var k=c+'_'+t.dataset.i; ST.checks[k]=!ST.checks[k]; saveChecks();
      if(ST.tab==='materials')$('detail').innerHTML=detailHtml(ST.leaf); else renderPolicies(); return; }
    if(a==='ex-mat'){exportMat();closeModal();return;} if(a==='ex-sup'){exportSup();closeModal();return;}
    if(a==='ex-rank'){exportRank();closeModal();return;}
    if(a==='ex-pol'){exportPol();closeModal();return;} if(a==='ex-all'){exportAll();closeModal();return;}
    if(a==='ex-ov'){exportOV();closeModal();return;}
    if(a==='pkg'){exportPackage();return;}
    if(a==='pickimp'){ var fi=$('impFiles'); if(fi) fi.click(); return; }
    if(a==='impapply'){applyImport();return;}
    if(a==='impundo'){
      try{ var u=localStorage.getItem(LS+'_undo'); if(!u){toast('没有可撤销的导入');return;}
        if(confirm('恢复到上一次批量导入之前的状态？当前未导出的改动会丢失。')){
          localStorage.setItem(LS,u); OV=loadOV(); localStorage.removeItem(LS+'_undo'); closeModal(); render(); toast('已撤销上一次导入');
        }
      }catch(e){ toast('撤销失败'); } return; }
    if(a==='close'){closeModal();return;}
    if(a==='add2'){dlgCatAdd(2,'');return;} if(a==='add3'){dlgCatAdd(3,c);return;}
    if(a==='ren'){dlgCatRen(c);return;} if(a==='del'){dlgCatDel(c);return;}
    if(a==='editmat'){dlgMat(c);return;} if(a==='editsup'){dlgSup(id);return;}
    if(a==='cataddsave'){
      var code=v('f_code'),n=v('f_n'),en=v('f_en'); if(!code||!n){toast('编码和名称必填');return;}
      if(findLeaf(code)){toast('编码已存在，请换一个');return;}
      if(!OV.cat)cloneCat();
      var lv=+t.dataset.level, pc=t.dataset.code, node={code:code,name:n,en:en};
      if(lv===2){ var pk=v('f_parent')||OV.cat[0].code; var a1=OV.cat.filter(function(x){return x.code===pk;})[0]||OV.cat[0]; node.children=[]; a1.children=a1.children||[]; a1.children.push(node); ST.open1[pk]=true; }
      else { var target=null; OV.cat.forEach(function(x){(x.children||[]).forEach(function(b){if(b.code===pc)target=b;});});
             if(!target){toast('未找到上级分类');return;} target.children=target.children||[]; target.children.push(node); OV.mat[code]=emptyMat(n,en); ST.open2[pc]=true; ST.open1[pc.charAt(0)]=true; ST.leaf=code; }
      saveOV(); closeModal(); render(); toast('已新增，记得导出修改交回合并入库'); return;
    }
    if(a==='catrensave'){ var o=findNode(c); if(o){o.n.name=v('f_n')||o.n.name;o.n.en=v('f_en');saveOV();closeModal();render();toast('已重命名');} return; }
    if(a==='catdelsave'){
      if(!OV.cat)cloneCat();
      OV.cat.forEach(function(a1){ a1.children=(a1.children||[]).filter(function(b){ if(b.code===c)return false; b.children=(b.children||[]).filter(function(x){return x.code!==c;}); return true; }); });
      delete OV.mat[c]; saveOV(); closeModal();
      if(!findLeaf(ST.leaf))ST.leaf=leaves()[0]?leaves()[0].code:''; render(); toast('已删除'); return;
    }
    if(a==='matsave'){
      OV.mat[c]=Object.assign({},OV.mat[c]||{},{n:v('f_n'),en:v('f_en'),def:v('f_def'),use:lines('f_use'),caut:lines('f_caut'),docs:lines('f_docs'),
        sup:v('f_sup').split(/[,，\s]+/).map(function(x){return x.trim();}).filter(Boolean),hs:v('f_hs'),cert:v('f_cert'),lt:v('f_lt'),price:v('f_price'),icon:v('f_icon')||'box'});
      saveOV();closeModal(); if(ST.tab==='materials')$('detail').innerHTML=detailHtml(ST.leaf); toast('物料档案已保存到本机'); return;
    }
    if(a==='supsave'){
      OV.sup[id]=Object.assign({},OV.sup[id]||{},{n:v('f_n'),en:v('f_en'),ct:v('f_ct'),hq:v('f_hq'),founded:v('f_founded'),emp:v('f_emp'),rev:v('f_rev'),vat:v('f_vat'),
        web:v('f_web'),mail:v('f_mail'),tel:v('f_tel'),status:v('f_status'),risk:v('f_risk'),certs:v('f_certs').split(/[,，]+/).map(function(x){return x.trim();}).filter(Boolean),note:v('f_note')});
      saveOV();closeModal();renderSuppliers();toast('供应商档案已保存到本机');return;
    }
    if(a==='resetov'){ if(confirm('清除本机全部编辑改动，恢复到仓库官方数据？')){OV={cat:null,mat:{},sup:{},supNew:[],delSup:[],delMat:[]};saveOV();render();toast('已恢复官方数据');} return; }
  });

  document.addEventListener('input',function(e){
    var f=e.target.dataset.filter; if(!f)return;
    if(f==='supQ'){ST.supQ=e.target.value; $('supList').innerHTML=supListHtml();}
  });
  document.addEventListener('change',function(e){
    if(e.target.id==='impFiles'){ var fs=e.target.files; e.target.value=''; readBatch(fs); return; }
    var f=e.target.dataset.filter; if(!f)return;
    if(f==='supCountry'){ST.supCountry=e.target.value;$('supList').innerHTML=supListHtml();}
    if(f==='supStatus'){ST.supStatus=e.target.value;$('supList').innerHTML=supListHtml();}
    if(f==='supCat'){ST.supCat=e.target.value;$('supList').innerHTML=supListHtml();}
    if(f==='mxCat'){ST.mxCat=e.target.value;renderPolicies();}
  });
  $('btnExport').addEventListener('click',function(){ if(PUBLIC) showExport(); else showExport(); });
  (function(){
    var bb=$('btnBatch'); if(bb) bb.addEventListener('click',openBatch);
  })();
  (function(){
    var bn=$('btnNotes');
    if(bn) bn.addEventListener('click',function(){ $('drawer').className='drawer open'; $('mask').className='mask open'; });
    var drc=$('drClose');
    if(drc) drc.addEventListener('click',function(){ $('drawer').className='drawer'; $('mask').className='mask'; });
  })();
  $('mask').addEventListener('click',function(){ $('drawer').className='drawer'; $('mask').className='mask'; closeModal(); });
  (function(){
    var ba=$('btnAdmin');
    if(ba) ba.addEventListener('click',function(){
      ST.admin=!ST.admin; render();
      if(ST.admin){
        toast('编辑模式已开启 · 分类可增删改，改动存本机');
        var b=ce('button'); b.className='btn sm'; b.textContent='清除本机修改';
        b.setAttribute('data-act','resetov'); ba.parentNode.insertBefore(b,ba);
        setTimeout(function(){ if(b.parentNode)b.parentNode.removeChild(b); },9000);
      } else toast('已退出编辑模式');
    });
  })();
  $('modal').addEventListener('click',function(e){ if(e.target===$('modal'))closeModal(); });

  /* 初始化：默认展开前两个二级，首个叶子定位到焊装带胶件 */
  ST.open2['P1']=true; ST.open2['P2']=true; ST.open2['N2']=true;
  if(!findLeaf(ST.leaf)) ST.leaf=leaves()[0]?leaves()[0].code:'';
  renderNotes(); render();
})();
