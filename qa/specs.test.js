import { By, Key, Select } from 'selenium-webdriver';
import { scenario, assert } from './support.js';
import { HotelsPage } from './hotels.page.js';
scenario('pesquisa Manaus retorna nome avaliacao e preco',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);await page.search('Manaus');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});
scenario('ordenacao por avaliacao coloca melhor nota primeiro',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);await page.search('Manaus');await page.sortByRating();
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
});
scenario('destino sem resultado nao exibe hotel',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);
 assert.equal(await page.search('Cidade inexistente'),'empty');
 await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=hotel-card]").length'),0);
});

scenario('buscas consecutivas substituem resultados e permitem recuperar apos vazio',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=hotel-card]").length'),0);
 assert.equal(await page.search('manaus'),'results');
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=no-results]").length'),0);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});

scenario('busca atrasada aguarda substituicao sem aceitar resultados anteriores',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');
 const page=new HotelsPage(p.driver);
 const completed=async()=>assert.equal(
  await p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")'),'false',
  'Page Object só deve concluir após a nova busca terminar');
 assert.equal(await page.search('Manaus'),'results');await completed();
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(await page.search('Cidade inexistente'),'empty');await completed();
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=hotel-card]").length'),0,
  'cartões antigos não podem satisfazer uma busca vazia pendente');
 assert.equal(await page.search('Manaus'),'results');await completed();
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=no-results]").length'),0);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});

async function hotelNames(p){
 const names=await p.driver.findElements(By.css('[data-testid="hotel-card"] [data-testid="hotel-name"]'));
 return Promise.all(names.map(e=>e.getText()));
}
const recommended=['Hotel QA Centro','Hotel QA Rio'];
const rated=['Hotel QA Rio','Hotel QA Centro'];
scenario('alternar ordenacao restaura recomendados sem perder dados dos hoteis',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);await page.search('Manaus');
 assert.deepEqual(await hotelNames(p),recommended);
 const original=await p.driver.executeScript(`return [...document.querySelectorAll('[data-testid="hotel-card"]')].map(e=>e.textContent).sort()`);
 for(let i=0;i<2;i++){
  await page.sortByRating();assert.deepEqual(await hotelNames(p),rated);
  await page.sortByRecommended();assert.deepEqual(await hotelNames(p),recommended);
 }
 assert.deepEqual(await p.driver.executeScript(`return [...document.querySelectorAll('[data-testid="hotel-card"]')].map(e=>e.textContent).sort()`),original);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});
scenario('nova busca conserva a ordenacao selecionada inclusive apos estado vazio',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByRating();assert.deepEqual(await hotelNames(p),rated);
 assert.equal(await page.search('manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
 assert.equal(await page.search('Cidade inexistente'),'empty');assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
});
scenario('ordenar antes da pesquisa ou com resultado vazio nao cria hoteis',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await page.sortByRating();assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await page.search('Cidade inexistente'),'empty');
 await page.sortByRecommended();assert.deepEqual(await hotelNames(p),[]);
 await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),recommended);
});


scenario('destino invalido e recusado antes de alterar busca ordenacao ou resultados',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByRating();
 const state=()=>p.driver.executeScript(`return {query:document.getElementById('input-auto-complete').value,
  sort:document.getElementById('sorting-selector').value,results:document.getElementById('results').innerHTML}`);
 const before=await state();
 for(const value of ['', '   ', null, undefined, 42, [], {}, false]){
  await assert.rejects(()=>page.search(value),{name:'TypeError',message:'Informe um destino não vazio como texto.'});
  assert.deepEqual(await state(),before,'erro de argumento nao deve limpar consulta ou aceitar resultado antigo');
 }
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
});
scenario('destino com espacos externos e normalizado e permite resultado vazio e recuperacao',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 assert.equal(await page.search(' \nManaus\t '),'results');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Manaus');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(await page.search('  Cidade inexistente  '),'empty');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Cidade inexistente');
 assert.equal(await page.search(' manaus '),'results');assert.deepEqual(await hotelNames(p),recommended);
});

async function holdNextSearch(p){
 await p.driver.executeScript(`window.__qaNativeTimeout=window.setTimeout;
  window.setTimeout=(callback,delay,...args)=>{
   if(delay===250){window.__qaCompleteSearch=()=>{window.setTimeout=window.__qaNativeTimeout;window.__qaCompleteSearch=null;callback(...args);};return 0;}
   return window.__qaNativeTimeout(callback,delay,...args);
  };`);
}
for(const [initial,next,expected] of [['Manaus','Cidade inexistente','empty'],['Cidade inexistente','Manaus','results']]){
 scenario('ordenacao durante busca '+initial+' para '+next+' nao aceita estado antigo redesenhado',async p=>{
  await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await page.search(initial);
  await holdNextSearch(p);const pending=page.search(next);
  // Observe rejection too, so a failure cannot become an unhandled Promise.
  const observed=pending.then(state=>({state}),error=>({error:String(error)}));
  try{
   await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
   await page.sortByRating();
   // The controlled fixture stays busy beyond one polling interval. This is an assertion
   // of non-completion, not a sleep used to accept the eventual positive result.
   const probe=await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);
   assert.deepEqual(probe,{pending:true},'redesenhar resultados antigos nao conclui uma busca ainda ocupada');
   assert.equal(await p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")'),'true');
   await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,expected);
   assert.equal(await p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")'),'false');
   assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),next);
   assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
   if(expected==='empty'){assert.deepEqual(await hotelNames(p),[]);await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');}
   else {assert.deepEqual(await hotelNames(p),rated);assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});}
  }finally{
   await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;
  }
 });
}

async function holdOverlappingSearches(p){
 await p.driver.executeScript(`window.__qaRaceTimeout=window.setTimeout;window.__qaQueuedSearches=[];
  window.setTimeout=(callback,delay,...args)=>{
   if(delay===250){window.__qaQueuedSearches.push(()=>callback(...args));return window.__qaQueuedSearches.length;}
   return window.__qaRaceTimeout(callback,delay,...args);
  };`);
}
async function queueSearch(p,query,count){
 await p.fill('#input-auto-complete',query);await p.click('[data-testid="search-button"]');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaQueuedSearches.length===arguments[0]',count),10000);
}
const busyState=p=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")');
scenario('busca antiga concluida primeiro nao libera ocupado nem publica resultado obsoleto',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await page.search('Manaus');await page.sortByRating();
 const original=await p.driver.executeScript('return document.getElementById("results").innerHTML');await holdOverlappingSearches(p);
 try{
  await queueSearch(p,'Cidade inexistente',1);await queueSearch(p,'Manaus',2);assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');
  assert.equal(await busyState(p),'true','consulta antiga nao encerra a busca mais recente');
  assert.equal(await p.driver.executeScript('return document.getElementById("results").innerHTML'),original);
  await page.sortByRecommended();await page.sortByRating();assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaQueuedSearches[1]()');assert.equal(await busyState(p),'false');
  assert.deepEqual(await hotelNames(p),rated);assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Manaus');
 }finally{await p.driver.executeScript('window.setTimeout=window.__qaRaceTimeout');}
 assert.equal(await page.search('Cidade inexistente'),'empty');assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
});
scenario('busca antiga concluida depois nao substitui vazio da consulta mais recente',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await page.search('Cidade inexistente');
 await holdOverlappingSearches(p);
 try{
  await queueSearch(p,'Manaus',1);await queueSearch(p,'Cidade inexistente',2);await page.sortByRating();assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaQueuedSearches[1]()');assert.equal(await busyState(p),'false');
  await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');assert.deepEqual(await hotelNames(p),[]);
  const current=await p.driver.executeScript('return document.getElementById("results").innerHTML');
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');assert.equal(await busyState(p),'false');
  assert.equal(await p.driver.executeScript('return document.getElementById("results").innerHTML'),current);assert.deepEqual(await hotelNames(p),[]);
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Cidade inexistente');
  assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
 }finally{await p.driver.executeScript('window.setTimeout=window.__qaRaceTimeout');}
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
});

for(const [initial,next,expected] of [['Manaus','Cidade inexistente','empty'],['Cidade inexistente','Manaus','results']]){
 scenario('coleta do primeiro hotel aguarda busca '+initial+' para '+next,async p=>{
  await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await page.search(initial);await page.sortByRating();
  await holdNextSearch(p);const pendingSearch=page.search(next),searchObserved=pendingSearch.then(state=>({state}),error=>({error:String(error)}));
  let reading;
  try{
   await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
   reading=page.firstHotel().then(hotel=>({hotel}),error=>({name:error.name,message:error.message}));
   await page.sortByRecommended();await page.sortByRating();
   const probe=await Promise.race([reading,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);
   assert.deepEqual(probe,{pending:true},'coleta não pode aceitar cartão ou vazio antigos durante busca ocupada');
   await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pendingSearch,expected);
   if(expected==='empty'){
    assert.deepEqual(await reading,{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});assert.deepEqual(await hotelNames(p),[]);
    await assert.rejects(()=>page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
   }else assert.deepEqual(await reading,{hotel:{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'}});
   assert.equal(await busyState(p),'false');assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),next);
   assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
  }finally{
   await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await searchObserved;if(reading)await reading;
  }
  assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 });
}

scenario('formulario nativo aceita espacos externos e rejeita consulta so com espacos sem perder resultado',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);await page.search('Manaus');await page.sortByRating();
 await p.fill('#input-auto-complete','  MANAUS  ');await p.click('[data-testid="search-button"]');
 assert.deepEqual(await hotelNames(p),rated);assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 const before=await p.driver.executeScript('return document.getElementById("results").innerHTML');
 await p.fill('#input-auto-complete','   ');await p.click('[data-testid="search-button"]');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('validationMessage'),'Informe um destino não vazio como texto.');
 assert.equal(await busyState(p),'false');assert.equal(await p.driver.executeScript('return document.getElementById("results").innerHTML'),before);
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
 await p.fill('#input-auto-complete',' Cidade inexistente ');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('validationMessage'),'');
 await p.click('[data-testid="search-button"]');await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
 assert.deepEqual(await hotelNames(p),[]);assert.equal(await busyState(p),'false');
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
});
scenario('consulta nativa so com espacos nao invalida conclusao de busca valida pendente',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await page.search('Manaus');await page.sortByRating();
 await holdNextSearch(p);const pending=page.search('Cidade inexistente'),observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const before=await p.driver.executeScript('return document.getElementById("results").innerHTML');
  await p.fill('#input-auto-complete','   ');await p.click('[data-testid="search-button"]');
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('validationMessage'),'Informe um destino não vazio como texto.');
  assert.equal(await busyState(p),'true');assert.equal(await p.driver.executeScript('return document.getElementById("results").innerHTML'),before);
  const probe=await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);
  assert.deepEqual(probe,{pending:true});
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'empty');assert.equal(await busyState(p),'false');
  await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');assert.deepEqual(await hotelNames(p),[]);
 }finally{await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;}
 assert.equal(await page.search(' Manaus '),'results');assert.deepEqual(await hotelNames(p),rated);
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('validationMessage'),'');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
});

