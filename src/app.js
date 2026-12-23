const TABS = ["For you", "Music", "Drawings", "Paintings", "Photography", "Film", "Fashion"];
const TYPE_ORDER = ["open", "play", "finish", "repeat", "like", "gift"];
const TYPE_WORDS = { open: "looked at", play: "played", finish: "finished", repeat: "keep playing", like: "liked", gift: "gave" };
const TYPE_REASONS = { open: "whose page you opened", play: "whose work you played", finish: "whose work you finished", repeat: "whose work you played again", like: "whose work you liked", gift: "who got a gift from you" };
const GENRE_NOUNS = { portrait: "portraits", abstract: "abstract work", figure: "figure studies", ink: "ink drawings", night: "night scenes", coast: "coast scenes", street: "street scenes" };
const FIELD_PEOPLE = { Music: "musicians", Drawings: "people who draw", Paintings: "painters", Photography: "photographers", Film: "film makers", Fashion: "designers" };

CREATORS.forEach((creator) => creator.works.forEach((work) => { work.creator = creator; }));
const creatorById = new Map(CREATORS.map((creator) => [creator.id, creator]));
const works = CREATORS.flatMap((creator) => creator.works);
const workById = new Map(works.map((work) => [work.id, work]));
const songs = works.filter((work) => work.audio);
const state = {
  tab: "For you", style: "all", query: "", history: SAMPLE_HISTORY.map(({ daysAgo, ...event }) => ({ ...event, at: Date.now() - daysAgo * 86400000 })),
  liked: new Set(SAMPLE_HISTORY.filter((event) => event.type === "like").map((event) => event.work)),
  song: workById.get("damilola-1"), queue: songs, position: 64, playing: false, finished: new Set(), taste: []
};

const $ = (selector) => document.querySelector(selector);
const page = $("main");
const audio = new Audio();
audio.loop = true;
const small = matchMedia("(max-width: 980px)");
const compact = matchMedia("(max-width: 1180px)");

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const picture = (work, eager) => `<img src="${work.image}" alt="" ${eager ? "" : 'loading="lazy"'} decoding="${eager ? "sync" : "async"}" style="object-position:${work.focus}">`;
const heart = (work) => `<button class="heart" data-like="${work.id}" aria-pressed="${state.liked.has(work.id)}" aria-label="Like ${work.title}">${icon(state.liked.has(work.id) ? "heart-fill" : "heart")}</button>`;
const isPlaying = (work) => state.playing && state.song.id === work.id;
const plain = (text) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const list = (words) => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const fieldOf = (creator) => capital(creator.medium);
const nounFor = (genre) => GENRE_NOUNS[genre] || genre;
const strongestOf = (events) => events.reduce((top, event) => TYPE_ORDER.indexOf(event.type) >= TYPE_ORDER.indexOf(top.type) ? event : top);
const eventsWith = (creatorId) => state.history.filter((event) => event.creatorId === creatorId);

function recommend(options = {}, events = state.history) {
  return rank(CREATORS, { events }, { limit: CREATORS.length, seed: "sample", now: Date.now(), ...options });
}

function sharedWords(results, count, fields) {
  const totals = new Map();
  for (const { creator, reason } of results) {
    for (const field of reason.shared.filter((name) => fields.includes(name))) totals.set(creator[field], (totals.get(creator[field]) || 0) + 1);
  }
  return [...totals].sort((a, b) => b[1] - a[1]).slice(0, count).map(([word]) => word);
}

function sharedPhrase(creator, shared) {
  const has = (field) => shared.includes(field);
  const noun = has("genre") ? nounFor(creator.genre) : has("medium") ? creator.medium : "work";
  const words = [has("mood") && creator.mood, noun].filter(Boolean).join(" ");
  if (has("mood") && noun !== "work") return words;
  if (has("place")) return `${words} from ${creator.place}`;
  if (has("language")) return `${words} in ${creator.language}`;
  return words;
}

