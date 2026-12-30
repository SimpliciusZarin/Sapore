"use strict";
const $ = (s) => document.querySelector(s),
  app = $("#app");
const types = ["starter", "first", "main", "dessert", "snack", "other"];
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const uniq = (a) => [...new Set(a)],
  lines = (v) =>
    v
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
let db,
  recipes = [],
  langs,
  prefs,
  actions = [],
  draft,
  ready = false;
let q = "",
  type = "",
  tag = "",
  sort = "updated",
  favorites = false,
  list = false,
  selection = null,
  maxTime = "";
const t = (k) => langs[prefs.locale]?.[k] ?? langs.en[k] ?? k;
const tags = () =>
  uniq([...prefs.tags, ...recipes.flatMap((r) => r.tags)]).sort();
const request = (r) =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const read = (store, key) => {
  let s = db.transaction(store).objectStore(store);
  return request(key ? s.get(key) : s.getAll());
};
function write(store, values, remove = []) {
  return new Promise((ok, no) => {
    const tx = db.transaction(store, "readwrite"),
      s = tx.objectStore(store);
    tx.oncomplete = ok;
    tx.onabort = () => no(tx.error);
    remove.forEach((id) => s.delete(id));
    values.forEach((v) => s.put(v));
  });
}
const savePrefs = () => write("settings", [prefs]);
async function commit(rows, remove = []) {
  await write("recipes", rows, remove);
  recipes = await read("recipes");
  selection = null;
  home();
}
function fail(e) {
  console.error(e);
  alert(langs && prefs ? t("invalid") : String(e));
}
async function start() {
  let r = indexedDB.open("sapore:" + new URL(".", location.href).pathname, 1);
  r.onupgradeneeded = () =>
    ["recipes", "settings", "languages"].forEach((n) =>
      r.result.createObjectStore(n, { keyPath: "id" }),
    );
  db = await request(r);
  const seed = await (await fetch("languages.json")).json();
  await write(
    "languages",
    Object.entries(seed).map(([id, strings]) => ({ id, strings })),
  );
  langs = Object.fromEntries(
    (await read("languages")).map((x) => [x.id, x.strings]),
  );
  prefs = (await read("settings", "user")) || {
    id: "user",
    locale: navigator.language.split("-")[0],
    theme: "auto",
    tags: [],
    reminder: true,
  };
  if (!Object.hasOwn(langs, prefs.locale)) prefs.locale = "en";
  recipes = await read("recipes");
  home();
  if (navigator.serviceWorker) {
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
    ready = true;
    if ($("#status")) $("#status").textContent = t("ready");
  }
}
function btn(label, fn, cls = "", title = "") {
  return (
    '<button type=button data-act="' +
    (actions.push(fn) - 1) +
    '" class="' +
    cls +
    '" title="' +
    esc(title) +
    '">' +
    label +
    "</button>"
  );
}
app.onclick = (e) => {
  const b = e.target.closest("button[data-act]");
  if (b) Promise.resolve().then(actions[b.dataset.act]).catch(fail);
};
const options = (arr, value) =>
  arr
    .map(
      ([id, name]) =>
        '<option value="' +
        esc(id) +
        '" ' +
        (id === value ? "selected" : "") +
        ">" +
        esc(name) +
        "</option>",
    )
    .join("");
const select = (id, arr, value) =>
  '<select id="' + id + '">' + options(arr, value) + "</select>";
const row = (html) => "<div class=row>" + html + "</div>";
const field = (key, html) =>
  '<label for="' + key + '">' + t(key) + "</label>" + html;
const input = (key, value = "", attrs = "") =>
  field(
    key,
    '<input id="' + key + '" value="' + esc(value) + '" ' + attrs + ">",
  );