async function clearedSearch(p,order){
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'');
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),order);
 assert.equal(await busyState(p),'false');
 assert.equal(await p.driver.executeScript('return document.getElementById("results").childElementCount'),0);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
 assert.equal(await p.driver.executeScript('return document.getElementById("input-auto-complete").validity.customError'),false);
 assert.equal(await p.driver.executeScript('return document.getElementById("input-auto-complete").required'),true);
}
scenario('limpar busca remove resultados e erro de validacao mantendo ordenacao e permite nova consulta',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByRating();
 await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Avaliação e sugestões');
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 assert.equal(await page.search('Cidade inexistente'),'empty');await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Avaliação e sugestões');
 await p.fill('#input-auto-complete','   ');await p.click('[data-testid="search-button"]');
 assert.equal(await p.driver.executeScript('return document.getElementById("input-auto-complete").validity.customError'),true);
 await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Avaliação e sugestões');
 await page.sortByRecommended();assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});
scenario('limpar busca pendente invalida callback antigo sem restaurar cartoes ou encerrar consulta nova',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByRating();await holdOverlappingSearches(p);
 try{
  await queueSearch(p,'Manaus',1);assert.equal(await busyState(p),'true');
  await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Avaliação e sugestões');
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');await clearedSearch(p,'Avaliação e sugestões');
  await queueSearch(p,'Cidade inexistente',2);assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');assert.equal(await busyState(p),'true');
  assert.equal(await p.driver.executeScript('return document.getElementById("results").childElementCount'),0);
  await p.driver.executeScript('window.__qaQueuedSearches[1]()');assert.equal(await busyState(p),'false');
  await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Cidade inexistente');
 }finally{await p.driver.executeScript('window.setTimeout=window.__qaRaceTimeout;for(const done of window.__qaQueuedSearches)done();');}
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
});

async function addPriceHotel(p){
 // Produto fictício explícito só deste cenário, para distinguir preço de recomendação e avaliação.
 await p.driver.executeScript('hotels.push({city:"Manaus",name:"Hotel QA Bairro",rating:7.5,price:199.90})');
}
const priceOrder=['Hotel QA Bairro','Hotel QA Centro','Hotel QA Rio'];
scenario('menor preco reordena dados numericos preservando recomendacao avaliacao consulta e limpeza',async p=>{
 await p.open('/qa/fixtures/hotels.html');await addPriceHotel(p);const page=new HotelsPage(p.driver);
 const source=await p.driver.executeScript('return hotels');
 await page.search('Manaus');assert.deepEqual(await hotelNames(p),[...recommended,'Hotel QA Bairro']);
 const cards=()=>p.driver.executeScript('return [...document.querySelectorAll("[data-testid=hotel-card]")].map(e=>e.textContent).sort()');
 const original=await cards();
 await page.sortByRating();assert.deepEqual(await hotelNames(p),[...rated,'Hotel QA Bairro']);
 await page.sortByLowestPrice();assert.deepEqual(await hotelNames(p),priceOrder);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Bairro',rating:'7.5',price:'R$ 199,90'});
 assert.deepEqual(await cards(),original);assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 await page.sortByRecommended();assert.deepEqual(await hotelNames(p),[...recommended,'Hotel QA Bairro']);
 await page.sortByLowestPrice();assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.deepEqual(await hotelNames(p),[]);assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Menor preço');
 assert.equal(await page.search('manaus'),'results');assert.deepEqual(await hotelNames(p),priceOrder);
 await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Menor preço');
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),priceOrder);
 assert.deepEqual(await cards(),original);assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});
scenario('menor preco durante pesquisa pendente nao libera coleta ou estado vazio antigo',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');await addPriceHotel(p);const page=new HotelsPage(p.driver);
 assert.equal(await page.search('Cidade inexistente'),'empty');await holdNextSearch(p);
 const pending=page.search('Manaus'),observed=pending.then(state=>({state}),error=>({error:String(error)}));let reading;
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  await page.sortByLowestPrice();assert.equal(await busyState(p),'true');
  reading=page.firstHotel().then(hotel=>({hotel}),error=>({error:error.message}));
  const probe=await Promise.race([Promise.all([observed,reading]),new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);
  assert.deepEqual(probe,{pending:true},'ordenar vazio anterior não conclui pesquisa nem coleta');
  await p.driver.executeScript('window.__qaCompleteSearch()');
  assert.equal(await pending,'results');
  assert.deepEqual(await reading,{hotel:{name:'Hotel QA Bairro',rating:'7.5',price:'R$ 199,90'}});
  assert.deepEqual(await hotelNames(p),priceOrder);assert.equal(await busyState(p),'false');
  assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Menor preço');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;if(reading)await reading;
 }
 assert.equal(await page.search('Cidade inexistente'),'empty');
 await assert.rejects(()=>page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),priceOrder);
});

for(const initial of ['Manaus','Cidade inexistente']){
 scenario('limpar pela interface encerra pesquisa e coleta pendentes apos '+initial,async p=>{
  await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
  await page.search(initial);await page.sortByRating();const source=await p.driver.executeScript('return hotels');
  await holdNextSearch(p);const pending=page.search('Manaus'),observed=pending.then(state=>({state}),error=>({error:String(error)}));let reading;
  try{
   await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
   reading=page.firstHotel().then(hotel=>({hotel}),error=>({name:error.name,message:error.message}));
   const probe=await Promise.race([Promise.all([observed,reading]),new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);
   assert.deepEqual(probe,{pending:true});
   const revision=await p.driver.executeScript('return Number(document.getElementById("results").dataset.resetVersion)');
   await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Avaliação e sugestões');
   assert.deepEqual(await observed,{state:'cancelled'});
   assert.deepEqual(await reading,{name:'Error',message:'Busca limpa antes da coleta de hotel.'});
   await assert.rejects(()=>page.firstHotel(),{name:'Error',message:'Busca limpa antes da coleta de hotel.'});
   assert.equal(await p.driver.executeScript('return Number(document.getElementById("results").dataset.resetVersion)'),revision+1);
   await p.driver.executeScript('window.__qaCompleteSearch()');await clearedSearch(p,'Avaliação e sugestões');
   assert.deepEqual(await p.driver.executeScript('return hotels'),source);
  }finally{
   await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;if(reading)await reading;
  }
  assert.equal(await page.search('Manaus'),'results');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 });
}
scenario('limpeza da primeira pesquisa nao confunde operacao antiga com nova consulta pendente',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await holdOverlappingSearches(p);
 const pending=page.search('Manaus'),observed=pending.then(state=>({state}),error=>({error:String(error)}));let reading;
 try{
  await p.driver.wait(()=>p.driver.executeScript('return window.__qaQueuedSearches.length===1&&document.getElementById("results").getAttribute("aria-busy")==="true"'),10000);
  reading=page.firstHotel().then(hotel=>({hotel}),error=>({name:error.name,message:error.message}));
  const probe=await Promise.race([Promise.all([observed,reading]),new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);assert.deepEqual(probe,{pending:true});
  await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Recomendados');
  await queueSearch(p,'Cidade inexistente',2);
  assert.deepEqual(await observed,{state:'cancelled'});assert.deepEqual(await reading,{name:'Error',message:'Busca limpa antes da coleta de hotel.'});
  assert.equal(await busyState(p),'true');
  assert.equal(await p.driver.executeScript('return document.getElementById("results").hasAttribute("data-search-state")'),false);
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');assert.equal(await busyState(p),'true');assert.deepEqual(await hotelNames(p),[]);
  assert.equal(await p.driver.executeScript('return document.getElementById("results").childElementCount'),0);
  await p.driver.executeScript('window.__qaQueuedSearches[1]()');assert.equal(await busyState(p),'false');
  await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
  await assert.rejects(()=>page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
 }finally{
  await p.driver.executeScript('window.setTimeout=window.__qaRaceTimeout;for(const done of window.__qaQueuedSearches)done();');await observed;if(reading)await reading;
 }
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});

scenario('segunda busca no mesmo Page Object e recusada antes de alterar destino resultados ou ordem',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByRating();await holdNextSearch(p);
 const pending=page.search('Cidade inexistente'),observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const state=()=>p.driver.executeScript('return {city:document.getElementById("input-auto-complete").value,html:document.getElementById("results").innerHTML,busy:document.getElementById("results").getAttribute("aria-busy"),order:document.getElementById("sorting-selector").value,hotels}');
  const before=await state();
  await assert.rejects(()=>page.search('Manaus'),{name:'Error',message:'Já existe uma busca em andamento nesta página. Aguarde a conclusão.'});
  await assert.rejects(()=>page.search('   '),{name:'TypeError',message:'Informe um destino não vazio como texto.'});
  assert.deepEqual(await state(),before);assert.equal(before.city,'Cidade inexistente');
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'empty');assert.equal(await busyState(p),'false');
  assert.deepEqual(await hotelNames(p),[]);
 }finally{await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;}
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),rated);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
});
scenario('limpeza libera o mesmo Page Object para nova busca sem callback antigo interferir',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await holdNextSearch(p);
 const pending=page.search('Manaus'),observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Recomendados');
  assert.deepEqual(await observed,{state:'cancelled'});
  // Libera o callback obsoleto e restaura o timer antes da nova consulta local.
  await p.driver.executeScript('window.__qaCompleteSearch()');await clearedSearch(p,'Recomendados');
 }finally{await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;}
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});
scenario('erro real de seletor propaga e libera busca para recuperacao no mesmo Page Object',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver,{submit:By.css('[')});
 await assert.rejects(()=>page.search('Manaus'),error=>error.name==='InvalidSelectorError');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Manaus');
 assert.equal(await p.driver.executeScript('return document.getElementById("results").childElementCount'),0);
 page.s.submit=By.css('[data-testid="search-button"]');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(await page.search('Cidade inexistente'),'empty');
});

