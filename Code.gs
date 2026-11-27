/**
 * Spot GTD — registration backend (Google Apps Script)
 * Paste this whole file into your Google Sheet's Apps Script editor,
 * then Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 * Registrations land in a sheet tab named "Registrations".
 *
 * Rules: no NFT holding required. Registrants must complete 3 tasks
 * (follow, like the pinned post, comment). One entry per wallet and
 * one entry per X username — duplicates are rejected.
 * Lists: the first 500 registrants get GTD; the next 500 flow into
 * the FCFS list. Registration closes at 1,000.
 */

// ===== CONFIG — keep in sync with index.html =====
var QUOTA_GTD = 500;
var QUOTA_FCFS = 500;
var SPREADSHEET_ID = "1Oubkjs9C-vRlBBHb9ajAAmoe9a6VbF5W-gRqj8aeT_E"; // "Spot GTD — Registrations"
// ==================================================

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) ss = SpreadsheetApp.openById(SPREADSHEET_ID); // standalone project fallback
  var sh = ss.getSheetByName("Registrations");
  var headers = ["No", "List", "Wallet", "X Username", "Time (WIB)"];
  if (!sh) {
    sh = ss.insertSheet("Registrations");
    sh.appendRow(headers);
    return sh;
  }
  // Normalize an older header layout while the sheet holds no registrations.
  if (sh.getLastRow() <= 1) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var sh = sheet_();
  var count = Math.max(0, sh.getLastRow() - 1);
  return json_({ ok: true, count: count,
    gtd: Math.min(count, QUOTA_GTD),
    fcfs: Math.max(0, Math.min(count, QUOTA_GTD + QUOTA_FCFS) - QUOTA_GTD),
    quotaGtd: QUOTA_GTD, quotaFcfs: QUOTA_FCFS });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var body = JSON.parse(e.postData.contents);
    var wallet = String(body.wallet || "").trim();
    var username = String(body.username || "").trim();
    var tasks = body.tasks || {};
    if (!/^0x[0-9a-fA-F]{40}$/.test(wallet)) return json_({ ok: false, error: "invalid_address" });
    if (!username) return json_({ ok: false, error: "no_username" });
    if (!(tasks.follow && tasks.like && tasks.comment))
      return json_({ ok: false, error: "tasks_incomplete" });

    var sh = sheet_();
    var rows = sh.getDataRange().getValues();
    var count = rows.length - 1;
    var norm = function (s) { return String(s || "").trim().toLowerCase().replace(/^@+/, ""); };
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][2]).toLowerCase() === wallet.toLowerCase())
        return json_({ ok: false, error: "already_registered", number: rows[i][0], list: rows[i][1] });
      if (norm(rows[i][3]) === norm(username))
        return json_({ ok: false, error: "username_taken", number: rows[i][0], list: rows[i][1] });
    }
    if (count >= QUOTA_GTD + QUOTA_FCFS) return json_({ ok: false, error: "quota_full" });

    var list = count < QUOTA_GTD ? "GTD" : "FCFS";
    var num = count < QUOTA_GTD ? count + 1 : count - QUOTA_GTD + 1;
    var time = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    sh.appendRow([num, list, wallet, username, time]);
    return json_({ ok: true, number: num, list: list });
  } catch (err) {
    return json_({ ok: false, error: "server_error" });
  } finally {
    lock.releaseLock();
  }
}
