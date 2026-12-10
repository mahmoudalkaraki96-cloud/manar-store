const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function fakePage(viewport){
 const style=()=>{const s={overflow:'',overscrollBehavior:'',props:{},setProperty(k,v){this.props[k]=v}};return s};
 const root={style:style(),dataset:{}},body={style:style()};
 global.document={documentElement:root,body};
 global.window={innerHeight:700,visualViewport:viewport};
 return {root,body};
}
function fresh(){delete require.cache[require.resolve('../app/page-scroll.ts')];return require('../app/page-scroll.ts')}
test('1.10.18: the page lock only stops scrolling and never pins the body',()=>{
 const {root,body}=fakePage({scale:1,height:700,offsetTop:0});const {lockPageScroll,isPageScrollLocked}=fresh();
 body.style.position='';
 const a=lockPageScroll(),b=lockPageScroll();
 assert.equal(root.style.overflow,'hidden');assert.equal(body.style.overflow,'hidden');assert.equal(body.style.position,'');assert.equal(isPageScrollLocked(),true);
 a();a();assert.equal(isPageScrollLocked(),true,'a second popup keeps the page locked');
 b();assert.equal(root.style.overflow,'');assert.equal(body.style.overflow,'');assert.equal(isPageScrollLocked(),false);
});
test('1.10.18: a gap under the bottom bar is measured, keyboard and zoom are ignored',()=>{
 let page=fakePage({scale:1,height:780,offsetTop:0});let m=fresh();m.syncViewportGap();assert.equal(page.root.style.props['--vv-bottom-gap'],'80px');
 page=fakePage({scale:1,height:400,offsetTop:200});m=fresh();m.syncViewportGap();assert.equal(page.root.style.props['--vv-bottom-gap'],'0px','keyboard open');assert.equal(page.root.style.props['--vv-top-gap'],'0px');
 page=fakePage({scale:2,height:350,offsetTop:100});m=fresh();m.syncViewportGap();assert.equal(page.root.style.props['--vv-top-gap'],'0px','zoomed');
 page=fakePage({scale:1,height:700,offsetTop:0});m=fresh();m.syncViewportGap();assert.equal(page.root.style.props['--vv-bottom-gap'],'0px');
});
test('1.10.18: no popup pins the body with position:fixed any more',()=>{
 for(const file of ['app/components/ShoppingOverlay.tsx','app/admin/OrdersPanel.tsx','app/admin/page.tsx','app/admin/CartMetricsPanel.tsx','app/components/CartCustomization.tsx','app/components/MobileMenu.tsx','app/components/ProductCard.tsx','app/product/[id]/page.tsx']){
  const s=read(file);assert.match(s,/lockPageScroll\(\)/,file);assert.doesNotMatch(s,/body\.style\.(position|overflow)|style,\{position:"fixed"/,file);
 }
 assert.match(read('app/sticky-cart.css'),/\.stickyCartBar,\.whatsappFloat\{translate:0 var\(--vv-bottom-gap,0px\)\}/);
 assert.match(read('app/admin/admin-responsive.css'),/\.adminAccountBar,[^{]*\{translate:0 var\(--vv-top-gap,0px\)\}/);
});