function pageWithQueryAfterPrice(p,changeQuery){
 let page,changed=false;
 const bind=(target,key)=>{const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;};
 const driver=new Proxy(p.driver,{get(target,key){
  if(key!=='findElements')return bind(target,key);
  return async locator=>{
   const elements=await target.findElements(locator);
   if(locator!==page.s.card||changed)return elements;
   return elements.map(card=>new Proxy(card,{get(target,key){
    if(key!=='findElement')return bind(target,key);
    return locator=>{
     const element=target.findElement(locator);
     if(locator!==page.s.price)return element;
     return new Proxy(element,{get(target,key){
      if(key!=='getText')return bind(target,key);
      return async()=>{
       const text=await target.getText();
       if(!changed){changed=true;await changeQuery();}
       return text;
      };
     }});
    };
   }}));
  };
 }});
 page=new HotelsPage(driver);return {page,changed:()=>changed};
}
for(const next of ['Cidade inexistente','São Paulo']){
 scenario('coleta descarta hotel antigo quando nova busca conclui durante leitura para '+next,async p=>{
  await p.open('/qa/fixtures/hotels.html');
  await p.driver.executeScript("hotels.push({city:'São Paulo',name:'Hotel QA Paulista',rating:8.8,price:180})");
  const source=await p.driver.executeScript('return hotels'),normal=new HotelsPage(p.driver);
  assert.equal(await normal.search('Manaus'),'results');
  const version=await p.driver.executeScript('return Number(document.getElementById("results").dataset.searchVersion)');
  const hooked=pageWithQueryAfterPrice(p,async()=>{
   // getText real já leu o preço antigo. Submissão nativa real conclui a consulta seguinte.
   await p.fill('#input-auto-complete',next);await p.click('[data-testid="search-button"]');
   assert.equal(await busyState(p),'false');
  });
  if(next==='Cidade inexistente'){
   await assert.rejects(()=>hooked.page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
   assert.deepEqual(await hotelNames(p),[]);
  }else{
   assert.deepEqual(await hooked.page.firstHotel(),{name:'Hotel QA Paulista',rating:'8.8',price:'R$ 180,00'});
   assert.deepEqual(await hotelNames(p),['Hotel QA Paulista']);
  }
  assert.equal(hooked.changed(),true);
  assert.equal(await p.driver.executeScript('return Number(document.getElementById("results").dataset.searchVersion)'),version+1);
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),next);
  assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Recomendados');
  assert.deepEqual(await p.driver.executeScript('return hotels'),source);
  assert.equal(await normal.search('Manaus'),'results');
  assert.deepEqual(await normal.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 });
}

async function accentedDestinationFixture(p){
 await p.open('/qa/fixtures/hotels.html?delay=250');
 await p.driver.executeScript(`hotels.push(
  {city:'São Paulo',name:'Hotel QA Paulista',rating:8.8,price:180},
  {city:'São Paulo',name:'Hotel QA Mercado',rating:9.1,price:210}
 )`);
 return p.driver.executeScript('return hotels');
}
scenario('destino aceita acentos compostos decompostos e ausencia de acento sem mudar dados ou ordenacao',async p=>{
 const source=await accentedDestinationFixture(p),page=new HotelsPage(p.driver);
 await page.sortByRating();
 for(const query of ['sao paulo','SÃO PAULO','Sa\u0303o Paulo','  sao paulo  ']){
  assert.equal(await page.search(query),'results');assert.equal(await busyState(p),'false');
  assert.deepEqual(await hotelNames(p),['Hotel QA Mercado','Hotel QA Paulista']);
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Mercado',rating:'9.1',price:'R$ 210,00'});
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),query.trim());
  assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
  assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 }
 await page.sortByLowestPrice();
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Paulista',rating:'8.8',price:'R$ 180,00'});
});
scenario('normalizacao do destino preserva correspondencia exata vazio limpeza e recuperacao',async p=>{
 const source=await accentedDestinationFixture(p),page=new HotelsPage(p.driver);
 await page.sortByLowestPrice();assert.equal(await page.search('sao paulo'),'results');
 for(const query of ['sao','sao  paulo','São-Paulo','Cidade inexistente']){
  assert.equal(await page.search(query),'empty');assert.deepEqual(await hotelNames(p),[]);
  await assert.rejects(()=>page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
  assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Menor preço');
 }
 assert.equal(await page.search('SÃO PAULO'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Paulista',rating:'8.8',price:'R$ 180,00'});
 await p.click('[data-testid="clear-search"]');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'');assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Menor preço');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});


scenario('nomes do catalogo ficam literais em todas as ordenacoes sem criar marcacao fornecida',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');
 const names=['Hotel QA <b>Literal</b> &amp; "Suite"','Hotel QA <em>Rio</em> &lt;Quarto&gt;'];
 await p.driver.executeScript(`hotels.push(
  {city:'Cidade Literal QA',name:arguments[0][0],rating:8.8,price:280},
  {city:'Cidade Literal QA',name:arguments[0][1],rating:9.5,price:180}
 )`,names);
 const source=await p.driver.executeScript('return hotels'),page=new HotelsPage(p.driver);
 const verify=async(order,first)=>{
  assert.deepEqual(await hotelNames(p),order);
  assert.deepEqual(await page.firstHotel(),first);
  assert.equal(await p.driver.executeScript('return document.querySelectorAll("#results b,#results em").length'),0);
  assert.deepEqual(await p.driver.executeScript('return Array.from(document.querySelectorAll("[data-testid=hotel-name]"),e=>e.childElementCount)'),[0,0]);
  assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 };
 assert.equal(await page.search('Cidade Literal QA'),'results');
 const first={name:names[0],rating:'8.8',price:'R$ 280,00'},second={name:names[1],rating:'9.5',price:'R$ 180,00'};
 await verify(names,first);
 await page.sortByRating();await verify([names[1],names[0]],second);
 await page.sortByLowestPrice();await verify([names[1],names[0]],second);
 await page.sortByRecommended();await verify(names,first);
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await page.search('Cidade Literal QA'),'results');await verify(names,first);
});

scenario('nome com seletor de vazio nao cria falso estado e permite coleta limpeza e recuperacao',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');
 const name='Hotel QA </h2><p data-testid="no-results">Falso vazio</p><h2>';
 await p.driver.executeScript("hotels.push({city:'Destino Texto QA',name:arguments[0],rating:9.2,price:190})",name);
 const source=await p.driver.executeScript('return hotels'),page=new HotelsPage(p.driver);
 assert.equal(await page.search('Destino Texto QA'),'results');
 assert.deepEqual(await page.firstHotel(),{name,rating:'9.2',price:'R$ 190,00'});
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=no-results]").length'),0);
 assert.equal(await p.driver.executeScript('return document.querySelector("[data-testid=hotel-name]").textContent'),name);
 assert.equal(await p.driver.executeScript('return document.querySelector("[data-testid=hotel-name]").childElementCount'),0);
 await page.sortByRating();assert.deepEqual(await page.firstHotel(),{name,rating:'9.2',price:'R$ 190,00'});
 await p.click('[data-testid="clear-search"]');await clearedSearch(p,'Avaliação e sugestões');
 assert.equal(await page.search('Cidade inexistente'),'empty');
 await assert.rejects(()=>page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
 assert.equal(await page.search('Destino Texto QA'),'results');
 assert.deepEqual(await page.firstHotel(),{name,rating:'9.2',price:'R$ 190,00'});
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});

async function queryState12(p){
 return p.driver.executeScript(`const r=document.getElementById('results');return {
  query:document.getElementById('input-auto-complete').value,sort:document.getElementById('sorting-selector').value,
  busy:r.getAttribute('aria-busy'),reset:r.dataset.resetVersion,version:r.dataset.searchVersion,
  cleared:r.dataset.searchState||null,children:r.children.length,cards:r.querySelectorAll('[data-testid="hotel-card"]').length,
  empty:r.querySelectorAll('[data-testid="no-results"]').length,catalog:hotels
 };`);
}
const sortModes12=[['sortByRating','Avaliação e sugestões'],['sortByLowestPrice','Menor preço'],['sortByRecommended','Recomendados']];
scenario('ordenar antes de pesquisar preserva estado inicial e vazio aparece somente apos consulta concluida',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver),initial=await queryState12(p);
 assert.equal(initial.children,0);assert.equal(initial.version,'0');
 for(const [method,label]of sortModes12){
  await page[method]();assert.deepEqual(await queryState12(p),{...initial,sort:label});
 }
 assert.equal(await page.search('Cidade inexistente'),'empty');
 const empty=await queryState12(p);assert.equal(empty.cards,0);assert.equal(empty.empty,1);assert.equal(empty.children,1);
 for(const [method,label]of sortModes12){
  await page[method]();assert.deepEqual(await queryState12(p),{...empty,sort:label});
  await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
 }
 await assert.rejects(()=>page.firstHotel(),/Nenhum hotel disponível no resultado atual/);
 assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.deepEqual((await queryState12(p)).catalog,initial.catalog);
});
scenario('ordenar apos limpar hoteis ou vazio mantem busca limpa sem fabricar mensagem de resultado',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 for(const city of ['Manaus','Cidade inexistente']){
  await page.search(city);await page.sortByLowestPrice();const before=await queryState12(p);
  await p.click('[data-testid="clear-search"]');const cleared=await queryState12(p);
  assert.equal(cleared.query,'');assert.equal(cleared.children,0);assert.equal(cleared.cards,0);assert.equal(cleared.empty,0);
  assert.equal(cleared.cleared,'cleared');assert.equal(cleared.busy,'false');
  assert.equal(Number(cleared.reset),Number(before.reset)+1);assert.equal(Number(cleared.version),Number(before.version)+1);
  assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
  for(const [method,label]of sortModes12){
   await page[method]();assert.deepEqual(await queryState12(p),{...cleared,sort:label});
  }
  await assert.rejects(()=>page.firstHotel(),/Busca limpa antes da coleta de hotel/);
  assert.equal(await page.search('Manaus'),'results');assert.deepEqual(await hotelNames(p),recommended);
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
  assert.deepEqual((await queryState12(p)).catalog,cleared.catalog);
 }
});
scenario('ordenar durante primeira consulta apos inicio ou limpeza nao publica vazio antes da conclusao',async p=>{
 for(const clearFirst of [false,true]){
  for(const [city,expected]of [['Manaus','results'],['Cidade inexistente','empty']]){
   await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
   if(clearFirst){await page.search('Manaus');await p.click('[data-testid="clear-search"]');}
   await holdNextSearch(p);const pending=page.search(city);
   const observed=pending.then(state=>({state}),error=>({error:String(error)}));
   try{
    await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
    const busy=await queryState12(p);assert.equal(busy.children,0);assert.equal(busy.empty,0);assert.equal(busy.cleared,null);
    for(const [method,label]of sortModes12){
     await page[method]();assert.deepEqual(await queryState12(p),{...busy,sort:label});
    }
    const probe=await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]);
    assert.deepEqual(probe,{pending:true},'ordenar nao conclui consulta sem resultado recebido');
    await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,expected);
    const completed=await queryState12(p);
    assert.equal(completed.busy,'false');assert.equal(completed.query,city);assert.equal(completed.version,busy.version);
    assert.equal(completed.reset,busy.reset);assert.deepEqual(completed.catalog,busy.catalog);
    if(expected==='results'){
     assert.deepEqual(await hotelNames(p),recommended);
     assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
    }else{
     assert.equal(completed.cards,0);assert.equal(completed.empty,1);
     await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
     await assert.rejects(()=>page.firstHotel(),/Nenhum hotel disponível no resultado atual/);
    }
   }finally{
    await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');
    await observed;
   }
  }
 }
});


