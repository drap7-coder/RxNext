import assert from "node:assert/strict";
import {chromium} from "playwright";

const base=process.env.BASE_URL || "http://127.0.0.1:3480";
const out=process.env.OUT;
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
const all=["Executive summary","Financial performance","Drug mix","Trend drivers","Clinical insights","Contract performance","Savings opportunities","Recommended actions"];
const focused=["Opportunity summary","Selected opportunities","Annual comparison","Year-one economics","Accountability","Client decision"];

async function test(width,height){
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  const button=name=>page.getByRole("button",{name,exact:true}).click();
  const select=(name,value)=>page.getByRole("combobox",{name,exact:true}).selectOption(value);
  const mode=key=>select("Presentation type",key);
  const jump=i=>select("Jump to slide",String(i));
  const deck=page.locator(".br-deck");
  const panel=page.locator(".br-deck .br-panel");
  const brief=page.locator(".br-brief");
  const check=async()=>{
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,page.url());
    assert.doesNotMatch(await page.locator("body").innerText(),/NaN|undefined|Infinity/);
  };
  const shot=async name=>{
    if(out) await page.screenshot({path:out+"/br-"+name+width+".png",animations:"disabled"});
  };
  const compare=async (key,topics)=>{
    await mode(key);
    await button("▷ Present");
    await deck.waitFor();
    const values=[];
    for(const [i,topic] of topics.entries()){
      if(i) await button("Next →");
      assert.equal(await panel.getAttribute("data-topic"),topic);
      if(i===0 && key!=="opportunities"){
        assert.equal(await panel.locator("[data-card]").count(),8);
        assert.match(await panel.innerText(),/\$28.03M/);
        assert.match(await panel.innerText(),/\$101.57/);
        assert.doesNotMatch(await panel.innerText(),/opportunities|adoption|funding/i);
      }
      if(key==="full" && i===5) assert.match(await panel.innerText(),/four channel guarantees/);
      if(key==="full" && i===6) assert.match(await panel.innerText(),/345 distinct members/);
      if(key==="full")await shot(String(i));
      values.push(await panel.textContent());
      await check();
    }
    await button("Show speaker notes");
    await page.locator(".br-note").waitFor();
    await button("Open client brief");
    await brief.waitFor();
    assert.deepEqual(await brief.locator(".br-panel").allTextContents(),values);
    assert.equal(await page.locator(".br-note").count(),0);
    if(key==="executive")assert.equal(await page.locator(".client-paper,.pf-switch,.br-appendix").count(),0);
    if(out && width>600)await page.pdf({path:out+"/br-"+key+".pdf",format:"Letter",printBackground:true,
      margin:{top:"0.45in",bottom:"0.45in",left:"0.45in",right:"0.45in"}});
    await check();
  };
  await page.goto(base,{waitUntil:"networkidle"});
  assert.equal(await page.getByLabel("Presentation type").inputValue(),"full");
  await shot("home");
  await compare("full",all);
  await compare("executive",all.slice(0,4));
  await compare("opportunities",focused);
  await page.reload({waitUntil:"networkidle"});
  assert.equal(await brief.locator(".br-panel").count(),6);
  await page.goto(base,{waitUntil:"networkidle"});
  await button("YTD");
  await select("Through","5");
  await button("▷ Present");
  assert.match(await panel.innerText(),/Jan–Jun 2024 vs Jan–Jun 2023/);
  await page.keyboard.press("ArrowRight");
  assert.equal(await panel.locator(".br-bars>div").count(),6);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await panel.getAttribute("data-topic"),all[0]);
  await jump(5);
  assert.match(await panel.innerText(),/Full year 2024/);
  await jump(6);
  assert.match(await panel.innerText(),/\$590K/);
  await select("Presentation opportunities","glp1");
  assert.match(await panel.innerText(),/GLP-1 pricing/);
  await mode("executive");
  assert.equal(await panel.getAttribute("data-topic"),all[0]);
  await button("Exit ×");
  await page.getByRole("link",{name:"Client brief",exact:true}).click();
  await brief.waitFor();
  assert.equal(await brief.locator(".br-panel").count(),4);
  assert.match(await brief.innerText(),/Jan–Jun 2024 vs Jan–Jun 2023/);
  assert.equal(await page.locator(".br-appendix").count(),0);
  await page.getByRole("link",{name:"Overview",exact:true}).click();
  await page.locator(".metric-grid").waitFor();
  await select("Client",{label:"Test Employer · GLP-1 · 24 months"});
  await page.locator(".control-year").first().waitFor();
  await mode("full");
  await button("▷ Present");
  assert.match(await panel.innerText(),/\$12,000/);
  assert.doesNotMatch(await deck.innerText(),/Summit/);
  await jump(3);
  assert.match(await panel.innerText(),/flat/i);
  await jump(5);
  assert.match(await panel.innerText(),/No guarantees/);
  await jump(6);
  assert.match(await panel.innerText(),/\$1,200/);
  await check();
  await page.keyboard.press("Escape");
  await select("Client","2");
  await page.getByLabel("Focus driver").waitFor();
  await button("▷ Present");
  await jump(4);
  assert.match(await panel.innerText(),/Clinical rankings require claim history/);
  await jump(5);
  assert.doesNotMatch(await panel.innerText(),/CB-23|Summit|2024/);
  await check();
  await page.close();
  console.log(width+" px · three decks, matching briefs, keyboard, notes, period, annual guarantees, selection, GLP-1 control and projection passed");
}
try{for (const [w,h] of [[1360,850],[390,844]])await test(w,h)} finally {await browser.close()}