function reset() {
  actions = [];
  document.documentElement.lang = prefs.locale;
  document.documentElement.classList.toggle(
    "dark",
    prefs.theme === "dark" ||
      (prefs.theme === "auto" &&
        matchMedia("(prefers-color-scheme:dark)").matches),
  );
  window.scrollTo(0, 0);
}
function page(title, body, back = home) {
  app.innerHTML =
    "<section>" +
    btn("‹ " + t("back"), back) +
    "<h1>" +
    esc(title) +
    "</h1>" +
    body +
    "</section>";
}
const duration = (r) => r.times.reduce((n, p) => n + p.minutes, 0);
function home() {
  reset();
  if (!tags().includes(tag)) tag = "";
  let nav = [
    [
      "home",
      "⌂",
      () => {
        favorites = false;
        q = type = tag = maxTime = "";
        selection = null;
        home();
      },
    ],
    [
      "fav",
      "♡",
      () => {
        favorites = !favorites;
        selection = null;
        home();
      },
    ],
    ["add", "＋", () => edit()],
    ["imp", "⇩", imports],
    ["backup", "▤", backup],
  ];
  app.innerHTML =
    "<header><b>Sapore</b>" +
    btn("⚙", settings, "", t("settings")) +
    "</header><h1>" +
    t(favorites ? "fav" : "home") +
    "</h1>" +
    '<input type=search id=query placeholder="' +
    t("search") +
    '" value="' +
    esc(q) +
    '">' +
    "<div class=rail>" +
    ["", ...types]
      .map((k) =>
        btn(
          t(k || "all"),
          () => {
            type = k;
            home();
          },
          type === k ? "on" : "",
        ),
      )
      .join("") +
    "</div>" +
    row(
      select("tag", [["", t("tags")], ...tags().map((x) => [x, x])], tag) +
        select(
          "sort",
          ["updated", "created", "name", "duration"].map((k) => [k, t(k)]),
          sort,
        ) +
        btn(list ? "▦" : "☰", () => {
          list = !list;
          home();
        }) +
        btn(
          t("select"),
          () => {
            selection = selection ? null : new Set();
            home();
          },
          selection ? "on" : "",
        ) +
        select(
          "max",
          [
            ["", "min"],
            ...["15", "30", "60", "120"].map((x) => [x, "≤ " + x + " min"]),
          ],
          maxTime,
        ),
    ) +
    "<div id=results></div>" +
    (prefs.reminder &&
    recipes.length &&
    Date.now() - (prefs.last || 0) > 604800000
      ? "<p>" + btn(t("backup") + " · " + t("local"), backup) + "</p>"
      : "") +
    "<nav>" +
    nav
      .map(([k, i, f]) =>
        btn(
          "<span>" + i + "</span>" + t(k),
          f,
          k === (favorites ? "fav" : "home") ? "on" : "",
        ),
      )
      .join("") +
    "</nav>";
  const count = actions.length;
  function refresh() {
    actions.length = count;
    const filtered = recipes.filter(
      (r) =>
        (!favorites || r.favorite) &&
        (!type || type === r.type) &&
        (!tag || r.tags.includes(tag)) &&
        (!maxTime || (r.times.length && duration(r) <= +maxTime)) &&
        [r.name, r.description, ...r.ingredients, ...r.tags]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
    filtered.sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, prefs.locale)
        : sort === "duration"
          ? duration(a) - duration(b)
          : b[sort] - a[sort],
    );
    const chosen = recipes.filter((r) => selection?.has(r.id));
    $("#results").innerHTML =
      "<p><small>" +
      filtered.length +
      " · " +
      t("home") +
      "</small></p>" +
      (chosen.length
        ? row(
            chosen.length +
              " " +
              exportsFor(chosen) +
              btn(t("del"), () => remove(chosen), "red") +
              btn("+ " + t("tags"), () => {
                const v = prompt(t("newtag"))?.trim();
                if (v)
                  return commit(
                    chosen.map((r) => ({
                      ...r,
                      tags: uniq([...r.tags, v]),
                      updated: Date.now(),
                    })),
                  );
              }),
          )
        : "") +
      '<div class="' +
      (list ? "list" : "grid") +
      '">' +
      filtered
        .map(
          (r) =>
            "<article>" +
            btn(
              (r.photos.length
                ? '<img loading=lazy src="' + esc(r.photos[0]) + '">'
                : "<div class=empty>" + esc(r.name[0]) + "</div>") +
                "<strong>" +
                (selection?.has(r.id) ? "✓ " : "") +
                esc(r.name) +
                "</strong><small>" +
                [t(r.type), duration(r) ? duration(r) + " min" : ""]
                  .filter(Boolean)
                  .join(" · ") +
                "</small>",
              () => {
                if (!selection) return detail(r);
                selection.has(r.id)
                  ? selection.delete(r.id)
                  : selection.add(r.id);
                refresh();
              },
            ) +
            btn(
              r.favorite ? "♥" : "♡",
              () => commit([{ ...r, favorite: !r.favorite }]),
              "heart red",
              t("fav"),
            ) +
            "</article>",
        )
        .join("") +
      "</div>" +
      (!filtered.length
        ? "<div class=panel>" +
          t("empty") +
          " " +
          btn("＋ " + t("add"), () => edit(), "primary") +
          "</div>"
        : "");
  }
  $("#query").oninput = (e) => {
    q = e.target.value;
    refresh();
  };
  $("#tag").onchange = (e) => {
    tag = e.target.value;
    refresh();
  };
  $("#sort").onchange = (e) => {
    sort = e.target.value;
    refresh();
  };
  $("#max").onchange = (e) => {
    maxTime = e.target.value;
    refresh();
  };
  refresh();
}
function remove(rows) {
  if (confirm(t("del") + " (" + rows.length + ")?"))
    return commit(
      [],
      rows.map((r) => r.id),
    );
}
function detail(r) {
  reset();
  const block = (k, v) => (v ? "<h2>" + t(k) + "</h2>" + v : "");
  const src = esc(r.source);
  app.innerHTML =
    "<section><header>" +
    btn("‹ " + t("back"), home) +
    btn(t("edit"), () => edit(r)) +
    '</header><div class="rail gallery">' +
    r.photos.map((p) => '<img src="' + esc(p) + '">').join("") +
    "</div><h1>" +
    esc(r.name) +
    "</h1><p>" +
    esc(r.description) +
    "</p>" +
    row([t(r.type), ...r.tags].filter(Boolean).map(esc).join(" · ")) +
    block(
      "times",
      r.times
        .map((p) => "<p>" + esc(p.name) + " · " + p.minutes + " min</p>")
        .join("") + (r.servings ? t("servings") + " " + r.servings : ""),
    ) +
    block(
      "ingredients",
      r.ingredients
        .map((i) => "<label><input type=checkbox> " + esc(i) + "</label>")
        .join(""),
    ) +
    block(
      "steps",
      r.steps.length
        ? "<ol>" +
            r.steps.map((s) => "<li>" + esc(s) + "</li>").join("") +
            "</ol>"
        : "",
    ) +
    block("notes", r.extra ? "<p>" + esc(r.extra) + "</p>" : "") +
    (r.warnings?.length
      ? "<p>⚠ " + t("missing") + " · " + r.warnings.length + "</p>"
      : "") +
    block(
      "source",
      /^https?:\/\//i.test(src)
        ? '<a rel=noreferrer target=_blank href="' + src + '">' + src + "</a>"
        : src,
    ) +
    "<hr>" +
    row(exportsFor([r]) + btn(t("del"), () => remove([r]), "red")) +
    "</section>";
}