const searchStatus13=p=>p.text('#search-status');
scenario('status da fixture informa contagem singular plural vazio e destino literal sem alterar catalogo',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 const destination='Cidade <b id="qa-status-destination">QA & "literal"</b>';
 await p.driver.executeScript("hotels.push({city:arguments[0],name:'Hotel Literal QA',rating:9.2,price:190})",destination);
 const source=await p.driver.executeScript('return hotels');
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await (await p.element('#search-status')).getAttribute('role'),'status');
 assert.equal(await (await p.element('#search-status')).getAttribute('aria-live'),'polite');
 await page.sortByRating();assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('  Manaus  '),'results');assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 await page.sortByLowestPrice();assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 assert.equal(await page.search(destination),'results');assert.equal(await searchStatus13(p),'1 hotel encontrado em '+destination+'.');
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#qa-status-destination").length'),0);
 assert.equal(await p.driver.executeScript('return document.getElementById("search-status").childElementCount'),0);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel Literal QA',rating:'9.2',price:'R$ 190,00'});
 assert.equal(await page.search('Cidade inexistente'),'empty');assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 await page.sortByRecommended();assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 await p.click('[data-testid="clear-search"]');assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
 assert.equal(await page.search('Manaus'),'results');assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});
scenario('status ocupado se refere a consulta enviada mesmo com resultados antigos ordem e rascunho alterados',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);await page.search('Manaus');
 const source=await p.driver.executeScript('return hotels');await holdNextSearch(p);
 const pending=page.search('Cidade inexistente'),observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaCompleteSearch==="function"&&document.getElementById("results").getAttribute("aria-busy")==="true"'),10000);
  assert.equal(await searchStatus13(p),'Buscando hotéis em Cidade inexistente...');
  assert.deepEqual(await hotelNames(p),recommended);
  await page.sortByRating();await p.fill('#input-auto-complete','Outro rascunho');
  assert.equal(await searchStatus13(p),'Buscando hotéis em Cidade inexistente...');
  assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'empty');
  assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
  assert.equal(await busyState(p),'false');assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Outro rascunho');
  assert.deepEqual(await hotelNames(p),[]);assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 }finally{await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();');await observed;}
});
scenario('status ignora conclusoes obsoletas e limpeza impede callback atrasado de ressuscitar contagem',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 const source=await p.driver.executeScript('return hotels');await holdOverlappingSearches(p);
 try{
  await queueSearch(p,'Manaus',1);await queueSearch(p,'Cidade inexistente',2);
  assert.equal(await searchStatus13(p),'Buscando hotéis em Cidade inexistente...');
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');
  assert.equal(await searchStatus13(p),'Buscando hotéis em Cidade inexistente...');assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaQueuedSearches[1]()');
  assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');assert.equal(await busyState(p),'false');
  await queueSearch(p,'Manaus',3);await queueSearch(p,'Cidade inexistente',4);
  await p.driver.executeScript('window.__qaQueuedSearches[3]()');const completed=await queryState12(p);
  await p.driver.executeScript('window.__qaQueuedSearches[2]()');
  assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');assert.deepEqual(await queryState12(p),completed);
  await queueSearch(p,'Manaus',5);await p.click('[data-testid="clear-search"]');const cleared=await queryState12(p);
  assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
  await p.driver.executeScript('window.__qaQueuedSearches[4]()');
  assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');assert.deepEqual(await queryState12(p),cleared);
  assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
 }finally{await p.driver.executeScript('window.setTimeout=window.__qaRaceTimeout;for(const done of window.__qaQueuedSearches)done();');}
 assert.equal(await page.search('Manaus'),'results');assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});

