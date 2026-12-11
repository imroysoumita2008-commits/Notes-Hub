
import { auth, googleProvider, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";


// =====================================
// ELEMENTS
// =====================================

const authPage = document.getElementById("authPage");
const dashboard = document.getElementById("dashboard");

const authForm = document.getElementById("authForm");
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const authSubmit = document.getElementById("authSubmit");
const authMessage = document.getElementById("authMessage");

const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const googleLogin = document.getElementById("googleLogin");
const logoutButton = document.getElementById("logout");

const notesContainer = document.getElementById("notesContainer");
const searchInput = document.getElementById("searchInput");

const createNoteButton = document.getElementById("createNote");
const editorPanel = document.getElementById("editorPanel");

const noteTitle = document.getElementById("noteTitle");
const noteContent = document.getElementById("noteContent");
const noteCategory = document.getElementById("noteCategory");

const closeEditor = document.getElementById("closeEditor");
const deleteNoteButton = document.getElementById("deleteNote");
const pinNoteButton = document.getElementById("pinNote");

const categoryList = document.getElementById("categoryList");
const addCategoryButton = document.getElementById("addCategory");

const themeToggle = document.getElementById("themeToggle");
const welcomeText = document.getElementById("welcomeText");
const saveStatus = document.getElementById("saveStatus");


// =====================================
// GLOBAL VARIABLES
// =====================================

let currentUser = null;
let currentNoteId = null;
let notes = [];
let categories = ["General"];
let currentFilter = "all";
let isSignup = false;
let saveTimer = null;
let unsubscribeNotes = null;


// =====================================
// FIRESTORE PATHS
// =====================================

function notesCollection() {
    return collection(
        db,
        "users",
        currentUser.uid,
        "notes"
    );
}

function noteDocument(id) {
    return doc(
        db,
        "users",
        currentUser.uid,
        "notes",
        id
    );
}

function userDocument() {
    return doc(db, "users", currentUser.uid);
}


// =====================================
// AUTHENTICATION TABS
// =====================================

loginTab.addEventListener("click", () => {
    isSignup = false;
    updateAuthForm();
});

signupTab.addEventListener("click", () => {
    isSignup = true;
    updateAuthForm();
});

function updateAuthForm() {

    loginTab.classList.toggle("active", !isSignup);
    signupTab.classList.toggle("active", isSignup);

    nameInput.classList.toggle("hidden", !isSignup);
    nameInput.required = isSignup;

    authSubmit.textContent = isSignup
        ? "Create Account"
        : "Login";

    authMessage.textContent = "";
}


// =====================================
// EMAIL AUTHENTICATION
// =====================================

authForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    authSubmit.disabled = true;
    authMessage.textContent = "Please wait...";

    try {

        if (isSignup) {

            const name = nameInput.value.trim();

            if (!name) {
                throw new Error("Please enter your name.");
            }

            const result =
                await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            await updateProfile(result.user, {
                displayName: name
            });

        } else {

            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

        }

    } catch (error) {

        authMessage.textContent = error.message;

    } finally {

        authSubmit.disabled = false;

    }

});


// =====================================
// GOOGLE LOGIN
// =====================================

googleLogin.addEventListener("click", async () => {

    googleLogin.disabled = true;
    authMessage.textContent = "Connecting to Google...";

    try {

        await signInWithPopup(auth, googleProvider);

    } catch (error) {

        authMessage.textContent = error.message;

    } finally {

        googleLogin.disabled = false;

    }

});


// =====================================
// AUTH STATE
// =====================================

onAuthStateChanged(auth, async (user) => {

    currentUser = user;

    if (user) {

        authPage.classList.add("hidden");
        dashboard.classList.remove("hidden");

        welcomeText.textContent =
            "Welcome back, " +
            (user.displayName || user.email) + "!";

        await loadCategories();
        listenToNotes();

    } else {

        authPage.classList.remove("hidden");
        dashboard.classList.add("hidden");
        editorPanel.classList.add("hidden");

        if (unsubscribeNotes) {
            unsubscribeNotes();
            unsubscribeNotes = null;
        }

        notes = [];
        currentNoteId = null;

    }

});


// =====================================
// LOGOUT
// =====================================

logoutButton.addEventListener("click", async () => {

    try {

        await signOut(auth);

    } catch (error) {

        alert(error.message);

    }

});


// =====================================
// LOAD CATEGORIES
// =====================================

async function loadCategories() {

    const snapshot = await getDoc(userDocument());

    if (snapshot.exists()) {

        const savedCategories = snapshot.data().categories;

        if (Array.isArray(savedCategories)) {
            categories = [...new Set([
                "General",
                ...savedCategories
            ])];
        }

    } else {

        await setDoc(userDocument(), {
            categories: ["General"]
        });

    }

    renderCategories();
    updateCategorySelect();

}


