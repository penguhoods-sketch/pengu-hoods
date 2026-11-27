/**
 * Spot GTD — registration backend (Google Apps Script)
 * Paste this whole file into your Google Sheet's Apps Script editor,
 * then Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 * Registrations land in a sheet tab named "Registrations".
 */

// ===== CONFIG — keep these in sync with index.html =====
var CONTRACT = "0x9c62f1beE43D9Fe9811D40eB332E82ce753d0f33"; // NFT contract, Robinhood Chain
var RPC = "https://rpc.mainnet.chain.robinhood.com";
var MIN_BALANCE = 1;
var QUOTA = 100;
// ========================================================

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Registrations");
  if (!sh) {
    sh = ss.insertSheet("Registrations");
    sh.appendRow(["No", "Wallet", "X Username", "NFT Balance", "Time (WIB)"]);
  }
  return sh;
}

function balanceOf_(wallet) {
  var data = "0x70a08231" + wallet.replace(/^0x/i, "").toLowerCase();
  while (data.length < 74) data = data.slice(0, 10) + "0" + data.slice(10);
  var res = UrlFetchApp.fetch(RPC, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call",
      params: [{ to: CONTRACT, data: data }, "latest"] }),
    muteHttpExceptions: true
  });
  var j = JSON.parse(res.getContentText());
  if (!j.result) throw new Error("RPC error");
  return parseInt(j.result, 16);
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
    if (!/^0x[0-9a-fA-F]{40}$/.test(wallet)) return json_({ ok: false, error: "invalid_address" });
    if (!username) return json_({ ok: false, error: "no_username" });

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

    var bal;
    try { bal = balanceOf_(wallet); } catch (err) { return json_({ ok: false, error: "rpc_error" }); }
    if (bal < MIN_BALANCE) return json_({ ok: false, error: "not_eligible", balance: bal });

    var num = count + 1;
    var time = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
    sh.appendRow([num, wallet, username, bal, time]);
    return json_({ ok: true, number: num, balance: bal });
  } catch (err) {
    return json_({ ok: false, error: "server_error" });
  } finally {
    lock.releaseLock();
  }
}
