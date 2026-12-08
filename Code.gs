/**
 * CMMUN applications → this Google Sheet.
 * Receives every form on the Register page of the-change-makers.org and adds each application
 * as a new row in its own tab. Missing tabs and columns are created automatically from the form.
 *
 * Tabs:  Chairs (English committees) · 中文主席 · Delegates · Staff
 */

const TABS = {
  chair: "Chairs",               // English committee chairs (keeps the applications already in this tab)
  "chair-zh": "中文主席",
  delegate: "Delegates",
  staff: "Staff",
};
const TITLES = {
  chair: "English committee chair",
  "chair-zh": "中文委員會主席",
  delegate: "delegate",
  staff: "staff member",
};
const STATUS_OPTIONS = ["New", "Shortlisted", "Interview", "Accepted", "Waitlisted", "Rejected"];

// Send applicants a short "we received your application" email from your Gmail.
const SEND_CONFIRMATION = true;
// Get an email yourself for every new application (leave "" to turn off).
const NOTIFY_EMAIL = "";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return reply({ ok: true });                       // spam trap filled in by bots
    const tabName = TABS[p.role];
    if (!tabName) return reply({ ok: false, error: "Unknown position." });

    const zh = p.role === "chair-zh";
    const name = String(p["Full name"] || p["姓名"] || "").trim();
    const email = String(p["Email"] || p["電子郵件"] || "").trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply({ ok: false, error: "Name and a valid email are required." });
    }

    const fields = String(p._fields || "").split("|").filter(String);
    const sheet = ensureSheet(tabName, fields);
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

    // Flag people who already applied for this position with the same email
    let duplicate = false;
    let emailCol = headers.indexOf("Email");
    if (emailCol < 0) emailCol = headers.indexOf("電子郵件");
    if (emailCol > -1 && sheet.getLastRow() > 1) {
      const existing = sheet.getRange(2, emailCol + 1, sheet.getLastRow() - 1, 1).getValues()
        .map((r) => String(r[0]).trim().toLowerCase());
      duplicate = existing.indexOf(email.toLowerCase()) > -1;
    }

    const row = headers.map((h) => {
      if (h === "Submitted") return new Date();
      if (h === "Status") return "New";
      if (h === "Duplicate?") return duplicate ? "Yes" : "";
      if (h === "Reviewer notes") return "";
      return clean(p[h]);
    });
    sheet.appendRow(row);
    const last = sheet.getLastRow();
    const statusCol = headers.indexOf("Status") + 1;
    if (statusCol > 0) {
      sheet.getRange(last, statusCol).setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList(STATUS_OPTIONS, true).build());
    }

    if (SEND_CONFIRMATION && !duplicate) {
      try {
        if (zh) {
          MailApp.sendEmail({
            to: email,
            name: "CMMUN",
            subject: "我們已收到你的 CMMUN 中文委員會主席申請",
            body: name + " 你好：\n\n謝謝你申請擔任 CMMUN 中文委員會主席。我們已收到你的申請，" +
                  "截止後會寄信到這個信箱與你聯繫。\n\nThe Change Makers\nhttps://the-change-makers.org",
          });
        } else {
          const first = name.split(/\s+/)[0];
          MailApp.sendEmail({
            to: email,
            name: "CMMUN",
            subject: "We received your CMMUN application",
            body: "Hi " + first + ",\n\nThanks for applying to be a " + TITLES[p.role] + " at CMMUN I. " +
                  "We've received your application and will contact you at this address after the deadline.\n\n" +
                  "The Change Makers\nhttps://the-change-makers.org",
          });
        }
      } catch (err) { /* daily email limit reached: the row is still saved */ }
    }
    if (NOTIFY_EMAIL) {
      try {
        MailApp.sendEmail(NOTIFY_EMAIL, "New " + TITLES[p.role] + " application: " + name,
          "Open the sheet: " + SpreadsheetApp.getActive().getUrl());
      } catch (err) {}
    }
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: "Server error. Please try again." });
  } finally {
    lock.releaseLock();
  }
}

// Finds the tab, creating it (or any missing question columns) from the form's own field list.
function ensureSheet(tabName, fields) {
  const ss = SpreadsheetApp.getActive();
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    const headers = ["Submitted"].concat(fields, ["Duplicate?", "Status", "Reviewer notes"]);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);
    return sheet;
  }
  if (sheet.getLastColumn() === 0) {
    const headers = ["Submitted"].concat(fields, ["Duplicate?", "Status", "Reviewer notes"]);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);
    return sheet;
  }
  const have = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const missing = fields.filter((f) => have.indexOf(f) < 0);
  if (missing.length) {
    sheet.getRange(1, have.length + 1, 1, missing.length).setValues([missing]).setFontWeight("bold");
  }
  return sheet;
}

// Visiting the web app URL in a browser shows this, so you can check it's live.
function doGet() {
  return ContentService.createTextOutput("CMMUN applications endpoint is running.");
}

// Keep values as plain text (phone numbers keep their leading 0, and nothing is treated as a formula).
function clean(v) {
  v = v == null ? "" : String(v).trim().slice(0, 5000);
  return /^[=+\-@0]/.test(v) ? "'" + v : v;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
