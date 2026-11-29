import { By } from 'selenium-webdriver';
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
