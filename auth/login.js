import { auth } from "./firebase-config.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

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

  signInWithEmailAndPassword(auth, email, password).then((userCredential) => {
    const user = userCredential.user;
  }).catch((error) => {
    const errorCode = error.code;
    const errorMessage = error.message;
    if (errorCode === "auth/invalid-credential") {
      errorText.textContent = "Incorrect email or password."
    } else {
      errorText.textContent = errorMessage;
    }
  })
  
})

onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.replace("../game/index.html");
  }
})