function laneText({ creator, lane }) {
  if (lane === "again") return "You have seen this creator before.";
  if (lane === "earned") return `Rising: ${creator.finished} of the first ${creator.shown} people stayed to the end.`;
  if (lane === "first") return creator.shown ? `New here: ${creator.shown} ${creator.shown === 1 ? "person has" : "people have"} seen this creator so far.` : "New here: nobody has seen this creator yet.";
  if (lane === "new") return `New for you: ${state.history.some((event) => creatorById.get(event.creatorId).medium === creator.medium) ? nounFor(creator.genre) : creator.medium}.`;
  return "";
}

function matchText({ creator, lane, reason }) {
  if (reason.because) return `${capital(sharedPhrase(creator, reason.shared))}, like ${creatorById.get(reason.because).name}, ${TYPE_REASONS[strongestOf(eventsWith(reason.because)).type]}.`;
  if (lane !== "match" && lane !== "new") return "";
  return creator.shown ? `${creator.finished} of ${creator.shown} people stayed to the end.` : "Nobody has seen this creator yet.";
}

const reasonText = (entry) => [laneText(entry), matchText(entry)].filter(Boolean).join(" ");

function tasteText(words, wrap = (word) => word) {
  const moods = words.filter((word) => CREATORS.some((creator) => creator.mood === word));
  const nouns = words.filter((word) => !moods.includes(word)).map((word) => wrap(nounFor(word), word));
  const mood = moods.length ? [`${moods.map((word) => wrap(word, word)).join(", ")} work`] : [];
  return list([...nouns, ...mood]);
}

function pickVaried(ranked, count, perField) {
  const used = {};
  return ranked.filter(({ creator }) => (used[creator.medium] = (used[creator.medium] || 0) + 1) <= perField).slice(0, count);
}

function songCard(work) {
  return `<article class="song ${isPlaying(work) ? "playing" : ""}" data-song="${work.id}">
    <button class="cover" data-play="${work.id}" aria-label="Play ${work.title} by ${work.creator.name}">${picture(work)}<span class="badge">${icon(isPlaying(work) ? "pause-fill" : "play-fill")}</span></button>
    <div class="line"><button class="words" data-open="${work.id}"><span class="name">${work.title}</span><span class="kind">${work.creator.name}</span></button></div>
  </article>`;
}

function piece(work, ratio) {
  const shape = ratio ? `style="flex:${ratio * 100} 1 0"` : "";
  const box = ratio ? `style="aspect-ratio:${ratio}"` : "";
  return `<figure class="piece" ${shape}>
    <button class="view" ${box} data-open="${work.id}" aria-label="Open ${work.title} by ${work.creator.name}">${picture(work)}</button>
    <figcaption class="label"><div><p class="name">${work.title}</p><p class="kind">${work.creator.name}, ${work.creator.place}</p></div>${heart(work)}</figcaption>
  </figure>`;
}

function rows(items, targets, limit = Infinity) {
  const lines = [];
  let line = [], sum = 0;
  for (const work of items) {
    const ratio = Math.max(work.width / work.height, .62);
    line.push([work, ratio]);
    sum += ratio;
    if (sum >= targets[lines.length % targets.length]) { lines.push([line, sum]); line = []; sum = 0; }
  }
  if (line.length) lines.push([line, sum]);
  return lines.slice(0, limit).map(([entries, total], index) => {
    const gap = small.matches ? 0 : Math.max(0, targets[index % targets.length] * .8 - total);
    return `<div class="row">${entries.map(([work, ratio]) => piece(work, +ratio.toFixed(3))).join("")}${gap ? `<div style="flex:${gap * 100} 1 0"></div>` : ""}</div>`;
  }).join("");
}

function section(key, heading, note, body) {
  return `<section data-key="${key}"><div class="title"><h2>${heading}</h2>${note ? `<p>${note}</p>` : ""}</div>${body}</section>`;
}

