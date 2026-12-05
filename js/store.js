// Data storage and academic rules (no HTML here)
const KEY = "aas-db-v2";
const POINTS = { "A+": 4, "A": 4, "A-": 3.7, "B+": 3.3, "B": 3, "C+": 2.7, "C": 2.4, "D+": 2.2, "D": 2, "F": 0 };
// DEMO ONLY: a real system checks hashed passwords on a server
const ADVISOR = { username: "advisor", name: "Dr. Mona", role: "ADVISOR" };
const PASSWORD = "1234";

function loadDB() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.courses) return saved;
  } catch (e) { /* storage unavailable */ }
  return buildSeed();
}
let db = loadDB();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };

const course = code => db.courses.find(c => c.code === code);
const student = username => db.students.find(s => s.username === username);
const preOf = code => db.prerequisites[code] || [];
const sumHours = list => list.reduce((t, c) => t + c.hours, 0);
const termIndex = c => (c.level - 1) * 2 + c.semester;

function statusOf(s, code) {
  const g = s.records[code];
  if (!g) return "REMAINING";
  if (g === "IP") return "IN_PROGRESS";
  return g === "F" ? "FAILED" : "PASSED";
}
const byStatus = (s, status) => db.courses.filter(c => statusOf(s, c.code) === status);
const missingPre = (s, code) => preOf(code).filter(p => statusOf(s, p) !== "PASSED");

function gpaOf(s, list) {
  const graded = list.filter(c => s.records[c.code] in POINTS);
  const hours = sumHours(graded);
  return hours ? graded.reduce((t, c) => t + POINTS[s.records[c.code]] * c.hours, 0) / hours : null;
}

function stats(s) {
  const total = sumHours(db.courses);
  const earned = sumHours(byStatus(s, "PASSED"));
  return {
    total, earned, remaining: total - earned,
    current: sumHours(byStatus(s, "IN_PROGRESS")),
    percent: total ? Math.round(earned / total * 100) : 0,
    gpa: gpaOf(s, db.courses),
    failed: byStatus(s, "FAILED")
  };
}

function nextTerm(s) {
  if (s.semester === 1) return { level: s.level, semester: 2 };
  return s.level < 4 ? { level: s.level + 1, semester: 1 } : null;
}

// Next term courses + earlier courses (failed or missed) offered in the same semester
function nextCourses(s) {
  const t = nextTerm(s);
  if (!t) return [];
  return db.courses.filter(c => c.semester === t.semester && c.level <= t.level &&
    !["PASSED", "IN_PROGRESS"].includes(statusOf(s, c.code)));
}
const eligibleCourses = s => nextCourses(s).filter(c => !missingPre(s, c.code).length);

// Demo college rule: low GPA means a smaller load
const maxLoad = s => { const g = stats(s).gpa; return g !== null && g < 2.5 ? 12 : 18; };

const dependsOn = (code, target, seen = new Set()) => preOf(code).some(p =>
  p === target || (!seen.has(p) && seen.add(p) && dependsOn(p, target, seen)));

function validatePrerequisites(code, list) {
  if (list.includes(code)) return "A course cannot be its own prerequisite.";
  if (new Set(list).size !== list.length) return "A prerequisite is repeated.";
  const loop = list.find(p => dependsOn(p, code));
  return loop ? `Not allowed: ${loop} already depends on ${code} (loop).` : "";
}

function logEvent(type, user, detail) {
  db.log.unshift({ time: new Date().toLocaleString("en-GB"), type, user, detail });
  db.log = db.log.slice(0, 200);
  save();
}
