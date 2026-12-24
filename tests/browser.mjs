import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4298','--strictPort'], {stdio:'ignore'});
const url='http://127.0.0.1:4298';
let browser;
try {
  for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
  const a=await context.newPage();
  await a.goto(url); await a.waitForFunction(()=>localStorage.getItem('leitura-v1')!==null);
  const b=await context.newPage(); await b.goto(url);
  const before=await a.evaluate(()=>localStorage.getItem('leitura-v1'));
  // Hold the same lock used by both application tabs to expose any unguarded write.
  await a.evaluate(()=>new Promise(resolve=>{navigator.locks.request('leitura-v1',()=>new Promise(release=>{window.releaseTestLock=release;resolve()}))}));
  await b.getByLabel('Anotação do capítulo').fill('Nota fictícia de concorrência');
  await b.waitForTimeout(150);
  assert.equal(await a.evaluate(()=>localStorage.getItem('leitura-v1')),before,'must not write outside the lock');
  await a.evaluate(()=>window.releaseTestLock());
  await b.waitForFunction(()=>localStorage.getItem('leitura-v1').includes('Nota fictícia'));
  await a.getByRole('button',{name:'Concluir leitura'}).click();
  await a.getByRole('alert').filter({hasText:'outra aba'}).waitFor();
  assert.match(await b.evaluate(()=>localStorage.getItem('leitura-v1')),/Nota fictícia/);
  await b.getByRole('button',{name:'Concluir leitura'}).click();
  await b.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('leitura-v1')).plans).some(p=>Object.keys(p.done).length===1));
  const download=b.waitForEvent('download');
  await b.getByRole('button',{name:'Baixar backup'}).click();
  const data=await readFile(await (await download).path());
  const backup=JSON.parse(data); assert.ok(Object.values(backup.data.notes).includes('Nota fictícia de concorrência'));
  await b.reload(); await b.getByLabel('Anotação do capítulo').waitFor();
  assert.equal(await b.getByLabel('Anotação do capítulo').inputValue(),'Nota fictícia de concorrência');
  await b.getByLabel('Anotação do capítulo').fill('temporária');
  await b.waitForFunction(()=>localStorage.getItem('leitura-v1').includes('temporária'));
  b.once('dialog',d=>d.accept());
  await b.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:data});
  await b.getByRole('status').filter({hasText:'Backup restaurado'}).waitFor();
  assert.equal(await b.getByLabel('Anotação do capítulo').inputValue(),'Nota fictícia de concorrência');
  const saved=await b.evaluate(()=>localStorage.getItem('leitura-v1'));
  await b.locator('input[type=file]').setInputFiles({name:'invalido.json',mimeType:'application/json',buffer:Buffer.from('{')});
  await b.getByRole('alert').filter({hasText:'JSON válido'}).waitFor();
  assert.equal(await b.evaluate(()=>localStorage.getItem('leitura-v1')),saved);
  const unsupported=await browser.newContext();
  await unsupported.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
  const c=await unsupported.newPage();
  await c.goto(url);
  await c.getByLabel('Anotação do capítulo').fill('Apenas nesta sessão');
  await c.getByRole('alert').filter({hasText:'gravação segura'}).waitFor();
  assert.equal(await c.evaluate(()=>localStorage.getItem('leitura-v1')),null);
  await unsupported.close();
  for(const width of [320,390,768,1440]){
    await b.setViewportSize({width,height:844});
    assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow '+width);
  }
  const times=[];
  for(let i=0;i<5;i++){let t=performance.now();await b.reload();await b.getByLabel('Anotação do capítulo').waitFor();times.push(performance.now()-t);}
  console.log('Browser: lock + conflito, progresso, persistência, download/restauro, 4 larguras; mediana reload ms',times.sort((x,y)=>x-y)[2].toFixed(2));
} finally {await browser?.close();server.kill();}
