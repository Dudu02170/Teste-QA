import { By, until, Select } from 'selenium-webdriver';
export class HotelsPage {
 constructor(driver,selectors={}) {
  this.driver=driver;
  this.searchPending=false;
  this.s={
   search:By.id('input-auto-complete'),submit:By.css('[data-testid="search-button"]'),
   empty:By.css('[data-testid="no-results"]'),
   busy:By.css('#results[aria-busy="true"]'),
   reset:By.css('#results[data-reset-version]'),cleared:By.css('#results[data-search-state="cleared"]'),
   revision:By.css('#results[data-search-version]'),renderRevision:By.css('#results[data-render-version]'),
   sort:By.id('sorting-selector'),card:By.css('[data-testid="hotel-card"]'),
   name:By.css('[data-testid="hotel-name"]'),rating:By.css('[data-testid="hotel-rating"]'),
   price:By.css('[data-testid="hotel-price"]'),...selectors
  };
 }
 async visible(locator){const e=await this.driver.wait(until.elementLocated(locator),10000);await this.driver.wait(until.elementIsVisible(e),10000);return e;}
 async resetVersion(){
  const signals=await this.driver.findElements(this.s.reset);
  return signals.length?signals[0].getAttribute('data-reset-version'):null;
 }
 async resultVersion(){
  const signals=await this.driver.findElements(this.s.revision);
  return signals.length?signals[0].getAttribute('data-search-version'):null;
 }
 async renderVersion(){
  const signals=await this.driver.findElements(this.s.renderRevision);
  return signals.length?signals[0].getAttribute('data-render-version'):null;
 }
 async wasReset(version){
  if(version===null)return false;
  const current=await this.resetVersion();
  return current!==null&&current!==version;
 }
 async search(city){
  if(typeof city!=='string'||!city.trim()||!/[^\s\p{Cf}\p{Cc}\p{Default_Ignorable_Code_Point}]/u.test(city))throw new TypeError('Informe um destino não vazio como texto.');
  if(this.searchPending)throw new Error('Já existe uma busca em andamento nesta página. Aguarde a conclusão.');
  this.searchPending=true;
  try{
   city=city.trim();
   const resetVersion=await this.resetVersion();
   const previous=[...await this.driver.findElements(this.s.card),...await this.driver.findElements(this.s.empty)];
   const e=await this.visible(this.s.search);
   if(await this.wasReset(resetVersion))return 'cancelled';
   await e.clear();
   if(await this.wasReset(resetVersion))return 'cancelled';
   await e.sendKeys(city);
   const submit=await this.visible(this.s.submit);
   if(await this.wasReset(resetVersion))return 'cancelled';
   await submit.click();
   // A previous result must be replaced before accepting the next terminal state.
   if(previous.length) await this.driver.wait(until.stalenessOf(previous[0]),10000,'Resultados anteriores não foram substituídos');
   return await this.driver.wait(async()=>{
    if(await this.wasReset(resetVersion))return 'cancelled';
    // Sorting can replace old cards while the next search is still pending.
    if((await this.driver.findElements(this.s.busy)).length)return false;
    const resultVersion=await this.resultVersion();
    for(const [state,locator] of [['results',this.s.card],['empty',this.s.empty]]){
     for(const element of await this.driver.findElements(locator)){
      try{if(await element.isDisplayed()){
       // O estado pode ter sido limpo ou substituído durante isDisplayed.
       if(await this.wasReset(resetVersion))return 'cancelled';
       if((await this.driver.findElements(this.s.busy)).length)return false;
       if(await this.resultVersion()!==resultVersion)return false;
       return state;
      }}
      catch(error){if(error.name!=='StaleElementReferenceError')throw error;}
     }
    }
    return false;
   },10000,'Busca não apresentou hotéis nem estado vazio');
  }finally{
   this.searchPending=false;
  }
 }
 async sortByRating(){await new Select(await this.visible(this.s.sort)).selectByVisibleText('Avaliação e sugestões');}
 async sortByLowestPrice(){await new Select(await this.visible(this.s.sort)).selectByVisibleText('Menor preço');}
 async sortByHighestPrice(){await new Select(await this.visible(this.s.sort)).selectByVisibleText('Maior preço');}
 async sortByRecommended(){await new Select(await this.visible(this.s.sort)).selectByVisibleText('Recomendados');}
 async firstHotel(){
  const resetVersion=await this.resetVersion();
  return this.driver.wait(async()=>{
   if(this.searchPending)return false;
   try{
    if(await this.wasReset(resetVersion)||(await this.driver.findElements(this.s.cleared)).length)throw new Error('Busca limpa antes da coleta de hotel.');
    if((await this.driver.findElements(this.s.busy)).length)return false;
    const resultVersion=await this.resultVersion(),renderVersion=await this.renderVersion();
    for(const empty of await this.driver.findElements(this.s.empty)){
     if(await empty.isDisplayed()){
      // A leitura de visibilidade também pode atravessar limpeza, busca ou ordenação.
      if(await this.wasReset(resetVersion)||(await this.driver.findElements(this.s.cleared)).length)throw new Error('Busca limpa antes da coleta de hotel.');
      if((await this.driver.findElements(this.s.busy)).length)return false;
      if(await this.resultVersion()!==resultVersion)return false;
      if(await this.renderVersion()!==renderVersion)return false;
      if(this.searchPending)return false;
      throw new Error('Nenhum hotel disponível no resultado atual.');
     }
    }
    for(const card of await this.driver.findElements(this.s.card)){
     if(!await card.isDisplayed())continue;
     const hotel={name:await card.findElement(this.s.name).getText(),rating:await card.findElement(this.s.rating).getText(),price:await card.findElement(this.s.price).getText()};
     // Limpeza cancela a leitura; uma nova busca exige nova espera.
     if(await this.wasReset(resetVersion))throw new Error('Busca limpa antes da coleta de hotel.');
     if((await this.driver.findElements(this.s.busy)).length)return false;
     // Uma nova busca pode concluir durante getText, deixando busy falso novamente.
     if(await this.resultVersion()!==resultVersion)return false;
     // Ordenar também substitui a projeção, mesmo sem uma nova busca.
     if(await this.renderVersion()!==renderVersion)return false;
     if(this.searchPending)return false;
     return hotel;
    }
   }catch(error){if(error.name!=='StaleElementReferenceError')throw error;}
   return false;
  },10000,'Não foi possível ler um hotel do resultado atual');
 }
}