function slice(entry, index) {
  const { creator } = entry;
  const work = creator.works[0];
  const action = work.audio
    ? `<button class="main-action" data-play="${work.id}">${icon(isPlaying(work) ? "pause-fill" : "play-fill")}${isPlaying(work) ? "Pause" : "Play"}</button>`
    : `<button class="main-action" data-open="${work.id}">${icon("arrow-right")}Look closer</button>`;
  return `<article class="slice ${index ? "" : "wide"}" data-creator="${creator.id}">
    <div class="frame"><button data-open="${work.id}" aria-label="Open ${work.title} by ${creator.name}">${picture(work, true)}</button>
      <div class="story"><h2>${work.title}</h2><p>${reasonText(entry)}</p><div class="actions">${action}${heart(work)}</div></div></div>
    <p class="name">${creator.name}</p><p class="kind">${fieldOf(creator)}, ${creator.place}</p>
  </article>`;
}

function becauseSection(creatorId, shown, layout) {
  const source = creatorById.get(creatorId);
  const events = eventsWith(creatorId);
  const strongest = strongestOf(events);
  const work = workById.get(strongest.work);
  const onlyMusic = source.medium === "music";
  const matches = recommend(onlyMusic ? { medium: "music" } : {}, events).filter(({ creator, reason }) => reason.because === creatorId && (onlyMusic || (creator.medium !== "music" && !shown.has(creator.id))));
  const chosen = matches.slice(0, onlyMusic ? 9 : layout === "spread" ? 5 : 6);
  if (chosen.length < 3) return "";
  const words = sharedWords(chosen, 2, ["genre", "mood"]);
  const heading = `Because you ${TYPE_WORDS[strongest.type]} <i>${work.title}</i>`;
  const note = `${words.length ? `${capital(tasteText(words))}, close` : "Close"} to ${source.name}.`;
  if (onlyMusic) {
    const players = chosen.map(({ creator }) => creator);
    const songList = [...players.map((creator) => creator.works[0]), ...players.flatMap((creator) => creator.works.slice(1))];
    return section(`because-${creatorId}`, heading, note, `<div class="rail" data-queue>${songList.slice(0, 12).map(songCard).join("")}</div>`);
  }
  chosen.forEach(({ creator }) => shown.add(creator.id));
  const pieces = chosen.map(({ creator }) => creator.works[0]);
  const body = layout === "spread" && pieces.length === 5 ? `<div class="spread">${pieces.map((item) => piece(item)).join("")}</div>` : rows(pieces, small.matches ? [1.3] : [4.2], small.matches ? 3 : 1);
  return section(`because-${creatorId}`, heading, note, body);
}

function personRow(creator) {
  const work = creator.works[0];
  return `<li class="person"><button class="go" data-open="${work.id}">${picture(work)}<span class="words"><span class="name">${creator.name}</span><span class="kind">${fieldOf(creator)}, ${creator.place}</span></span></button><span class="few">${creator.shown} ${creator.shown === 1 ? "person" : "people"}</span></li>`;
}

function forYou() {
  const ranked = recommend();
  const lead = pickVaried(ranked, 7, 2);
  const tastes = sharedWords(ranked.slice(0, 12), 4, ["genre", "mood"]);
  const fresh = tastes.filter((word) => state.taste.length && !state.taste.includes(word));
  state.taste = tastes;
  document.body.style.setProperty("--tone-a", lead[0].creator.works[0].tone);
  document.body.style.setProperty("--tone-b", lead[1].creator.works[0].tone);
  const shown = new Set([lead[0].creator.id]);
  const sources = [...new Set([...state.history].sort((a, b) => b.at - a.at).map((event) => event.creatorId))].slice(0, 5);
  let looks = 0;
  const because = sources.map((id) => becauseSection(id, shown, creatorById.get(id).medium === "music" ? "" : looks++ % 2 ? "spread" : "row")).filter(Boolean);
  const quiet = ranked.filter(({ creator }) => creator.shown < 100).slice(0, small.matches ? 6 : 12).map(({ creator }) => creator);
  const films = ranked.filter(({ creator }) => creator.medium === "film").map(({ creator }) => creator.works[0]);
  const tuned = tasteText(tastes, (text, word) => `<b class="${fresh.includes(word) ? "fresh" : ""}">${text}</b>`);
  return `<div class="head"><h1 tabindex="-1">For you</h1><p class="tuned" aria-live="polite">Tuned to ${tuned}</p></div>
    <div class="lead">${lead.map(slice).join("")}</div>
    ${because.slice(0, 2).join("")}
    ${section("quiet", "Seen by fewer than 100 people", "", `<ul class="people">${quiet.map(personRow).join("")}</ul>`)}
    ${because.slice(2).join("")}
    ${section("film", "Short films", "", `<div class="films">${films.map((work) => piece(work)).join("")}</div>`)}`;
}

