const fs = require("fs");
const fs2 = require("path");
const designs = [
  "design/mobile/10._home_dashboard/code.html",
  "design/mobile/11._credit_health/code.html",
  "design/mobile/13._reminders/code.html",
  "design/mobile/14._account_details/code.html",
  "design/mobile/15._settings/code.html",
  "design/mobile/16._security/code.html",
  "design/mobile/17._recommendation_details/code.html",
  "design/mobile/20._report_issue_tracker/code.html"
];
for (const d of designs) {
  if (fs.existsSync(d)) {
    const content = fs.readFileSync(d, "utf8");
    console.log("=== " + d + " ===");
    const matches = content.match(/[^}]*backdrop-filter[^}]*|[^}]*blur[^}]*|[^}]*glass[^}]*|[^}]*gradient[^}]*/gi);
    if (matches) {
      matches.forEach(m => console.log(m.trim().substring(0, 200)));
    }
    console.log("---");
  } else {
    console.log("NOT FOUND: " + d);
  }
}