const uid = () => crypto.randomUUID();
const dataURL = (f) =>
  new Promise((ok, no) => {
    let reader = new FileReader();
    reader.onload = () => ok(reader.result);
    reader.onerror = no;
    reader.readAsDataURL(f);
  });
const validPhoto = (p) =>
  /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i.test(p);
async function photo(f) {
  if (!prefs.quality && /image\/(png|jpeg|webp|gif)$/.test(f.type))
    return dataURL(f);
  const img = new Image();
  img.src = await dataURL(f);
  await img.decode();
  const c = document.createElement("canvas"),
    scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
function edit(original) {
  reset();
  const r = structuredClone(
    original || {
      id: uid(),
      created: Date.now(),
      tags: [],
      times: [],
      photos: [],
      ingredients: [],
      steps: [],
    },
  );
  const area = (k) =>
    field(
      k,
      '<textarea id="' +
        k +
        '" placeholder="' +
        t("line") +
        '">' +
        esc(r[k].join("\n")) +
        "</textarea>",
    );
  page(
    t(original ? "edit" : "add"),
    "<form>" +
      input("name", r.name, "required") +
      field(
        "description",
        "<textarea id=description>" + esc(r.description) + "</textarea>",
      ) +
      input("photos", "", 'type=file multiple accept="image/*"') +
      "<div id=pics></div>" +
      field(
        "type",
        select("type", [["", "—"], ...types.map((k) => [k, t(k)])], r.type),
      ) +
      "<h2>" +
      t("times") +
      "</h2>" +
      input("servings", r.servings || "", "type=number min=1") +
      "<div id=phases></div>" +
      btn("+ " + t("phase"), () => phase({})) +
      area("ingredients") +
      area("steps") +
      input("source", r.source) +
      field("notes", "<textarea id=notes>" + esc(r.extra) + "</textarea>") +
      "<h2>" +
      t("tags") +
      "</h2><div class=row id=chips></div>" +
      input("newtag", "", 'placeholder="+"') +
      btn("+ " + t("tags"), addTag) +
      "<p><button class=primary id=save>" +
      t("save") +
      "</button></p></form>",
    () => {
      if (confirm(t("discard"))) home();
    },
  );
  function phase(p) {
    const div = document.createElement("div");
    div.className = "row";
    div.innerHTML =
      '<input class=grow required placeholder="' +
      t("phase") +
      '" value="' +
      esc(p.name) +
      '"><input style="width:85px" type=number min=1 required placeholder=min value="' +
      esc(p.minutes) +
      '"> min ' +
      btn("×", () => div.remove());
    $("#phases").append(div);
  }
  r.times.forEach(phase);
  function chips() {
    $("#chips").innerHTML = uniq([...tags(), ...r.tags])
      .map((v) =>
        btn(
          esc(v),
          () => {
            r.tags = r.tags.includes(v)
              ? r.tags.filter((x) => x !== v)
              : [...r.tags, v];
            chips();
          },
          r.tags.includes(v) ? "on" : "",
        ),
      )
      .join("");
  }
  function addTag() {
    let v = $("#newtag").value.trim();
    if (v) r.tags = uniq([...r.tags, v]);
    $("#newtag").value = "";
    chips();
  }
  function pics() {
    $("#pics").innerHTML = r.photos
      .map((p, i) =>
        row(
          '<img class=mini src="' +
            esc(p) +
            '">' +
            (i
              ? btn("↑", () => {
                  r.photos.splice(i, 1);
                  r.photos.splice(i - 1, 0, p);
                  pics();
                })
              : "") +
            btn("×", () => {
              r.photos.splice(i, 1);
              pics();
            }),
        ),
      )
      .join("");
  }
  chips();
  pics();
  $("#photos").onchange = async (e) => {
    const save = $("#save");
    save.disabled = true;
    try {
      for (const f of e.target.files) r.photos.push(await photo(f));
      pics();
    } catch (err) {
      fail(err);
    } finally {
      save.disabled = false;
      e.target.value = "";
    }
  };
  $("form").onsubmit = (e) => {
    e.preventDefault();
    addTag();
    for (const k of ["name", "description", "type", "source"])
      r[k] = $("#" + k).value.trim();
    if (!r.name) return alert(t("invalid"));
    r.extra = $("#notes").value;
    r.servings = +$("#servings").value || null;
    r.times = [...$("#phases").children].map((d) => ({
      name: d.children[0].value,
      minutes: +d.children[1].value,
    }));
    for (const k of ["ingredients", "steps"]) r[k] = lines($("#" + k).value);
    r.updated = Date.now();
    commit([r]).catch(fail);
  };
}
function exportsFor(rows, full = false) {
  return ["JSON", "ZIP"]
    .map((fmt) => btn(t("export") + " " + fmt, () => download(rows, fmt, full)))
    .join("");
}
async function download(rows, fmt, full) {
  const zip = fmt === "ZIP" ? new JSZip() : null;
  const data = { version: 1, recipes: structuredClone(rows) };
  if (zip)
    data.recipes.forEach(
      (r, i) =>
        (r.photos = r.photos.map((p, j) => {
          const path =
            "photos/" + i + "-" + j + "." + p.split(";")[0].split("/")[1];
          zip.file(path, p.split(",")[1], { base64: true });
          return path;
        })),
    );
  const json = JSON.stringify(data, null, 2);
  const blob = zip
    ? await zip.file("recipes.json", json).generateAsync({ type: "blob" })
    : new Blob([json], { type: "application/json" });
  const a = document.createElement("a");
  a.download = "Sapore-" + Date.now() + "." + fmt.toLowerCase();
  a.href = URL.createObjectURL(blob);
  const dialog = document.createElement("dialog");
  a.textContent = t("save") + " · " + a.download;
  dialog.append(a, document.createElement("hr"));
  const close = document.createElement("button");
  close.textContent = t("back");
  close.onclick = () => dialog.close();
  dialog.append(close);
  dialog.onclose = () => {
    dialog.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  document.body.append(dialog);
  dialog.showModal();
  await new Promise((ok) =>
    a.addEventListener(
      "click",
      () => {
        setTimeout(() => dialog.close(), 300);
        ok();
      },
      { once: true },
    ),
  );
  if (full) {
    prefs.last = Date.now();
    await savePrefs();
    backup();
  }
}
function backup() {
  reset();
  page(
    t("backup"),
    "<p>" +
      t("local") +
      "</p><p>" +
      recipes.length +
      " " +
      t("home") +
      "</p>" +
      row(exportsFor(recipes, true)) +
      "<p>" +
      t("last") +
      " · " +
      (prefs.last ? new Date(prefs.last).toLocaleString(prefs.locale) : "—") +
      "</p>" +
      btn(t("imp"), imports),
  );
}
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
function check(ok) {
  if (!ok) throw Error("Invalid data");
}
function minutes(value) {
  const s = String(value ?? "")
    .toLowerCase()
    .replace(/\s|^pt|minutes?|minuti|min/g, "");
  const match = /^(?:(\d+)h)?(\d+)?m?$/.exec(s);
  return match ? 60 * Number(match[1] || 0) + Number(match[2] || 0) : 0;
}
async function readRTK(zip) {
  const files = Object.values(zip.files).filter((f) => !f.dir);
  const base = (s) => String(s).split(/[\\/]/).pop();
  const byName = new Map(files.map((f) => [base(f.name), f]));
  const parts = files.filter((f) => /^recipes_\d+\.json$/i.test(base(f.name)));
  check(parts.length);
  const rows = [];
  for (const part of parts) {
    for (const v of JSON.parse(await part.async("string"))) {
      check(v.uuid && typeof v.title === "string" && v.title.trim());
      const photos = [],
        warnings = [],
        times = [],
        extra = [];
      for (const path of arr(v.pictures)) {
        const f = byName.get(base(path));
        if (!f) {
          warnings.push(base(path));
          continue;
        }
        const data = await f.async("uint8array");
        const sig = String.fromCharCode(...data.slice(0, 12));
        const mime =
          data[0] === 255 && data[1] === 216
            ? "jpeg"
            : sig.slice(1, 4) === "PNG"
              ? "png"
              : sig.startsWith("GIF")
                ? "gif"
                : sig.endsWith("WEBP")
                  ? "webp"
                  : "";
        if (!mime) {
          warnings.push(base(path));
          continue;
        }
        photos.push(
          "data:image/" + mime + ";base64," + (await f.async("base64")),
        );
      }
      for (const key of ["preparationTime", "cookingTime", "inactiveTime"]) {
        const n = minutes(v[key]);
        if (n && n < 1440) times.push({ name: t(key), minutes: n });
        else if (v[key]) extra.push(t(key) + " · " + v[key]);
      }
      if (+v.totalTime > 0 && +v.totalTime !== duration({ times }))
        extra.push(t("duration") + " · " + v.totalTime + " min");
      const qty = String(v.quantity ?? "").trim();
      const n = parseInt(qty);
      const servings =
        n > 0 &&
        n <= 100 &&
        /^\d+\s*(?:pers\.?|persone|personnes|porzioni|portions?|portion\(s\))?$/i.test(
          qty,
        )
          ? n
          : null;
      if (qty && !servings) extra.push(t("quantity") + " · " + qty);
      for (const key of ["notes", "cookware", "nutrition", "rating", "video"])
        if (v[key]) extra.push(t(key) + " · " + v[key]);
      const date =
        Date.parse(String(v.lastModifiedDate).replace(" ", "T")) || Date.now();
      rows.push({
        id: "rtk-" + v.uuid,
        name: v.title,
        description: v.description || "",
        type: "",
        times,
        servings,
        ingredients: lines(v.ingredients || ""),
        steps: lines(v.instructions || ""),
        tags: uniq(
          [...arr(v.categories), ...arr(v.tags)]
            .map((x) => x.title || x)
            .filter((x) => typeof x === "string"),
        ),
        source: v.url || "My Recipe Box",
        photos,
        favorite: !!v.favorite,
        created: date,
        updated: date,
        rtk: v,
        extra: extra.join("\n\n"),
        warnings,
      });
    }
  }
  return rows;
}

async function parse(raw, file) {
  let zip;
  if (file && /\.(zip|rtk)$/i.test(file.name)) {
    zip = await JSZip.loadAsync(file);
    const files = Object.values(zip.files);
    check(
      files.length <= 5000 &&
        files.reduce((n, f) => n + (f._data?.uncompressedSize || 0), 0) <
          200000000,
    );
    if (!zip.file("recipes.json")) return readRTK(zip);
    raw = await zip.file("recipes.json").async("string");
  } else if (file) raw = await file.text();
  const data = JSON.parse(raw);
  check(!data.version || data.version === 1);
  const out = [];
  for (const v of arr(data.recipes ?? data["@graph"] ?? data)) {
    if (v["@type"] && !arr(v["@type"]).includes("Recipe")) continue;
    let photos = [];
    for (const path of arr(v.photos ?? v.image)) {
      let p = path;
      if (zip && !validPhoto(path)) {
        check(/^photos\/[\w.-]+\.(png|jpeg|jpg|webp|gif)$/i.test(path));
        p =
          "data:image/" +
          path.split(".").pop().toLowerCase().replace("jpg", "jpeg") +
          ";base64," +
          (await zip.file(path).async("base64"));
      }
      check(validPhoto(p));
      photos.push(p);
    }
    const r = {
      id: v.id || uid(),
      name: v.name ?? v.title,
      description: v.description ?? "",
      type: v.type || "",
      photos,
      servings: v.servings ?? null,
      times: arr(v.times),
      tags: uniq(arr(v.tags)),
      favorite: !!v.favorite,
      ingredients: arr(v.ingredients ?? v.recipeIngredient),
      steps: arr(v.steps ?? v.instructions ?? v.recipeInstructions).map(
        (s) => s.text ?? s,
      ),
      rtk: v.rtk,
      extra: String(v.extra || ""),
      warnings: Array.isArray(v.warnings) ? v.warnings : [],
      source: v.source ?? v.url ?? file?.name ?? "JSON",
      created: v.created ?? Date.now(),
      updated: v.updated ?? Date.now(),
    };
    check(
      [
        r.id,
        r.name,
        r.description,
        r.type,
        r.source,
        ...r.ingredients,
        ...r.steps,
        ...r.tags,
      ].every((x) => typeof x === "string") &&
        r.name.trim() &&
        (!r.type || types.includes(r.type)) &&
        r.times.every(
          (p) =>
            typeof p.name === "string" &&
            Number.isInteger(p.minutes) &&
            p.minutes > 0,
        ) &&
        (r.servings === null ||
          (Number.isInteger(r.servings) && r.servings > 0)) &&
        [r.created, r.updated].every(Number.isFinite),
    );
    out.push(r);
  }
  return out;
}
function imports() {
  reset();
  page(
    t("imp"),
    input(
      "file",
      "",
      'type=file multiple accept=".rtk,.zip,.json,.jsonld"',
    ).replace(">file<", ">RTK / JSON / ZIP<") +
      field("paste", "<textarea id=paste></textarea>") +
      btn(
        t("preview"),
        async () => {
          const rows = [];
          for (const file of $("#file").files)
            rows.push(...(await parse("", file)));
          if ($("#paste").value.trim())
            rows.push(...(await parse($("#paste").value)));
          check(rows.length);
          preview(rows);
        },
        "primary",
      ),
  );
}
function preview(rows) {
  reset();
  const same = (a, b) =>
    a.id === b.id ||
    (!(a.id.startsWith("rtk-") && b.id.startsWith("rtk-")) &&
      a.name.trim().toLowerCase() === b.name.trim().toLowerCase());
  const seen = recipes.slice();
  page(
    t("preview"),
    "<p>" +
      rows.length +
      " " +
      t("home") +
      " · " +
      rows.reduce((n, r) => n + r.photos.length, 0) +
      " " +
      t("photos") +
      " · ⚠ " +
      rows.reduce((n, r) => n + (r.warnings?.length || 0), 0) +
      " " +
      t("missing") +
      "</p>" +
      select(
        "policy",
        ["skip", "replace", "copy"].map((k) => [k, t(k)]),
        "skip",
      ) +
      rows
        .map((r, i) => {
          const dup = seen.some((x) => same(x, r));
          seen.push(r);
          return (
            '<label><input type=checkbox checked value="' +
            i +
            '">' +
            (dup ? " ≈ " : " ") +
            esc(r.name) +
            (r.warnings?.length ? " ⚠" : "") +
            " · " +
            r.ingredients.length +
            " / " +
            r.photos.length +
            "</label>"
          );
        })
        .join("") +
      btn(
        t("imp"),
        async () => {
          const policy = $("#policy").value,
            all = recipes.slice();
          for (const el of document.querySelectorAll("input:checked")) {
            const r = rows[+el.value],
              old =
                all.find((x) => x.id === r.id) || all.find((x) => same(x, r));
            if (!old) all.push(r);
            else if (policy === "copy") all.push({ ...r, id: uid() });
            else if (policy === "replace")
              all[all.indexOf(old)] = { ...r, id: old.id };
          }
          q = type = tag = maxTime = "";
          favorites = false;
          await commit(all);
        },
        "primary",
      ),
    imports,
  );
}
function settings() {
  reset();
  page(
    t("settings"),
    field(
      "language",
      select(
        "language",
        Object.entries(langs).map(([k, d]) => [k, d.lang]),
        prefs.locale,
      ),
    ) +
      select(
        "theme",
        ["auto", "light", "dark"].map((k) => [k, t(k)]),
        prefs.theme,
      ) +
      ["quality", "reminder"]
        .map(
          (k) =>
            '<label><input id="' +
            k +
            '" type=checkbox ' +
            (prefs[k] ? "checked" : "") +
            ">" +
            t(k) +
            "</label>",
        )
        .join("") +
      "<h2>" +
      t("tags") +
      "</h2>" +
      tags()
        .map((v) =>
          row(
            "<span class=grow>" +
              esc(v) +
              "</span>" +
              btn("✎", () => changeTag(v, prompt(t("tags"), v))) +
              btn("×", () => confirm(t("del") + "?") && changeTag(v, "")),
          ),
        )
        .join("") +
      "<p id=status>" +
      (ready ? t("ready") : "…") +
      "</p><small id=size>Sapore 1.1</small>",
  );
  for (const k of ["language", "theme", "quality", "reminder"])
    $("#" + k).onchange = async (e) => {
      prefs[k === "language" ? "locale" : k] =
        e.target.type === "checkbox" ? e.target.checked : e.target.value;
      await savePrefs();
      settings();
    };
  navigator.storage?.estimate?.().then((s) => {
    if ($("#size"))
      $("#size").textContent += " · " + (s.usage / 1048576).toFixed(1) + " MB";
  });
}
async function changeTag(old, v) {
  if (v === null) return;
  await commit(
    recipes.map((r) => ({
      ...r,
      tags: uniq(r.tags.map((x) => (x === old ? v.trim() : x)).filter(Boolean)),
    })),
  );
  settings();
}
start().catch(fail);
