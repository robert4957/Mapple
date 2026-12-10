// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBIorqMRUgXgI5jKi1E1i7B9SD0Q5ElVLg",
  authDomain: "mapple-a2611.firebaseapp.com",
  projectId: "mapple-a2611",
  storageBucket: "mapple-a2611.firebasestorage.app",
  messagingSenderId: "1006464147476",
  appId: "1:1006464147476:web:ff0eab527612a2b393c701"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export {app, auth, db};