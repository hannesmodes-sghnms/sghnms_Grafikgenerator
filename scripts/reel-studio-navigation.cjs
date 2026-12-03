// Browser probes navigate through real, visible Studio controls. They never
// force-click hidden elements or mutate application state to bypass the UI.
function routeFor(selector=""){
 const s=String(selector);
 if(/#(?:projects\b|new-title\b|template\b|create-project\b|start-files\b|start-data-reel\b)/.test(s))return "projects";
 if(/#(?:export-|profile-|render-cancel\b)/.test(s))return "export";
 if(/#(?:scenes\b|scene-workflow-marker\b)/.test(s))return "scenes";
 if(/#(?:bookends-|intro-|outro-)/.test(s))return "bookends";
 if(/#(?:production-tools\b|studio-settings-panel\b|rename\b|save-title\b|preset-|timing-|global-motion\b|global-motion-save\b|motion-regenerate\b|transition-regenerate\b|staging-regenerate\b|arrangement-regenerate\b|smart-crop-|depth-prepare\b|depth-cancel\b|batch-|history-target\b|history-jump\b|delete-project\b)/.test(s))return "settings";
 if(/#(?:media\b|files\b|drop-zone\b|photo-|annotation-target\b|annotation-team\b|annotation-caption\b|annotation-save\b)/.test(s))return "media";
 if(/#draft-/.test(s))return "draft";
 if(/#story-/.test(s))return "story";
 if(/#result-countup/.test(s))return "countup";
 if(/#wrapped-/.test(s))return "wrapped";
 if(/#manual-/.test(s))return "manual";
 if(/#(?:quality-|coverage-|data-)/.test(s))return "data";
 if(/#(?:text-|annotation-text-)/.test(s))return "text";
 if(/#brand-/.test(s))return "design";
 if(/#(?:scene-|sound-)/.test(s))return "scene";
 return null;
}
function studioLocator(owner,selector,...args){
 return wrap(owner.locator(selector,...args),routeFor(selector));
}
function wrap(locator,hint){
 return new Proxy(locator,{get(target,key){
  const value=Reflect.get(target,key,target);
  if(typeof value!=="function")return value;
  if(["locator","first","last","nth","getByRole","getByText","filter","getByLabel","getByTestId"].includes(key))return (...args)=>{
   const childHint=key==="locator"?routeFor(args[0]):null;
   return wrap(value.apply(target,args),childHint||hint);
  };
  if(["click","fill","check","uncheck","selectOption","setInputFiles","press"].includes(key))return async(...args)=>{
   if(!await target.isVisible())await ensureRoute(target.page(),hint);
   return value.apply(target,args);
  };
  return value.bind(target);
 }});
}
async function ensureRoute(page,hint){
 if(!hint)return;
 const click=async selector=>{
  const nav=page.locator(selector);
  if(await nav.count()&&await nav.first().isVisible())await nav.first().click();
 };
 if(hint==="projects")return click("#studio-projects");
 if(hint==="export")return click("#studio-export");
 if(hint==="scenes")return click("#studio-scene-list");
 if(hint==="bookends")return click("#studio-bookends");
 if(hint==="settings")return click("#studio-settings");
 if(hint==="media")return click('.studio-tools [data-studio-jump="drop-zone"]');
 if(hint==="draft")return click('.studio-tools [data-studio-jump="draft-title"]');
 if(hint==="story")return click('.studio-tools [data-studio-jump="studio-story"]');
 if(hint==="countup")return click('.studio-tools [data-studio-jump="result-countup"]');
 if(hint==="wrapped")return click('.studio-tools [data-studio-jump="studio-wrapped"]');
 if(hint==="manual")return click('.studio-tools [data-studio-jump="studio-manual"]');
 if(hint==="data"){
  const detail=page.locator("#studio-data-tools");
  if(await detail.count()&&await detail.first().isVisible())return detail.first().click();
  return click('.studio-tools [data-studio-jump="studio-story"]');
 }
 if(hint==="text")return click('[data-inspector-tab="text"]');
 if(hint==="design")return click('[data-inspector-tab="design"]');
 if(hint==="scene")return click('[data-inspector-tab="scene"]');
}
module.exports={studioLocator};
