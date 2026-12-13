
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

// =====================================================
// 1. APP CONFIGURATION AND GLOBAL VARIABLES
// =====================================================

const $ = (id) => document.getElementById(id);

const configReady =
  firebaseConfig.apiKey !== "PASTE_YOUR_API_KEY_HERE" &&
  firebaseConfig.projectId !== "PASTE_YOUR_PROJECT_ID";

let auth;
let db;
let currentUser = null;
let currentProfile = null;
let reports = [];
let activeFilter = "all";
let reportType = "lost";
let authMode = "login";
let stopReports = null;

// =====================================================
// 2. UTILITY FUNCTIONS
// =====================================================

const emojiFor = (category) =>
  ({
    Electronics: "🎧",
    Accessories: "🔑",
    "Books & Notes": "📚",
    "Cards & ID": "🪪",
    Clothing: "🧥",
    Other: "📦",
  })[category] || "📦";

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]
  );

const dateText = (value) => {
  if (!value) return "Date not specified";

  const date =
    typeof value === "string"
      ? new Date(`${value}T00:00:00`)
      : value.toDate();

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");

  setTimeout(() => {
    $("toast").classList.remove("show");
  }, 2800);
}

function show(id) {
  $(id).classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function close(id) {
  $(id).classList.add("hidden");
  document.body.style.overflow = "";
}

// =====================================================
// 3. AUTHENTICATION MODAL
// =====================================================

function authModeSet(mode) {
  authMode = mode;

  $("authTitle").textContent =
    mode === "login"
      ? "Welcome to CampusFind"
      : "Create your student account";

  $("nameLabel").classList.toggle("hidden", mode === "login");
  $("authName").required = mode === "register";

  $("authSubmit").textContent =
    mode === "login"
      ? "Log in ↗"
      : "Create account ↗";

  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.authMode === mode);
  });
}

function openAuth(mode = "login") {
  authModeSet(mode);
  show("authModal");
}

// =====================================================
// 4. LOST AND FOUND REPORT MODAL
// =====================================================

function reportTypeSet(type) {
  reportType = type;

  $("reportTitle").textContent =
    type === "lost"
      ? "Report a lost item"
      : "Report a found item";

  document.querySelectorAll("[data-report-type]").forEach((button) => {
    button.classList.toggle("active", button.dataset.reportType === type);
  });
}

function openReport(type = "lost") {
  if (!currentUser) {
    openAuth();
    toast("Please sign in before submitting a report.");
    return;
  }

  reportTypeSet(type);

  $("itemDate").value = new Date().toISOString().slice(0, 10);

  show("reportModal");
}

// =====================================================
// 5. DISPLAY AND FILTER REPORTS
// =====================================================

function render() {
  const activeReports = reports.filter(
    (report) => report.status === "active"
  );

  const searchTerm = $("searchInput").value.trim().toLowerCase();
  const category = $("categoryFilter").value;

  const filteredReports = activeReports.filter((report) => {
    const matchesType =
      activeFilter === "all" || report.type === activeFilter;

    const matchesCategory =
      category === "all" || report.category === category;

    const searchableText = [
      report.name,
      report.location,
      report.description,
      report.category,
    ]
      .join(" ")
      .toLowerCase();

    return (
      matchesType &&
      matchesCategory &&
      searchableText.includes(searchTerm)
    );
  });

  // Update statistics

  $("totalCount").textContent = activeReports.length;

  $("lostCount").textContent = activeReports.filter(
    (report) => report.type === "lost"
  ).length;

  $("foundCount").textContent = activeReports.filter(
    (report) => report.type === "found"
  ).length;

  // Generate report cards

  $("itemsGrid").innerHTML = filteredReports
    .map((report) => {
      const isOwner =
        currentUser && report.ownerUid === currentUser.uid;

      const isAdmin = currentProfile?.role === "admin";

      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        report.contact || ""
      );

      const contact = isEmail
        ? `<a class="item-contact" href="mailto:${encodeURIComponent(
            report.contact
          )}?subject=${encodeURIComponent(
            `CampusFind: ${report.name}`
          )}">Contact reporter →</a>`
        : `<div class="item-contact">Contact: ${esc(
            report.contact
          )}</div>`;

      return `
        <article class="item-card">

          <div class="item-top">
            <span class="status ${report.type}">
              ${report.type === "lost" ? "LOST ITEM" : "FOUND ITEM"}
            </span>

            <span class="item-emoji">
              ${emojiFor(report.category)}
            </span>
          </div>

          <h3>${esc(report.name)}</h3>

          <p class="item-desc">
            ${esc(
              report.description ||
              "No additional description provided."
            )}
          </p>

          <div class="item-meta">
            <span>📍 ${esc(report.location)}</span>
            <span>◷ ${dateText(report.itemDate)}</span>
            <span>▦ ${esc(report.category)}</span>
          </div>

          ${contact}

          <div class="card-actions">

            ${
              isOwner
                ? `<button class="small-action" data-return="${report.id}">
                    ✓ Mark as returned
                  </button>`
                : ""
            }

            ${
              isAdmin
                ? `<button class="small-action danger" data-delete="${report.id}">
                    Remove listing
                  </button>`
                : ""
            }

          </div>

        </article>
      `;
    })
    .join("");

  $("emptyState").classList.toggle(
    "hidden",
    !currentUser || filteredReports.length > 0
  );
}

