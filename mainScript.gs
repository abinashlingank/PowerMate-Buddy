var room_no = "<Room No>"; // Room number
var passkey = "<Passkey>"; // Passkey
var token = "<Telegram Bot Token>"; // Telegram bot token
var chat_id = "<Chat ID>"; // Telegram chat ID

function fetchApiData() {
  var url = "https://<domain>/<api_endpoint>/" + room_no;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  try {
    // --- Fetch API ---
    var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var data = response.getContentText();
    
    // --- Parse JSON ---
    var json;
    try {
      json = JSON.parse(data);
    } catch (e) {
      json = { error: "Invalid JSON", raw: data };
    }
    
    // --- Sheet setup ---
    var sheetName = new Date().toLocaleDateString("en-GB").replace(/\//g, "-") + " EB Bill";
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      var header = ["Timestamp", "Json Response", "Total Units", "Date",
        "Time", "Unit Consumed", "Balance", "Calculated Amount", "Actual Amount"];
      sheet.appendRow(header);
    } else if (sheet.getLastRow() === 0) {
      // If somehow empty, re-add header
      var header = ["Timestamp", "Json Response", "Total Units", "Date",
         "Time", "Unit Consumed", "Balance", "Calculated Amount", "Actual Amount"];
      sheet.appendRow(header);
    }
    
    // --- Timestamp ---
    var timestamp = new Date();
    var currentDate = Utilities.formatDate(timestamp, Session.getScriptTimeZone(), "dd/MM/yyyy");
    var currentTime = Utilities.formatDate(timestamp, Session.getScriptTimeZone(), "HH:mm:ss");
    
    // --- Compute totalUnits & unitConsumed ---
    var totalUnits = (json.grid && json.grid.length > 0) ? Number(json.grid[json.grid.length - 1]) : 0;
    
    var lastRow = sheet.getLastRow();
    var prevTotal = 0;
    if (lastRow > 1) {
      prevTotal = Number(sheet.getRange(lastRow, 3).getValue()) || 0; // ensure numeric
    }
    var unitConsumed = totalUnits - prevTotal;
    var balance = fetchBijleeBuddyDashboard();
    if (balance) {
      balance = balance.replace('₹', '').trim();
    }
    var unitPrice = 12.5
    var calculatedAmount = unitConsumed * unitPrice;
    // actual amount = previous balance - current balance
    var actualAmount = 0;
    if (lastRow > 1) {
      var prevBalance = sheet.getRange(lastRow, 7).getValue()|| "0";
      actualAmount = Number(prevBalance) - Number(balance);
    }
    
    // Sending Telegram notification
    // for Low Balance Alert (less than 5)
    if (balance !== "N/A" && !isNaN(balance) && Number(balance) < 5 && Number(unitConsumed) > 0) {
      var message = `⚠️ Low Balance Alert\n\nYour current balance is ₹${balance}.\nPlease recharge soon to avoid service interruption.`;
      sendTelegramMessage(token, chat_id, message);
    }
    // for High Consumption Alert (more than 0.5 units)
    if (unitConsumed > 0.2) {
      var message = `⚠️ High Consumption Alert\n\nYour consumption has exceeded 0.2 units. Please check your usage.\n Consumed: ${unitConsumed} units.\nCalculated Amount: ₹${calculatedAmount.toFixed(2)}\nActual Amount Deducted: ₹${actualAmount.toFixed(2)}\nBalance: ₹${balance}`;
      sendTelegramMessage(token, chat_id, message);
    }
    // for actual vs calculated amount mismatch
    if (actualAmount.toFixed(2) !== calculatedAmount.toFixed(2)) {
      var message = `⚠️ Amount Mismatch Alert\n\nCalculated Amount: ₹${calculatedAmount.toFixed(2)}\nActual Amount Deducted: ₹${actualAmount.toFixed(2)}\nPlease verify your billing details.`;
      sendTelegramMessage(token, chat_id, message);
    }
    // Indication No power when balance is less than or equal to 0
    if (Number(balance) <= 0 && Number(unitConsumed) > 0) {
      var message = `❌ Power Disconnected\n\nYour balance is ₹${balance}. Please recharge immediately to restore power.`;
      sendTelegramMessage(token, chat_id, message);
    }
    // Indicate Recharged Successfully when balance increases
    if (lastRow > 1) {
      var prevBalance = sheet.getRange(lastRow, 7).getValue()|| "0";
      if (!isNaN(prevBalance) && Number(balance) > Number(prevBalance)) {
        var message = `✅ Recharge Successful\n\nYour balance has increased from ₹${prevBalance} to ₹${balance}.`;
        sendTelegramMessage(token, chat_id, message);
      }
    }
    
    // --- Append row ---
    sheet.appendRow([
      timestamp,
      JSON.stringify(json),
      totalUnits,
      currentDate,
      currentTime,
      unitConsumed,
      balance || "N/A",
      calculatedAmount.toFixed(2),
      actualAmount.toFixed(2)
    ]);
    
  } catch (err) {
    // --- Log error in sheet ---
    var fallbackSheet = ss.getSheetByName("ErrorLog") || ss.insertSheet("ErrorLog");
    fallbackSheet.appendRow([
      new Date(),
      "ERROR",
      err.toString()
    ]);
  }
}


