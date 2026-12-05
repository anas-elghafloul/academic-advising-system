// Student pages (UC-02, UC-03)
const studentPages = {
  dashboard: { icon: "📊", title: "Dashboard", render(s) {
    if (!Object.keys(s.records).length) return card("", `<p>No academic records yet. Please contact your advisor.</p>`);
    const st = stats(s);
    const terms = [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ i, g: gpaOf(s, db.courses.filter(c => termIndex(c) === i)) })).filter(t => t.g !== null);
    const suggested = eligibleCourses(s);
    return `
      <div class="hero"><div><h2>Welcome, ${esc(s.name.split(" ")[0])} 👋</h2>
        <p>ID ${esc(s.id)} · ${esc(s.year)} · Level ${s.level} · Semester ${s.semester}</p></div></div>
      <div class="stats">
        ${stat("Cumulative GPA", st.gpa === null ? "-" : st.gpa.toFixed(2), "out of 4.00")}
        ${stat("Earned hours", st.earned, `of ${st.total}`)}
        ${stat("Remaining hours", st.remaining, "to graduate")}
        ${stat("This semester", st.current, "registered hours")}
      </div>
      ${st.failed.length ? `<div class="notice bad">⚠️ You have ${st.failed.length} failed course(s). <button class="link" data-action="failed">View failed courses</button></div>` : ""}
      <div class="grid">
        ${card("Degree progress", ring(st.percent))}
        ${card("GPA by semester", terms.length ? bars(terms.map(t => ({ label: "S" + t.i, text: t.g.toFixed(1), percent: t.g * 25 }))) : "<p class='muted'>No results yet.</p>")}
        ${card("Current courses", table(["Code", "Course", "Hours"], byStatus(s, "IN_PROGRESS").map(c => `<tr><td>${courseBtn(c.code)}</td><td>${esc(c.name)}</td><td>${c.hours}</td></tr>`)))}
        ${card("Suggested for next semester", table(["Code", "Course", "Hours"], suggested.map(c => `<tr><td>${courseBtn(c.code)}</td><td>${esc(c.name)}</td><td>${c.hours}</td></tr>`), "No eligible courses.") + `<p><a href="#planner">Open the planner →</a></p>`)}
        ${card("📢 Announcements", db.announcements.map(a => `<article><b>${esc(a.title)}</b><p>${esc(a.body)}</p><small class="muted">${esc(a.date)}</small></article>`).join("") || "<p class='muted'>No announcements.</p>", "wide")}
      </div>`;
  } },

  plan: { icon: "🗺️", title: "Study Plan", render(s) {
    let html = `<div class="toolbar">
      <input id="search" placeholder="Search course or code" aria-label="Search courses">
      <select id="filter" aria-label="Filter by status"><option value="">All statuses</option>${Object.keys(LABEL).map(k => `<option value="${k}">${LABEL[k]}</option>`).join("")}</select>
      <button class="ghost" data-action="print">🖨️ Print / PDF</button></div>`;
    for (let level = 1; level <= 4; level++) {
      html += `<h2 class="level">Level ${level}</h2><div class="grid">`;
      for (let sem = 1; sem <= 2; sem++) {
        const list = db.courses.filter(c => c.level === level && c.semester === sem);
        html += card(`Semester ${sem} <small class="muted">${sumHours(list)} hours</small>`, list.map(c => {
          const status = statusOf(s, c.code);
          const grade = status === "PASSED" || status === "FAILED" ? s.records[c.code] : "";
          return `<button class="course ${status}" data-course="${esc(c.code)}" data-status="${status}" data-text="${esc((c.code + " " + c.name).toLowerCase())}">
            <span><b>${esc(c.code)}</b> ${esc(c.name)}<small>${c.hours} h · Needs: ${preOf(c.code).map(esc).join(", ") || "none"}</small></span>
            <span>${grade ? `<strong>${grade}</strong> ` : ""}${statusBadge(status)}</span></button>`;
        }).join("") || "<p class='muted'>No courses.</p>");
      }
      html += `</div>`;
    }
    return html;
  } },

  planner: { icon: "🧮", title: "Next Semester", render(s) {
    const t = nextTerm(s);
    if (!t) return card("", "<p>This is your final semester. Good luck! 🎓</p>");
    const all = nextCourses(s), ok = eligibleCourses(s), locked = all.filter(c => !ok.includes(c));
    const chosen = (db.plans[s.username] || []).filter(code => ok.some(c => c.code === code));
    const hours = sumHours(chosen.map(course)), max = maxLoad(s);
    return `<p class="notice">Level ${t.level} · Semester ${t.semester}. Current courses are not counted as passed until results are out. This is a plan only, not an official registration.</p>
      <div class="grid">
      ${card("✅ Eligible courses", ok.length ? ok.map(c => `<label class="pick"><input type="checkbox" data-plan="${esc(c.code)}" ${chosen.includes(c.code) ? "checked" : ""}>
          <span><b>${esc(c.code)}</b> ${esc(c.name)} <small class="muted">${c.hours} h</small></span>
          ${statusOf(s, c.code) === "FAILED" ? badge("FAILED", "Retake") : ""}</label>`).join("") + `<p>Total eligible hours: <b>${sumHours(ok)}</b></p>`
        : "<p>No eligible courses. Please contact your advisor.</p>")}
      ${card("🧾 My plan", `<p class="big">${hours} / ${max} hours</p><div class="bar"><i style="width:${Math.min(100, hours / max * 100)}%"></i></div>
          <ul>${chosen.map(code => `<li>${esc(code)} · ${esc(course(code).name)}</li>`).join("") || "<li class='muted'>Select courses to build your plan.</li>"}</ul>
          <button class="ghost" data-action="export-plan" ${chosen.length ? "" : "disabled"}>⬇️ Export CSV</button>`)}
      ${card("🔒 Not eligible yet", table(["Code", "Course", ""], locked.map(c => `<tr><td>${esc(c.code)}</td><td>${esc(c.name)}</td><td><button class="link" data-course="${esc(c.code)}">Why?</button></td></tr>`), "Nothing is locked. 🎉"), "wide")}
      </div>`;
  } },

  profile: { icon: "👤", title: "My Profile", render(s) {
    const st = stats(s);
    const done = db.courses.filter(c => ["PASSED", "FAILED"].includes(statusOf(s, c.code)));
    return card("Academic profile", `<dl>
        <dt>Name</dt><dd>${esc(s.name)}</dd><dt>Student ID</dt><dd>${esc(s.id)}</dd>
        <dt>Academic year</dt><dd>${esc(s.year)}</dd><dt>Level / Semester</dt><dd>${s.level} / ${s.semester}</dd>
        <dt>Advisor</dt><dd>${ADVISOR.name}</dd><dt>Cumulative GPA</dt><dd>${st.gpa === null ? "-" : st.gpa.toFixed(2)}</dd></dl>`) +
      card("Transcript", table(["Code", "Course", "Hours", "Grade", "Status"], done.map(c =>
        `<tr><td>${esc(c.code)}</td><td>${esc(c.name)}</td><td>${c.hours}</td><td>${s.records[c.code]}</td><td>${statusBadge(statusOf(s, c.code))}</td></tr>`), "No results yet.") +
        `<p><button class="ghost" data-action="print">🖨️ Print transcript</button></p>`);
  } }
};