for(const transition of [
 {from:'sortByRecommended',to:'sortByRating',label:'Avaliação e sugestões',hotel:{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'},names:['Hotel QA Rio','Hotel QA Centro','Hotel QA Bairro']},
 {from:'sortByRating',to:'sortByLowestPrice',label:'Menor preço',hotel:{name:'Hotel QA Bairro',rating:'7.5',price:'R$ 199,90'},names:['Hotel QA Bairro','Hotel QA Centro','Hotel QA Rio']},
 {from:'sortByLowestPrice',to:'sortByRecommended',label:'Recomendados',hotel:{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'},names:['Hotel QA Centro','Hotel QA Rio','Hotel QA Bairro']}
])scenario('coleta descarta primeiro hotel obsoleto quando ordenacao muda durante leitura para '+transition.label,async p=>{
 await p.open('/qa/fixtures/hotels.html');await addPriceHotel(p);const normal=new HotelsPage(p.driver);
 assert.equal(await normal.search('Manaus'),'results');await normal[transition.from]();
 const source=await p.driver.executeScript('return hotels'),status=await searchStatus13(p);
 const revisions=await p.driver.executeScript('const r=document.getElementById("results");return {search:r.dataset.searchVersion,reset:r.dataset.resetVersion,render:Number(r.dataset.renderVersion)}');
 const hooked=pageWithQueryAfterPrice(p,async()=>{
  // Textos foram lidos pelo WebDriver real. A seleção nativa redesenha a lista antes do retorno do preço.
  await normal[transition.to]();assert.equal(await busyState(p),'false');
 });
 assert.deepEqual(await hooked.page.firstHotel(),transition.hotel);assert.equal(hooked.changed(),true);
 assert.deepEqual(await hotelNames(p),transition.names);
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),transition.label);
 assert.deepEqual(await p.driver.executeScript('const r=document.getElementById("results");return {search:r.dataset.searchVersion,reset:r.dataset.resetVersion,render:Number(r.dataset.renderVersion)}'),{...revisions,render:revisions.render+1});
 assert.equal(await searchStatus13(p),status);assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Manaus');
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 await p.click('[data-testid="clear-search"]');
 await assert.rejects(()=>hooked.page.firstHotel(),{name:'Error',message:'Busca limpa antes da coleta de hotel.'});
 assert.equal(await normal.search('Manaus'),'results');assert.deepEqual(await normal.firstHotel(),transition.hotel);
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});

function pageWithTerminalChange14(p,changeQuery){
 let page,changed=false;
 const bind=(target,key)=>{const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;};
 const driver=new Proxy(p.driver,{get(target,key){
  if(key!=='findElements')return bind(target,key);
  return async locator=>{
   const elements=await target.findElements(locator);
   if((locator!==page.s.card&&locator!==page.s.empty)||changed)return elements;
   return elements.map(element=>new Proxy(element,{get(target,key){
    if(key!=='isDisplayed')return bind(target,key);
    return async()=>{
     const visible=await target.isDisplayed();
     if(visible&&!changed){changed=true;await changeQuery();}
     return visible;
    };
   }}));
  };
 }});
 page=new HotelsPage(driver);return {page,changed:()=>changed};
}
for(const query of ['Manaus','Cidade inexistente'])scenario('search devolve cancelled se limpar apos ler visibilidade terminal de '+query,async p=>{
 await p.open('/qa/fixtures/hotels.html');const normal=new HotelsPage(p.driver);await normal.sortByLowestPrice();
 const source=await p.driver.executeScript('return hotels');
 const hooked=pageWithTerminalChange14(p,async()=>{await p.click('[data-testid="clear-search"]');});
 assert.equal(await hooked.page.search(query),'cancelled');assert.equal(hooked.changed(),true);
 assert.equal(hooked.page.searchPending,false);
 assert.deepEqual(await hotelNames(p),[]);assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=no-results]").length'),0);
 assert.equal(await busyState(p),'false');assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'');
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Menor preço');
 assert.deepEqual(await p.driver.executeScript('const r=document.getElementById("results");return {search:r.dataset.searchVersion,reset:r.dataset.resetVersion,state:r.dataset.searchState}'),{search:'2',reset:'1',state:'cleared'});
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 assert.equal(await hooked.page.search('Manaus'),'results');
 assert.deepEqual(await hooked.page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(hooked.page.searchPending,false);assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});
for(const transition of [
 {from:'Manaus',next:'Cidade inexistente',state:'empty'},
 {from:'Cidade inexistente',next:'Manaus',state:'results'}
])scenario('search descarta estado antigo se outra busca conclui durante isDisplayed para '+transition.next,async p=>{
 await p.open('/qa/fixtures/hotels.html');const normal=new HotelsPage(p.driver);await normal.sortByRating();
 const source=await p.driver.executeScript('return hotels');
 const hooked=pageWithTerminalChange14(p,async()=>{assert.equal(await normal.search(transition.next),transition.state);});
 assert.equal(await hooked.page.search(transition.from),transition.state);assert.equal(hooked.changed(),true);
 assert.equal(hooked.page.searchPending,false);assert.equal(await busyState(p),'false');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),transition.next);
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Avaliação e sugestões');
 assert.deepEqual(await p.driver.executeScript('const r=document.getElementById("results");return {search:r.dataset.searchVersion,reset:r.dataset.resetVersion}'),{search:'2',reset:'0'});
 if(transition.state==='results'){
  assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro']);
  assert.deepEqual(await hooked.page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
  assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 }else{
  assert.deepEqual(await hotelNames(p),[]);
  await assert.rejects(()=>hooked.page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
  assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 }
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 assert.equal(await hooked.page.search('Manaus'),'results');
 assert.deepEqual(await hooked.page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
});


scenario('firstHotel descarta vazio antigo se nova busca conclui durante isDisplayed do aviso',async p=>{
 await p.open('/qa/fixtures/hotels.html');const normal=new HotelsPage(p.driver);await normal.sortByRating();
 assert.equal(await normal.search('Cidade inexistente'),'empty');const source=await p.driver.executeScript('return hotels');
 const before=await queryState12(p);
 const hooked=pageWithTerminalChange14(p,async()=>{assert.equal(await normal.search('Manaus'),'results');});
 assert.deepEqual(await hooked.page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 assert.equal(hooked.changed(),true);assert.equal(await busyState(p),'false');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro']);
 assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Manaus');
 const after=await queryState12(p);assert.equal(Number(after.version),Number(before.version)+1);assert.equal(after.reset,before.reset);
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 assert.equal(await normal.search('Cidade inexistente'),'empty');
 await assert.rejects(()=>hooked.page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
});
scenario('firstHotel informa limpeza se reset ocorre durante isDisplayed de um aviso vazio antigo',async p=>{
 await p.open('/qa/fixtures/hotels.html');const normal=new HotelsPage(p.driver);await normal.sortByLowestPrice();
 assert.equal(await normal.search('Cidade inexistente'),'empty');const source=await p.driver.executeScript('return hotels');
 const hooked=pageWithTerminalChange14(p,async()=>{await p.click('[data-testid="clear-search"]');});
 await assert.rejects(()=>hooked.page.firstHotel(),{name:'Error',message:'Busca limpa antes da coleta de hotel.'});
 assert.equal(hooked.changed(),true);
 assert.equal(await busyState(p),'false');assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("[data-testid=no-results]").length'),0);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
 assert.equal(await (await p.element('#sorting-selector')).getAttribute('value'),'Menor preço');
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 assert.equal(await normal.search('Manaus'),'results');
 assert.deepEqual(await hooked.page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
});
scenario('firstHotel espera nova busca pendente em vez de falhar por aviso vazio lido antes da submissao',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const normal=new HotelsPage(p.driver);
 assert.equal(await normal.search('Cidade inexistente'),'empty');const source=await p.driver.executeScript('return hotels');
 await holdNextSearch(p);
 const hooked=pageWithTerminalChange14(p,async()=>{
  await p.fill('#input-auto-complete','Manaus');await p.click('[data-testid="search-button"]');
  await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaCompleteSearch==="function"'),10000);
 });
 const reading=hooked.page.firstHotel(),observed=reading.then(hotel=>({hotel}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return typeof window.__qaCompleteSearch==="function"&&document.getElementById("results").getAttribute("aria-busy")==="true"'),10000);
  // Observação negativa controlada; a conclusão só pode acontecer ao liberar o callback.
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]),{pending:true});
  assert.equal(hooked.changed(),true);await normal.sortByRating();
  assert.equal(await searchStatus13(p),'Buscando hotéis em Manaus...');assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaCompleteSearch()');
  assert.deepEqual(await reading,{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 }finally{await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch()');await observed;}
 assert.deepEqual(await p.driver.executeScript('return hotels'),source);
 assert.equal(await normal.search('Cidade inexistente'),'empty');
 await assert.rejects(()=>hooked.page.firstHotel(),{name:'Error',message:'Nenhum hotel disponível no resultado atual.'});
});


scenario('coleta espera submissao pendente na mesma pagina antes de aceitar hotel',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'São Paulo',name:'Hotel QA Paulista',rating:8.8,price:180})");
 const source=await p.driver.executeScript('return hotels');
 assert.equal(await page.search('Manaus'),'results');
 const before=await queryState12(p),visible=page.visible.bind(page);
 let atSubmit=false,release;
 const gate=new Promise(resolve=>{release=resolve;});
 page.visible=async locator=>{
  if(locator===page.s.submit){atSubmit=true;await gate;}
  return visible(locator);
 };
 const search=page.search('São Paulo');
 const searchOutcome=search.then(state=>({state}),error=>({error:String(error)}));
 let outcome;
 try{
  await p.driver.wait(()=>atSubmit,10000,'Busca não chegou à preparação do botão');
  assert.equal(await busyState(p),'false');
  assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Rio']);
  const reading=page.firstHotel();
  outcome=reading.then(hotel=>({hotel}),error=>({error:String(error)}));
  assert.deepEqual(await Promise.race([outcome,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]),{pending:true});
  release();
  assert.equal(await search,'results');
  assert.deepEqual(await reading,{name:'Hotel QA Paulista',rating:'8.8',price:'R$ 180,00'});
  const after=await queryState12(p);
  assert.equal(Number(after.version),Number(before.version)+1);
  assert.deepEqual(after.catalog,source);
 }finally{
  release();await searchOutcome;if(outcome)await outcome;
 }
});


for(const stage of ['search','submit'])scenario('limpar cancela a busca enquanto o Page Object prepara '+stage,async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);
 await page.sortByRating();
 assert.equal(await page.search('Manaus'),'results');
 const catalog=await p.driver.executeScript('return hotels');
 await p.driver.executeScript('window.__qaSubmitClicks=0;document.querySelector("[data-testid=search-button]").addEventListener("click",()=>window.__qaSubmitClicks++);');
 const visible=page.visible.bind(page);
 let atStage=false,release;
 const gate=new Promise(resolve=>{release=resolve;});
 page.visible=async locator=>{
  if(locator===page.s[stage]&&!atStage){atStage=true;await gate;}
  return visible(locator);
 };
 const search=page.search('Cidade inexistente');
 const outcome=search.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>atStage,10000,'Busca não chegou à preparação do formulário');
  await p.click('[data-testid="clear-search"]');
  const cleared=await queryState12(p);
  release();
  assert.equal(await search,'cancelled');
  assert.equal(page.searchPending,false);
  assert.equal(await p.driver.executeScript('return window.__qaSubmitClicks'),0);
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'');
  assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
  assert.deepEqual(await queryState12(p),cleared);
  assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
  assert.equal(await page.search('Manaus'),'results');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
  assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
 }finally{release();await outcome;}
});


