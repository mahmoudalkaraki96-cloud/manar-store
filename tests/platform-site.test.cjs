// 1.12.0: the introduction site stays a self-contained static page.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../site/public/index.html'),'utf8');
test('the introduction site is Arabic, loads no outside scripts, and its script parses',()=>{
 assert.match(html,/<html lang="ar" dir="rtl">/);
 assert.equal(/<script[^>]+src=/i.test(html),false);
 assert.equal(/<link[^>]+stylesheet/i.test(html),false);
 for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new vm.Script(script[1]));
 for(const id of ['stores','features','tech','pricing','about','contact'])assert.ok(html.includes('id="'+id+'"'),id);
 for(const store of ['manarstore.ps','rokon-home.com','redroseps.com'])assert.ok(html.includes(store),store);
});
