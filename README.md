# Apex Chat

A professional chat site with accounts, private and group chats, profile photos, photo sharing, live online count and admin moderation.

GitHub Pages only serves static files, so the accounts and messages are stored in **Firebase** (free Spark plan, no credit card, no Storage bucket needed).

## Setup (about 10 minutes)

1. Go to https://console.firebase.google.com and create a project.
2. **Build > Authentication > Get started**, enable **Email/Password**.
3. **Build > Firestore Database > Create database** (production mode, any region).
4. In Firestore open the **Rules** tab, paste the contents of `firestore.rules`, and change `admin@example.com` to **your real email**. Click **Publish**.
5. **Project settings > Your apps > Web (</>)**: register an app and copy its config into `firebase-config.js`. Set `ADMIN_EMAIL` to the same email as in step 4.
6. Push these files to a GitHub repository, then **Settings > Pages > Deploy from branch > main / root**.
7. In Firebase **Authentication > Settings > Authorized domains**, add `YOUR-USERNAME.github.io`.
8. Open your site and **create the admin account first** (using the ADMIN_EMAIL address). The "General" group is created automatically.

## Features

- Animated welcome page, login and sign-up (email or phone number, with profile photo upload)
- Private chats and group chats, photo sharing, profile picture on every message
- Online counter (heartbeat every 30 seconds, online if seen in the last 75 seconds)
- Admin: remove or restore users, delete any message, create groups
- Members: delete their own messages, change their own photo

## Good to know

- **Phone login** uses phone number + password (no SMS code), because SMS verification needs a paid Firebase plan. Internally the number becomes a hidden login id.
- **Removing a user** blocks them immediately and signs them out. Their login record remains in Firebase Authentication (you can delete it there by hand if you wish).
- Photos are compressed in the browser and stored inside Firestore, which keeps everything free.
- Register the admin account **before** sharing the link, since the admin is identified by email.
- Messages are protected by `firestore.rules`, but they are not end-to-end encrypted.
