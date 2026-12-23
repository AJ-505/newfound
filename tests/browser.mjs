import { fileURLToPath, pathToFileURL } from "node:url";
import { scoreboard, wait, withChrome } from "./chrome.mjs";

const page = process.argv[2] || pathToFileURL(fileURLToPath(new URL("../public/index.html", import.meta.url))).href;
const out = process.argv[3] || fileURLToPath(new URL("../captures", import.meta.url));
const { score, check } = scoreboard();

try {
  await withChrome({ page, out }, async ({ send, run, press, clickAt, click, settle, shot, open, problems, outside }) => {
    const LEAD = `[...document.querySelectorAll(".slice")].map(x=>x.dataset.creator).join(",")`;
    const CUT = `const cut=[];for(const el of document.querySelectorAll(".name,.kind,.by,.tuned,.word,.tab,h1,h2")){if(!el.offsetWidth||el.closest(".hidden-text"))continue;let faded=false;for(let q=el;q&&q!==document.body;q=q.parentElement){const qs=getComputedStyle(q);if(qs.visibility==="hidden"||qs.opacity==="0"||qs.display==="none"){faded=true;break}}if(faded)continue;for(let p=el;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(p!==el&&!p.matches(".words,.label,.label>div,.slice,.song,.person,.go,.now,.near button,.track"))break;if(s.overflowX!=="visible"&&p.scrollWidth>p.clientWidth+1||s.textOverflow==="ellipsis"&&s.overflow!=="visible"&&p.scrollWidth>p.clientWidth){cut.push(el.textContent);break}}if(el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).display!=="inline")cut.push("wide:"+el.textContent)}return [...new Set(cut)]`;
    const FIT = `const i=document.querySelector(".search input");const c=document.createElement("canvas").getContext("2d");const s=getComputedStyle(i);c.font=s.fontSize+" "+s.fontFamily;const need=c.measureText(i.placeholder).width;return {placeholder:i.placeholder,need:Math.ceil(need),have:i.clientWidth,ok:need<=i.clientWidth}`;
    const BRAND = `const m=document.querySelector(".mark").getBoundingClientRect(),w=document.querySelector(".word"),b=w.getBoundingClientRect(),t=document.querySelector('.tab[aria-current="page"]'),s=getComputedStyle(t),u=getComputedStyle(t,"::after");return {gap:+(b.left-m.right).toFixed(1),line:u.left+" "+u.right,text:s.paddingLeft+" "+s.paddingRight}`;

    for (const [label, width, height, phone] of [["1440", 1440, 900, false], ["390", 390, 844, true]]) {
      console.log("==", label);
      await open("", width, height, phone);
      const brand = await run(`return {title:document.title,word:document.querySelector(".word").textContent,app:document.querySelector('meta[name="application-name"]').content}`);
      check("brand is Newfound", brand.title === "Newfound" && brand.word === "Newfound" && brand.app === "Newfound", JSON.stringify(brand));
      const mark = await run(BRAND);
      check("mark has space before the name and the tab line is as wide as its text", mark.gap >= 6 && mark.gap <= 14 && mark.line === mark.text, JSON.stringify(mark));
      const fit = await run(FIT);
      check("search placeholder fits", fit.ok, JSON.stringify(fit));
      if (phone) {
        await run(`document.querySelector(".search input").focus()`); await wait(150);
        const focused = await run(`const i=document.querySelector(".search input");const c=document.createElement("canvas").getContext("2d");const s=getComputedStyle(i);c.font=s.fontSize+" "+s.fontFamily;return {word:getComputedStyle(document.querySelector(".word")).display,member:getComputedStyle(document.querySelector(".member")).display,have:i.clientWidth,need:Math.ceil(c.measureText(i.placeholder).width)}`);
        check("focused search takes the row on phone", focused.word === "none" && focused.member === "none" && focused.need <= focused.have, JSON.stringify(focused));
        await run(`document.querySelector(".search input").blur()`); await wait(120);
      }
      for (const [tab, hash] of [["for-you", ""], ["music", "#music"], ["paintings", "#paintings"]]) {
        await open(hash, width, height, phone);
        await shot(`${tab}-${label}`);
        if (tab === "for-you") {
          const place = await run(`const t=document.querySelector("section .title").getBoundingClientRect(),p=document.querySelector(".player").getBoundingClientRect(),n=document.querySelector(".top").getBoundingClientRect(),h=document.querySelector("h1").getBoundingClientRect();return {titleBottom:Math.round(t.bottom),player:Math.round(p.top),nav:Math.round(n.bottom),h1:Math.round(h.top)}`);
          check("player clear of title row", place.titleBottom <= place.player, JSON.stringify(place));
          check("page title below nav", place.h1 >= place.nav);
          await run(`scrollTo(0,${phone ? 700 : 640})`); await wait(700); await shot(`for-you-lower-${label}`); await run(`scrollTo(0,0)`);
          for (const [name, selector] of [["people", ".people"], ["films", ".films"]]) {
            await run(`document.querySelector("${selector}").scrollIntoView({block:"center",behavior:"instant"})`); await wait(500);
            await run(`await Promise.all([...document.querySelectorAll("${selector} img")].map(i=>{i.loading="eager";return i.decode().catch(()=>{})}))`); await wait(250);
            await shot(`for-you-${name}-${label}`);
          }
          await run(`scrollTo(0,0)`); await wait(150);
        }
      }
      const tabs = await run(`const out=[];for(const t of TABS){go(t);const bad=(await Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode().then(()=>0,()=>1)}))).reduce((a,b)=>a+b,0);const cut=(()=>{${CUT}})();out.push({t,images:document.querySelectorAll("main img").length,over:document.documentElement.scrollWidth-innerWidth,bad,cut,dash:/[\u2014\u2013]/.test(document.body.innerText)})}return out`);
      for (const row of tabs) check(`tab ${row.t}: no side scroll, broken picture, long dash or cut text`, row.over <= 0 && !row.bad && !row.cut.length && !row.dash, `${row.images} pictures ${JSON.stringify(row.cut.slice(0, 6))} over ${row.over}`);

      await open("#music", width, height, phone);
      const wallBefore = await run(`return document.querySelectorAll(".wall .song").length`);
      await click('[data-style="highlife"]'); await wait(250);
      const filtered = await run(`return {n:document.querySelectorAll(".wall .song").length,off:[...document.querySelectorAll(".wall .song")].filter(s=>workById.get(s.dataset.song).creator.genre!=="highlife").length,pressed:document.querySelector('[data-style="highlife"]').getAttribute("aria-pressed"),tracks:[...document.querySelectorAll(".track")].every(t=>workById.get(t.dataset.song).creator.genre==="highlife"),over:document.documentElement.scrollWidth-innerWidth}`);
      check("Music style filter keeps one genre", filtered.n > 0 && filtered.n < wallBefore && filtered.off === 0 && filtered.tracks && filtered.pressed === "true" && filtered.over <= 0, `${wallBefore} -> ${filtered.n}`);
      await click('[data-style="all"]'); await wait(250);
      check("Music All restores every song", (await run(`return document.querySelectorAll(".wall .song").length`)) === wallBefore);

      await open("", width, height, phone);
      const truth = await run(`const real=new Set(state.history.map(e=>e.creatorId));const by=new Map(recommend().map(r=>[r.creator.id,r]));let bad=[];for(const s of document.querySelectorAll(".slice")){const r=by.get(s.dataset.creator);const text=s.querySelector(".story p").textContent;if(text!==reasonText(r))bad.push("text "+text);if(r.reason.because){const o=creatorById.get(r.reason.because);if(!real.has(o.id)||!r.reason.shared.every(f=>o[f]===r.creator[f]))bad.push("false "+text)}}return {bad,count:document.querySelectorAll(".slice").length,secs:[...document.querySelectorAll("section h2")].map(x=>x.textContent)}`);
      const english = await run(`const moods=[...new Set(CREATORS.map(c=>c.mood))].join("|");const poor=new RegExp("\\\\b("+moods+")(, | and )(?!("+moods+")\\\\b)","i");const texts=[];for(const type of TYPE_ORDER)for(const c of CREATORS){const kept=state.history;state.history=[{type,creatorId:c.id,work:c.works[0].id,at:Date.now()}];texts.push(...recommend().map(reasonText));state.history=kept}const shown=[...document.querySelectorAll(".tuned,.title p")].map(p=>p.textContent);const all=[...new Set([...texts,...shown])];return {n:all.length,shown,sample:all.filter((x,i)=>i%Math.ceil(all.length/8)===0),poor:all.filter(x=>poor.test(x)||/undefined|null|  |work work/.test(x)||!/^[A-Z0-9]/.test(x))}`);
      check("every possible reason reads as English", english.n > 100 && !english.poor.length, JSON.stringify(english.poor.length ? english.poor.slice(0, 6) : { n: english.n, shown: english.shown, sample: english.sample }));
      check("lead reasons are true and name a creator the person met", !truth.bad.length && truth.count === 7, truth.secs.join(" | "));
      const lead0 = await run(`return ${LEAD}`);
      await run(`document.querySelector(".films").scrollIntoView({block:"center",behavior:"instant"})`); await wait(600);
      if (!phone) {
        const y = await run(`return document.querySelector(".films .view").getBoundingClientRect().top`);
        await click(".films [data-like]"); await wait(800);
        const after = await run(`return {lead:${LEAD},y:document.querySelector(".films .view").getBoundingClientRect().top}`);
        check("like changes the lead", after.lead !== lead0, `${lead0} -> ${after.lead}`);
        check("page stays still on like", Math.abs(after.y - y) < 2, (after.y - y).toFixed(1));
        await run(`scrollTo(0,0)`); await wait(700); await shot("after-like-1440");
        await run(`document.querySelector(".films").scrollIntoView({block:"center",behavior:"instant"})`); await wait(400);
        await click(".films [data-like]"); await wait(250);
        await run(`scrollTo(0,0)`);
      } else {
        await run(`scrollTo(0,0)`); await wait(200);
        await click(".slice .story .heart"); await wait(800);
        const lead = await run(`return ${LEAD}`);
        check("like changes the lead", lead !== lead0, `${lead0} -> ${lead}`);
      }
      const lead1 = await run(`return ${LEAD}`);
      await run(`document.querySelector(".rail").scrollIntoView({block:"center",behavior:"instant"})`); await wait(500);
      const songId = await run(`return document.querySelector(".rail .song:nth-child(2)").dataset.song`);
      await click(`.rail [data-play="${songId}"]`); await wait(1500);
      const sounding = await run(`return {id:state.song.id,playing:state.playing,paused:audio.paused,t:audio.currentTime,pos:state.position,lead:${LEAD}}`);
      check("play starts sound", sounding.id === songId && sounding.playing && !sounding.paused && sounding.t > .5, JSON.stringify(sounding).slice(0, 120));
      check("play changes the lead", sounding.lead !== lead1);
      if (phone) {
        await click(".key.go");
        check("pause", await run(`return audio.paused&&!state.playing`));
      } else {
        const seek = await run(`const s=document.querySelector(".seek");const half=Math.floor(state.song.seconds/2);s.value=half;s.dispatchEvent(new Event("input",{bubbles:true}));const p=state.position,shown=document.querySelector("#passed").textContent,exp=Math.floor(p/60)+":"+String(Math.floor(p%60)).padStart(2,"0"),at=document.querySelector(".player").style.getPropertyValue("--at");return {half,p,shown,exp,at,seconds:state.song.seconds}`);
        check("seek moves the timeline and clock", seek.p === seek.half && seek.shown === seek.exp && seek.at === `${(seek.half / seek.seconds * 100).toFixed(2)}%`, JSON.stringify(seek));
        await click("#forward"); const ahead = await run(`return {id:state.song.id,on:state.playing}`);
        check("next song", ahead.id !== songId && ahead.on, ahead.id);
        await click("#back"); const behind = await run(`return {id:state.song.id,on:state.playing}`);
        check("previous song", behind.id === songId && behind.on, behind.id);
        await click(".key.go"); check("pause", await run(`return audio.paused&&!state.playing`));
        const finish = await run(`play(state.song);const was=state.song.id;state.position=state.song.seconds-.3;await new Promise(r=>setTimeout(r,900));const ok=state.song.id!==was&&state.history.some(e=>e.type==="finish");pause();return ok`);
        check("a full listen is recorded and the next song starts", finish);
      }
      for (const [word, least] of [["jos", 1], ["sowunmi", 1], ["highlife", 3], ["ogbomoso", 1], ["zzz", 0]]) {
        await run(`document.querySelector(".search input").focus();document.querySelector(".search input").value=""`);
        await send("Input.insertText", { text: word }); await wait(120);
        const found = await run(`return {n:document.querySelectorAll(".person").length,head:document.querySelector("main h1,main h2").textContent,who:[...document.querySelectorAll(".person .name")].slice(0,4).map(x=>x.textContent).join("; ")}`);
        check(`search ${word}`, least ? found.n >= least : found.n === 0, `${found.head} ${found.who}`);
        if (word === "highlife") {
          await wait(200); await shot(`search-${label}`);
          await click(".person .go"); await wait(500);
          check("a search result opens the detail", await run(`const d=document.querySelector("#detail");return d.open&&d.querySelector("h2").textContent.length>0&&d.querySelector(".why").textContent.length>0`));
          await click("#detail .close"); await wait(250);
          check("the detail close button works", !(await run(`return document.querySelector("#detail").open`)));
        }
      }
      await press("Escape"); await wait(200);
      check("Escape clears an active search", await run(`const i=document.querySelector(".search input");return state.query===""&&i.value===""&&document.querySelector("main h1").textContent==="For you"`));
      await run(`go("For you")`);
      await click(phone ? ".slice .frame > button" : ".slice.wide .frame > button"); await wait(300); await settle();
      await run(`const d=document.querySelector("#detail");await Promise.all([...d.querySelectorAll("img")].map(i=>{i.loading="eager";return i.decode().catch(()=>{})}))`);
      const detail = await run(`const d=document.querySelector("#detail"),b=d.getBoundingClientRect();const cut=(()=>{${CUT.replace('document.querySelectorAll(', 'document.querySelector("#detail").querySelectorAll(')}})();return {open:d.open,left:Math.round(b.left),right:Math.round(innerWidth-b.right),nearTops:[...new Set([...d.querySelectorAll(".near .view")].map(x=>Math.round(x.getBoundingClientRect().top)))].length,top:b.top,bottom:b.bottom,h:innerHeight,near:d.querySelectorAll(".near button").length,why:d.querySelector(".why").textContent,cut,bad:[...d.querySelectorAll("img")].filter(i=>!i.naturalWidth).length,focus:d.querySelector(".big img").style.objectPosition}`);
      check("detail opens in view", detail.open && detail.near === 3 && detail.top >= 0 && detail.bottom <= detail.h && !detail.cut.length && !detail.bad, detail.why + JSON.stringify(detail.cut));
      check("detail margins and near pictures line up", (phone ? detail.left === 8 && detail.right === 8 : detail.right === 14) && detail.nearTops === 1, `left ${detail.left} right ${detail.right} rows ${detail.nearTops}`);
      await shot(`detail-${label}`);
      const title = await run(`return document.querySelector("#detail h2").textContent`);
      await run(`document.querySelector("#detail .near").scrollIntoView({block:"center"})`); await wait(200);
      await click("#detail .near button"); await wait(250);
      check("a near work opens", title !== await run(`return document.querySelector("#detail h2").textContent`));
      const inside = await run(`const d=document.querySelector("#detail");return {in:d.contains(document.activeElement),cls:document.activeElement.className}`);
      check("focus stays in the detail after a near work opens", inside.in, JSON.stringify(inside));
      await press("Escape"); await wait(150);
      check("Escape closes the detail", !(await run(`return document.querySelector("#detail").open`)));
      const returned = await run(`const a=document.activeElement;return {inPage:!!a.closest("main"),tag:a.tagName,label:a.getAttribute("aria-label")||""}`);
      check("focus returns to the page after a near work", returned.inPage && returned.tag === "BUTTON", JSON.stringify(returned));
      await click(".member"); await wait(200); check("membership opens", await run(`return document.querySelector("#membership").open`));
      await click("#membership .price"); await wait(120);
      check("clicking inside membership keeps it open", await run(`return document.querySelector("#membership").open`));
      await click("#membership .plain"); await wait(150);
      check("membership Close button closes it", !(await run(`return document.querySelector("#membership").open`)));
      await click(".member"); await wait(200); await clickAt(4, 4); await wait(200);
      check("membership backdrop click closes it", !(await run(`return document.querySelector("#membership").open`)));
    }

    console.log("== keyboard");
    await open("", 1440, 900, false);
    const order = [];
    for (let turn = 0; turn < 10; turn++) { await press("Tab"); order.push(await run(`const a=document.activeElement;return a.dataset.tab||a.getAttribute("aria-label")||a.className||a.tagName`)); }
    check("Tab goes through the nav, search, membership and lead", order.slice(0, 7).join() === "For you,Music,Drawings,Paintings,Photography,Film,Fashion" && order[8] === "member", order.join(" > "));
    await run(`document.querySelector('.tab[data-tab="Music"]').focus()`); await press("Enter"); await wait(350);
    check("Enter on a nav tab switches view", await run(`return state.tab==="Music"&&document.querySelector("main h1").textContent==="Music"`));
    await run(`go("For you");scrollTo(0,0)`); await wait(250);
    await run(`document.querySelectorAll(".slice")[0].querySelector(".heart").focus()`);
    await press("Tab"); await settle();
    const wide = await run(`return {second:document.querySelectorAll(".slice")[1].classList.contains("wide"),ring:getComputedStyle(document.activeElement).outlineStyle}`);
    check("focus widens a slice and shows a ring", wide.second && wide.ring === "solid", JSON.stringify(wide));
    const story = await run(`const s=document.querySelectorAll(".slice")[1],st=s.querySelector(".story"),f=s.querySelector(".frame").getBoundingClientRect(),h=st.querySelector("h2").getBoundingClientRect();return {opacity:getComputedStyle(st).opacity,storyH:Math.round(st.getBoundingClientRect().height),frameH:Math.round(f.height),top:Math.round(h.top-f.top),cut:(()=>{${CUT}})()}`);
    check("widened slice shows its whole story", story.opacity === "1" && story.top >= 0 && story.storyH <= story.frameH && !story.cut.length, JSON.stringify(story));
    await press("Enter"); await wait(600);
    check("Enter opens the detail", await run(`return document.querySelector("#detail").open`));
    await press("Tab"); check("focus stays in the detail", await run(`return document.querySelector("#detail").contains(document.activeElement)`));
    await press("Escape"); await wait(300);
    const back = await run(`const a=document.activeElement;return a.closest("main")?a.getAttribute("aria-label")||a.tagName:"lost: "+a.tagName`);
    check("focus returns to the page", !back.startsWith("lost"), back);
    await run(`document.querySelector(".slice .heart").focus()`); await press(" "); await wait(300);
    const liked = await run(`const a=document.activeElement;return a.closest("main")?a.tagName+" "+(a.getAttribute("aria-label")||a.textContent):"lost: "+a.tagName`);
    check("Space likes and focus is kept", !liked.startsWith("lost"), liked);
    for (const [tab, hash] of [["for-you", ""], ["music", "#music"], ["paintings", "#paintings"]]) { await open(hash, 1024, 768, false); await shot(`${tab}-1024`); }
    await open("", 1024, 768, false);
    const place1024 = await run(`const t=document.querySelector("section .title h2").getBoundingClientRect(),p=document.querySelector(".player").getBoundingClientRect();return {title:Math.round(t.bottom),player:Math.round(p.top)}`);
    check("1024 section title clear of the player", place1024.title <= place1024.player, JSON.stringify(place1024));
    const mark1024 = await run(BRAND);
    check("1024 mark has space before the name and the tab line is as wide as its text", mark1024.gap >= 6 && mark1024.gap <= 14 && mark1024.line === mark1024.text, JSON.stringify(mark1024));
    const cut1024 = await run(`const out=[];for(const t of TABS){go(t);out.push(...(()=>{${CUT}})())}go("For you");return out`);
    check("1024 no cut text on any tab", !cut1024.length, JSON.stringify(cut1024.slice(0, 6)));
    await run(`scrollTo({top:560,behavior:"instant"})`); await wait(700); await shot("for-you-lower-1024");
    await run(`scrollTo(0,0)`); await click(".slice.wide .frame > button"); await wait(900); await shot("detail-1024"); await press("Escape"); await wait(200);
    const fit1024 = await run(FIT);
    check("1024 search placeholder fits", fit1024.ok, JSON.stringify(fit1024));
    const middle = await run(`const n=document.querySelector(".top");return {nav:n.scrollWidth-n.clientWidth,over:document.documentElement.scrollWidth-innerWidth}`);
    check("1024 wide fits", middle.nav <= 0 && middle.over <= 0, JSON.stringify(middle));
    check("no script errors", !problems.length, problems.slice(0, 5).join(" / "));
    check("no outside requests", !outside.length, outside.slice(0, 3).join(" "));
  });
} catch (error) { score.failed++; console.log("FAIL crash", error.stack); }
console.log(`${score.passed} passed, ${score.failed} failed`);
process.exit(score.failed ? 1 : 0);
