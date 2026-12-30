import { expect, it } from "vitest";
import fixture from "../control.json";
import { field } from "./synthetic.mjs";
import { bestOffer, screenClaims } from "./interventions.mjs";

function fill(changes:Record<string,string> = {}) {
  const row = fixture.decemberSample.split(",");
  for (const [key,value] of Object.entries(changes)) row[field[key]] = value;
  return row;
}

it("counts just the highest eligible price difference after credits, excluding administration", () => {
  const row = fill({ net:"80175", earned:"20000", received:"20000", admin:"175", network:"Outside preferred" });
  expect(bestOffer(row)).toEqual({id:"network",candidates:3,current:80175,alternative:70575,saving:9600});
  expect(bestOffer(fill({net:"0"}))).toBeUndefined();
  expect(bestOffer(fill({pa:"Missing"}))).toBeUndefined();
  expect(bestOffer(fill({type:"Generic",admin:"20",net:"100020"}))).toMatchObject({id:"contract",saving:20});
});

it("removes a reversed fill and rejection, keeps its replacement and fails on broken links", () => {
  const original = fill({id:"R1"}).join(",");
  const reversal = fill({id:"R2",status:"Reversal",original:"R1",net:"-100000"}).join(",");
  const rejected = fill({id:"R3",status:"Rejected"}).join(",");
  const replacement = fill({id:"R4"}).join(",");
  expect(screenClaims([original,reversal,rejected,replacement])).toMatchObject({
    fills:1, rows:[{claim:"R4",id:"glp1",saving:10000}],
  });
  expect(()=>screenClaims([reversal])).toThrow("Unmatched reversal");
  expect(()=>screenClaims([original,original])).toThrow("Duplicate claim");
});
