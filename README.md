# PowerMate - Buddy
*A smart way to monitor and analyze  prepaid electricity meter usage.*

---

## 📖 Overview
PowerMate-Buddy is a Google Apps Script project integrated with Google Sheets to track  prepaid EB (Electricity Board) meter usage in real-time.  

With this tool you can:
- Fetch live meter data from  provider's backend API.
- Log consumption details (units, balance, deductions) into Google Sheets.
- Analyze usage patterns like peak hours and appliance consumption.
- Receive **Telegram Bot alerts** for:
  - Low balance notifications.
  - High consumption warnings.
  - Mismatch between calculated and actual deductions.

This project is designed for **smart living** 🏠 and to show how **data can empower everyday decisions**.

---

## 🛠️ Requirements
- A **Google account** (Gmail).
- A **Google Sheet** where the data will be stored.
- Access to **Google Apps Script** (built into Google Sheets).
- (Optional) A **Telegram Bot Token** for notifications.  
  You can create one by messaging [@BotFather](https://t.me/BotFather) on Telegram.

---

## ⚙️ Setup Instructions

### 1. Clone or Copy the Repo
```bash
git clone https://github.com/abinashlingank/PowerMate-Buddy.git
````

Or simply download the repo as a ZIP and extract it.

---

### 2. Create a Google Sheet

1. Go to [Google Sheets](https://sheets.google.com).
2. Create a new blank spreadsheet and give it a name (e.g., `PowerMate Dashboard`).

---

### 3. Open Apps Script

1. In  Google Sheet, click:

   ```
   Extensions > Apps Script
   ```
2. Delete any placeholder code.
3. Copy-paste the contents of **`mainScript.gs`** from this repo.

---

### 4. Configure Script

Inside `mainScript.gs`, update the following placeholders:
```
<Room No>
<Passkey>
<Telegram Bot Token>
<Chat ID>
<domain>
<api_endpoint>
<login_endpoint>
```

If you don’t want Telegram alerts, you can skip setting the token and chat id.

---

### 5. Deploy Web App (Optional, for POST requests)

If you plan to integrate with webhooks (like Telegram updates):

1. In Apps Script editor:

   * Click **Deploy > New deployment**.
   * Select **Web app**.
   * Set:

     * **Execute as:** Me
     * **Who has access:** Anyone
   * Copy the **Deployment URL**.

2. This URL will be  webhook endpoint for testing with `curl` or Telegram.

---

### 6. Set Up Triggers

To make the script run automatically:

1. In Apps Script editor, go to:

   ```
   Triggers (clock icon on left sidebar)
   ```
2. Click **+ Add Trigger**.
3. Choose function: `fetchBijleeBuddyDashboard` (or  main fetch function).
4. Select event source: **Time-driven**.
5. Choose frequency (e.g., every 1 min, 5 mins, or hourly).

---

### 7. Authorize Script

The first time you run it:

* You’ll be asked to grant permissions (Google Sheets + URL fetch).
* Accept them to proceed.

---

## 📊 Example Output

In  Google Sheet, you’ll see entries like:

| Timestamp           | Json Response                 | Total Units | Date       | Time     | Unit Consumed | Balance | Calculated Amount | Actual Amount |
|---------------------|--------------------------------|-------------|------------|---------|---------------|---------|-------------------|---------------|
| 03/10/2025 08:51:30 | {"date":[1,2,3],"grid":[1.92,2.7,0.51]} | 0.51        | 03/10/2025 | 08:51:29 | 0             | 8.99    | 0                 | 0             |
| 03/10/2025 08:52:29 | {"date":[1,2,3],"grid":[1.92,2.7,0.51]} | 0.51        | 03/10/2025 | 08:52:28 | 0             | 8.99    | 0                 | 0             |
| 03/10/2025 08:53:29 | {"date":[1,2,3],"grid":[1.92,2.7,0.51]} | 0.51        | 03/10/2025 | 08:53:29 | 0             | 8.99    | 0                 | 0             |
| 03/10/2025 08:54:30 | {"date":[1,2,3],"grid":[1.92,2.7,0.51]} | 0.51        | 03/10/2025 | 08:54:29 | 0             | 8.99    | 0                 | 0             |
| 03/10/2025 08:55:32 | {"date":[1,2,3],"grid":[1.92,2.7,0.61]} | 0.61        | 03/10/2025 | 08:55:31 | 0.1           | 7.74    | 1.25              | 1.25          |


And on Telegram, you can see the following message alerts:

```
⚠️ Low Balance Alert

Your current balance is ₹3.74.
Please recharge soon to avoid service interruption.
```
```
❌ Power Disconnected

Your balance is ₹-3.89. Please recharge immediately to restore power.
```
```
✅ Recharge Successful

Your balance has increased from ₹-3.89 to ₹96.11.
```
```
⚠️ Amount Mismatch Alert

Calculated Amount: ₹1.38
Actual Amount Deducted: ₹1.37
Please verify your billing details.
```
```
⚠️ High Consumption Alert

Your consumption has exceeded 0.2 units. Please check your usage.
 Consumed: 1.16 units.
Calculated Amount: ₹14.50
Actual Amount Deducted: ₹14.50
Balance: ₹56.41
```
<img src="./telegramBot.jpg" alt="Telegram Alerts" width="400">

---

## 🔔 Notifications

PowerMate can send alerts via Telegram:

* **Low Balance Alert** when balance falls below threshold.
* **High Consumption Alert** when usage > 0.2 units in a cycle.
* **Mismatch Alert** if deducted amount ≠ calculated amount.

---

## Analysis Ideas
You can use Google Sheets features to analyze your data:
- Create charts to visualize daily/weekly consumption.
<!-- Attaching sample charts -->
![Sample Chart 1](./Unit%20Consumed,%20Balance,%20Calculated%20Amount%20and%20Actual%20Amount%20(03-10-2025).png)
![Sample Chart 2](./Unit%20Consumed,%20Balance,%20Calculated%20Amount%20and%20Actual%20Amount%20(05-10-2025).png)


## 🌟 Why This Project?

I built this project to solve a personal problem:
👉 My PG charges prepaid electricity bills, and I wasn’t sure if I was being overcharged.
By reverse-engineering the app’s API, logging usage in Google Sheets, and analyzing data, I got clarity and peace of mind.

**This is the power of data in daily life.**
If companies use data to make decisions, why can’t we? 😉

---

## Credits

* Built with **Google Apps Script** & **Google Sheets**.
* Telegram Bot integration for real-time alerts.
* Inspired by day-to-day life problems in prepaid electricity usage.

---