// =====================================
// ADD CATEGORY
// =====================================

addCategoryButton.addEventListener("click", async () => {

    const category = prompt("Enter category name:");

    if (!category || !category.trim()) return;

    const cleanCategory = category.trim();

    if (categories.some(
        item => item.toLowerCase() === cleanCategory.toLowerCase()
    )) {
        alert("This category already exists.");
        return;
    }

    categories.push(cleanCategory);

    try {

        await setDoc(userDocument(), {
            categories: categories
        }, { merge: true });

        renderCategories();
        updateCategorySelect();

    } catch (error) {

        alert(error.message);

    }

});


// =====================================
// RENDER CATEGORIES
// =====================================

function renderCategories() {

    categoryList.innerHTML = "";

    categories.forEach(category => {

        const button = document.createElement("button");

        button.textContent = "📁 " + category;

        button.addEventListener("click", () => {

            currentFilter = category;
            renderNotes();

        });

        categoryList.appendChild(button);

    });

}

function updateCategorySelect() {

    const previous = noteCategory.value;

    noteCategory.innerHTML = "";

    categories.forEach(category => {

        const option = document.createElement("option");

        option.value = category;
        option.textContent = category;

        noteCategory.appendChild(option);

    });

    if (categories.includes(previous)) {
        noteCategory.value = previous;
    }

}


// =====================================
// REAL-TIME NOTES LISTENER
// =====================================

function listenToNotes() {

    if (unsubscribeNotes) {
        unsubscribeNotes();
    }

    unsubscribeNotes = onSnapshot(
        notesCollection(),

        snapshot => {

            notes = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            renderNotes();

        },

        error => {

            console.error("Firestore error:", error);
            alert("Could not load notes: " + error.message);

        }
    );

}


// =====================================
// SAFE RICH TEXT SANITIZER
// =====================================

function sanitizeHTML(html) {

    const allowedTags = [
        "B", "STRONG", "I", "EM", "U",
        "P", "BR", "UL", "OL", "LI",
        "BLOCKQUOTE"
    ];

    const parser = new DOMParser();

    const parsed = parser.parseFromString(
        html,
        "text/html"
    );

    function cleanNode(node) {

        const fragment = document.createDocumentFragment();

        node.childNodes.forEach(child => {

            if (child.nodeType === Node.TEXT_NODE) {

                fragment.appendChild(
                    document.createTextNode(child.textContent)
                );

            } else if (child.nodeType === Node.ELEMENT_NODE) {

                const tag = child.tagName;

                const cleanChildren = cleanNode(child);

                if (allowedTags.includes(tag)) {

                    const safeElement = document.createElement(
                        tag.toLowerCase()
                    );

                    safeElement.appendChild(cleanChildren);
                    fragment.appendChild(safeElement);

                } else {

                    fragment.appendChild(cleanChildren);

                }

            }

        });

        return fragment;

    }

    const output = document.createElement("div");

    output.appendChild(cleanNode(parsed.body));

    return output.innerHTML;

}


// =====================================
// RENDER NOTES
// =====================================

function renderNotes() {

    notesContainer.innerHTML = "";

    let filtered = [...notes];

    // Category filter

    if (currentFilter === "pinned") {

        filtered = filtered.filter(note => note.isPinned);

    } else if (currentFilter !== "all") {

        filtered = filtered.filter(
            note => note.category === currentFilter
        );

    }

    // Search filter

    const search = searchInput.value.toLowerCase().trim();

    if (search) {

        filtered = filtered.filter(note => {

            const title = (note.title || "").toLowerCase();

            const text = getPlainText(
                note.content || ""
            ).toLowerCase();

            return title.includes(search) ||
                text.includes(search);

        });

    }

    // Pinned notes first

    filtered.sort((a, b) =>
        Number(b.isPinned) - Number(a.isPinned)
    );

    if (filtered.length === 0) {

        const empty = document.createElement("div");

        empty.className = "empty-state";

        empty.innerHTML = `
            <h2>No notes found</h2>
            <p>Create a note or change your search.</p>
        `;

        notesContainer.appendChild(empty);

        return;

    }

    filtered.forEach(note => {

        const card = document.createElement("article");

        card.className = "note-card";

        const title = document.createElement("h3");
        title.textContent = note.title || "Untitled note";

        const preview = document.createElement("p");
        preview.textContent = getPlainText(
            note.content || ""
        ).slice(0, 110) || "No content yet.";

        const meta = document.createElement("div");
        meta.className = "note-meta";

        meta.textContent =
            (note.isPinned ? "📌 Pinned · " : "") +
            (note.category || "General");

        card.append(title, preview, meta);

        card.addEventListener("click", () => {
            openEditor(note);
        });

        notesContainer.appendChild(card);

    });

}