function fetchBijleeBuddyDashboard() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Config");
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet("Config");
    sheet.getRange("A1").setValue("sessionCookie");
  }

  var sessionCookie = sheet.getRange("B1").getValue();
  var dashResponse = null;

  // ---------- Step 1: Try dashboard with existing cookie ----------
  if (sessionCookie) {
    dashResponse = tryDashboard(sessionCookie);
  }

  // ---------- Step 2: If cookie invalid or empty, login again ----------
  if (!dashResponse || dashResponse.getResponseCode() !== 200 || dashResponse.getContentText().includes("Login")) {
    Logger.log("Session expired or not available. Logging in again...");
    var loginLog = ss.getSheetByName("LoginLog") || ss.insertSheet("LoginLog");
    loginLog.appendRow([new Date(), "Session expired. Attempting re-login."]);

    sessionCookie = loginAndGetCookie();
    if (!sessionCookie) {
      Logger.log("Login failed. No cookie retrieved.");
      return "N/A";
    }

    // Save new cookie in sheet
    sheet.getRange("B1").setValue(sessionCookie);

    // Retry dashboard with new cookie
    dashResponse = tryDashboard(sessionCookie);
  } else {
    Logger.log("Using existing session cookie.");
  }

  // ---------- Step 3: Parse balance ----------
  if (dashResponse) {
    var dashText = dashResponse.getContentText();
    var searchH4 = '<h4 class="f-w-600">';
    var searchH6 = '<h6 class="text-muted m-b-0">Balance</h6>';

    var posH6 = dashText.indexOf(searchH6);
    if (posH6 !== -1) {
      // Find the nearest <h4> before this <h6>
      var h4sBeforeH6 = [];
      var pos = dashText.indexOf(searchH4);
      while (pos !== -1 && pos < posH6) {
        h4sBeforeH6.push(pos);
        pos = dashText.indexOf(searchH4, pos + 1);
      }

      if (h4sBeforeH6.length > 0) {
        var start = h4sBeforeH6[h4sBeforeH6.length - 1]; // last <h4> before <h6>
        var end = dashText.indexOf("</h4>", start);
        if (end !== -1) {
          var balance = dashText.substring(start + searchH4.length, end).trim();
          Logger.log("Balance: " + balance);
          return balance;
        }
      }
    }

    Logger.log("Balance not found in dashboard response.");
  }

  return "N/A";
}


// ---------- Helper: Try Dashboard with cookie ----------
function tryDashboard(sessionCookie) {
  var dashboardUrl = "https://bijleebuddy.com/GuestController/Dashboard";
  var dashOptions = {
    "method": "get",
    "headers": { "Cookie": sessionCookie },
    "muteHttpExceptions": true
  };
  try {
    return UrlFetchApp.fetch(dashboardUrl, dashOptions);
  } catch (e) {
    Logger.log("Dashboard fetch failed: " + e);
    return null;
  }
}


