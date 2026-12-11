import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { runTransaction, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

let currentUser = null;
let usernameSuccess = false;

const form = document.querySelector("#username");
const errorText = document.querySelector("#usernameError");

// Need to add some client side verification for descriptive error messages
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (currentUser == null) {
    console.log(whatup);
    return;
  }
  console.log("whatup 2")
  const uid = currentUser.uid;
  const formData = new FormData(e.target);
  const username = formData.get("username").trim();

  // Client side username validation
  console.log(username)
  if (!(username.length >= 1 && username.length <= 16)) {
    console.log("enter check")
    errorText.textContent = "Username must be between 1 and 16 characters"
    return;
  } else if (!(/^[a-zA-Z0-9_-]+$/.test(username))) {
    errorText.textContent = "Username can only contain letters, numbers, hyphens, and underscores"
    return;
  }

  const docUsername = username.toLowerCase();
  const usernameRef = doc(db, "usernames", docUsername);
  const userRef = doc(db, "users", uid)

  try {
    await runTransaction(db, async (transaction) => {
      const usernameSnapshot = await transaction.get(usernameRef);

      if (usernameSnapshot.exists()) {
        errorText.textContent = "Username already exists.";
        return;
      }

      transaction.set(usernameRef, {uid});
      transaction.set(userRef, {username});
      usernameSuccess = true;
    });
    if (usernameSuccess) {
      window.location.replace("index.html");
    }
  } catch (e) {
    errorText.textContent = "Invalid username"
    console.log(e.code);
  }
})

onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;

    const userRef = doc(db, "users", user.uid);
    const userSnapshot = await getDoc(userRef);

    if (userSnapshot.exists()) {
      window.location.replace("index.html");
    }
  } else {
    window.location.replace("index.html");
  }
});