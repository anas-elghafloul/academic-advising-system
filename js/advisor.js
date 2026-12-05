// Advisor / Admin pages (UC-04, FR-13 to FR-17)
let selectedCourse = "IT302", draft = null, reviewUser = null;
const opt = (value, text, selected) => `<option value="${esc(value)}" ${String(value) === String(selected) ? "selected" : ""}>${esc(text)}</option>`;
const field = (label, name, value = "", extra = "") => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra} required></label>`;
const choose = (label, name, values, value) => `<label>${label}<select name="${name}">${values.map(v => opt(v, v, value)).join("")}</select></label>`;

const advisorPages = {
  overview: { icon: "📊", title: "Overview", render() {
    const list = db.students.map(s => ({ s, st: stats(s) }));
    const graded = list.filter(x => x.st.gpa !== null);
    const risk = list.filter(x => x.st.failed.length || (x.st.gpa !== null && x.st.gpa < 2.5));
    return `<div class="stats">
        ${stat("Students", db.students.length)}${stat("Courses", db.courses.length, `${sumHours(db.courses)} credit hours`)}
        ${stat("Average GPA", graded.length ? (graded.reduce((t, x) => t + x.st.gpa, 0) / graded.length).toFixed(2) : "-")}
        ${stat("Need attention", risk.length, "failed course or GPA below 2.5")}</div>
      <div class="grid">
        ${card("Students per level", bars([1, 2, 3, 4].map(l => { const n = db.students.filter(s => s.level === l).length; return { label: "Level " + l, text: n, percent: db.students.length ? n / db.students.length * 100 : 0 }; })))}
        ${card("🚩 Students who need attention", table(["Student", "GPA", "Failed"], risk.map(x => `<tr><td><button class="link" data-review="${esc(x.s.username)}">${esc(x.s.name)}</button></td><td>${x.st.gpa === null ? "-" : x.st.gpa.toFixed(2)}</td><td>${x.st.failed.length}</td></tr>`), "Everyone is doing well."))}
        ${card("📢 Post an announcement", `<form id="annForm" class="stack"><input name="title" placeholder="Title" maxlength="80" required><textarea name="body" placeholder="Message" maxlength="300" required></textarea><button>Publish</button></form>`, "wide")}
      </div>`;
  } },

  students: { icon: "🧑‍🎓", title: "Students", render() {
    return `<div class="toolbar"><input id="search" placeholder="Search name or ID" aria-label="Search students"><button data-action="add-student">➕ Add student</button><button class="ghost" data-action="export-students">⬇️ Export CSV</button></div>` +
      card("", table(["ID", "Name", "Level", "GPA", "Progress", "Actions"], db.students.map(s => {
        const st = stats(s);
        return `<tr data-text="${esc((s.id + " " + s.name).toLowerCase())}"><td>${esc(s.id)}</td><td>${esc(s.name)}</td><td>${s.level} (S${s.semester})</td><td>${st.gpa === null ? "-" : st.gpa.toFixed(2)}</td>
          <td><div class="bar small"><i style="width:${st.percent}%"></i></div>${st.percent}%</td>
          <td class="nowrap"><button class="link" data-review="${esc(s.username)}">View</button><button class="link" data-edit-student="${esc(s.username)}">Edit</button><button class="link danger" data-del-student="${esc(s.username)}">Delete</button></td></tr>`;
      })));
  } },

  review: { icon: "🔍", title: "Review Progress", render() {
    const s = student(reviewUser) || db.students[0];
    if (!s) return card("", "<p>No students yet.</p>");
    reviewUser = s.username;
    return `<div class="toolbar"><label>Student <select id="reviewSelect">${db.students.map(x => opt(x.username, x.name, s.username)).join("")}</select></label>
      <button data-action="record">📝 Record a result</button></div>` + studentPages.profile.render(s) +
      card("Eligible next semester", table(["Code", "Course", "Hours"], eligibleCourses(s).map(c => `<tr><td>${esc(c.code)}</td><td>${esc(c.name)}</td><td>${c.hours}</td></tr>`), "No eligible courses."));
  } },

  courses: { icon: "📚", title: "Courses", render() {
    const list = [...db.courses].sort((a, b) => termIndex(a) - termIndex(b));
    return `<div class="toolbar"><input id="search" placeholder="Search course or code" aria-label="Search courses"><button data-action="add-course">➕ Add course</button></div>` +
      card("", table(["Code", "Name", "Hours", "Level", "Semester", "Actions"], list.map(c => `<tr data-text="${esc((c.code + " " + c.name).toLowerCase())}">
        <td>${courseBtn(c.code)}</td><td>${esc(c.name)}</td><td>${c.hours}</td><td>${c.level}</td><td>${c.semester}</td>
        <td class="nowrap"><button class="link" data-edit-course="${esc(c.code)}">Edit</button><button class="link danger" data-del-course="${esc(c.code)}">Delete</button></td></tr>`)));
  } },

  prerequisites: { icon: "🔗", title: "Prerequisites", render() {
    if (!course(selectedCourse)) selectedCourse = db.courses[0]?.code;
    if (!selectedCourse) return card("", "<p>No courses yet.</p>");
    if (!draft) draft = [...preOf(selectedCourse)];
    const changed = draft.join() !== preOf(selectedCourse).join();
    return card("Manage course prerequisites", `
      <div class="toolbar"><label>Course <select id="courseSelect">${db.courses.map(c => opt(c.code, `${c.code} · ${c.name}`, selectedCourse)).join("")}</select></label>
      <label>Add prerequisite <select id="preSelect">${db.courses.map(c => opt(c.code, `${c.code} · ${c.name}`)).join("")}</select></label>
      <button data-action="add-pre">Add</button></div>
      <div class="chips">${draft.map(p => `<span class="chip">${esc(p)} · ${esc(course(p).name)} <button data-remove-pre="${esc(p)}" aria-label="Remove">✕</button></span>`).join("") || "<span class='muted'>No prerequisites</span>"}</div>
      <p id="preError" class="error"></p>
      <button data-action="save-pre" ${changed ? "" : "disabled"}>Save changes</button> <button class="ghost" data-action="cancel-pre" ${changed ? "" : "disabled"}>Cancel</button>`) +
      card("All rules", table(["Course", "Requires"], db.courses.filter(c => preOf(c.code).length).map(c => `<tr><td>${esc(c.code)} · ${esc(c.name)}</td><td>${preOf(c.code).map(courseBtn).join(" ")}</td></tr>`)));
  } },

  security: { icon: "🛡️", title: "Security Log", render() {
    const failed = db.log.filter(e => e.type === "LOGIN_FAILED").length;
    return `<div class="stats">${stat("Events", db.log.length)}${stat("Failed logins", failed)}${stat("Lockouts", db.log.filter(e => e.type === "LOCKOUT").length)}</div>
      <p class="notice">Demo log stored in this browser only. A real system writes logs on the server, where users cannot edit them.</p>
      <div class="toolbar"><input id="search" placeholder="Search user or event" aria-label="Search log"><button class="ghost" data-action="export-log">⬇️ Export CSV</button></div>` +
      card("", table(["Time", "Event", "User", "Detail"], db.log.map(e => `<tr data-text="${esc((e.type + " " + e.user).toLowerCase())}"><td>${esc(e.time)}</td><td>${badge(/FAILED|LOCKOUT|DELETE/.test(e.type) ? "FAILED" : "PASSED", e.type)}</td><td>${esc(e.user)}</td><td>${esc(e.detail)}</td></tr>`)));
  } }
};

// ---------- Forms ----------
function studentForm(s) {
  openModal(s ? "Edit student" : "Add student",
    field("Full name", "name", s?.name, 'maxlength="60"') +
    (s ? "" : field("Username (password is 1234)", "username", "", 'pattern="[a-z0-9]{3,20}" title="3-20 lowercase letters or numbers"')) +
    field("Student ID", "id", s?.id, 'pattern="[0-9]{4,12}"') +
    choose("Level", "level", [1, 2, 3, 4], s?.level) + choose("Semester", "semester", [1, 2], s?.semester),
    f => {
      const data = { name: f.get("name").trim(), id: f.get("id"), level: Number(f.get("level")), semester: Number(f.get("semester")) };
      if (!data.name) return "Name is required.";
      if (db.students.some(x => x !== s && x.id === data.id)) return "This student ID already exists.";
      if (s) Object.assign(s, data);
      else {
        const username = f.get("username");
        if (username === ADVISOR.username || student(username)) return "This username is taken.";
        db.students.push({ username, year: "2026/2027", records: {}, ...data });
      }
      done(s ? "STUDENT_EDIT" : "STUDENT_ADD", data.name);
    });
}

function courseForm(c) {
  openModal(c ? `Edit ${esc(c.code)}` : "Add course",
    (c ? "" : field("Code", "code", "", 'pattern="[A-Za-z]{2}[0-9]{3}" title="Example: CS405"')) +
    field("Name", "name", c?.name, 'maxlength="60"') + field("Credit hours", "hours", c?.hours ?? 3, 'type="number" min="1" max="6"') +
    choose("Level", "level", [1, 2, 3, 4], c?.level) + choose("Semester", "semester", [1, 2], c?.semester),
    f => {
      const data = { name: f.get("name").trim(), hours: Number(f.get("hours")), level: Number(f.get("level")), semester: Number(f.get("semester")) };
      if (!data.name) return "Name is required.";
      const code = c ? c.code : f.get("code").toUpperCase();
      if (c) Object.assign(c, data);
      else {
        if (course(code)) return "This code already exists.";
        db.courses.push({ code, ...data });
      }
      done(c ? "COURSE_EDIT" : "COURSE_ADD", code);
    });
}

function recordForm(s) {
  openModal(`Record result · ${esc(s.name)}`,
    `<label>Course<select name="code">${db.courses.map(c => opt(c.code, `${c.code} · ${c.name}`)).join("")}</select></label>` +
    `<label>Result<select name="grade">${opt("IP", "In progress")}${Object.keys(POINTS).map(g => opt(g, g)).join("")}${opt("", "Remove record")}</select></label>`,
    f => {
      const code = f.get("code"), grade = f.get("grade");
      if (grade && missingPre(s, code).length) return "Prerequisites not passed: " + missingPre(s, code).join(", ");
      if (grade) s.records[code] = grade; else delete s.records[code];
      done("RESULT_EDIT", `${s.username} ${code} ${grade || "removed"}`);
    });
}

function done(type, detail) {
  logEvent(type, ADVISOR.username, detail);
  toast("Saved successfully.");
  render();
}