scenario('ordena por maior preco com empate estavel e mantem ordenacao apos nova busca',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Manaus',name:'Hotel QA Empate',rating:9.7,price:320});");
 const catalog=await p.driver.executeScript('return hotels');
 await page.sortByHighestPrice();
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Empate','Hotel QA Centro']);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 await page.sortByLowestPrice();
 assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Rio','Hotel QA Empate']);
 await page.sortByHighestPrice();
 await p.click('[data-testid="clear-search"]');
 assert.equal((await queryState12(p)).sort,'Maior preço');
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Empate','Hotel QA Centro']);
 await page.sortByRecommended();
 assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Rio','Hotel QA Empate']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});


scenario('destino invalido apresenta erro associado ao campo e preserva o resultado anterior',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);
 assert.equal(await page.search('Manaus'),'results');
 const input=await p.element('#input-auto-complete'),error=await p.driver.findElement(By.id('destination-error'));
 assert.equal(await input.getAttribute('aria-describedby'),'destination-error');
 assert.equal(await error.getAttribute('role'),'alert');
 const names=await hotelNames(p);
 await input.clear();
 await p.click('[data-testid="search-button"]');
 await p.waitText('#destination-error','Informe um destino não vazio como texto.');
 assert.equal(await input.getAttribute('aria-invalid'),'true');
 assert.deepEqual(await hotelNames(p),names);
 await p.fill('#input-auto-complete','   ');
 assert.equal(await error.getText(),'');
 assert.equal(await input.getAttribute('aria-invalid'),null);
 await p.click('[data-testid="search-button"]');
 await p.waitText('#destination-error','Informe um destino não vazio como texto.');
 assert.deepEqual(await hotelNames(p),names);
 await p.click('[data-testid="clear-search"]');
 assert.equal(await error.getText(),'');
 assert.equal(await input.getAttribute('aria-invalid'),null);
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),names);
});


scenario('destino apenas com acentos combinantes não substitui a consulta anterior',async p=>{
 await p.open('/qa/fixtures/hotels.html');
 const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'São Paulo',name:'Hotel QA Paulista',rating:8.8,price:180})");
 assert.equal(await page.search('Manaus'),'results');
 const before=await queryState12(p),status=await searchStatus13(p),names=await hotelNames(p);
 const invalid=' \u0301\u0327 ';
 await p.fill('#input-auto-complete',invalid);
 await p.click('[data-testid="search-button"]');
 await p.waitText('#destination-error','Informe um destino não vazio como texto.');
 const input=await p.element('#input-auto-complete');
 assert.equal(await input.getAttribute('aria-invalid'),'true');
 assert.deepEqual(await queryState12(p),{...before,query:invalid});
 assert.deepEqual(await hotelNames(p),names);
 assert.equal(await searchStatus13(p),status);
 assert.equal(await page.search('Sa\u0303o Paulo'),'results');
 assert.equal(await input.getAttribute('aria-invalid'),null);
 assert.deepEqual(await hotelNames(p),['Hotel QA Paulista']);
 assert.equal(Number((await queryState12(p)).version),Number(before.version)+1);
});


scenario('Esc no destino limpa a busca e ignora a conclusão local ainda pendente',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');
 const page=new HotelsPage(p.driver);
 assert.equal(await page.search('Manaus'),'results');
 await page.sortByRating();
 const before=await queryState12(p), input=await p.element('#input-auto-complete');
 await holdOverlappingSearches(p);
 try{
  await queueSearch(p,'Cidade inexistente',1);
  assert.equal(await busyState(p),'true');
  await input.sendKeys(Key.ESCAPE);
  await clearedSearch(p,'Avaliação e sugestões');
  const cleared=await queryState12(p);
  assert.equal(Number(cleared.reset),Number(before.reset)+1);
  assert.equal(await p.driver.executeScript('return document.activeElement.id'),'input-auto-complete');
  await p.driver.executeScript('window.__qaQueuedSearches[0]()');
  assert.deepEqual(await queryState12(p),cleared);
 }finally{
  await p.driver.executeScript('window.setTimeout=window.__qaRaceTimeout');
 }
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro']);
 assert.deepEqual((await queryState12(p)).catalog,before.catalog);
});

scenario('ordena nomes de hoteis com acentos e numeros preservando catalogo e nova busca',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Manaus',name:'Água QA 10',rating:8,price:100},{city:'Manaus',name:'Agua QA 2',rating:8,price:100});");
 const catalog=await p.driver.executeScript('return hotels');
 await p.driver.executeScript('const select=document.getElementById("sorting-selector");select.selectedIndex=4;select.dispatchEvent(new Event("change",{bubbles:true}));');
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Agua QA 2','Água QA 10','Hotel QA Centro','Hotel QA Rio']);
 await p.click('[data-testid="clear-search"]');
 assert.equal((await queryState12(p)).sort,'Nome (A–Z)');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Agua QA 2','Água QA 10','Hotel QA Centro','Hotel QA Rio']);
 await page.sortByRecommended();
 assert.deepEqual(await hotelNames(p),catalog.map(h=>h.name));
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('avaliacao minima filtra inclusivamente combina ordenacao e preserva catalogo e consulta',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Manaus',name:'Hotel QA Limite',rating:9,price:200});");
 const catalog=await p.driver.executeScript('return hotels');
 await p.select('#rating-filter','9');assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Limite']);
 assert.equal(await searchStatus13(p),'Hotéis com avaliação mínima em Manaus: 2 de 3.');
 await page.sortByLowestPrice();assert.deepEqual(await hotelNames(p),['Hotel QA Limite','Hotel QA Rio']);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Limite',rating:'9',price:'R$ 200,00'});
 await p.fill('#input-auto-complete','Destino não enviado');
 await p.select('#rating-filter','8');
 assert.deepEqual(await hotelNames(p),['Hotel QA Limite','Hotel QA Centro','Hotel QA Rio']);
 assert.equal(await searchStatus13(p),'Hotéis com avaliação mínima em Manaus: 3 de 3.');
 await p.select('#rating-filter','');
 assert.equal(await searchStatus13(p),'3 hotéis encontrados em Manaus.');
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 await p.select('#rating-filter','9');
 assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 await p.click('[data-testid="clear-search"]');
 assert.equal(await (await p.element('#rating-filter')).getAttribute('value'),'9');
 assert.deepEqual(await hotelNames(p),[]);assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Limite','Hotel QA Rio']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('filtro durante carregamento preserva busca pendente e distingue vazio por avaliacao',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Porto Alegre',name:'Hotel QA Local',rating:8.5,price:180});");
 const catalog=await p.driver.executeScript('return hotels');
 assert.equal(await page.search('Manaus'),'results');
 await holdNextSearch(p);const pending=page.search('Porto Alegre');
 const observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  await p.select('#rating-filter','9');
  assert.deepEqual(await hotelNames(p),['Hotel QA Rio']);
  assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]),{pending:true});
  assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaCompleteSearch()');
  assert.equal(await pending,'empty');
  assert.equal(await searchStatus13(p),'Nenhum hotel atende à avaliação mínima em Porto Alegre.');
  await p.waitText('[data-testid="no-results"]','Nenhum hotel atende à avaliação mínima.');
  await assert.rejects(()=>page.firstHotel(),/Nenhum hotel disponível no resultado atual/);
  await p.select('#rating-filter','8');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Local',rating:'8.5',price:'R$ 180,00'});
  assert.equal(await searchStatus13(p),'Hotéis com avaliação mínima em Porto Alegre: 1 de 1.');
  await p.click('[data-testid="clear-search"]');assert.deepEqual(await hotelNames(p),[]);
  assert.equal(await (await p.element('#rating-filter')).getAttribute('value'),'8');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');
  await observed;
 }
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Rio']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('preco maximo inclui limite combina avaliacao e ordem e permanece ao limpar',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Manaus',name:'Hotel QA Econômico',rating:8.5,price:200},{city:'Manaus',name:'Hotel QA Teto',rating:9,price:300});");
 const catalog=await p.driver.executeScript('return hotels');
 await p.select('#price-filter','300');assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Econômico','Hotel QA Teto']);
 assert.equal(await searchStatus13(p),'Hotéis com filtros em Manaus: 3 de 4.');
 await p.select('#rating-filter','9');assert.deepEqual(await hotelNames(p),['Hotel QA Teto']);
 await new Select(await p.element('#sorting-selector')).selectByVisibleText('Maior preço');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Teto',rating:'9',price:'R$ 300,00'});
 await p.fill('#input-auto-complete','Destino não enviado');await p.select('#price-filter','200');
 assert.deepEqual(await hotelNames(p),[]);await p.waitText('[data-testid="no-results"]','Nenhum hotel atende aos filtros.');
 assert.equal(await searchStatus13(p),'Nenhum hotel atende aos filtros em Manaus.');
 await assert.rejects(()=>page.firstHotel(),/Nenhum hotel disponível no resultado atual/);
 await p.select('#rating-filter','8');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Econômico',rating:'8.5',price:'R$ 200,00'});
 await p.select('#price-filter','');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Teto','Hotel QA Centro','Hotel QA Econômico']);
 assert.equal(await searchStatus13(p),'Hotéis com avaliação mínima em Manaus: 4 de 4.');
 await p.select('#price-filter','300');await p.click('[data-testid="clear-search"]');
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await (await p.element('#price-filter')).getAttribute('value'),'300');
 assert.equal(await (await p.element('#rating-filter')).getAttribute('value'),'8');
 assert.equal((await queryState12(p)).sort,'Maior preço');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Teto','Hotel QA Centro','Hotel QA Econômico']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('preco durante carregamento preserva busca e distingue cidade vazia de filtro vazio',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Porto Alegre',name:'Hotel QA Local',rating:9,price:300});");
 const catalog=await p.driver.executeScript('return hotels');
 assert.equal(await page.search('Manaus'),'results');
 await holdNextSearch(p);const pending=page.search('Porto Alegre');
 const observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  await p.select('#price-filter','200');assert.deepEqual(await hotelNames(p),[]);
  assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');assert.equal(await busyState(p),'true');
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),600))]),{pending:true});
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'empty');
  assert.equal(await searchStatus13(p),'Nenhum hotel atende aos filtros em Porto Alegre.');
  await p.select('#price-filter','300');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Local',rating:'9',price:'R$ 300,00'});
  assert.equal(await searchStatus13(p),'Hotéis com filtros em Porto Alegre: 1 de 1.');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');await observed;
 }
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 await p.waitText('[data-testid="no-results"]','Nenhum hotel encontrado.');
 await p.select('#price-filter','');assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('limpar filtros restaura consulta mantendo destino ordem catalogo e foco',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 const catalog=await p.driver.executeScript('return hotels');
 await new Select(await p.element('#sorting-selector')).selectByVisibleText('Maior preço');
 await p.select('#rating-filter','9');await p.select('#price-filter','200');
 await p.click('#clear-filters');assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 await p.select('#rating-filter','9');await p.select('#price-filter','200');
 assert.deepEqual(await hotelNames(p),[]);
 await p.fill('#input-auto-complete','Destino ainda não pesquisado');
 const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
 await (await p.element('#clear-filters')).sendKeys(Key.ENTER);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'rating-filter');
 assert.equal(await (await p.element('#rating-filter')).getAttribute('value'),'');
 assert.equal(await (await p.element('#price-filter')).getAttribute('value'),'');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Destino ainda não pesquisado');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro']);
 assert.equal(await searchStatus13(p),'2 hotéis encontrados em Manaus.');
 assert.equal((await queryState12(p)).sort,'Maior preço');
 assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('limpar filtros durante carregamento nao conclui nem reinicia busca',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Porto Alegre',name:'Hotel QA Local',rating:9,price:300});");
 await page.search('Manaus');await p.select('#price-filter','200');await p.select('#rating-filter','9');
 await holdNextSearch(p);const pending=page.search('Porto Alegre');
 const observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.querySelector("#results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
  await p.click('#clear-filters');
  assert.equal(await busyState(p),'true');
  assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),400))]),{pending:true});
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'results');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Local',rating:'9',price:'R$ 300,00'});
  assert.equal(await searchStatus13(p),'1 hotel encontrado em Porto Alegre.');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');await observed;
 }
});

