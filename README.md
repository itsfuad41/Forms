# GHIT Employee (Operator) Information Form

GitHub Pages site + Google Apps Script backend. No packages to install and no build step.

| File | Use |
|---|---|
| index.html | Public form |
| admin.html | Staff area (login required) |
| config.js | Apps Script URL |
| assets/ | Form, editor, rules, style |
| apps-script/ | Backend for Google |

## 1. Google setup (use the company Google account)
1. Create an empty Google Sheet and a parent Drive folder. Keep both private.
2. Open https://script.google.com > New project.
3. Add script files Code, Core and DefaultForm, and paste the matching files from apps-script/.
4. Project Settings: set time zone Asia/Dhaka. Under Script properties add ADMIN_KEY with a long random value (12+ characters).
5. Select the function `setup`, press Run, and allow access.
6. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
7. Copy the URL ending in /exec.

(appsscript.json is only needed if you use clasp.)

## 2. GitHub
1. Put the URL in config.js. Never put ADMIN_KEY in any file.
2. Upload everything to a repository.
3. Settings > Pages > Deploy from a branch > main > / (root).

## 3. Connect
Open <site>/admin.html. Username `owner`, password = ADMIN_KEY.
In **Batch and storage**: paste the Sheet link, tab name and parent folder link, add your Training Batch, choose Excel/text, then Save settings.
Send a test response and check the Sheet and the folder.

## Many forms
Owner: staff area > **Forms** > add a form (blank or a copy). Every form has its own link `.../?form=<id>`, its own Sheet, tab, Drive folder, Training Batches and settings (set them in **Batch and storage**). The site home link lists every form that has "Show on the home page" ticked; if only one form is listed, the home link opens it directly.
Staff users can be limited to chosen forms (Users > Forms this user can open). Owner always sees all forms.

## Staff roles
| Role | Edit form | Responses list | Batch and storage | Users |
|---|---|---|---|---|
| Owner | yes | yes | yes | yes |
| Manager | yes | yes | yes | no |
| Editor | yes | no | no | no |
| Viewer | no | yes | no | no |

The public form needs no login. Logins end after 6 hours or sooner.
Login roles control the website only. Drive and Sheet access is shared separately in Google.

Staff area top bar: choose or add the **Training Batch** (main folder). Click a response row to see every answer, then Print if needed.

## Sheet tabs per batch
In **Batch and storage** tick "Create a separate Sheet tab for each Training Batch". Each batch then writes to a tab with the batch name (created on its first response). With no batch selected, the tab name you typed is used. The Responses list gets a Batch tab dropdown.

## Folders
Parent folder / Training Batch / Operator Id / uploads + Answers (.xlsx and/or .txt)
Change the current batch before a new batch starts submitting.

## Updating from an older version
Replace the files, then in Apps Script run `setup` once. It moves your existing form and settings into form id `main` and keeps your staff users.

## Updating the backend
After changing script files: run `setup` again (to allow new permissions), then Deploy > Manage deployments > Edit > New version. The URL stays the same.
Editing questions in admin.html needs no redeploy.

## Notes
- Anyone with the form link can submit, and file uploads do not require Google sign-in.
- Unless "one response per Operator Id" is on, submitting an existing Operator Id adds files to the same folder (nothing is overwritten).
  Anyone can type any ID, so check submissions.
- Files: 30 MB total per response. Apps Script daily quotas apply.

## Speed and the "Your response" page
- Excel files and alert emails are made in the background (a few seconds to a minute after submit), so responders do not wait. After updating `Code.gs`, run `setup` once more and accept the new permission (it lets the script schedule that background job), then **Deploy > Manage deployments > Edit > New version**.
- Big photos are shrunk in the browser before upload.
- After submitting, responders see a copy of their own answers with a Print / Save as PDF button. Turn it off per form in the editor: "Show responders their answers after they submit".
