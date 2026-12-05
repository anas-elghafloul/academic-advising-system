// Login, navigation and all click events
let user = null, attempts = 0, lockedUntil = 0;
try { const u = sessionStorage.getItem("aas-user"); user = u === ADVISOR.username ? ADVISOR : student(u) ? { username: u, role: "STUDENT" } : null; } catch (e) {}
let dark = false;
try { dark = localStorage.getItem("aas-theme") === "dark"; } catch (e) {}

function loginView() {
  return `<div class="landing">
    <div class="intro"><div class="logo">🎓 AAS</div><h1>Plan your degree with confidence.</h1>
      <p>Track your progress, see what you passed, and know which courses you can take next.</p>
      <ul><li>📊 Live progress dashboard</li><li>🔗 Automatic prerequisite checking</li><li>🧮 Next semester planner</li></ul></div>
    <form id="loginForm" class="card" novalidate><h2>Sign in</h2>
      <label>Username<input name="username" autocomplete="username"></label>
      <label>Password<input name="password" type="password" autocomplete="current-password"></label>
      <p class="error" id="loginError"></p><button>Login</button>
      <p class="muted">Demo (password 1234)</p>
      <div class="chips">${["ahmed", "sara", "nour", "advisor"].map(u => `<button type="button" class="ghost" data-demo="${u}">${u}</button>`).join("")}</div></form></div>`;
}

function render() {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  if (user?.role === "STUDENT" && !student(user.username)) user = null;
  if (!user) { $("#app").innerHTML = loginView(); return; }
  // Role-based pages: a student only ever gets his or her own record
  const pages = user.role === "ADVISOR" ? advisorPages : studentPages;
  let key = location.hash.slice(1);
  if (!Object.hasOwn(pages, key)) key = Object.keys(pages)[0];
  const me = user.role === "ADVISOR" ? ADVISOR : student(user.username);
  $("#app").innerHTML = `<div class="layout">
    <aside><div class="logo">🎓 AAS</div><nav>${Object.entries(pages).map(([k, p]) => `<a href="#${k}" class="${k === key ? "active" : ""}">${p.icon} <span>${p.title}</span></a>`).join("")}</nav></aside>
    <div class="content"><header><h1>${pages[key].title}</h1><div class="who">
      <button class="ghost" data-action="theme" aria-label="Toggle theme">${dark ? "☀️" : "🌙"}</button>
      <span class="avatar">${esc(me.name[0])}</span><span>${esc(me.name)}</span><button class="ghost" data-action="logout">Logout</button></div></header>
      <main>${pages[key].render(me)}</main></div></div>`;
}

function login(username, password) {
  const error = text => { $("#loginError").textContent = text; };
  if (!username || !password) return error("Please fill in both fields.");
  if (Date.now() < lockedUntil) return error(`Too many attempts. Wait ${Math.ceil((lockedUntil - Date.now()) / 1000)} seconds.`);
  const found = username === ADVISOR.username ? ADVISOR : student(username) && { username, role: "STUDENT" };
  if (!found || password !== PASSWORD) {
    logEvent("LOGIN_FAILED", username, "Wrong username or password");
    if (++attempts >= 5) { lockedUntil = Date.now() + 30000; attempts = 0; logEvent("LOCKOUT", username, "5 failed attempts, locked 30s"); }
    return error("Wrong username or password.");
  }
  attempts = 0;
  user = found;
  try { sessionStorage.setItem("aas-user", username); } catch (e) {}
  logEvent("LOGIN_SUCCESS", username, found.role);
  history.replaceState(null, "", location.pathname);
  render();
}