function trackRow(work) {
  return `<li class="track ${isPlaying(work) ? "playing" : ""}" data-song="${work.id}">
    <button class="thumb" data-play="${work.id}" aria-label="Play ${work.title}">${picture(work)}${icon(isPlaying(work) ? "pause-fill" : "play-fill")}</button>
    <button class="words" data-open="${work.id}"><span class="name">${work.title}</span><span class="kind">${work.creator.name}</span></button>
    <span class="kind">${work.creator.place}, ${work.creator.genre}</span><time>${clock(work.seconds)}</time>${heart(work)}</li>`;
}

function music() {
  const ranked = recommend({ medium: "music" }).map(({ creator }) => creator).filter((creator) => state.style === "all" || creator.genre === state.style);
  const first = ranked.map((creator) => creator.works[0]);
  const second = ranked.flatMap((creator) => creator.works.slice(1));
  const covers = [...first, ...second].slice(0, 18);
  const genres = [...new Set(songs.map((work) => work.creator.genre))];
  const styles = ["all", ...genres].map((style) => `<button data-style="${style}" aria-pressed="${state.style === style}">${style[0].toUpperCase()}${style.slice(1)}</button>`).join("");
  const all = [...first, ...second].sort((a, b) => plain(a.title).localeCompare(plain(b.title)));
  document.body.style.setProperty("--tone-a", first[0].tone);
  document.body.style.setProperty("--tone-b", first[1].tone);
  return `<div class="head"><h1 tabindex="-1">Music</h1><div class="styles">${styles}</div></div>
    <div class="wall ${covers.length === 18 ? "full" : ""}" data-queue>${covers.map(songCard).join("")}</div>
    ${section("songs", "Every song", "", `<ul class="table" data-queue>${all.map(trackRow).join("")}</ul>`)}`;
}

function openWide(items) {
  const wide = items.findIndex((work) => work.width > work.height);
  if (wide < 1) return items;
  return [items[0], items[wide], ...items.filter((work, index) => index && index !== wide)];
}

function artTab(field) {
  const items = openWide(recommend({ medium: field.toLowerCase() }).flatMap(({ creator }) => creator.works));
  const shapes = { Paintings: [1.9, 2.9, 2.1], Drawings: [2.5, 3.2], Photography: [2.8, 2.2, 3], Film: [2.6], Fashion: [2.4, 3] };
  document.body.style.setProperty("--tone-a", items[0].tone);
  document.body.style.setProperty("--tone-b", items[1].tone);
  return `<div class="head"><h1 tabindex="-1">${field}</h1><p class="tuned">${items.length} ${FIELD_PEOPLE[field]}, led by your taste</p></div>
    <div class="hang ${field === "Photography" || field === "Film" ? "tight" : ""}">${rows(items, small.matches ? [.7, 1.3, 1.3] : shapes[field])}</div>`;
}

function results() {
  const wanted = plain(state.query.trim());
  const found = CREATORS.filter((creator) => plain([creator.name, creator.medium, creator.place, creator.genre, creator.mood, creator.language || "", ...creator.works.map((work) => work.title)].join(" ")).includes(wanted));
  if (!found.length) return `<div class="none"><h2>Nothing for "${state.query.replace(/[<>&"]/g, "")}"</h2><p>Try a name, a city such as Jos, or a style such as highlife.</p></div>`;
  const heard = found.flatMap((creator) => creator.works).filter((work) => work.audio);
  const seen = found.flatMap((creator) => creator.works).filter((work) => !work.audio);
  return `<div class="head"><h1>${found.length} ${found.length === 1 ? "creator" : "creators"}</h1></div>
    <ul class="people">${found.slice(0, 12).map(personRow).join("")}</ul>
    ${heard.length ? section("heard", "Songs", "", `<div class="rail" data-queue>${heard.map(songCard).join("")}</div>`) : ""}
    ${seen.length ? section("seen", "Work", "", rows(seen, small.matches ? [1.3] : [3.6])) : ""}`;
}