// =====================================================
// 6. FIRESTORE REPORT LISTENER
// =====================================================

function listenReports() {
  if (stopReports) {
    stopReports();
  }

  if (!currentUser) {
    reports = [];
    render();
    return;
  }

  const reportsRef = collection(db, "reports");

  const reportsQuery =
    currentProfile?.role === "admin"
      ? query(reportsRef, orderBy("createdAt", "desc"))
      : query(
          reportsRef,
          where("status", "==", "active"),
          orderBy("createdAt", "desc")
        );

  stopReports = onSnapshot(
    reportsQuery,

    (snapshot) => {
      reports = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));

      $("loadingState").classList.add("hidden");

      render();
    },

    (error) => {
      console.error(error);

      $("loadingState").classList.add("hidden");

      toast(
        "Unable to load reports. Check Firestore rules/index."
      );
    }
  );
}

// =====================================================
// 7. ERROR HANDLING
// =====================================================

function friendly(error) {
  const messages = {
    "auth/email-already-in-use":
      "This email already has an account. Try logging in.",

    "auth/invalid-email":
      "Enter a valid email address.",

    "auth/weak-password":
      "Use a password with at least 6 characters.",

    "auth/invalid-credential":
      "Email or password is incorrect.",

    "permission-denied":
      "Permission denied. Check your Firestore security rules.",
  };

  return (
    messages[error.code] ||
    error.message ||
    "Something went wrong."
  );
}

// =====================================================
// 8. LOGIN AND REGISTRATION
// =====================================================

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!configReady) {
    toast("Add your Firebase config in firebase-config.js first.");
    return;
  }

  const button = $("authSubmit");

  button.disabled = true;

  try {
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;

    if (authMode === "register") {
      const name = $("authName").value.trim();

      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(credential.user, {
        displayName: name,
      });

      await setDoc(
        doc(db, "users", credential.user.uid),
        {
          displayName: name,
          email,
          role: "student",
          createdAt: serverTimestamp(),
        }
      );

      toast("Account created. Welcome to CampusFind!");

    } else {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      toast("Signed in successfully.");
    }

    close("authModal");
    $("authForm").reset();

  } catch (error) {
    console.error(error);
    toast(friendly(error));

  } finally {
    button.disabled = false;
  }
});

// =====================================================
// 9. SUBMIT LOST OR FOUND REPORT
// =====================================================

$("reportForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) return;

  const button = $("reportSubmit");

  button.disabled = true;

  try {
    await addDoc(collection(db, "reports"), {
      type: reportType,
      name: $("itemName").value.trim(),
      category: $("itemCategory").value,
      location: $("itemLocation").value.trim(),
      itemDate: $("itemDate").value,
      description: $("itemDescription").value.trim(),
      contact: $("itemContact").value.trim(),

      ownerUid: currentUser.uid,

      ownerName:
        currentProfile?.displayName ||
        currentUser.displayName ||
        "Student",

      status: "active",

      createdAt: serverTimestamp(),
    });

    close("reportModal");

    $("reportForm").reset();

    toast("Your report is now shared with campus users.");

  } catch (error) {
    console.error(error);
    toast(friendly(error));

  } finally {
    button.disabled = false;
  }
});

// =====================================================
// 10. REPORT CARD ACTIONS
// =====================================================

$("itemsGrid").addEventListener("click", async (event) => {
  const returnButton = event.target.closest("[data-return]");
  const deleteButton = event.target.closest("[data-delete]");

  try {

    // Mark item as returned

    if (returnButton) {
      const report = reports.find(
        (item) => item.id === returnButton.dataset.return
      );

      if (!report || report.ownerUid !== currentUser?.uid) {
        return;
      }

      if (
        confirm(
          "Confirm this item has been returned to its owner?"
        )
      ) {
        await updateDoc(
          doc(db, "reports", report.id),
          {
            status: "returned",
            returnedAt: serverTimestamp(),
          }
        );

        toast(
          "Marked as returned and removed from active listings."
        );
      }
    }

    // Admin delete listing

    if (deleteButton && currentProfile?.role === "admin") {

      if (
        confirm(
          "Admin action: permanently remove this listing?"
        )
      ) {
        await deleteDoc(
          doc(db, "reports", deleteButton.dataset.delete)
        );

        toast("Listing removed.");
      }
    }

  } catch (error) {
    console.error(error);
    toast(friendly(error));
  }
});

