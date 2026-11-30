// SAVER VERSION 3 (year + month picker, backup, offline)
// BRAIN: the loop is always  change data -> save() -> render()

// 1) SETTINGS
const CURRENCY = "₱";
const KEY = "saver-data";
const CATEGORIES = ["Food", "Transport", "Home", "Health", "Fun", "Other"];

// 2) DATA: one list of entries. Everything on screen is drawn from it.
// entry = { id, type: "income"|"bill"|"spend", name, amount, date: "2026-11-30",
//           category, repeat: true/false, paidMonths: ["2026-11"] }
let data = { entries: [] };

// 3) SMALL HELPERS
const $ = id => document.getElementById(id);               // shortcut to grab an element
const sum = list => list.reduce((t, e) => t + e.amount, 0); // add up amounts
const money = n => CURRENCY + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function today() {   // today's date as "YYYY-MM-DD" in the phone's own timezone
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
let month = today().slice(0, 7);   // the month we are looking at, like "2026-11"

function shiftMonth(m, step) {   // "2026-11" + 1 -> "2026-12"
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + step, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function monthName(m) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleString(undefined, { month: "long", year: "numeric" });
}

// 4) SAVE AND LOAD (stays in this browser after you close the page)
function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
function load() { try { const s = localStorage.getItem(KEY); if (s) data = JSON.parse(s); } catch (e) {} }

// 5) WHICH ENTRIES BELONG TO THE MONTH WE ARE VIEWING?
// A repeating bill belongs to its start month and every month after it.
function inMonth(e, m = month) {   // m = the month to check (defaults to the one on screen)
  const em = e.date.slice(0, 7);
  return e.type === "bill" && e.repeat ? em <= m : em === m;
}

// 6a) DRAW THE YEAR LABEL AND THE 12 MONTH BUTTONS
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function renderMonths() {
  const year = month.slice(0, 4);
  $("yearLabel").textContent = year;
  $("months").innerHTML = "";
  MONTH_SHORT.forEach((name, i) => {
    const key = year + "-" + String(i + 1).padStart(2, "0");   // like "2026-03"
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    if (key === month) b.classList.add("active");
    // dot if something was entered with a date in this month
    if (data.entries.some(e => e.date.slice(0, 7) === key)) b.classList.add("has");
    b.addEventListener("click", () => { month = key; render(); });
    $("months").appendChild(b);
  });
}

// 6b) DRAW THE SCREEN
function render() {
  renderMonths();
  const list = data.entries.filter(e => inMonth(e));
  const income = sum(list.filter(e => e.type === "income"));
  const outgoing = list.filter(e => e.type !== "income");
  const spent = sum(outgoing);
  const free = income - spent;

  $("monthLabel").textContent = monthName(month);
  $("sumIncome").textContent = money(income);
  $("sumSpent").textContent = money(spent);
  $("sumFree").textContent = money(free);
  $("sumFree").classList.toggle("negative", free < 0);

  // "Where it went": total per category, shown as bars
  $("breakdown").innerHTML = "";
  CATEGORIES.forEach(cat => {
    const total = sum(outgoing.filter(e => e.category === cat));
    if (!total) return;
    const bar = document.createElement("div");
    bar.className = "bar";
    const row = document.createElement("div");
    row.className = "row";
    const a = document.createElement("span"); a.textContent = cat;
    const b = document.createElement("span"); b.textContent = money(total);
    row.append(a, b);
    const track = document.createElement("div"); track.className = "track";
    const fill = document.createElement("div"); fill.className = "fill";
    fill.style.width = (total / spent * 100) + "%";
    track.appendChild(fill);
    bar.append(row, track);
    $("breakdown").appendChild(bar);
  });

  // The list, sorted by day of the month
  $("list").innerHTML = "";
  $("empty").hidden = list.length > 0;
  [...list].sort((a, b) => a.date.slice(8) - b.date.slice(8)).forEach(e => {
    const li = document.createElement("li");
    const paid = e.paidMonths.includes(month);
    if (e.type === "bill" && paid) li.classList.add("paid");

    if (e.type === "bill") {   // only bills get a "paid" checkbox
      const box = document.createElement("input");
      box.type = "checkbox"; box.checked = paid;
      box.addEventListener("change", () => togglePaid(e.id));
      li.appendChild(box);
    }
    const info = document.createElement("div");
    info.className = "info";
    const title = document.createElement("div"); title.textContent = e.name;
    const small = document.createElement("small");
    small.textContent = e.category + " · day " + Number(e.date.slice(8)) + (e.repeat ? " · monthly" : "");
    info.append(title, small);

    const amt = document.createElement("div");
    amt.className = "amt" + (e.type === "income" ? " in" : "");
    amt.textContent = (e.type === "income" ? "+" : "-") + money(e.amount);

    const del = document.createElement("button");
    del.className = "remove"; del.textContent = "Delete";
    del.addEventListener("click", () => removeEntry(e.id));

    li.append(info, amt, del);
    $("list").appendChild(li);
  });
}

// 7) ACTIONS
function addEntry(ev) {
  ev.preventDefault();   // stop the page from reloading
  const type = document.querySelector('input[name="type"]:checked').value;
  data.entries.push({
    id: Date.now(),
    type,
    name: $("name").value.trim(),
    amount: parseFloat($("amount").value) || 0,
    date: $("date").value || today(),
    category: type === "income" ? "Income" : $("category").value,
    repeat: type === "bill" && $("repeat").checked,
    paidMonths: []
  });
  month = $("date").value.slice(0, 7) || month;   // jump to the month we just added to
  $("form").reset();
  $("date").value = today();
  updateForm();
  save(); render();
}
function removeEntry(id) { data.entries = data.entries.filter(e => e.id !== id); save(); render(); }
function togglePaid(id) {
  const e = data.entries.find(x => x.id === id);
  if (!e) return;
  e.paidMonths = e.paidMonths.includes(month) ? e.paidMonths.filter(m => m !== month) : [...e.paidMonths, month];
  save(); render();
}

// Show only the fields that make sense for the chosen type
function updateForm() {
  const type = document.querySelector('input[name="type"]:checked').value;
  $("category").hidden = type === "income";
  $("repeatRow").hidden = type !== "bill";
}

// 8) CONNECT BUTTONS AND FIELDS
$("form").addEventListener("submit", addEntry);
$("types").addEventListener("change", updateForm);
// Year arrows move 12 months at a time, keeping the same month name
$("prevYear").addEventListener("click", () => { month = shiftMonth(month, -12); render(); });
$("nextYear").addEventListener("click", () => { month = shiftMonth(month, 12); render(); });
$("todayBtn").addEventListener("click", () => { month = today().slice(0, 7); render(); });

// 8b) BACKUP AND RESTORE
// The whole app is just the `data` object, so a backup is that object turned into text.
function say(text) { $("backupMsg").textContent = text; }

$("showBackup").addEventListener("click", () => {
  const text = JSON.stringify(data);
  $("backupBox").value = text;
  $("backupBox").select();
  try {   // try to copy automatically; if the phone blocks it, copy by hand
    navigator.clipboard.writeText(text).then(
      () => say("Copied. Paste it somewhere safe."),
      () => say("Select the text above and copy it.")
    );
  } catch (e) { say("Select the text above and copy it."); }
});

$("restoreBackup").addEventListener("click", () => {
  try {
    const parsed = JSON.parse($("backupBox").value);
    if (!parsed || !Array.isArray(parsed.entries)) throw new Error("bad backup");
    // keep only entries that look right, and fill in anything missing
    data.entries = parsed.entries
      .filter(e => e && ["income", "bill", "spend"].includes(e.type) && typeof e.date === "string" && Number.isFinite(e.amount))
      .map(e => ({
        id: e.id || Date.now() + Math.random(),
        type: e.type, name: String(e.name || ""), amount: e.amount, date: e.date,
        category: String(e.category || "Other"), repeat: !!e.repeat,
        paidMonths: Array.isArray(e.paidMonths) ? e.paidMonths : []
      }));
    save(); render();
    say("Restored " + data.entries.length + " entries.");
  } catch (e) { say("That text is not a valid Saver backup."); }
});

// 8c) MAKE THE APP WORK OFFLINE: register the service worker (see sw.js)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// 9) START
CATEGORIES.forEach(c => { const o = document.createElement("option"); o.textContent = c; $("category").appendChild(o); });
load();
$("date").value = today();
updateForm();
render();
