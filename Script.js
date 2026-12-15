// paksa balik ke atas pas reload
window.scrollTo(0, 0);

// menampilkan nama undangan di browser dan cover
const guest = new URLSearchParams(location.search).get("to");
const guestName = guest ? decodeURIComponent(guest.replace(/\+/g, " ")) : "";
document.getElementById("guestName").textContent = guestName || "Nama Tamu";

// musik latar
const bgm = document.getElementById("bgm");
const musicBtn = document.getElementById("music-btn");
const icon = musicBtn.querySelector("i");
let playing = false;
// --- Konfigurasi Dasar ---
bgm.volume = 0.2;
bgm.loop = true;
function setPlayingState(isPlaying) {
  playing = isPlaying;
  musicBtn.classList.toggle("playing", isPlaying);
  musicBtn.classList.toggle("paused", !isPlaying);
  // GANTI ICON BOOTSTRAP
  if (isPlaying) {
    icon.className = "bi bi-pause-fill"; // saat play, tampilkan icon PAUSE
    musicBtn.setAttribute("title", "Pause Musik");
  } else {
    icon.className = "bi bi-play-fill"; // saat pause, tampilkan icon PLAY
    musicBtn.setAttribute("title", "Play Musik");
  }
}
musicBtn.addEventListener("click", () => {
  if (playing) {
    bgm.pause();
    setPlayingState(false);
  } else {
    bgm
      .play()
      .then(() => {
        setPlayingState(true);
      })
      .catch((e) => {
        console.log("Autoplay diblokir browser:", e);
      });
  }
});
// Saat buka undangan
document.getElementById("btnOpen").addEventListener("click", () => {
  document.getElementById("cover").classList.add("hide");
  document.body.classList.remove("locked");
  musicBtn.classList.add("show");
  // Auto play dengan volume 0.2
  bgm.volume = 0.2;
  bgm
    .play()
    .then(() => {
      setPlayingState(true);
    })
    .catch(() => {
      setPlayingState(false); // jika gagal, tetap show tombol play
    });
  setTimeout(
    () => (document.getElementById("cover").style.display = "none"),
    700,
  );
});
// Jika musik selesai (jaga-jaga kalau loop mati)
bgm.addEventListener("ended", () => setPlayingState(false));
bgm.addEventListener("pause", () => {
  if (!bgm.loop) setPlayingState(false);
});

/* Countdown */
const target = new Date("2027-01-02T18:00:00+08:00").getTime();
function tick() {
  const gap = target - Date.now();
  if (gap <= 0) {
    ["d", "h", "m", "s"].forEach(
      (id) => (document.getElementById(id).textContent = "00"),
    );
    return;
  }
  document.getElementById("d").textContent = String(
    Math.floor(gap / 86400000),
  ).padStart(2, "0");
  document.getElementById("h").textContent = String(
    Math.floor((gap % 86400000) / 3600000),
  ).padStart(2, "0");
  document.getElementById("m").textContent = String(
    Math.floor((gap % 3600000) / 60000),
  ).padStart(2, "0");
  document.getElementById("s").textContent = String(
    Math.floor((gap % 60000) / 1000),
  ).padStart(2, "0");
}
tick();
setInterval(tick, 1000);

/* Toast */
let toastT;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove("show"), 2200);
}
function copyText(text) {
  navigator.clipboard
    .writeText(text)
    .then(() => toast("Berhasil disalin"))
    .catch(() => toast("Gagal menyalin"));
}

/* RSVP + Ucapan - Google Apps Script + Google Sheet */
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzDZ-RJTCATaUR1LztcTlbBTuknzCQnSNhLPfazs7_e0esGDH3uIor1mjaxeW5WxiFD/exec";
const wishForm = document.getElementById("wishForm");
const wishListEl = document.getElementById("wishList");
const countHadirEl = document.getElementById("countHadir");
const countTidakEl = document.getElementById("countTidak");
const namaInput = document.getElementById("nama");
function syncNamaDariGuest() {
  if (!namaInput) return;
  if (guestName) {
    namaInput.value = guestName;
    namaInput.readOnly = true;
  } else {
    namaInput.readOnly = false;
  }
}
syncNamaDariGuest();
function escapeHTML(str) {
  const d = document.createElement("div");
  d.textContent = String(str || "");
  return d.innerHTML;
}
function renderWishes(list) {
  let hadir = 0,
    tidak = 0;
  list.forEach((w) => {
    if (w.status === "Tidak Hadir") tidak++;
    else hadir++;
  });
  if (countHadirEl) countHadirEl.textContent = hadir;
  if (countTidakEl) countTidakEl.textContent = tidak;
  if (!list.length) {
    wishListEl.innerHTML =
      '<p style="text-align:center;opacity:.6">Belum ada ucapan</p>';
    return;
  }
  wishListEl.innerHTML = list
    .map(
      (w) =>
        `<div class="wish"><b>${escapeHTML(w.nama)}</b><span>${escapeHTML(w.status || "")}</span><p>${escapeHTML(w.pesan)}</p></div>`,
    )
    .join("");
}
async function loadWishes() {
  if (!wishListEl) return;
  try {
    const res = await fetch(APPS_SCRIPT_URL);
    const list = await res.json();
    renderWishes(Array.isArray(list) ? list : []);
  } catch (err) {
    wishListEl.innerHTML =
      '<p style="text-align:center;opacity:.6">Gagal memuat ucapan</p>';
    console.error(err);
  }
}
loadWishes();
if (wishForm) {
  wishForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const txt = btn.textContent;
    btn.textContent = "Mengirim...";
    btn.disabled = true;
    try {
      const res = await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          nama: guestName || document.getElementById("nama").value.trim(),
          pesan: document.getElementById("ucapan").value.trim(),
          status: document.getElementById("konfirmasi").value,
        }),
      });
      if (!res.ok) throw new Error("Apps Script balas HTTP " + res.status);
      e.target.reset();
      syncNamaDariGuest();
      toast("Terima kasih atas ucapan & konfirmasinya");
      loadWishes();
    } catch (err) {
      alert(
        "Gagal kirim: " +
          err.message +
          " - Cek deployment / SHEET_ID di Code.gs",
      );
      console.error(err);
    } finally {
      btn.textContent = txt;
      btn.disabled = false;
    }
  });
}

/* Lightbox */
const lb = document.getElementById("lightbox");
document.querySelectorAll(".grid img").forEach((img) => {
  img.addEventListener("click", () => {
    lb.querySelector("img").src = img.src;
    lb.classList.add("show");
  });
});
const closeLb = () => lb.classList.remove("show");
document.getElementById("lbClose").onclick = closeLb;
lb.addEventListener("click", (e) => {
  if (e.target === lb) closeLb();
});
