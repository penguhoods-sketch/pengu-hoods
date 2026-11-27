/**
 * Spot GTD — registration backend (Google Apps Script)
 * Paste this whole file into your Google Sheet's Apps Script editor,
 * then Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 * Registrations land in a sheet tab named "Registrations".
 *
 * Rules: no NFT holding required. Registrants must complete 3 tasks
 * (follow, like the pinned post, comment). One entry per wallet and
 * one entry per X username — duplicates are rejected.
 */

// ===== CONFIG — keep in sync with index.html =====
var QUOTA = 100;
// ==================================================

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Registrations");
  var headers = ["No", "Wallet", "X Username", "Time (WIB)"];
  if (!sh) {
    sh = ss.insertSheet("Registrations");
    sh.appendRow(headers);
    return sh;
  }
  // Normalize an older header layout (e.g. one with an "NFT Balance" column)
  // while the sheet still holds no registrations.
  if (sh.getLastRow() <= 1) {
    sh.getRange(1, 1, 1, 5).setValues([["No", "Wallet", "X Username", "Time (WIB)", ""]]);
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
  return json_({ ok: true, count: count, quota: QUOTA });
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
      if (String(rows[i][1]).toLowerCase() === wallet.toLowerCase())
        return json_({ ok: false, error: "already_registered", number: rows[i][0] });
      if (norm(rows[i][2]) === norm(username))
        return json_({ ok: false, error: "username_taken", number: rows[i][0] });
    }
    if (count >= QUOTA) return json_({ ok: false, error: "quota_full" });

    var num = count + 1;
    var time = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    sh.appendRow([num, wallet, username, time]);
    return json_({ ok: true, number: num });
  } catch (err) {
    return json_({ ok: false, error: "server_error" });
  } finally {
    lock.releaseLock();
  }
}
