// Browser probes navigate through real, visible controls. Never force clicks,
// expose hidden nodes, mutate application state, or bypass validation.
function studioLocator(owner,selector,...args){
 return wrap(owner.locator(selector,...args));
}
function wrap(locator){
 return new Proxy(locator,{get(target,key){
  const value=Reflect.get(target,key,target);
  if(typeof value!=="function")return value;
  if(["locator","first","last","nth","getByRole","getByText","filter","getByLabel","getByTestId"].includes(key))return (...args)=>wrap(value.apply(target,args));
  if(["click","fill","check","uncheck","selectOption","setInputFiles","press"].includes(key))return async(...args)=>{
   if(!await target.isVisible())await reveal(target);
   return value.apply(target,args);
  };
  return value.bind(target);
 }});
}
async function reveal(target){
 const route=await target.evaluate(el=>{
  const root=el.getRootNode(),editor=root.getElementById("editor");if(!editor)return null;
  const tool=editor.dataset.tool,inspector=editor.dataset.inspector;
  let nav=null;
  const within=s=>!!el.closest(s);
  if(within("#project-start-panel"))nav="#studio-projects";
  else if(within("#export-step"))nav="#studio-export";
  else if(within("#studio-settings-panel"))nav="#studio-settings";
  else if(within("#bookends-form"))nav="#studio-bookends";
  else if(within("#scenes"))nav="#studio-scene-list";
  else if(within("#production-media"))nav='.studio-tools [data-studio-jump="drop-zone"]';
  else if(within(".draft-panel"))nav='.studio-tools [data-studio-jump="draft-title"]';
  else if(within("#studio-story"))nav='.studio-tools [data-studio-jump="studio-story"]';
  else if(within("#result-countup"))nav='.studio-tools [data-studio-jump="result-countup"]';
  else if(within("#studio-wrapped"))nav='.studio-tools [data-studio-jump="studio-wrapped"]';
  else if(within("#studio-manual"))nav='.studio-tools [data-studio-jump="studio-manual"]';
  else if(within("#production-data"))nav=within(".advanced-only")?"#studio-data-tools":'.studio-tools [data-studio-jump="studio-story"]';
  else if(within("#text-form,#data-text-form"))nav='[data-inspector-tab="text"]';
  else if(within("#brand-form"))nav='[data-inspector-tab="design"]';
  else if(within("#scene-form"))nav='[data-inspector-tab="scene"]';
  return nav;
 });
 if(!route)return;
 const page=target.page();
 const nav=page.locator(route);
 if(await nav.isVisible())await nav.click();
}
module.exports={studioLocator};
