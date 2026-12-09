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
const TITLES = {   // used in the optional notification to NOTIFY_EMAIL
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
        const mail = confirmationEmail(p.role, name);
        MailApp.sendEmail({ to: email, name: "CMMUN I Secretariat", subject: mail.subject, body: mail.body });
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

/* ---------- Confirmation emails (edit the wording here) ---------- */
const ORG_EMAIL = "thechangemakersorganization@gmail.com";
const SITE = "https://the-change-makers.org";
const VENUE_EN = "Building 1, College of Management, National Taiwan University";
const CHAIR_DEADLINE_EN = "December 13, 2026, at 11:59 p.m. (Taiwan time)";
const CHAIR_DEADLINE_ZH = "2026 年 12 月 13 日晚上 11:59（台灣時間）";

function confirmationEmail(role, name) {
  const footerEn =
    "Conference details\n" +
    "CMMUN I takes place on March 6–7, 2027, at " + VENUE_EN + ".\n\n" +
    "If you have any questions, please contact us at " + ORG_EMAIL + ". " +
    "For updates, follow us on Instagram at @cmmun.tw or visit " + SITE + ".\n\n" +
    "This is an automated confirmation. Please keep it for your records.\n\n" +
    "Sincerely,\nThe Secretariat\nThe Change Makers | CMMUN I";

  if (role === "chair-zh") {
    return {
      subject: "CMMUN I 中文委員會主席申請確認",
      body:
        name + " 您好：\n\n" +
        "感謝您申請擔任 CMMUN I 中文委員會主席。我們誠摯感謝您投入時間與心力完成申請，並已順利收到您的資料。\n\n" +
        "後續流程\n" +
        "一、申請將於 " + CHAIR_DEADLINE_ZH + "截止，秘書處將於截止後審閱所有申請。\n" +
        "二、若您通過第一階段審查，我們將寄信至此信箱通知您，並附上面試的日期、時間與進行方式。\n\n" +
        "會議資訊\n" +
        "CMMUN I 將於 2027 年 3 月 6 日至 7 日，在國立臺灣大學管理學院一館舉行。\n\n" +
        "如有任何問題，歡迎來信 " + ORG_EMAIL + "。最新消息請追蹤 Instagram @cmmun.tw，或參閱官網 " + SITE + "。\n\n" +
        "此為系統自動寄送的確認信，請妥善保存。\n\n" +
        "The Change Makers 秘書處 敬上",
    };
  }
  if (role === "chair") {
    return {
      subject: "CMMUN I: Application Received (English Committee Chair)",
      body:
        "Dear " + name + ",\n\n" +
        "Thank you for applying to serve as an English Committee Chair at CMMUN I. We sincerely appreciate " +
        "the time and thought you put into your application, and we confirm that we have received it.\n\n" +
        "What happens next\n" +
        "1. Applications close on " + CHAIR_DEADLINE_EN + ". Our Secretariat will review every application after the deadline.\n" +
        "2. If you pass the first round of selection, we will notify you by email at this address. " +
        "That email will include the details of your interview, including the date, time and format.\n\n" + footerEn,
    };
  }
  const roleName = role === "delegate" ? "a delegate" : "a member of our staff";
  return {
    subject: "CMMUN I: Application Received (" + (role === "delegate" ? "Delegate" : "Staff") + ")",
    body:
      "Dear " + name + ",\n\n" +
      "Thank you for applying to join CMMUN I as " + roleName + ". We sincerely appreciate your interest in the " +
      "conference and the time you took to complete your application, and we confirm that we have received it.\n\n" +
      "What happens next\n" +
      "1. Our Secretariat will review your application.\n" +
      "2. We will notify you by email at this address of the result of your application and the next steps.\n\n" + footerEn,
  };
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
