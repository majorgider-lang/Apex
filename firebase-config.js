// 1) Create a Firebase project, add a Web app, and paste its settings below.
// 2) Set ADMIN_EMAIL to the REAL email address you will register first.
//    That account can remove users, delete any message and create groups.
//    Use the same address inside firestore.rules.
//
// These web settings are not secrets. Your data is protected by firestore.rules.

export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_PROJECT_ID",
  appId: "PASTE_APP_ID"
};

export const ADMIN_EMAIL = "admin@example.com";
