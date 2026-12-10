import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, collection,
  query, where, orderBy, limit, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, ADMIN_EMAIL } from "./firebase-config.js";

/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add("hidden"), 3500);
}
function showErr(id, msg) {
  const e = $(id);
  e.textContent = msg;
  e.classList.toggle("hidden", !msg);
}

const configured = firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith("PASTE");
let auth, db;
if (configured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} else {
  $("setupBanner").classList.remove("hidden");
}

/* ---------- animated background (canvas particle network) ---------- */
const bg = (() => {
  const c = $("bg"), ctx = c.getContext("2d");
  let w = 0, h = 0, pts = [], run = true, mx = -999, my = -999;
  function init() {
    w = c.width = innerWidth; h = c.height = innerHeight;
    const n = Math.min(110, Math.floor((w * h) / 14000));
    pts = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5,
      r: Math.random() * 1.6 + 0.6,
      c: Math.random() < 0.5 ? "99,102,241" : "34,211,238"
    }));
  }
  function frame() {
    if (!run) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
      if (d < 120 && d > 0.1) { p.x += (dx / d) * 1.2; p.y += (dy / d) * 1.2; }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283);
      ctx.fillStyle = `rgba(${p.c},.85)`; ctx.fill();
    }
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 130) {
          ctx.strokeStyle = `rgba(${a.c},${0.22 * (1 - d / 130)})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    requestAnimationFrame(frame);
  }
  addEventListener("resize", init);
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; });
  init(); frame();
  return {
    set(on) {
      if (on && !run) { run = true; frame(); }
      if (!on) { run = false; ctx.clearRect(0, 0, w, h); }
      c.style.display = on ? "block" : "none";
    }
  };
})();

/* ---------- animated words on the welcome page ---------- */
(function typewriter() {
  const phrases = ["Private conversations.", "Group channels for every team.", "Share photos instantly.", "See who is online, live."];
  const out = $("typed");
  let p = 0, i = 0, del = false;
  function tick() {
    const full = phrases[p];
    out.textContent = full.slice(0, i);
    if (!del && i === full.length) { del = true; return setTimeout(tick, 1600); }
    if (del && i === 0) { del = false; p = (p + 1) % phrases.length; return setTimeout(tick, 350); }
    i += del ? -1 : 1;
    setTimeout(tick, del ? 28 : 65);
  }
  setTimeout(tick, 1400);
})();

/* ---------- view switching ---------- */
function show(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("hidden", v.id !== "view-" + name));
  bg.set(name !== "chat");
}
$("goLogin").onclick = () => show("login");
$("goSignup").onclick = () => show("signup");
document.querySelectorAll("[data-go]").forEach((a) => {
  a.addEventListener("click", (e) => { e.preventDefault(); show(a.dataset.go); });
});

/* ---------- images ---------- */
function fileToDataURL(file, max, quality, square) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let sx = 0, sy = 0, sw = img.width, sh = img.height, w, h;
      if (square) {
        const s = Math.min(sw, sh);
        sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; w = h = Math.min(max, s);
      } else {
        const k = Math.min(1, max / Math.max(sw, sh));
        w = Math.round(sw * k); h = Math.round(sh * k);
      }
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const x = cv.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
      x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      URL.revokeObjectURL(url);
      res(cv.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => rej(new Error("Could not read that image."));
    img.src = url;
  });
}
const avatarPhoto = (f) => fileToDataURL(f, 160, 0.8, true);
async function chatPhoto(f) {
  let q = 0.72, max = 900, data = await fileToDataURL(f, max, q);
  while (data.length > 700000 && q > 0.35) { q -= 0.1; max *= 0.85; data = await fileToDataURL(f, max, q); }
  return data;
}
function avatarEl(user, size = 38) {
  const a = el("span", "avatar");
  a.style.width = a.style.height = size + "px";
  a.style.fontSize = Math.round(size * 0.42) + "px";
  if (user && user.photo) {
    const im = document.createElement("img");
    im.src = user.photo; im.alt = "";
    a.append(im);
  } else {
    const n = (user && user.name) || "?";
    a.textContent = n.trim().charAt(0).toUpperCase() || "?";
  }
  return a;
}

/* ---------- auth ---------- */
function toEmail(id) {
  id = id.trim();
  if (id.includes("@")) return id.toLowerCase();
  const digits = id.replace(/\D/g, "");
  if (digits.length < 7) throw new Error("Enter a valid email or phone number.");
  return `p${digits}@apexchat.phone`;
}
function authMessage(e) {
  const c = e && e.code;
  if (c === "auth/email-already-in-use") return "An account with that email or phone already exists.";
  if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found") return "Wrong email/phone or password.";
  if (c === "auth/weak-password") return "Password must be at least 6 characters.";
  if (c === "auth/invalid-email") return "That email address is not valid.";
  if (c === "auth/too-many-requests") return "Too many attempts. Please wait a moment and try again.";
  if (c === "auth/network-request-failed") return "Network error. Check your connection.";
  return (e && e.message) || "Something went wrong.";
}

let signupPhoto = "";
$("signupPhoto").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    signupPhoto = await avatarPhoto(f);
    const p = $("signupPreview");
    p.replaceChildren();
    const im = document.createElement("img"); im.src = signupPhoto; im.alt = "";
    p.append(im);
  } catch (err) { showErr("signupErr", err.message); }
});

let signingUp = false;
$("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!configured) return showErr("signupErr", "Firebase is not configured yet. See README.");
  showErr("signupErr", "");
  const btn = $("signupBtn"); btn.disabled = true;
  try {
    const name = $("signupName").value.trim();
    if (name.length < 2) throw new Error("Please enter your full name.");
    const email = toEmail($("signupId").value);
    signingUp = true;
    const cred = await createUserWithEmailAndPassword(auth, email, $("signupPw").value);
    await setDoc(doc(db, "users", cred.user.uid), {
      name, photo: signupPhoto || "", banned: false,
      createdAt: serverTimestamp(), lastSeen: serverTimestamp()
    });
    signingUp = false;
    await boot(cred.user);
  } catch (err) {
    signingUp = false;
    showErr("signupErr", authMessage(err));
  } finally { btn.disabled = false; }
});

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!configured) return showErr("loginErr", "Firebase is not configured yet. See README.");
  showErr("loginErr", "");
  const btn = $("loginBtn"); btn.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, toEmail($("loginId").value), $("loginPw").value);
  } catch (err) { showErr("loginErr", authMessage(err)); }
  finally { btn.disabled = false; }
});

if (configured) {
  onAuthStateChanged(auth, (user) => {
    if (signingUp) return;
    if (user) boot(user); else { teardown(); show("welcome"); }
  });
}

/* ---------- app state ---------- */
const ONLINE_MS = 75000;
let me = null, isAdmin = false;
let users = {}, groups = [], privates = [];
let tab = "chats", currentChat = null, msgs = [], pendingImage = "";
let unsubs = [], unsubMsgs = null, timers = [];

function teardown() {
  unsubs.forEach((u) => u()); unsubs = [];
  if (unsubMsgs) { unsubMsgs(); unsubMsgs = null; }
  timers.forEach(clearInterval); timers = [];
  me = null; isAdmin = false; users = {}; groups = []; privates = [];
  currentChat = null; msgs = []; clearPending();
}

function isOnline(u) {
  if (!u || u.banned) return false;
  if (me && u.id === me.uid) return true;
  const t = u.lastSeen && u.lastSeen.toMillis ? u.lastSeen.toMillis() : 0;
  return t && Date.now() - t < ONLINE_MS;
}

async function boot(user) {
  teardown();
  me = { uid: user.uid, email: (user.email || "").toLowerCase() };
  isAdmin = me.email === String(ADMIN_EMAIL).toLowerCase();
  const snap = await getDoc(doc(db, "users", user.uid));
  if (!snap.exists()) { await signOut(auth); show("login"); showErr("loginErr", "Profile not found. Please create an account."); return; }
  if (snap.data().banned) { await signOut(auth); show("login"); showErr("loginErr", "This account has been removed by the administrator."); return; }

  show("chat");
  $("meRole").textContent = isAdmin ? "Administrator" : "Member";
  $("newGroupBtn").classList.toggle("hidden", !isAdmin);
  $("messages").replaceChildren(el("div", "empty", "Pick a group or a person to start chatting."));
  $("chatTitle").textContent = "Select a chat"; $("chatSub").textContent = "";
  $("composer").classList.add("disabled");

  unsubs.push(onSnapshot(doc(db, "users", user.uid), (s) => {
    const d = s.data();
    if (d && d.banned) { toast("Your account was removed by the administrator."); signOut(auth); return; }
    if (d) renderMe(d);
  }));
  unsubs.push(onSnapshot(collection(db, "users"), (s) => {
    users = {};
    s.forEach((d) => { users[d.id] = { id: d.id, ...d.data() }; });
    renderList(); updateOnline(); renderMessages(true);
  }));
  unsubs.push(onSnapshot(query(collection(db, "chats"), where("type", "==", "group")), (s) => {
    groups = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderList();
    if (!currentChat && groups.length) { const g = groups.find((x) => x.id === "general") || groups[0]; openChat({ id: g.id, type: "group", name: g.name }); }
  }));
  unsubs.push(onSnapshot(query(collection(db, "chats"), where("members", "array-contains", user.uid)), (s) => {
    privates = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderList();
  }));

  if (isAdmin) {
    try {
      const g = await getDoc(doc(db, "chats", "general"));
      if (!g.exists()) await setDoc(doc(db, "chats", "general"), { type: "group", name: "General", createdAt: serverTimestamp() });
    } catch (e) { console.warn(e); }
  }

  const beat = () => updateDoc(doc(db, "users", user.uid), { lastSeen: serverTimestamp() }).catch(() => {});
  beat();
  timers.push(setInterval(beat, 30000));
  timers.push(setInterval(updateOnline, 15000));
}

function renderMe(d) {
  $("meName").textContent = d.name;
  $("meAvatar").replaceChildren(avatarEl({ name: d.name, photo: d.photo }, 44));
}

function updateOnline() {
  const n = Object.values(users).filter(isOnline).length;
  $("onlineCount").textContent = n;
  renderHeader();
  if (tab === "people") renderList();
}

/* ---------- sidebar ---------- */
document.querySelectorAll(".tabs button").forEach((b) => {
  b.onclick = () => {
    tab = b.dataset.tab;
    document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("active", x === b));
    renderList();
  };
});
$("menuBtn").onclick = () => $("sidebar").classList.toggle("open");
$("logoutBtn").onclick = () => signOut(auth);

function chatItem(c, avatarUser, title, sub, online) {
  const it = el("div", "item" + (currentChat && currentChat.id === c.id ? " active" : ""));
  if (avatarUser) {
    it.append(avatarEl(avatarUser, 42));
    if (online !== undefined) it.append(el("span", "dot badge-dot" + (online ? " on" : "")));
  } else {
    const h = el("span", "avatar", "#"); h.style.width = h.style.height = "42px"; h.classList.add("hash");
    it.append(h);
  }
  const t = el("div", "t"); t.append(el("b", "", title)); if (sub) t.append(el("small", "", sub));
  it.append(t);
  it.onclick = () => openChat(c);
  return it;
}

function renderList() {
  const list = $("list");
  list.replaceChildren();
  if (!me) return;
  if (tab === "chats") {
    list.append(el("div", "sec", "Groups"));
    groups.slice().sort((a, b) => (a.id === "general" ? -1 : b.id === "general" ? 1 : (a.name || "").localeCompare(b.name || "")))
      .forEach((g) => list.append(chatItem({ id: g.id, type: "group", name: g.name }, null, g.name, "Group channel")));
    const dms = privates.filter((p) => p.type === "private").map((p) => {
      const other = p.members.find((x) => x !== me.uid);
      return { p, other, u: users[other] };
    }).filter((x) => x.u && (isAdmin || !x.u.banned));
    if (dms.length) {
      list.append(el("div", "sec", "Direct messages"));
      dms.forEach(({ p, other, u }) => list.append(chatItem({ id: p.id, type: "private", other }, u, u.name, isOnline(u) ? "Online" : "Offline", isOnline(u))));
    }
  } else {
    const people = Object.values(users).filter((u) => u.id !== me.uid && (isAdmin || !u.banned))
      .sort((a, b) => (isOnline(b) - isOnline(a)) || (a.name || "").localeCompare(b.name || ""));
    list.append(el("div", "sec", `People (${people.length})`));
    if (!people.length) list.append(el("div", "empty", "No one else has joined yet."));
    people.forEach((u) => {
      const on = isOnline(u);
      const it = el("div", "item" + (u.banned ? " removed" : ""));
      it.append(avatarEl(u, 42), el("span", "dot badge-dot" + (on ? " on" : "")));
      const t = el("div", "t"); t.append(el("b", "", u.name), el("small", "", u.banned ? "Removed" : on ? "Online" : "Offline"));
      it.append(t);
      if (isAdmin) {
        const x = el("button", "x", u.banned ? "Restore" : "Remove");
        x.onclick = async (e) => {
          e.stopPropagation();
          if (!confirm(u.banned ? `Restore ${u.name}?` : `Remove ${u.name}? They will be signed out and blocked.`)) return;
          try { await updateDoc(doc(db, "users", u.id), { banned: !u.banned }); toast(u.banned ? "User restored." : "User removed."); }
          catch (err) { toast("Action failed: " + err.message); }
        };
        it.append(x);
      }
      if (!u.banned) it.onclick = () => openPrivate(u.id);
      list.append(it);
    });
  }
}

$("newGroupBtn").onclick = async () => {
  const name = (prompt("Group name:") || "").trim();
  if (!name) return;
  try { await addDoc(collection(db, "chats"), { type: "group", name: name.slice(0, 40), createdAt: serverTimestamp() }); }
  catch (e) { toast("Could not create group: " + e.message); }
};

async function openPrivate(uid) {
  const members = [me.uid, uid].sort();
  const id = members.join("_");
  try {
    const s = await getDoc(doc(db, "chats", id));
    if (!s.exists()) await setDoc(doc(db, "chats", id), { type: "private", members, createdAt: serverTimestamp() });
    openChat({ id, type: "private", other: uid });
  } catch (e) { toast("Could not open chat: " + e.message); }
}

/* ---------- chat ---------- */
function renderHeader() {
  if (!currentChat) return;
  if (currentChat.type === "group") {
    $("chatTitle").textContent = "# " + (currentChat.name || "Group");
    $("chatSub").textContent = $("onlineCount").textContent + " online";
  } else {
    const u = users[currentChat.other];
    $("chatTitle").textContent = u ? u.name : "Chat";
    $("chatSub").textContent = isOnline(u) ? "Online" : "Offline";
  }
}

function openChat(c) {
  currentChat = c;
  if (unsubMsgs) unsubMsgs();
  msgs = [];
  $("composer").classList.remove("disabled");
  $("sidebar").classList.remove("open");
  renderHeader(); renderList(); renderMessages(true);
  const q = query(collection(db, "chats", c.id, "messages"), orderBy("createdAt", "desc"), limit(200));
  unsubMsgs = onSnapshot(q, (s) => {
    msgs = s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })).reverse();
    renderMessages();
  }, (err) => toast("Cannot load messages: " + err.message));
}

function renderMessages(forceBottom) {
  const box = $("messages");
  if (!currentChat) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.replaceChildren();
  if (!msgs.length) { box.append(el("div", "empty", "No messages yet. Say hello!")); return; }
  let lastDay = "";
  for (const m of msgs) {
    const when = m.createdAt && m.createdAt.toDate ? m.createdAt.toDate() : new Date();
    const day = when.toDateString();
    if (day !== lastDay) { box.append(el("div", "day", when.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }))); lastDay = day; }
    const mine = m.uid === me.uid;
    const u = users[m.uid] || { name: "Unknown user" };
    const row = el("div", "msg" + (mine ? " mine" : ""));
    row.append(avatarEl(u, 38));
    const b = el("div", "bubble");
    const head = el("div", "head");
    head.append(el("span", "who", mine ? "You" : u.name), el("time", "", when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })));
    b.append(head);
    if (m.text) b.append(el("div", "txt", m.text));
    if (m.image) {
      const im = document.createElement("img");
      im.className = "photo"; im.src = m.image; im.alt = "Shared photo";
      im.onclick = () => { $("lightbox").querySelector("img").src = m.image; $("lightbox").classList.remove("hidden"); };
      b.append(im);
    }
    if (mine || isAdmin) {
      const d = el("button", "del", "\u00d7"); d.title = "Delete message";
      d.onclick = async () => {
        if (!confirm("Delete this message?")) return;
        try { await deleteDoc(doc(db, "chats", currentChat.id, "messages", m.id)); }
        catch (e) { toast("Could not delete: " + e.message); }
      };
      b.append(d);
    }
    row.append(b);
    box.append(row);
  }
  if (forceBottom || nearBottom) box.scrollTop = box.scrollHeight;
}
$("lightbox").onclick = () => $("lightbox").classList.add("hidden");

/* ---------- composer ---------- */
function clearPending() {
  pendingImage = "";
  $("pending").classList.add("hidden");
  $("imgInput").value = "";
}
$("pendingClear").onclick = clearPending;
$("imgInput").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    pendingImage = await chatPhoto(f);
    $("pending").querySelector("img").src = pendingImage;
    $("pending").classList.remove("hidden");
  } catch (err) { toast(err.message); }
});

$("composer").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentChat) return;
  const input = $("msgInput");
  const text = input.value.trim();
  if (!text && !pendingImage) return;
  const image = pendingImage;
  input.value = ""; clearPending();
  try {
    await addDoc(collection(db, "chats", currentChat.id, "messages"), {
      uid: me.uid, text, image, createdAt: serverTimestamp()
    });
  } catch (err) { toast("Message not sent: " + err.message); input.value = text; }
});

/* ---------- change own profile photo ---------- */
$("mePhotoInput").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f || !me) return;
  try {
    const photo = await avatarPhoto(f);
    await updateDoc(doc(db, "users", me.uid), { photo });
    toast("Profile photo updated.");
  } catch (err) { toast(err.message); }
  e.target.value = "";
});

addEventListener("visibilitychange", () => {
  if (!document.hidden && me && db) updateDoc(doc(db, "users", me.uid), { lastSeen: serverTimestamp() }).catch(() => {});
});