const actions = {
  theme() { dark = !dark; try { localStorage.setItem("aas-theme", dark ? "dark" : "light"); } catch (e) {} render(); },
  logout() { logEvent("LOGOUT", user.username, ""); user = null; draft = null; reviewUser = null; try { sessionStorage.removeItem("aas-user"); } catch (e) {} closeModal(); history.replaceState(null, "", location.pathname); render(); },
  print() { window.print(); },
  failed() { openModal("Failed courses", `<ul>${stats(student(user.username)).failed.map(c => `<li>${esc(c.code)} · ${esc(c.name)}</li>`).join("")}</ul>`); },
  "export-plan"() { downloadCSV("my-plan.csv", [["Code", "Course", "Hours"], ...(db.plans[user.username] || []).filter(course).map(code => [code, course(code).name, course(code).hours])]); },
  "export-students"() { downloadCSV("students.csv", [["ID", "Name", "Level", "GPA"], ...db.students.map(s => [s.id, s.name, s.level, stats(s).gpa?.toFixed(2) ?? ""])]); },
  "export-log"() { downloadCSV("security-log.csv", [["Time", "Event", "User", "Detail"], ...db.log.map(e => [e.time, e.type, e.user, e.detail])]); },
  "add-student"() { studentForm(); },
  "add-course"() { courseForm(); },
  record() { recordForm(student(reviewUser)); },
  "add-pre"() {
    const next = [...draft, $("#preSelect").value];
    const error = validatePrerequisites(selectedCourse, next);
    if (error) { $("#preError").textContent = error; return; }
    draft = next; render();
  },
  "save-pre"() {
    const error = validatePrerequisites(selectedCourse, draft);
    if (error) { $("#preError").textContent = error; return; }
    db.prerequisites[selectedCourse] = [...draft];
    done("PREREQ_EDIT", `${selectedCourse}: ${draft.join(" ") || "none"}`);
  },
  "cancel-pre"() { draft = null; render(); }
};
// Actions that only the advisor may run
const ADVISOR_ONLY = ["export-students", "export-log", "add-student", "add-course", "record", "add-pre", "save-pre", "cancel-pre"];

document.addEventListener("click", e => {
  const el = e.target.closest("button");
  if (!el) return;
  const d = el.dataset;
  if (d.demo) { $("[name=username]").value = d.demo; $("[name=password]").value = PASSWORD; return; }
  if ("close" in d) return closeModal();
  if (d.course) return courseModal(d.course, user.role === "STUDENT" ? student(user.username) : null);
  if (d.action) {
    if (ADVISOR_ONLY.includes(d.action) && user?.role !== "ADVISOR") return;
    return actions[d.action]();
  }
  if (user?.role !== "ADVISOR") return;
  if (d.review) { reviewUser = d.review; location.hash = "review"; render(); }
  if (d.editStudent) studentForm(student(d.editStudent));
  if (d.editCourse) courseForm(course(d.editCourse));
  if (d.removePre) { draft = draft.filter(p => p !== d.removePre); render(); }
  if (d.delStudent && confirm("Delete this student and all records?")) {
    db.students = db.students.filter(s => s.username !== d.delStudent);
    delete db.plans[d.delStudent];
    done("STUDENT_DELETE", d.delStudent);
  }
  if (d.delCourse) {
    const code = d.delCourse;
    if (db.students.some(s => s.records[code])) return toast("Cannot delete: students have records in this course.", "bad");
    if (!confirm(`Delete ${code}?`)) return;
    db.courses = db.courses.filter(c => c.code !== code);
    delete db.prerequisites[code];
    Object.keys(db.prerequisites).forEach(k => { db.prerequisites[k] = db.prerequisites[k].filter(p => p !== code); });
    draft = null;
    done("COURSE_DELETE", code);
  }
});

document.addEventListener("submit", e => {
  if (e.target.id === "loginForm") {
    e.preventDefault();
    const f = new FormData(e.target);
    login(f.get("username").trim().toLowerCase(), f.get("password"));
  }
  if (e.target.id === "annForm" && user?.role === "ADVISOR") {
    e.preventDefault();
    const f = new FormData(e.target);
    db.announcements.unshift({ title: f.get("title"), body: f.get("body"), date: new Date().toISOString().slice(0, 10) });
    done("ANNOUNCEMENT", f.get("title"));
  }
});

function applyFilter() {
  const q = ($("#search")?.value || "").toLowerCase(), status = $("#filter")?.value || "";
  document.querySelectorAll("[data-text]").forEach(el => { el.hidden = !el.dataset.text.includes(q) || (status && el.dataset.status !== status); });
}
document.addEventListener("input", e => { if (e.target.id === "search") applyFilter(); });
document.addEventListener("change", e => {
  const el = e.target;
  if (el.id === "filter") applyFilter();
  if (el.id === "courseSelect") { selectedCourse = el.value; draft = null; render(); }
  if (el.id === "reviewSelect") { reviewUser = el.value; render(); }
  if (el.dataset.plan) {
    const s = student(user.username);
    const ok = eligibleCourses(s).map(c => c.code);
    let plan = (db.plans[s.username] || []).filter(code => ok.includes(code) && code !== el.dataset.plan);
    if (el.checked) {
      if (sumHours([...plan, el.dataset.plan].map(course)) > maxLoad(s)) { toast(`Maximum load is ${maxLoad(s)} hours.`, "bad"); el.checked = false; return; }
      plan.push(el.dataset.plan);
    }
    db.plans[s.username] = plan;
    save(); render();
  }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
window.addEventListener("hashchange", () => { draft = null; closeModal(); render(); window.scrollTo(0, 0); });
render();