scenario('nome Z A ordena naturalmente combina filtros e preserva escolha ao limpar',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Manaus',name:'Hotel QA 2',rating:9,price:200},{city:'Manaus',name:'Hotel QA 10',rating:9,price:300});");
 const catalog=await p.driver.executeScript('return hotels');
 await new Select(await p.element('#sorting-selector')).selectByVisibleText('Nome (Z–A)');
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro','Hotel QA 10','Hotel QA 2']);
 await p.select('#rating-filter','9');await p.select('#price-filter','300');
 assert.deepEqual(await hotelNames(p),['Hotel QA 10','Hotel QA 2']);
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA 10',rating:'9',price:'R$ 300,00'});
 await p.click('#clear-filters');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro','Hotel QA 10','Hotel QA 2']);
 await p.click('[data-testid="clear-search"]');
 assert.equal((await queryState12(p)).sort,'Nome (Z–A)');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['Hotel QA Rio','Hotel QA Centro','Hotel QA 10','Hotel QA 2']);
 await new Select(await p.element('#sorting-selector')).selectByVisibleText('Nome (A–Z)');
 assert.deepEqual(await hotelNames(p),['Hotel QA 2','Hotel QA 10','Hotel QA Centro','Hotel QA Rio']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('destino apenas invisivel nao inicia busca nem substitui consulta e recupera',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await page.search('Manaus');const names=await hotelNames(p),status=await searchStatus13(p);
 const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
 for(const value of ['\u200B','\uFE0F','\u3164',' \u200B\u2060 ']){
  await p.fill('#input-auto-complete',value);await p.click('[data-testid="search-button"]');
  await p.waitText('#destination-error','Informe um destino não vazio como texto.');
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('aria-invalid'),'true');
  assert.deepEqual(await hotelNames(p),names);assert.equal(await searchStatus13(p),status);
  assert.equal(await busyState(p),'false');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
 }
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),names);
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('aria-invalid'),null);
});

scenario('Page Object recusa destino so invisivel antes do DOM e preserva consulta com recuperacao',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByRating();
 const before=await queryState12(p),names=await hotelNames(p),status=await searchStatus13(p);
 const markup=await p.driver.executeScript('return document.querySelector("#results").innerHTML');
 for(const value of ['\u200B','\uFE0F','\u3164',' \u200B\u2060 ','\u034F']){
  await assert.rejects(()=>page.search(value),{name:'TypeError',message:'Informe um destino não vazio como texto.'});
  assert.equal(page.searchPending,false);
  assert.deepEqual(await queryState12(p),before);
  assert.deepEqual(await hotelNames(p),names);assert.equal(await searchStatus13(p),status);
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").innerHTML'),markup);
  assert.equal(await (await p.element('#input-auto-complete')).getAttribute('aria-invalid'),null);
 }
 assert.equal(await page.search(' MÁNAUS '),'results');
 assert.deepEqual(await hotelNames(p),names);
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'MÁNAUS');
 // Conteudo acompanhado de ignoravel permanece literal: nao remove o caractere para achar Manaus.
 assert.equal(await page.search('Manaus\u200B'),'empty');
 assert.equal(await (await p.element('#input-auto-complete')).getAttribute('value'),'Manaus\u200B');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Rio',rating:'9.4',price:'R$ 320,00'});
 assert.deepEqual(await p.driver.executeScript('return hotels'),before.catalog);
});


scenario('filtro pelo nome combina acentos preco nota ordem e limpa sem alterar catalogo',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript(`hotels.push(
  {city:'Manaus',name:'Café QA 10',rating:9.5,price:300},
  {city:'Manaus',name:'CAFÉ QA 2',rating:9,price:200},
  {city:'Manaus',name:'Hotel <QA> "Rio"',rating:9,price:190});`);
 const catalog=await p.driver.executeScript('return hotels');
 await p.fill('#hotel-name-filter',' CAFE ');
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 await new Select(await p.element('#sorting-selector')).selectByVisibleText('Nome (A–Z)');
 assert.deepEqual(await hotelNames(p),['CAFÉ QA 2','Café QA 10']);
 const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
 await p.select('#rating-filter','9');await p.select('#price-filter','300');
 assert.equal(await searchStatus13(p),'Hotéis com filtros em Manaus: 2 de 5.');
 await p.select('#price-filter','200');
 assert.deepEqual(await page.firstHotel(),{name:'CAFÉ QA 2',rating:'9',price:'R$ 200,00'});
 await p.fill('#hotel-name-filter',' <QA> "RIO" ');
 assert.deepEqual(await hotelNames(p),['Hotel <QA> "Rio"']);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#results qa").length'),0);
 await p.fill('#hotel-name-filter','inexistente QA');
 await p.waitText('[data-testid="no-results"]','Nenhum hotel atende aos filtros.');
 assert.equal(await searchStatus13(p),'Nenhum hotel atende aos filtros em Manaus.');
 await assert.rejects(()=>page.firstHotel(),/Nenhum hotel disponível no resultado atual/);
 assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
 await p.fill('#hotel-name-filter','cafe');
 await p.click('[data-testid="clear-search"]');
 assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),'cafe');
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');
 assert.deepEqual(await hotelNames(p),['CAFÉ QA 2']);
 await (await p.element('#clear-filters')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),'');
 assert.equal(await (await p.element('#rating-filter')).getAttribute('value'),'');
 assert.equal(await (await p.element('#price-filter')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'rating-filter');
 assert.deepEqual(await hotelNames(p),catalog.map(h=>h.name).sort((a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base',numeric:true})));
 assert.equal(await searchStatus13(p),'5 hotéis encontrados em Manaus.');
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('editar nome durante busca pendente filtra a nova cidade sem aceitar resultado antigo',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript(`hotels.push(
  {city:'Porto Alegre',name:'Hotel Local QA 2',rating:9,price:250},
  {city:'Porto Alegre',name:'Hotel Local QA 10',rating:9.5,price:300});`);
 const catalog=await p.driver.executeScript('return hotels');
 await page.search('Manaus');await page.sortByHighestPrice();
 await holdNextSearch(p);const pending=page.search('Porto Alegre');
 const observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.querySelector("#results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
  await p.fill('#hotel-name-filter',' LOCAL ');await p.select('#rating-filter','9');await p.select('#price-filter','300');
  assert.equal(await busyState(p),'true');
  assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),400))]),{pending:true});
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'results');
  assert.deepEqual(await hotelNames(p),['Hotel Local QA 10','Hotel Local QA 2']);
  assert.deepEqual(await page.firstHotel(),{name:'Hotel Local QA 10',rating:'9.5',price:'R$ 300,00'});
  assert.equal(await searchStatus13(p),'Hotéis com filtros em Porto Alegre: 2 de 2.');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');await observed;
 }
 assert.equal(await page.search('Cidade inexistente'),'empty');
 assert.equal(await searchStatus13(p),'Nenhum hotel encontrado em Cidade inexistente.');
 assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),' LOCAL ');
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('preco minimo combina faixa inclusiva nome nota e limpeza sem mudar catalogo',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Manaus',name:'Hotel QA Limite',rating:9,price:300});");
 const catalog=await p.driver.executeScript('return hotels');
 await p.select('#min-price-filter','300');
 assert.deepEqual(await hotelNames(p),[]);assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 assert.equal(await page.search('Manaus'),'results');await page.sortByLowestPrice();
 assert.deepEqual(await hotelNames(p),['Hotel QA Limite','Hotel QA Rio']);
 const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
 await p.select('#price-filter','300');await p.select('#rating-filter','9');await p.fill('#hotel-name-filter','QA');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Limite',rating:'9',price:'R$ 300,00'});
 assert.equal(await searchStatus13(p),'Hotéis com filtros em Manaus: 1 de 3.');
 await p.select('#price-filter','200');assert.deepEqual(await hotelNames(p),[]);
 await p.waitText('[data-testid="no-results"]','Nenhum hotel atende aos filtros.');
 assert.equal(await searchStatus13(p),'Nenhum hotel atende aos filtros em Manaus.');
 await p.select('#price-filter','300');assert.deepEqual(await hotelNames(p),['Hotel QA Limite']);
 assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
 await p.click('[data-testid="clear-search"]');
 assert.equal(await (await p.element('#min-price-filter')).getAttribute('value'),'300');
 assert.equal(await page.search('Manaus'),'results');
 await (await p.element('#clear-filters')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#min-price-filter')).getAttribute('value'),'');
 assert.equal(await (await p.element('#price-filter')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'rating-filter');
 assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Limite','Hotel QA Rio']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('preco minimo durante busca pendente nao publica cidade anterior e mantem filtro',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Porto Alegre',name:'Hotel QA Local',rating:9,price:300});");
 const catalog=await p.driver.executeScript('return hotels');await page.search('Manaus');
 await holdNextSearch(p);const pending=page.search('Porto Alegre');
 const observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.querySelector("#results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
  await p.select('#min-price-filter','300');
  assert.equal(await busyState(p),'true');
  assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),400))]),{pending:true});
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'results');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Local',rating:'9',price:'R$ 300,00'});
  assert.equal(await searchStatus13(p),'Hotéis com filtros em Porto Alegre: 1 de 1.');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');await observed;
 }
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});


