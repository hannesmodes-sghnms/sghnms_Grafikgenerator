// One product-facing match CountUp, two explicit evidence levels.
// A verified goal sequence wins when it matches the official selected result;
// otherwise a simple final-score animation is used without implying goal times.
import {normalizeDataSnapshot} from "./data-catalog.js";
import {recommendedFlowSeconds,minimumReadableFlowSeconds} from "./match-flow.js";

const fail=()=>{throw Error("CountUp-Quelle passt nicht zum ausgewählten offiziellen Ergebnis.");};
const sameGame=(a,b)=>["id","date","teamId","opponentId","home","own","other","scope"].every(k=>a?.[k]===b?.[k]);
export function planMatchCountup(officialSnapshot,verifiedSnapshot=null,{headline="",seconds=6}={}){
 const official=normalizeDataSnapshot(officialSnapshot);
 if(official?.kind!=="results"||official.rows.length!==1)fail();
 const match=official.rows[0];
 if(typeof headline!=="string"||headline.length>100||headline&&!headline.trim())fail();
 if(!Number.isFinite(seconds)||seconds<=0||seconds>90)throw Error("Ungültige CountUp-Dauer.");
 let source="score-only",snapshot=official;
 if(verifiedSnapshot){
  const verified=normalizeDataSnapshot(verifiedSnapshot);
  if(!verified?.flow||verified.rows.length!==1||!sameGame(match,verified.rows[0])||verified.flow.matchId!==match.id)fail();
  snapshot=verified;source="verified";
 }
 const durationSeconds=source==="verified"&&seconds<minimumReadableFlowSeconds(snapshot.flow)?recommendedFlowSeconds(snapshot.flow):seconds;
 const view={type:source==="verified"?"match-flow":"result",key:match.id,snapshot,...(headline?{headline:headline.trim()}:{})};
 return {view,source,durationSeconds,minimumSeconds:source==="verified"?minimumReadableFlowSeconds(snapshot.flow):null};
}
