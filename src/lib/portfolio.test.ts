import { expect, it } from "vitest";
import { clientSnapshot, control, employer } from "./employer";
import { modelPortfolio, portfolioKey, selectedIds } from "./portfolio";
import { readCase, clients } from "./studio";

const items = clientSnapshot(employer).opportunities;
const worklist = items.map(item=>({item, record:readCase(employer,item.id,item.owner)}));

it("defaults to the two largest offers, preserves deliberate empty selections and scopes storage",()=>{
  expect(selectedIds(items,null)).toEqual(["biosimilar","specialty"]);
  expect(selectedIds(items,"[]")).toEqual([]);
  expect(selectedIds(items,'["glp1","glp1","foreign"]')).toEqual(["glp1"]);
  expect(new Set(clients.map(portfolioKey)).size).toBe(clients.length);
  expect(modelPortfolio(employer,worklist,[])).toMatchObject({net:0,members:0,cost:0,fills:0});
});
it("reconciles the Summit two-offer proposal and the entire book to individual claims",()=>{
  const top = modelPortfolio(employer,worklist,selectedIds(items,null));
  expect(top).toMatchObject({members:345,fills:2936,current:1220863502,alternative:1076073427,
    potential:144790075,net:59014789,cost:17000000,beforeCosts:76014789});
  const all = modelPortfolio(employer,worklist,items.map(i=>i.id));
  expect(all).toMatchObject({members:17670,fills:239054,potential:278726854,net:93831597,losses:1});
  expect(all.members).toBeLessThan(items.reduce((n,i)=>n+i.screen!.members,0));
});
it("rounds each case once, includes losses, and leaves excluded claims and fees out",()=>{
  const changed = worklist.map(({item,record})=>({item,record:{...record,adoption:0,cost:123.45}}));
  expect(modelPortfolio(employer,changed,["glp1","glp1"])).toMatchObject({
    potential:41962715,cost:12345,net:-12345,members:901,beforeCosts:0,losses:1,
  });
});
it("keeps the one-member control isolated and never infers members for projections",()=>{
  for(const plan of [control.employer,clients[1]]) {
    const items = clientSnapshot(plan).opportunities;
    const result = modelPortfolio(plan,items.map(item=>({item,record:readCase(plan,item.id,item.owner)})),["glp1"]);
    if(plan===control.employer) expect(result).toMatchObject({members:1,fills:12,net:120000,cost:0});
    else expect(result.members).toBeUndefined();
  }
});