function getPlainText(html) {

    const element = document.createElement("div");

    element.innerHTML = sanitizeHTML(html);

    return element.textContent || "";

}


// =====================================
// SEARCH
// =====================================

searchInput.addEventListener("input", renderNotes);


// =====================================
// FILTER BUTTONS
// =====================================

document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {

        currentFilter = button.dataset.category;

        document.querySelectorAll(".nav-item").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        renderNotes();

    });

});


// =====================================
// CREATE NEW NOTE
// =====================================

createNoteButton.addEventListener("click", async () => {

    try {

        const newNote = {
            title: "",
            content: "",
            category: "General",
            isPinned: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };

        const noteRef = doc(notesCollection());

        await setDoc(noteRef, newNote);

        currentNoteId = noteRef.id;

        openEditor({
            id: noteRef.id,
            ...newNote
        });

    } catch (error) {

        alert("Could not create note: " + error.message);

    }

});


// =====================================
// OPEN EDITOR
// =====================================

function openEditor(note) {

    currentNoteId = note.id;

    noteTitle.value = note.title || "";

    noteContent.innerHTML = sanitizeHTML(
        note.content || ""
    );

    noteCategory.value = note.category || "General";

    pinNoteButton.textContent =
        note.isPinned ? "Unpin" : "Pin";

    editorPanel.classList.remove("hidden");

    saveStatus.textContent = "Ready";

}


// =====================================
// CLOSE EDITOR
// =====================================

closeEditor.addEventListener("click", () => {

    editorPanel.classList.add("hidden");

    currentNoteId = null;

});


// =====================================
// AUTO SAVE
// =====================================

function scheduleSave() {

    if (!currentNoteId || !currentUser) return;

    clearTimeout(saveTimer);

    saveStatus.textContent = "Unsaved changes...";

    saveTimer = setTimeout(saveNote, 800);

}

async function saveNote() {

    if (!currentNoteId || !currentUser) return;

    const noteId = currentNoteId;

    const data = {
        title: noteTitle.value.trim(),
        content: sanitizeHTML(noteContent.innerHTML),
        category: noteCategory.value,
        updatedAt: serverTimestamp()
    };

    saveStatus.textContent = "Saving...";

    try {

        await updateDoc(noteDocument(noteId), data);

        saveStatus.textContent = "All changes saved";

    } catch (error) {

        console.error(error);

        saveStatus.textContent = "Save failed. Please retry.";

    }

}

noteTitle.addEventListener("input", scheduleSave);
noteContent.addEventListener("input", scheduleSave);
noteCategory.addEventListener("change", scheduleSave);


// =====================================
// PIN / UNPIN
// =====================================

pinNoteButton.addEventListener("click", async () => {

    if (!currentNoteId) return;

    const note = notes.find(
        item => item.id === currentNoteId
    );

    if (!note) return;

    try {

        await updateDoc(
            noteDocument(currentNoteId),
            {
                isPinned: !note.isPinned,
                updatedAt: serverTimestamp()
            }
        );

        pinNoteButton.textContent =
            !note.isPinned ? "Unpin" : "Pin";

    } catch (error) {

        alert(error.message);

    }

});


// =====================================
// DELETE NOTE
// =====================================

deleteNoteButton.addEventListener("click", async () => {

    if (!currentNoteId) return;

    const confirmed = confirm(
        "Are you sure you want to delete this note?"
    );

    if (!confirmed) return;

    try {

        clearTimeout(saveTimer);

        await deleteDoc(noteDocument(currentNoteId));

        currentNoteId = null;

        editorPanel.classList.add("hidden");

    } catch (error) {

        alert(error.message);

    }

});


// =====================================
// RICH TEXT EDITOR
// =====================================

document.querySelectorAll("[data-command]").forEach(button => {

    button.addEventListener("mousedown", event => {
        event.preventDefault();
    });

    button.addEventListener("click", () => {

        const command = button.dataset.command;

        noteContent.focus();

        document.execCommand(
            command,
            false,
            null
        );

        scheduleSave();

    });

});


// =====================================
// DARK MODE
// =====================================

const savedTheme = localStorage.getItem("notesHubTheme");

if (savedTheme === "dark") {

    document.body.classList.add("dark");

}

function updateThemeButton() {

    themeToggle.textContent =
        document.body.classList.contains("dark")
            ? "☀️ Light Mode"
            : "🌙 Dark Mode";

}

updateThemeButton();

themeToggle.addEventListener("click", () => {

    document.body.classList.toggle("dark");

    const theme = document.body.classList.contains("dark")
        ? "dark"
        : "light";

    localStorage.setItem("notesHubTheme", theme);

    updateThemeButton();

});


// =====================================
// INITIALIZE
// =====================================

updateAuthForm();

console.log("NOTES HUB initialized successfully!");