// =====================================================
// 11. NAVIGATION AND LOGOUT
// =====================================================

$("authNav").addEventListener("click", async () => {

  if (currentUser) {

    try {
      await signOut(auth);

    } catch (error) {
      console.error(error);
      toast(friendly(error));
    }

  } else {
    openAuth();
  }
});

$("reportLostNav").addEventListener("click", () =>
  openReport("lost")
);

$("reportLostHero").addEventListener("click", () =>
  openReport("lost")
);

$("reportFoundHero").addEventListener("click", () =>
  openReport("found")
);

$("reportFoundCta").addEventListener("click", () =>
  openReport("found")
);

$("emptyReportBtn").addEventListener("click", () =>
  openReport("lost")
);

$("signInInline").addEventListener("click", () =>
  openAuth()
);

// Authentication mode buttons

document.querySelectorAll("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    authModeSet(button.dataset.authMode);
  });
});

// Report type buttons

document.querySelectorAll("[data-report-type]").forEach((button) => {
  button.addEventListener("click", () => {
    reportTypeSet(button.dataset.reportType);
  });
});

// Close modal buttons

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => {
    close(button.dataset.close);
  });
});

// Close modal by clicking outside

document.querySelectorAll(".modal-backdrop").forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      close(modal.id);
    }
  });
});

// Close modal using Escape key

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    document.querySelectorAll(".modal-backdrop").forEach((modal) => {
      close(modal.id);
    });
  }
});

// =====================================================
// 12. SEARCH AND FILTER FUNCTIONALITY
// =====================================================

$("searchInput").addEventListener("input", render);

$("categoryFilter").addEventListener("change", render);

document.querySelectorAll(".filter-tab").forEach((button) => {

  button.addEventListener("click", () => {

    activeFilter = button.dataset.filter;

    document.querySelectorAll(".filter-tab").forEach((tab) => {
      tab.classList.toggle("selected", tab === button);
    });

    render();
  });
});

// Reset filters

$("resetFilters").addEventListener("click", () => {

  $("searchInput").value = "";
  $("categoryFilter").value = "all";

  activeFilter = "all";

  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.classList.toggle(
      "selected",
      tab.dataset.filter === "all"
    );
  });

  render();
});

// Mobile menu

$("menuToggle").addEventListener("click", () => {
  $("mainNav").classList.toggle("open");
});

// =====================================================
// 13. FIREBASE INITIALIZATION
// =====================================================

if (!configReady) {

  $("loadingState").classList.add("hidden");

  $("signedOutNotice").classList.remove("hidden");

  $("signedOutNotice").innerHTML =
    'Firebase is not configured yet. Follow <b>SETUP_GUIDE.txt</b> and edit firebase-config.js.';

  $("authNav").textContent = "Setup required";

} else {

  const app = initializeApp(firebaseConfig);

  auth = getAuth(app);
  db = getFirestore(app);

  // ===================================================
  // 14. AUTHENTICATION STATE LISTENER
  // ===================================================

onAuthStateChanged(auth, async user => {
    currentUser = user;

    if (!user) {
        currentProfile = null;
        reports = [];

        $("authNav").textContent = "Login";
        $("signedOutNotice").classList.remove("hidden");
        $("loadingState").classList.add("hidden");

        if (stopReports) {
            stopReports();
            stopReports = null;
        }

        render();
        return;
    }

    $("signedOutNotice").classList.add("hidden");
    $("loadingState").classList.remove("hidden");

    try {
        const snap = await getDoc(doc(db, "users", user.uid));

        currentProfile = snap.exists()
            ? snap.data()
            : {
                displayName: user.displayName || "Student",
                role: "student"
            };

    } catch (err) {
        console.error("Profile error:", err);

        currentProfile = {
            displayName: user.displayName || "Student",
            role: "student"
        };

        toast("Profile could not load. Check Firestore rules.");
    }

    const username =
        currentProfile.displayName ||
        user.displayName ||
        user.email?.split("@")[0] ||
        "Student";

    $("authNav").textContent =
        currentProfile.role === "admin"
            ? username + " · Admin"
            : username;

    listenReports();
});
}
