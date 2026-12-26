const chapters = [
  { num: 1, title: "The Living World", unit: "Diversity in the Living World" },
  { num: 2, title: "Biological Classification", unit: "Diversity in the Living World" },
  { num: 3, title: "Plant Kingdom", unit: "Diversity in the Living World" },
  { num: 4, title: "Animal Kingdom", unit: "Diversity in the Living World" },
  { num: 5, title: "Morphology of Flowering Plants", unit: "Structural Organisation" },
  { num: 6, title: "Anatomy of Flowering Plants", unit: "Structural Organisation" },
  { num: 7, title: "Structural Organisation in Animals", unit: "Structural Organisation" },
  { num: 8, title: "Cell: The Unit of Life", unit: "Cell: Structure and Functions" },
  { num: 9, title: "Biomolecules", unit: "Cell: Structure and Functions" },
  { num: 10, title: "Cell Cycle and Cell Division", unit: "Cell: Structure and Functions" },
  { num: 11, title: "Photosynthesis in Higher Plants", unit: "Plant Physiology" },
  { num: 12, title: "Respiration in Plants", unit: "Plant Physiology" },
  { num: 13, title: "Plant Growth and Development", unit: "Plant Physiology" },
  { num: 14, title: "Breathing and Exchange of Gases", unit: "Human Physiology" },
  { num: 15, title: "Body Fluids and Circulation", unit: "Human Physiology" },
  { num: 16, title: "Excretory Products and their Elimination", unit: "Human Physiology" },
  { num: 17, title: "Locomotion and Movement", unit: "Human Physiology" },
  { num: 18, title: "Neural Control and Coordination", unit: "Human Physiology" },
  { num: 19, title: "Chemical Coordination and Integration", unit: "Human Physiology" }
];
const listEl = document.getElementById("chapter-list");
const searchEl = document.getElementById("chapter-search");
const toastEl = document.getElementById("toast");
const titleEl = document.getElementById("app-title");
const studyScreen = document.getElementById("study-screen");
const vaultScreen = document.getElementById("vault-screen");
const chatScreen = document.getElementById("chat-screen");
const loginForm = document.getElementById("login-form");
const loginBtn = document.getElementById("login-btn");
const loginMsg = document.getElementById("login-msg");
const backBtn = document.getElementById("back-btn");
const chatUserLabel = document.getElementById("chat-user-label");
const statusDot = document.getElementById("status-dot");
const chatStatusText = document.getElementById("chat-status-text");
const videoBtn = document.getElementById("video-btn");
const chatBackBtn = document.getElementById("chat-back-btn");
const logoutBtn = document.getElementById("logout-btn");
const chatMessagesEl = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const sendBtn = document.getElementById("send-btn");
const SUPABASE_URL = (window.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const SUPABASE_KEY = (window.SUPABASE_KEY || "").trim();
let sb = null;
if (window.supabase && typeof window.supabase.createClient === "function" && SUPABASE_URL.startsWith("https://") && SUPABASE_KEY) {
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}
let toastTimer = null, currentUser = null, currentName = "", loadedForUserId = null, realtimeChannel = null, lastDateKey = "", isSending = false;
const renderedIds = new Set();
function showToast(text) {
  toastEl.textContent = text; toastEl.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}
function showStudy() { vaultScreen.classList.add("hidden"); chatScreen.classList.add("hidden"); studyScreen.classList.remove("hidden"); document.body.classList.remove("vault-mode"); }
function showLogin(msg = "") { studyScreen.classList.add("hidden"); chatScreen.classList.add("hidden"); vaultScreen.classList.remove("hidden"); document.body.classList.add("vault-mode"); loginMsg.textContent = msg; }
function showChat() { studyScreen.classList.add("hidden"); vaultScreen.classList.add("hidden"); chatScreen.classList.remove("hidden"); document.body.classList.add("vault-mode"); }
function setStatus(text, state = "") { chatStatusText.textContent = text; statusDot.className = state ? `status-dot ${state}` : "status-dot"; }
function getDisplayName(user) { return ((user && user.email) || "").split("@")[0] || "member"; }
function getDateKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function formatDateLabel(d) {
  const today = getDateKey(new Date()), yest = new Date(); yest.setDate(yest.getDate() - 1);
  const key = getDateKey(d);
  if (key === today) return "Today";
  if (key === getDateKey(yest)) return "Yesterday";
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}
function formatTime(iso) { const d = iso ? new Date(iso) : new Date(); return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase(); }
function scrollToBottom() { chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight; }
function showChatEmpty(text) { chatMessagesEl.innerHTML = ""; const p = document.createElement("p"); p.className = "chat-empty"; p.textContent = text; chatMessagesEl.appendChild(p); }
function appendMessage(msg, shouldAutoScroll = true) {
  if (!msg || msg.id == null) return;
  const key = String(msg.id);
  if (renderedIds.has(key)) return;
  renderedIds.add(key);
  const emptyEl = chatMessagesEl.querySelector(".chat-empty");
  if (emptyEl) emptyEl.remove();
  const d = msg.created_at ? new Date(msg.created_at) : new Date();
  if (!Number.isNaN(d.getTime())) {
    const dk = getDateKey(d);
    if (dk !== lastDateKey) { lastDateKey = dk; const pill = document.createElement("div"); pill.className = "date-pill"; pill.textContent = formatDateLabel(d); chatMessagesEl.appendChild(pill); }
  }
  const isMine = msg.user_id && currentUser ? msg.user_id === currentUser.id : msg.sender_name === currentName;
  const nearBottom = chatMessagesEl.scrollHeight - chatMessagesEl.scrollTop - chatMessagesEl.clientHeight < 150;
  const row = document.createElement("div"); row.className = isMine ? "msg-row mine" : "msg-row other";
  const bubble = document.createElement("div"); bubble.className = "msg-bubble";
  if (!isMine) { const s = document.createElement("div"); s.className = "msg-sender"; s.textContent = msg.sender_name || "member"; bubble.appendChild(s); }
  const b = document.createElement("div"); b.className = "msg-body"; b.textContent = msg.body || ""; bubble.appendChild(b);
  const t = document.createElement("div"); t.className = "msg-time"; t.textContent = formatTime(msg.created_at); bubble.appendChild(t);
  row.appendChild(bubble); chatMessagesEl.appendChild(row);
  if (shouldAutoScroll && (isMine || nearBottom)) scrollToBottom();
}
async function loadMessages() {
  showChatEmpty("Messages load ho rahe hain...");
  const { data, error } = await sb.from("messages").select("id, user_id, sender_name, body, created_at").order("id", { ascending: false }).limit(200);
  if (error) { showChatEmpty("Messages load nahi hue. Internet check karo."); showToast("Load error aaya."); return; }
  chatMessagesEl.innerHTML = ""; renderedIds.clear(); lastDateKey = "";
  const rows = (data || []).slice().reverse();
  if (rows.length === 0) { showChatEmpty("Abhi koi message nahi hai. Pehla message bhejo!"); return; }
  rows.forEach((m) => appendMessage(m, false)); scrollToBottom();
}
function subscribeMessages() {
  if (realtimeChannel && sb) { sb.removeChannel(realtimeChannel); realtimeChannel = null; }
  setStatus("Connecting...", "warn");
  realtimeChannel = sb.channel("room-messages").on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => { if (p && p.new) appendMessage(p.new, true); }).subscribe((status) => {
    if (status === "SUBSCRIBED") setStatus("Live", "live");
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setStatus("Reconnecting...", "warn");
    else if (status === "CLOSED") setStatus("Offline", "");
  });
}
async function enterChat(user) {
  currentUser = user; currentName = getDisplayName(user); chatUserLabel.textContent = currentName; showChat(); if (window.BioCall) window.BioCall.connect(sb, currentUser, currentName); if (window.BioVoice) window.BioVoice.connect(sb, currentUser, currentName); if (window.BioPresence) window.BioPresence.connect(sb, currentUser, currentName);
  if (loadedForUserId !== user.id) { loadedForUserId = user.id; await loadMessages(); subscribeMessages(); } else scrollToBottom();
}
function renderChapters(query = "") {
  const q = query.trim().toLowerCase();
  const filtered = chapters.filter((ch) => `${ch.num} ${ch.title} ${ch.unit}`.toLowerCase().includes(q));
  listEl.innerHTML = "";
  if (filtered.length === 0) { const e = document.createElement("p"); e.className = "empty-state"; e.textContent = "Koi chapter nahi mila."; listEl.appendChild(e); return; }
  filtered.forEach((ch) => {
    const card = document.createElement("a"); card.className = "chapter-card"; card.href = `pdfs/ch${String(ch.num).padStart(2, "0")}.pdf`; card.target = "_blank"; card.rel = "noopener noreferrer";
    const num = document.createElement("span"); num.className = "chapter-num"; num.textContent = String(ch.num);
    const info = document.createElement("div"); info.className = "chapter-info";
    const name = document.createElement("div"); name.className = "chapter-title"; name.textContent = ch.title;
    const unit = document.createElement("div"); unit.className = "chapter-unit"; unit.textContent = ch.unit;
    info.appendChild(name); info.appendChild(unit); card.appendChild(num); card.appendChild(info);
    card.addEventListener("click", () => showToast(`Ch ${ch.num} PDF khul raha hai...`));
    listEl.appendChild(card);
  });
}
searchEl.addEventListener("input", () => renderChapters(searchEl.value));
renderChapters();
let tapCount = 0, tapTimer = null;
titleEl.addEventListener("click", async () => {
  tapCount += 1; clearTimeout(tapTimer);
  if (tapCount >= 3) {
    tapCount = 0;
    if (!sb) { showLogin("Supabase connect nahi hua. config.js ya internet check karo."); return; }
    try { const { data } = await sb.auth.getSession(); if (data && data.session && data.session.user) { await enterChat(data.session.user); return; } } catch (_) {}
    showLogin(); return;
  }
  tapTimer = setTimeout(() => { tapCount = 0; }, 1200);
});
backBtn.addEventListener("click", () => { document.getElementById("password").value = ""; loginMsg.textContent = ""; showStudy(); });
chatBackBtn.addEventListener("click", showStudy);
videoBtn.addEventListener("click", () => { if (window.BioCall) window.BioCall.start(sb, currentUser, currentName); else showToast("Call loading..."); });
logoutBtn.addEventListener("click", async () => {
  if (realtimeChannel && sb) { sb.removeChannel(realtimeChannel); realtimeChannel = null; } if (window.BioCall) window.BioCall.disconnect(); if (window.BioVoice) window.BioVoice.disconnect(); if (window.BioPresence) window.BioPresence.disconnect();
  if (sb) { try { await sb.auth.signOut(); } catch (_) {} }
  currentUser = null; currentName = ""; loadedForUserId = null; renderedIds.clear(); lastDateKey = "";
  chatMessagesEl.innerHTML = ""; chatInput.value = ""; chatInput.style.height = "auto";
  setStatus("Offline", ""); showLogin("Logged out.");
});
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawUser = document.getElementById("username").value.trim().toLowerCase();
  const pass = document.getElementById("password").value;
  if (!rawUser || !pass) { loginMsg.textContent = "Username aur password dono daalo."; return; }
  if (!sb) { loginMsg.textContent = "Supabase connect nahi hua. config.js ya internet check karo."; return; }
  const email = rawUser.includes("@") ? rawUser : `${rawUser}@bio.com`;
  loginBtn.disabled = true; loginBtn.textContent = "Checking..."; loginMsg.textContent = "";
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
    if (error || !data || !data.user) { loginMsg.textContent = "Username ya password galat hai."; return; }
    document.getElementById("password").value = ""; await enterChat(data.user);
  } catch (_) { loginMsg.textContent = "Network error. Internet check karo."; }
  finally { loginBtn.disabled = false; loginBtn.textContent = "Sign In"; }
});
chatInput.addEventListener("input", () => { chatInput.style.height = "auto"; chatInput.style.height = Math.min(chatInput.scrollHeight, 110) + "px"; });
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault(); if (isSending || !sb || !currentUser) return;
  const text = chatInput.value.trim(); if (!text) return;
  if (text.length > 2000) { showToast("Message 2000 characters se bada nahi hona chahiye."); return; }
  isSending = true; sendBtn.disabled = true;
  try {
    const { data, error } = await sb.from("messages").insert({ body: text }).select("id, user_id, sender_name, body, created_at").single();
    if (error) { showToast("Message nahi gaya. Dobara try karo."); return; }
    chatInput.value = ""; chatInput.style.height = "auto"; if (data) appendMessage(data, true);
  } catch (_) { showToast("Internet error. Message nahi gaya."); }
  finally { isSending = false; sendBtn.disabled = false; }
});
