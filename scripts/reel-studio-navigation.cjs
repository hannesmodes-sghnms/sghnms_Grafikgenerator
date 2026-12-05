// Browser probes navigate through real, visible Studio controls. They never
// force-click hidden elements or mutate application state to bypass the UI.
function routeFor(selector=""){
 const s=String(selector);
 if(/#(?:projects\b|new-title\b|template\b|create-project\b|start-files\b|start-data-reel\b)/.test(s))return "projects";
 if(/#(?:export-|profile-|render-cancel\b)/.test(s))return "export";
 if(/#(?:preview(?:-|\b)|safe-zone\b|cover-frame\b|cover-(?:text|font|x|y|size|design-|preview\b))/.test(s))return "preview";
 if(/#(?:scenes\b|scene-workflow-marker\b)/.test(s))return "scenes";
 if(/#(?:bookends-|intro-|outro-)/.test(s))return "bookends";
 if(/#(?:production-tools\b|studio-settings-panel\b|rename\b|save-title\b|preset-|timing-|global-motion\b|global-motion-save\b|motion-regenerate\b|transition-regenerate\b|staging-regenerate\b|arrangement-regenerate\b|smart-crop-|depth-prepare\b|depth-cancel\b|batch-|history-target\b|history-jump\b|delete-project\b)/.test(s))return "settings";
 if(/#(?:media\b|files\b|drop-zone\b|photo-|annotation-target\b|annotation-team\b|annotation-caption\b|annotation-save\b)/.test(s))return "media";
 if(/\.studio-create-choice\b/.test(s))return "create-hub";
 if(/\.studio-data-nav\b/.test(s))return "data-nav";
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
 return wrap(owner.locator(selector,...args),routeFor(selector),owner);
}
function wrap(locator,hint,scope){
 return new Proxy(locator,{get(target,key){
  const value=Reflect.get(target,key,target);
  if(typeof value!=="function")return value;
  if(["locator","first","last","nth","getByRole","getByText","filter","getByLabel","getByTestId"].includes(key))return (...args)=>{
   const childHint=key==="locator"?routeFor(args[0]):null;
   return wrap(value.apply(target,args),childHint||hint,scope);
  };
  if(["click","fill","check","uncheck","selectOption","setInputFiles","press"].includes(key))return async(...args)=>{
   if(!await target.isVisible())await ensureRoute(scope,hint);
   if(key==="click"&&await target.getAttribute("id")==="scene-save"){
    try{
     const geometry=await target.evaluate(el=>{
      const root=el.getRootNode(),rect=node=>{if(!node)return null;const r=node.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,display:getComputedStyle(node).display,overflowX:getComputedStyle(node).overflowX,overflowY:getComputedStyle(node).overflowY};},footer=el.closest(".studio-inspector-footer"),inspector=el.closest(".studio-inspector"),body=inspector?.querySelector(".studio-inspector-body"),editor=root.getElementById?.("editor");
      return {viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY},button:rect(el),footer:rect(footer),body:rect(body),inspector:rect(inspector),editor:rect(editor),tool:editor?.dataset.tool,mobilePanel:editor?.dataset.mobilePanel,parent:el.parentElement?.className};
     });
     console.error("SCENE_SAVE_GEOMETRY",JSON.stringify(geometry));
    }catch{}
   }
   return value.apply(target,args);
  };
  return value.bind(target);
 }});
}
async function ensureRoute(scope,hint){
 if(!hint)return;
 const click=async selector=>{
  const nav=scope.locator(selector);
  if(await nav.count()&&await nav.first().isVisible()){await nav.first().click();return true;}
  return false;
 };
 const primary=async tool=>{
  if(await click('.studio-mobile-nav [data-mobile-panel="'+tool+'"]'))return true;
  return click('.studio-tools [data-primary-tool="'+tool+'"]');
 };
 const create=async tool=>{
  await primary("create");
  return click('.studio-create-choice[data-create-tool="'+tool+'"]');
 };
 const dataTool=async tool=>{
  await create("story");
  return click('.studio-data-nav [data-data-tool="'+tool+'"]');
 };
 if(hint==="projects")return click("#studio-projects");
 if(hint==="export")return primary("export");
 if(hint==="preview")return primary("preview");
 if(hint==="scenes")return primary("scenes");
 if(hint==="create-hub")return primary("create");
 if(hint==="data-nav")return create("story");
 if(hint==="bookends")return create("bookends");
 if(hint==="settings"){
  if(await click("#studio-settings"))return true;
  const more=scope.locator(".studio-utility-menu>summary");
  if(await more.count()&&await more.first().isVisible())await more.first().click();
  return click("#studio-settings");
 }
 if(hint==="media")return create("media");
 if(hint==="draft")return create("draft");
 if(hint==="story")return create("story");
 if(hint==="countup")return dataTool("countup");
 if(hint==="wrapped")return dataTool("wrapped");
 if(hint==="manual")return dataTool("manual");
 if(hint==="data")return dataTool("data");
 if(hint==="text")return click('[data-inspector-tab="text"]');
 if(hint==="design")return click('[data-inspector-tab="design"]');
 if(hint==="scene")return click('[data-inspector-tab="scene"]');
}
module.exports={studioLocator};