function view() {
  if (state.query.trim()) return results();
  if (state.tab === "For you") return forYou();
  if (state.tab === "Music") return music();
  return artTab(state.tab);
}

function draw() {
  $(".search input").placeholder = compact.matches ? "Search" : "Name, city or style";
  page.innerHTML = `${view()}<footer>Preview. The creators shown are samples. Each work shows the real picture credit.</footer>`;
  document.querySelectorAll(".tab").forEach((tab) => {
    if (tab.dataset.tab === state.tab && !state.query) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
}

function redrawInPlace(origin) {
  const key = origin?.closest("[data-key]")?.dataset.key;
  const before = key && page.querySelector(`[data-key="${key}"]`).getBoundingClientRect().top;
  const kept = key && page.querySelector(`[data-key="${key}"]`);
  const scrolled = [...page.querySelectorAll(".lead, .rail")].map((rail) => rail.scrollLeft);
  const places = new Map([...page.querySelectorAll(".slice")].map((item) => [item.dataset.creator, item.getBoundingClientRect().left]));
  const sections = new Set([...page.querySelectorAll("section")].map((item) => item.dataset.key));
  const active = document.activeElement;
  const handle = ["play", "like", "open"].find((name) => active?.dataset?.[name]);
  const focused = handle && page.contains(active) && { selector: `[data-${handle}="${active.dataset[handle]}"]`, key: active.closest("[data-key]")?.dataset.key };
  draw();
  const now = key && page.querySelector(`[data-key="${key}"]`);
  if (now) { now.replaceWith(kept); scrollBy({ top: kept.getBoundingClientRect().top - before, behavior: "instant" }); }
  if (focused) (page.querySelector(`[data-key="${focused.key}"] ${focused.selector}`) || page.querySelector(focused.selector) || page.querySelector("h1")).focus({ preventScroll: true });
  page.querySelectorAll(".lead, .rail").forEach((rail, index) => { if (!kept?.contains(rail)) rail.scrollLeft = scrolled[index] || 0; });
  page.querySelectorAll("section").forEach((item) => { if (!sections.has(item.dataset.key)) item.classList.add("arriving"); });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  page.querySelectorAll(".slice").forEach((item) => {
    const from = places.get(item.dataset.creator);
    const shift = from === undefined ? 0 : from - item.getBoundingClientRect().left;
    if (shift || from === undefined) item.animate([{ transform: `translateX(${shift}px)`, opacity: from === undefined ? 0 : .5 }, { transform: "none", opacity: 1 }], { duration: 650, easing: "cubic-bezier(.2,.75,.2,1)" });
  });
}

function learn(type, work, origin) {
  state.history.push({ type, creatorId: work.creator.id, work: work.id, at: Date.now() });
  if (state.tab === "For you" && !state.query && type !== "open") redrawInPlace(origin);
}

function like(work, origin) {
  const add = !state.liked.has(work.id);
  if (add) state.liked.add(work.id);
  else {
    state.liked.delete(work.id);
    state.history = state.history.filter((event) => event.type !== "like" || event.work !== work.id);
  }
  document.querySelectorAll(`[data-like="${work.id}"]`).forEach((button) => {
    button.setAttribute("aria-pressed", add);
    button.innerHTML = icon(add ? "heart-fill" : "heart");
  });
  if (add) learn("like", work, origin);
  else if (state.tab === "For you" && !state.query) redrawInPlace(origin);
}

function showPlayer() {
  const { song, playing, position } = state;
  const at = `${(position / song.seconds * 100).toFixed(2)}%`;
  $(".now").dataset.open = song.id;
  $(".now").innerHTML = `<span class="disc">${picture(song, true)}</span><span class="words"><span class="name">${song.title}</span><span class="kind">${song.creator.name}</span></span>`;
  $(".player .heart").outerHTML = heart(song);
  $(".key.go").innerHTML = icon(playing ? "pause-fill" : "play-fill");
  $(".key.go").setAttribute("aria-label", playing ? "Pause" : "Play");
  $("#total").textContent = clock(song.seconds);
  $(".seek").max = song.seconds;
  $(".player").style.setProperty("--at", at);
  document.querySelectorAll("[data-song]").forEach((item) => {
    const on = playing && item.dataset.song === song.id;
    item.classList.toggle("playing", on);
    item.querySelector("[data-play] svg use").setAttribute("href", `#i-${on ? "pause-fill" : "play-fill"}`);
  });
  document.querySelectorAll(".main-action[data-play]").forEach((button) => {
    const on = playing && button.dataset.play === song.id;
    button.innerHTML = `${icon(on ? "pause-fill" : "play-fill")}${on ? "Pause" : "Play"}`;
  });
  showTime();
}

function showTime() {
  $("#passed").textContent = clock(state.position);
  $(".seek").value = state.position;
  $(".seek").setAttribute("aria-valuetext", `${clock(state.position)} of ${clock(state.song.seconds)}`);
  $(".player").style.setProperty("--at", `${(state.position / state.song.seconds * 100).toFixed(2)}%`);
}

function sound(work) {
  if (!audio.src.endsWith(work.audio)) audio.src = work.audio;
  audio.volume = 1;
  return audio.play().catch(() => {});
}

function play(work, origin, queue) {
  if (state.song.id === work.id && state.playing) return pause();
  const same = state.song.id === work.id;
  stopPreview();
  Object.assign(state, { song: work, playing: true, position: same ? state.position : 0, queue: queue || state.queue });
  sound(work);
  if (!same || origin) learn(state.finished.has(work.id) ? "repeat" : "play", work, origin);
  showPlayer();
}

function pause() {
  state.playing = false;
  audio.pause();
  showPlayer();
}

function step(direction) {
  const index = state.queue.findIndex((work) => work.id === state.song.id);
  const next = state.queue[(index + direction + state.queue.length) % state.queue.length];
  state.playing = false;
  play(next);
}

let previewTimer, previewing;
function stopPreview() {
  clearTimeout(previewTimer);
  if (previewing) { previewing = null; audio.pause(); }
}
function startPreview(work) {
  if (state.playing || !navigator.userActivation?.hasBeenActive) return;
  previewTimer = setTimeout(() => { previewing = work; sound(work); audio.volume = .55; }, 420);
}

let detailOrigin = null;

function openWork(work, origin) {
  const { creator } = work;
  const entry = recommend().find((item) => item.creator === creator);
  const near = recommend({}, [{ type: "open", creatorId: creator.id, at: Date.now() }]).filter(({ reason }) => reason.because === creator.id).sort((a, b) => b.reason.shared.length - a.reason.shared.length).slice(0, 3).map((item) => item.creator.works[0]);
  const wasOpen = $("#detail").open;
  $("#detail").style.setProperty("--tone", work.tone);
  $("#detail .sheet").innerHTML = `<div class="big"><img src="${work.image}" alt="${work.title}" style="aspect-ratio:${work.width / work.height};object-position:${work.focus}"></div>
    <div class="inside"><h2>${work.title}</h2><p class="by">${creator.name} <span>${fieldOf(creator)}, ${creator.place}</span></p>
    <p class="about">${creator.about}</p><p class="why">${reasonText(entry)}</p>
    <div class="actions">${work.audio ? `<button class="main-action" data-play="${work.id}">${icon(isPlaying(work) ? "pause-fill" : "play-fill")}${isPlaying(work) ? "Pause" : "Play"}</button>` : ""}${heart(work)}</div>
    <h3>Close to this</h3><div class="near">${near.map((item) => `<button data-open="${item.id}"><span class="view">${picture(item)}</span><span class="name" style="display:block">${item.creator.name}</span></button>`).join("")}</div>
    <p class="credit">Sample creator. Picture by ${work.pictureBy}, <a href="${work.pictureUrl}" target="_blank" rel="noreferrer">Unsplash</a>.</p></div>`;
  if (!wasOpen) {
    const handle = ["play", "like", "open"].find((name) => origin?.dataset?.[name]);
    detailOrigin = handle ? `[data-${handle}="${origin.dataset[handle]}"]` : null;
    $("#detail").showModal();
  }
  $("#detail").scrollTop = 0;
  if (wasOpen) $("#detail .close").focus({ preventScroll: true });
  learn("open", work, origin);
}

function go(tab) {
  Object.assign(state, { tab, query: "" });
  $(".search input").value = "";
  draw();
  scrollTo({ top: 0, behavior: "instant" });
  if (small.matches) $(`.tab[data-tab="${tab}"]`).scrollIntoView({ inline: "center", block: "nearest" });
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-play],[data-like],[data-open],[data-tab],[data-style],[data-close]");
  if (!target) return;
  const { play: playId, like: likeId, open: openId, tab, style } = target.dataset;
  if (playId) {
    const queue = target.closest("[data-queue]");
    play(workById.get(playId), target, queue && [...queue.querySelectorAll("[data-song]")].map((item) => workById.get(item.dataset.song)));
  } else if (likeId) like(workById.get(likeId), target);
  else if (openId) openWork(workById.get(openId), target);
  else if (tab) go(tab);
  else if (style) { state.style = style; draw(); }
  else target.closest("dialog").close();
});

