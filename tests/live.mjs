import { fileURLToPath } from "node:url";
import { scoreboard, withChrome } from "./chrome.mjs";

const page = process.argv[2];
if (!page) throw new Error("Usage: node tests/live.mjs https://address/ [folder]");
const out = process.argv[3] || fileURLToPath(new URL("../captures", import.meta.url));
const { score, check } = scoreboard();

try {
  await withChrome({ page, out, limit: 180000 }, async ({ run, click, shot, open, problems, outside }) => {
    await open("", 1440, 900, false);
    const files = await run(`const list=["index.html","data.js","rank.browser.js",...new Set(works.flatMap(w=>[w.image,w.audio].filter(Boolean)))];const bad=[];for(const f of list){const r=await fetch(f,{method:"HEAD"});if(!r.ok)bad.push(r.status+" "+f)}return {n:list.length,bad}`);
    check("every file answers", !files.bad.length, JSON.stringify(files));
    const pictures = await run(`const bad=[];for(const src of new Set(works.map(w=>w.image))){const i=new Image();i.src=src;await i.decode().catch(()=>bad.push(src))}return bad`);
    check("every picture opens", !pictures.length, pictures.join(" "));
    const fonts = await run(`return [...document.fonts].filter(f=>f.status==="error").length+" "+[...document.fonts].filter(f=>f.status==="loaded").length`);
    check("fonts load", fonts.startsWith("0 ") && !fonts.endsWith(" 0"), fonts);
    await shot("live-desktop");
    await click(".key.go");
    const sound = await run(`const end=Date.now()+15000;while(audio.currentTime<.4&&Date.now()<end)await new Promise(r=>setTimeout(r,100));const t=audio.currentTime;pause();return {t,error:audio.error?.message||""}`);
    check("sound plays", sound.t >= .4 && !sound.error, JSON.stringify(sound));
    await open("", 390, 844, true);
    await shot("live-phone");
    check("no side scroll on phone", await run(`return document.documentElement.scrollWidth<=innerWidth`));
    check("no console errors", !problems.length, problems.slice(0, 5).join(" / "));
    check("no outside requests", !outside.length, outside.slice(0, 3).join(" "));
  });
} catch (error) { score.failed++; console.log("FAIL crash", error.stack); }
console.log(`${score.passed} passed, ${score.failed} failed`);
process.exit(score.failed ? 1 : 0);