// ---------- Helper: Login & return session cookie ----------
function loginAndGetCookie() {
  var username = room_no;
  var passkey = room_no;
  var uid = "your_fb_uid"; // optional

  var captcha = generateCaptcha();
  var timestamp = getTimestamp();
  var authentication = getDeviceData();
  var notifykey = "latitute=0/longitude=0";
  var currenturl = "bijleebuddy.com";

  var querystring = incode(currenturl) + '/' + incode(username) + '/' + incode(passkey) + '/' + incode(captcha) + '/' + incode(timestamp);

  var loginUrl = "https://<domain>/<login_endpoint>";
  var loginPayload = {
    "username": username,
    "passkey": passkey,
    "key": uid,
    "projectkey": incode(captcha),
    "authentication": incode(authentication),
    "notifykey": incode(notifykey),
    "timestamp": timestamp
  };

  var loginOptions = {
    "method": "post",
    "headers": { "token": incode(querystring) },
    "payload": loginPayload,
    "muteHttpExceptions": true
  };

  try {
    var loginResponse = UrlFetchApp.fetch(loginUrl, loginOptions);
    var cookies = loginResponse.getAllHeaders()["Set-Cookie"];
    if (!cookies) return null;
    return cookies.match(/PHPSESSID=[^;]+/)[0];
  } catch (e) {
    Logger.log("Login failed: " + e);
    return null;
  }
}

// ---------------- Helper Functions ---------------- //

function generateCaptcha() {
  var d = new Date();
  var day = ('0' + d.getDate()).slice(-2);
  var month = ('0' + (d.getMonth()+1)).slice(-2);
  var year = d.getFullYear();

  var chr1 = Math.ceil(Math.random() * 10);
  var chr2 = Math.ceil(Math.random() * 10);
  var chr3 = Math.ceil(Math.random() * 10);
  var str = Math.random().toString(36).substring(2, 6);

  var captcha = Utilities.base64Encode(
                  Utilities.base64Encode(
                    str + '-' + day + '-' + chr1 + '-' + month + '-ra-' + chr2 + chr3 + '-' + year
                  )
                );
  return captcha;
}

function getTimestamp() {
  var d = new Date();
  var year = d.getFullYear();
  var month = ('0' + (d.getMonth()+1)).slice(-2);
  var date = ('0' + d.getDate()).slice(-2);
  var hour = ('0' + d.getHours()).slice(-2);
  var minute = ('0' + d.getMinutes()).slice(-2);
  return year + '' + month + '' + date + '' + hour + '' + minute;
}

function getDeviceData() {
  return "os.name=Linux/os.version=0/browser.name=Chrome/browser.version=0/navigator.userAgent=AppsScript";
}

function incode(parameter) {
  var time = getTimestamp();
  var newparam = Utilities.base64Encode(
                   Utilities.base64Encode(
                     Utilities.base64Encode(parameter) + '/' + Utilities.base64Encode('encryption' + '/' + time)
                   )
                 );
  return newparam;
}

// ---------------- End of Helper Functions ---------------- //

// Telegram bot notification

function sendTelegramMessage(token, chat_id, message) {
  var url = "https://api.telegram.org/bot" + token + "/sendMessage";
  
  var payload = {
    "chat_id": chat_id,
    "text": escapeMarkdownV2(message),
    "parse_mode": "MarkdownV2"
  };
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };
  
  try {
    var response = UrlFetchApp.fetch(url, options);
    Logger.log("Telegram Response: " + response.getContentText());
  } catch (e) {
    Logger.log("Failed to send message: " + e);
  }
}

function escapeMarkdownV2(text) {
  return text.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
}

// Webhook endpoint for Telegram
function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  
  if (data.message) {
    var chatId = data.message.chat.id;
    var text = data.message.text;

    // Equivalent of Python /start handler
    if (text === "/start") {
      sendTelegramMessage(chatId, "⚡ Hello! I'm your PowerMate⚡\nI'll notify you when your balance is low.");
    }

    if (text === "/balance") {
      var balance = fetchBijleeBuddyDashboard();
      sendTelegramMessage(chatId, "Your current balance is: ₹" + escapeMarkdownV2(balance));
    }

    if (text === "/help") {
      var helpText = "Available commands:\n" +
                     "/start - Start interaction with the bot\n" +
                     "/balance - Get current balance\n" +
                     "/help - List available commands";
      sendTelegramMessage(chatId, escapeMarkdownV2(helpText));
    }
  }

  // Must return something to acknowledge Telegram
  return ContentService.createTextOutput(JSON.stringify({status: 'ok'})).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  return ContentService.createTextOutput("Hello from PowerMate Bot!")
                       .setMimeType(ContentService.MimeType.TEXT);
}
