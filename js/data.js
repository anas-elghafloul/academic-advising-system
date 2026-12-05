// Sample data (stands in for the database). Replace with your college study plan.
// Each line is one term: "CODE|Name|hours|prerequisite,prerequisite"
const TERMS = [
  ["CS101|Intro to Computer Science|3", "MA101|Mathematics 1|3", "PH101|Physics|3", "EN101|English 1|2", "HU101|Human Rights|2"],
  ["CS102|Programming 1|3|CS101", "MA102|Discrete Mathematics|3|MA101", "IS101|Database 1|3", "EL102|Digital Logic|3|PH101", "EN102|English 2|2|EN101"],
  ["CS201|Object Oriented Programming|3|CS102", "CS202|Computer Networks|3|CS101", "IS201|Systems Analysis|3|IS101", "MA201|Statistics|3|MA101", "CS205|Computer Organization|3|EL102"],
  ["IS202|Database 2|3|IS101", "CS203|Data Structures|3|CS201,MA102", "CS204|Operating Systems|3|CS205", "CS206|Web Programming|3|CS201", "HU201|Technical Writing|2|EN102"],
  ["CS301|Algorithms|3|CS203", "IT301|Information Security|3|CS202", "IS301|Software Engineering|3|IS201", "CS304|Linux Administration|3|CS204", "MA301|Operations Research|3|MA201"],
  ["CS302|Advanced Web Development|3|CS206,IS202", "CS303|Artificial Intelligence|3|CS301", "IT302|Network Security|3|IT301", "IT303|Cryptography|3|IT301,MA102", "IS302|Project Management|3|IS301"],
  ["CS401|Cloud Computing|3|CS202,CS204", "IT401|Digital Forensics|3|IT302,CS304", "IT402|Ethical Hacking|3|IT302", "CS403|Machine Learning|3|CS303,MA201", "PR401|Graduation Project 1|3|IS302"],
  ["IT403|Security Operations (SOC)|3|IT402", "IT404|Incident Response|3|IT401", "CS404|Distributed Systems|3|CS401", "IS401|IT Ethics and Law|2", "PR402|Graduation Project 2|4|PR401"]
];

function buildSeed() {
  const courses = [], prerequisites = {};
  TERMS.forEach((term, i) => term.forEach(line => {
    const [code, name, hours, pre] = line.split("|");
    courses.push({ code, name, hours: Number(hours), level: Math.floor(i / 2) + 1, semester: i % 2 + 1 });
    if (pre) prerequisites[code] = pre.split(",");
  }));

  // [username, full name, student code, finished terms, skill 0-4, failed courses]
  const people = [
    ["ahmed", "Ahmed Ali", "2025001", 2, 1, ["IS101"]],
    ["sara", "Sara Mohamed", "2024014", 4, 3, []],
    ["omar", "Omar Hassan", "2023007", 6, 2, []],
    ["nour", "Nour Ibrahim", "2024022", 4, 0, ["CS201", "MA201"]],
    ["youssef", "Youssef Adel", "2025019", 2, 4, []],
    ["mariam", "Mariam Tarek", "2023031", 6, 4, []],
    ["khaled", "Khaled Samir", "2026003", 0, 2, []]
  ];
  const scale = [["C", "D+", "C+", "D"], ["B", "C+", "C", "B"], ["B+", "B", "C+", "A-"], ["A-", "B+", "A", "B"], ["A", "A+", "A-", "A"]];

  const students = people.map(([username, name, id, done, skill, failed]) => {
    const records = {};
    let n = 0;
    courses.forEach(c => {
      const term = (c.level - 1) * 2 + c.semester - 1;
      const missing = (prerequisites[c.code] || []).some(p => !records[p] || records[p] === "F" || records[p] === "IP");
      if (missing) return;
      if (term < done) records[c.code] = failed.includes(c.code) ? "F" : scale[skill][n++ % 4];
      else if (term === done) records[c.code] = "IP";
    });
    return { username, name, id, level: Math.floor(done / 2) + 1, semester: done % 2 + 1, year: "2026/2027", records };
  });

  return {
    courses, prerequisites, students, plans: {}, log: [],
    announcements: [
      { title: "Registration opens soon", body: "Review your eligible courses before meeting your advisor.", date: "2026-12-01" },
      { title: "Office hours", body: "Dr. Mona is available Sunday and Tuesday, 10:00 to 12:00.", date: "2026-11-24" }
    ]
  };
}
