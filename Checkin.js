// ============================================================
// checkin.js - Halaman check-in panitia
// Pasangkan dengan Code.gs (Apps Script Web App)
// ============================================================

const SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzUyr6cfKmMhhvhxY0YQjRPkxkdJ5SyfsRQRD0ehlyRJZ04WMK-p7nLfypFd_TXgG_SaQ/exec";

const kodeInput = document.getElementById("kodeInput");
const btnCek = document.getElementById("btnCek");
const btnKonfirmasi = document.getElementById("btnKonfirmasi");
const btnCekLagi = document.getElementById("btnCekLagi");
const hasilBox = document.getElementById("hasil");
const hasilLabel = document.getElementById("hasilLabel");
const hasilNama = document.getElementById("hasilNama");
const hasilDetail = document.getElementById("hasilDetail");
const hasilWaktu = document.getElementById("hasilWaktu");

let kodeAktif = "";
let html5Qr = null;

// Ambil ?code= dari URL, jadi hasil scan QR langsung kebuka
const params = new URLSearchParams(window.location.search);
const codeDariUrl = params.get("code");

async function loadRekap() {
  try {
    const res = await fetch(SCRIPT_URL + "?action=rekap");
    const json = await res.json();
    if (json.status === "ok") {
      document.getElementById("statHadir").textContent = json.hadir;
      document.getElementById("statBelum").textContent = json.belum;
      document.getElementById("statTotal").textContent = json.total;
    }
  } catch (err) {
    console.log("Rekap gagal", err);
  }
}

function tampilkanHasil(data) {
  hasilBox.classList.remove("hidden", "ok", "sudah", "tidak");
  btnKonfirmasi.classList.add("hidden");

  if (!data.ditemukan) {
    hasilBox.classList.add("tidak");
    hasilLabel.textContent = "TIDAK TERDAFTAR";
    hasilNama.textContent = "Kode tidak ditemukan";
    hasilDetail.textContent =
      "Kode " + kodeAktif + " tidak ada di DaftarTamu. Jangan izinkan masuk.";
    hasilWaktu.textContent = "";
    return;
  }

  if (data.statusHadir && data.statusHadir.toLowerCase() === "hadir") {
    hasilBox.classList.add("sudah");
    hasilLabel.textContent = "SUDAH CHECK-IN";
    hasilNama.textContent = data.nama;
    hasilDetail.textContent =
      "Kategori: " +
      (data.kategori || "-") +
      " | Kode: " +
      data.kode +
      " | Pax: " +
      (data.pax || 1);
    hasilWaktu.textContent =
      "Check-in sebelumnya: " + (data.waktuCheckin || "-");
    return;
  }

  hasilBox.classList.add("ok");
  hasilLabel.textContent = "TAMU RESMI";
  hasilNama.textContent = data.nama;
  hasilDetail.textContent =
    "Kategori: " +
    (data.kategori || "-") +
    " | Kode: " +
    data.kode +
    " | Pax: " +
    (data.pax || 1);
  hasilWaktu.textContent = "";
  btnKonfirmasi.classList.remove("hidden");
}

async function cekKode(codeRaw) {
  const code = String(codeRaw || "")
    .trim()
    .toUpperCase();
  if (!code) {
    alert("Isi kode tamu dulu");
    return;
  }
  kodeAktif = code;
  btnCek.disabled = true;
  btnCek.textContent = "Mengecek...";
  try {
    const res = await fetch(
      SCRIPT_URL + "?action=cek&code=" + encodeURIComponent(code),
    );
    const json = await res.json();
    tampilkanHasil(json);
    hasilBox.scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    alert("Gagal cek. Periksa SCRIPT_URL dan deployment Apps Script.");
  } finally {
    btnCek.disabled = false;
    btnCek.textContent = "Cek Tamu";
  }
}

async function konfirmasiHadir() {
  if (!kodeAktif) return;
  btnKonfirmasi.disabled = true;
  btnKonfirmasi.textContent = "Menyimpan...";
  try {
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "checkin", code: kodeAktif }),
    });
    const json = await res.json();
    if (json.sudahHadir) {
      alert("Tamu ini sudah check-in sebelumnya.");
    } else if (json.status === "ok") {
      alert("Check-in berhasil: " + json.nama);
    } else {
      alert(json.message || "Gagal check-in");
    }
    await cekKode(kodeAktif);
    await loadRekap();
  } catch (err) {
    alert("Gagal konfirmasi. Coba lagi.");
  } finally {
    btnKonfirmasi.disabled = false;
    btnKonfirmasi.textContent = "Konfirmasi Hadir";
  }
}

// Scanner kamera
async function mulaiScan() {
  const readerEl = document.getElementById("reader");
  if (!html5Qr) html5Qr = new Html5Qrcode("reader");
  try {
    await html5Qr.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (decodedText) => {
        // QR berisi kode saja, atau link ?code=
        let kode = decodedText;
        try {
          if (decodedText.includes("code=")) {
            kode = new URL(decodedText).searchParams.get("code") || decodedText;
          }
        } catch (e) {}
        kodeInput.value = kode;
        stopScan();
        cekKode(kode);
      },
      () => {},
    );
  } catch (err) {
    alert(
      "Kamera tidak bisa dibuka. Izinkan akses kamera atau pakai input manual.",
    );
  }
}

async function stopScan() {
  try {
    if (html5Qr) await html5Qr.stop();
  } catch (e) {}
}

btnCek.addEventListener("click", () => cekKode(kodeInput.value));
kodeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") cekKode(kodeInput.value);
});
btnKonfirmasi.addEventListener("click", konfirmasiHadir);
btnCekLagi.addEventListener("click", () => {
  hasilBox.classList.add("hidden");
  kodeInput.value = "";
  kodeInput.focus();
  window.history.replaceState({}, "", window.location.pathname);
});
document.getElementById("btnMulaiScan").addEventListener("click", mulaiScan);
document.getElementById("btnStopScan").addEventListener("click", stopScan);
document.getElementById("btnRefresh").addEventListener("click", loadRekap);

loadRekap();
if (codeDariUrl) {
  kodeInput.value = codeDariUrl;
  cekKode(codeDariUrl);
}
