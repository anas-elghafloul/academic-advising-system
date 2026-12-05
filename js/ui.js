// Reusable interface pieces
const $ = sel => document.querySelector(sel);
// Escape user text before putting it in HTML (protects against XSS)
const esc = v => String(v).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

const LABEL = { PASSED: "Completed", FAILED: "Failed", IN_PROGRESS: "In progress", REMAINING: "Remaining" };
const badge = (cls, text) => `<span class="badge ${cls}">${text}</span>`;
const statusBadge = status => badge(status, LABEL[status]);
const card = (title, body, extra = "") => `<section class="card ${extra}">${title ? `<h2>${title}</h2>` : ""}${body}</section>`;
const stat = (label, value, note = "") => `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
const table = (head, rows, empty = "Nothing to show.") => rows.length
  ? `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`
  : `<p class="muted">${empty}</p>`;
const ring = percent => `<div class="ring" style="--p:${percent}"><div><b>${percent}%</b><small>completed</small></div></div>`;
const bars = items => `<div class="bars">${items.map(i =>
  `<div class="col"><span>${i.text}</span><i style="height:${i.percent}%"></i><small>${i.label}</small></div>`).join("")}</div>`;
const courseBtn = code => `<button class="link" data-course="${esc(code)}">${esc(code)}</button>`;

function toast(text, type = "ok") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = text;
  $("#toasts").append(t);
  setTimeout(() => t.remove(), 3500);
}

function openModal(title, body, onSubmit) {
  $("#modal").innerHTML = `<div class="overlay"><form class="dialog">
    <h2>${title}</h2>${body}<p class="error" id="formError"></p>
    <div class="actions"><button type="button" class="ghost" data-close>${onSubmit ? "Cancel" : "Close"}</button>
    ${onSubmit ? `<button type="submit">Save</button>` : ""}</div></form></div>`;
  $("#modal form").onsubmit = e => {
    e.preventDefault();
    const error = onSubmit && onSubmit(new FormData(e.target));
    if (error) $("#formError").textContent = error;
    else closeModal();
  };
}
const closeModal = () => { $("#modal").innerHTML = ""; };

function courseModal(code, s) {
  const c = course(code);
  const unlocks = db.courses.filter(x => preOf(x.code).includes(code));
  const missing = s ? missingPre(s, code) : [];
  const names = list => list.length ? `<ul>${list.map(x => `<li>${esc(x)} · ${esc(course(x).name)} ${s ? statusBadge(statusOf(s, x)) : ""}</li>`).join("")}</ul>` : "<p class='muted'>None</p>";
  openModal(`${esc(c.code)} · ${esc(c.name)}`, `
    <p>${c.hours} credit hours · Level ${c.level} · Semester ${c.semester} ${s ? statusBadge(statusOf(s, code)) : ""}</p>
    <h3>Prerequisites</h3>${names(preOf(code))}
    <h3>This course unlocks</h3>${names(unlocks.map(x => x.code))}
    ${s && missing.length && statusOf(s, code) !== "PASSED" ? `<p class="notice bad">Not available yet. You must pass: ${missing.map(m => esc(course(m).name)).join(", ")}.</p>` : ""}`);
}

function downloadCSV(name, rows) {
  // Cells starting with = + - @ are prefixed to block spreadsheet formula injection
  const cell = v => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
