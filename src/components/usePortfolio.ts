import { useState, useSyncExternalStore } from "react";
import { modelPortfolio, portfolioKey, selectedIds, type ReviewRow } from "@/lib/portfolio";
import type { DemoProjectionInputs } from "@/lib/claims";

const changed = "rxnext-portfolio";
function subscribe(refresh:()=>void) {
  window.addEventListener(changed,refresh);
  window.addEventListener("storage",refresh);
  window.addEventListener("pageshow",refresh);
  return ()=>{
    window.removeEventListener(changed,refresh);
    window.removeEventListener("storage",refresh);
    window.removeEventListener("pageshow",refresh);
  };
}

export function usePortfolio(plan:DemoProjectionInputs, worklist: ReviewRow[]) {
  const key = portfolioKey(plan);
  const [failed,setFailed] = useState("");
  const raw = useSyncExternalStore(subscribe,()=>{
    try { return localStorage.getItem(key); } catch { return null; }
  },()=>null);
  const ids = selectedIds(worklist.map(row=>row.item),raw);
  function select(next:string[]) {
    try {
      localStorage.setItem(key,JSON.stringify(next));
      window.dispatchEvent(new Event(changed));
      setFailed("");
      return true;
    } catch {
      setFailed(key);
      return false;
    }
  }
  function toggle(id:string) {
    return select(ids.includes(id) ? ids.filter(k=>id!==k) : [...ids,id]);
  }
  return {...modelPortfolio(plan,worklist,ids),select,toggle,failed:failed===key};
}
export type Selection = ReturnType<typeof usePortfolio>;
