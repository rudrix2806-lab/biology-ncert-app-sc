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
const loginForm = document.getElementById("login-form");
const loginMsg = document.getElementById("login-msg");
const backBtn = document.getElementById("back-btn");

let toastTimer = null;

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, 2200);
}

function renderChapters(query = "") {
  const q = query.trim().toLowerCase();
  const filtered = chapters.filter((ch) =>
    `${ch.num} ${ch.title} ${ch.unit}`.toLowerCase().includes(q)
  );

  listEl.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Koi chapter nahi mila.";
    listEl.appendChild(empty);
    return;
  }

  filtered.forEach((ch) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "chapter-card";

    const num = document.createElement("span");
    num.className = "chapter-num";
    num.textContent = String(ch.num);

    const info = document.createElement("div");
    info.className = "chapter-info";

    const name = document.createElement("div");
    name.className = "chapter-title";
    name.textContent = ch.title;

    const unit = document.createElement("div");
    unit.className = "chapter-unit";
    unit.textContent = ch.unit;

    info.appendChild(name);
    info.appendChild(unit);
    card.appendChild(num);
    card.appendChild(info);

    card.addEventListener("click", () => {
      showToast(`Ch ${ch.num} PDF Phase 3 mein judega.`);
    });

    listEl.appendChild(card);
  });
}

searchEl.addEventListener("input", () => {
  renderChapters(searchEl.value);
});

renderChapters();

// Hidden 3-tap trigger on top-left title
let tapCount = 0;
let tapTimer = null;

titleEl.addEventListener("click", () => {
  tapCount += 1;
  clearTimeout(tapTimer);

  if (tapCount >= 3) {
    tapCount = 0;
    studyScreen.classList.add("hidden");
    vaultScreen.classList.remove("hidden");
    document.body.classList.add("vault-mode");
    loginMsg.textContent = "";
    return;
  }

  tapTimer = setTimeout(() => {
    tapCount = 0;
  }, 1200);
});

backBtn.addEventListener("click", () => {
  vaultScreen.classList.add("hidden");
  studyScreen.classList.remove("hidden");
  document.body.classList.remove("vault-mode");
  document.getElementById("password").value = "";
  loginMsg.textContent = "";
});

// Phase 2 mein yahan Supabase username/password auth connect hoga
loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const user = document.getElementById("username").value.trim();
  const pass = document.getElementById("password").value;

  if (!user || !pass) {
    loginMsg.textContent = "Username aur password dono daalo.";
    return;
  }

  loginMsg.textContent = "Login backend Phase 2 (Supabase) mein connect hoga.";
});