scenario('faixa invertida informa erro nos campos e distingue intervalo valido sem hoteis',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 const catalog=await p.driver.executeScript('return hotels');
 for(const id of ['min-price-filter','price-filter']){
  assert.equal(await (await p.element('#'+id)).getAttribute('aria-describedby'),'price-range-error');
  assert.equal(await (await p.element('#'+id)).getAttribute('aria-invalid'),null);
 }
 await p.select('#min-price-filter','300');await p.select('#price-filter','200');
 await p.waitText('#price-range-error','O preço mínimo deve ser menor ou igual ao máximo.');
 assert.equal(await (await p.element('#price-range-error')).getAttribute('role'),'alert');
 assert.deepEqual(await hotelNames(p),[]);
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 for(const id of ['min-price-filter','price-filter'])assert.equal(await (await p.element('#'+id)).getAttribute('aria-invalid'),'true');
 assert.equal(await page.search('Manaus'),'empty');
 const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
 assert.equal(await searchStatus13(p),'Nenhum hotel atende aos filtros em Manaus.');
 await p.select('#min-price-filter','200');
 assert.equal(await p.driver.executeScript('return document.getElementById("price-range-error").textContent'),'');
 for(const id of ['min-price-filter','price-filter'])assert.equal(await (await p.element('#'+id)).getAttribute('aria-invalid'),null);
 assert.deepEqual(await hotelNames(p),[],'faixa valida de R$ 200 nao implica disponibilidade');
 await p.select('#price-filter','300');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
 await p.select('#min-price-filter','300');await p.select('#price-filter','200');
 await (await p.element('#clear-filters')).sendKeys(Key.ENTER);
 assert.equal(await p.driver.executeScript('return document.getElementById("price-range-error").textContent'),'');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'rating-filter');
 assert.deepEqual(await hotelNames(p),['Hotel QA Centro','Hotel QA Rio']);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('aviso de faixa acompanha filtros durante busca pendente sem concluir ou reiniciar pesquisa',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Porto Alegre',name:'Hotel QA Local',rating:9,price:300});");
 const catalog=await p.driver.executeScript('return hotels');await page.search('Manaus');
 await holdNextSearch(p);const pending=page.search('Porto Alegre');
 const observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.querySelector("#results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
  await p.select('#min-price-filter','300');await p.select('#price-filter','200');
  await p.waitText('#price-range-error','O preço mínimo deve ser menor ou igual ao máximo.');
  assert.equal(await busyState(p),'true');
  assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),400))]),{pending:true});
  await p.select('#price-filter','300');
  assert.equal(await p.driver.executeScript('return document.getElementById("price-range-error").textContent'),'');
  assert.equal(await busyState(p),'true');
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'results');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Local',rating:'9',price:'R$ 300,00'});
  assert.equal(await searchStatus13(p),'Hotéis com filtros em Porto Alegre: 1 de 1.');
 }finally{
  await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');await observed;
 }
 await p.select('#price-filter','200');await p.click('[data-testid="clear-search"]');
 assert.equal(await (await p.element('#price-filter')).getAttribute('value'),'200');
 await p.waitText('#price-range-error','O preço mínimo deve ser menor ou igual ao máximo.');
 assert.equal(await searchStatus13(p),'Informe um destino para pesquisar.');
 await p.click('#clear-filters');
 assert.equal(await p.driver.executeScript('return document.getElementById("price-range-error").textContent'),'');
 assert.deepEqual(await hotelNames(p),[]);
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});

scenario('Esc no nome limpa somente esse filtro e conserva consulta ordem e faixa',async p=>{
 await p.open('/qa/fixtures/hotels.html');const page=new HotelsPage(p.driver);
 await page.search('Manaus');await page.sortByLowestPrice();
 await p.select('#rating-filter','8');await p.select('#min-price-filter','200');await p.select('#price-filter','300');
 await p.fill('#hotel-name-filter','Rio');assert.deepEqual(await hotelNames(p),[]);
 const catalog=await p.driver.executeScript('return hotels');
 const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
 assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('aria-keyshortcuts'),'Escape');
 await (await p.element('#hotel-name-filter')).sendKeys(Key.ESCAPE);
 assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hotel-name-filter');
 assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Centro',rating:'8.2',price:'R$ 250,00'});
 assert.equal(await searchStatus13(p),'Hotéis com filtros em Manaus: 1 de 2.');
 assert.deepEqual(await p.driver.executeScript('return ["rating-filter","min-price-filter","price-filter","sorting-selector","input-auto-complete"].map(id=>document.getElementById(id).value)'),['8','200','300','Menor preço','Manaus']);
 assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
 await p.fill('#hotel-name-filter','Centro');
 const revision=await p.driver.executeScript('return document.querySelector("#results").dataset.renderVersion');
 for(const flags of [{isComposing:true},{repeat:true}]){
  await p.driver.executeScript('document.getElementById("hotel-name-filter").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true,...arguments[0]}));',flags);
  assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),'Centro');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.renderVersion'),revision);
 }
 await (await p.element('#input-auto-complete')).sendKeys(Key.ESCAPE);
 assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),'Centro');
 assert.deepEqual(await p.driver.executeScript('return hotels'),catalog);
});
scenario('Esc no nome durante consulta pendente nao conclui nem reinicia a pesquisa',async p=>{
 await p.open('/qa/fixtures/hotels.html?delay=250');const page=new HotelsPage(p.driver);
 await p.driver.executeScript("hotels.push({city:'Porto Alegre',name:'Hotel QA Local',rating:9,price:300});");
 await page.search('Manaus');await p.fill('#hotel-name-filter','Rio');
 await p.select('#rating-filter','9');await p.select('#min-price-filter','300');await p.select('#price-filter','300');
 await holdNextSearch(p);const pending=page.search('Porto Alegre'),observed=pending.then(state=>({state}),error=>({error:String(error)}));
 try{
  await p.driver.wait(()=>p.driver.executeScript('return document.querySelector("#results").getAttribute("aria-busy")==="true"&&typeof window.__qaCompleteSearch==="function"'),10000);
  const version=await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion');
  await (await p.element('#hotel-name-filter')).sendKeys(Key.ESCAPE);
  assert.equal(await busyState(p),'true');assert.equal(await searchStatus13(p),'Buscando hotéis em Porto Alegre...');
  assert.equal(await p.driver.executeScript('return document.querySelector("#results").dataset.searchVersion'),version);
  assert.equal(await (await p.element('#hotel-name-filter')).getAttribute('value'),'');
  assert.deepEqual(await Promise.race([observed,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),400))]),{pending:true});
  await p.driver.executeScript('window.__qaCompleteSearch()');assert.equal(await pending,'results');
  assert.deepEqual(await page.firstHotel(),{name:'Hotel QA Local',rating:'9',price:'R$ 300,00'});
  assert.equal(await searchStatus13(p),'Hotéis com filtros em Porto Alegre: 1 de 1.');
  assert.deepEqual(await p.driver.executeScript('return ["rating-filter","min-price-filter","price-filter"].map(id=>document.getElementById(id).value)'),['9','300','300']);
 }finally{await p.driver.executeScript('if(window.__qaCompleteSearch)window.__qaCompleteSearch();window.setTimeout=window.__qaNativeTimeout;');await observed;}
});
