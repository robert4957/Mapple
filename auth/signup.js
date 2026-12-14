import { auth } from "./firebase-config.js";
import { createUserWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

const form = document.querySelector("#auth");
const errorText = document.querySelector("#authError");

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const formData = new FormData(e.target);
  const email = formData.get("email");
  const password = formData.get("password");

  if (password.length < 6) {
    errorText.textContent = "Password must be at least 6 characters.";
    return;
  }

  createUserWithEmailAndPassword(auth, email, password).then((userCredential) => {
    const user = userCredential.user;
    window.location.replace("username.html")
  }).catch((error) => {
    const errorCode = error.code;
    const errorMessage = error.message;
    console.log(errorCode);
    if (errorCode == "auth/email-already-in-use") {
      errorText.textContent = "Email already in use";
    } else {
      errorText.textContent = errorMessage;
    }
  });
  
})

onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.replace("../game/index.html");
  }
})