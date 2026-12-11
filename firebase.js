
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCXkTJ4fx_PSh06TLV7qDNUSMHPYjF0O9o",
  authDomain: "notes-hub-1114e.firebaseapp.com",
  databaseURL: "https://notes-hub-1114e-default-rtdb.firebaseio.com",
  projectId: "notes-hub-1114e",
  storageBucket: "notes-hub-1114e.firebasestorage.app",
  messagingSenderId: "369988680992",
  appId: "1:369988680992:web:45ed6fdc7f30e55132ab45",
  measurementId: "G-PHHJXJFG8Q"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
const auth = getAuth(app);

// Google Login Provider
const googleProvider = new GoogleAuthProvider();

// Initialize Firestore Database
const db = getFirestore(app);

// Export Firebase services
export {
  app,
  auth,
  googleProvider,
  db
};