document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
  if (outside) dialog.close();
}));
$("#detail").addEventListener("close", () => {
  if (state.tab === "For you" && !state.query) redrawInPlace();
  const active = document.activeElement;
  if (detailOrigin && (!active || active === document.body || !document.body.contains(active) || $("#detail").contains(active))) (document.querySelector(detailOrigin) || page.querySelector("h1")).focus({ preventScroll: true });
  detailOrigin = null;
});
$(".member").addEventListener("click", () => $("#membership").showModal());
$(".search input").addEventListener("input", (event) => { state.query = event.target.value; draw(); scrollTo({ top: 0, behavior: "instant" }); });
$(".search input").addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !event.target.value) return;
  event.preventDefault();
  event.target.value = "";
  state.query = "";
  draw();
  scrollTo({ top: 0, behavior: "instant" });
});
$(".key.go").addEventListener("click", () => play(state.song));
$("#back").addEventListener("click", () => step(-1));
$("#forward").addEventListener("click", () => step(1));
$(".seek").addEventListener("input", (event) => { state.position = +event.target.value; showTime(); });
small.addEventListener("change", draw);
compact.addEventListener("change", draw);

let widenTimer;
function widen(item) {
  if (!item || small.matches || item.classList.contains("wide")) return;
  item.parentElement.querySelector(".wide")?.classList.remove("wide");
  item.classList.add("wide");
}
page.addEventListener("pointerover", (event) => {
  if (event.pointerType === "touch") return;
  const item = event.target.closest(".slice");
  clearTimeout(widenTimer);
  if (item) widenTimer = setTimeout(() => widen(item), 130);
  const cover = event.target.closest(".cover");
  if (cover && !cover.contains(event.relatedTarget)) startPreview(workById.get(cover.dataset.play));
});
page.addEventListener("pointerout", (event) => {
  const cover = event.target.closest(".cover");
  if (cover && !cover.contains(event.relatedTarget)) stopPreview();
});
page.addEventListener("focusin", (event) => { if (event.target.matches(":focus-visible")) widen(event.target.closest(".slice")); });

setInterval(() => {
  if (!state.playing) return;
  state.position += .25;
  if (state.position >= state.song.seconds) {
    state.finished.add(state.song.id);
    learn("finish", state.song);
    return step(1);
  }
  showTime();
}, 250);

$(".tabs").innerHTML = TABS.map((tab) => `<button class="tab" data-tab="${tab}">${tab}</button>`).join("");
const opening = TABS.find((tab) => tab.toLowerCase().replace(" ", "-") === location.hash.slice(1));
if (opening) state.tab = opening;
draw();
showPlayer();
