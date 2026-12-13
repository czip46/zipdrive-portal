# ZIPDRIVE Desk Log

A private Google Sheet ("ZIPDRIVE Desk Log", in Curt's Drive) that the desk bots read.

| Tab | Filled by |
|---|---|
| Moves | `Code.gs`, every 15 minutes, from MoveTrack Live (share links left out) |
| VCR Reports | VCR tool, on Submit Report (text only, no photos) |
| Billing | Billing Desk (Claude artifact), through the Google Sheets connector |
| Desk Log | The desk bots |

## One-time setup

1. Open the Desk Log sheet. Extensions > Apps Script.
2. Delete what's there, paste in `Code.gs`, and save.
3. Pick `setup` in the function menu and click Run. Approve the Google permissions.
4. View > Logs (or Execution log) shows the team key. Copy it.
5. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Deploy and copy the Web app URL (ends in `/exec`).
6. Make the phone setup link:
   `https://czip46.github.io/zipdrive-portal/ZIPDRIVE_VCR_Tool.html#desklog=WEB_APP_URL&key=TEAM_KEY`
   Open it once on each driver's phone. The key is stored only on that phone.

"Anyone" lets the VCR tool reach the script without a Google sign-in. The script only adds VCR rows when the team key matches, and it has no way to send sheet data back out.

To replace a leaked key: in Apps Script, Project Settings > Script properties, delete `TEAM_KEY`, run `setup` again, and send drivers a new link.
