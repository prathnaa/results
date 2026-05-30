# Deploy ATS Resume Analyzer to Firebase

## What's inside this folder

```
firebase-deploy/
├── firebase.json          ← Routing config (do not edit)
├── .firebaserc            ← Your Firebase project ID (edit this)
├── public/                ← Built frontend — ready to deploy
└── functions/
    ├── index.js           ← API server (Cloud Function)
    └── package.json       ← Function dependencies
```

---

## Before you start — Create a Firebase Project

1. Go to **https://console.firebase.google.com**
2. Click **"Add project"**
3. Name it `ats-resume-analyzer` (or anything you like)
4. Disable Google Analytics (optional) → **Create project**
5. Copy your **Project ID** (shown on the project overview page)

---

## Step 1 — Edit `.firebaserc`

Open `.firebaserc` and replace `YOUR-FIREBASE-PROJECT-ID` with your actual project ID:

```json
{
  "projects": {
    "default": "ats-resume-analyzer-xxxxx"
  }
}
```

---

## Step 2 — Enable Firestore (for saving analysis history)

1. In Firebase Console → go to **Firestore Database**
2. Click **Create database**
3. Choose **Start in production mode**
4. Pick a location closest to your users → **Done**

> **Skip this step** if you only want the core analysis feature — it works without Firestore. History and stats will show empty.

---

## Step 3 — Install Firebase CLI

Open your computer's **Terminal** (Mac) or **Command Prompt** (Windows) and run:

```bash
npm install -g firebase-tools
```

---

## Step 4 — Login to Firebase

```bash
firebase login
```

This opens a browser — sign in with your Google account.

---

## Step 5 — Install function dependencies

```bash
cd path/to/firebase-deploy/functions
npm install
cd ..
```

---

## Step 6 — Deploy everything

```bash
firebase deploy
```

This deploys both the frontend and the API function. It takes 2–3 minutes.

When it finishes, you'll see:

```
✔  Deploy complete!

Project Console: https://console.firebase.google.com/project/your-project-id
Hosting URL: https://your-project-id.web.app
```

Open the **Hosting URL** — your app is live! 🎉

---

## Troubleshooting

**"Error: Cloud Functions require the Blaze plan"**
Firebase Functions require the pay-as-you-go (Blaze) plan.
- Go to Firebase Console → **Upgrade** → select **Blaze**
- It's still free for light usage (2M function invocations/month free)

**PDF upload fails**
Use the **"Paste Text"** tab in the Analyzer — paste your resume text directly.

**Stats show zero / history is empty**
Make sure you created a Firestore database in Step 2.

---

## Your app URLs after deploy

| URL | What it is |
|---|---|
| `https://YOUR-PROJECT-ID.web.app` | Live app |
| `https://YOUR-PROJECT-ID.web.app/analyzer` | Resume Analyzer |
| `https://YOUR-PROJECT-ID.web.app/api/healthz` | API health check |
