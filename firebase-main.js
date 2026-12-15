import { auth, db } from "./auth/firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { doc, getDoc, runTransaction, collection, query, orderBy, limit, onSnapshot, } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { playReplay } from "./script.js";

// Auth
let currentUser = null;

const logInButton = document.querySelector("#log-in");
const logOutButton = document.querySelector("#log-out")
const authCantText = document.querySelector("#auth-cant-text");

onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    logInButton.style.display = "none";
    logOutButton.style.display = "block";
    const userRef = doc(db, "users", user.uid);
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
      window.location.replace("./auth/username.html");
    }
  } else {
    logInButton.style.display = "block";
    logOutButton.style.display = "none";
  }
})

function logOut(gameState) {
  if (gameState === "titleScreen") {
    signOut(auth).then(() => {
    }).catch(error => {
      const errorMessage = error.message;
      alert(errorMessage);
    })
  } else {
    authCantText.textContent = "Cannot log out while in game. Reset to log out."
    setTimeout(() => {
      authCantText.textContent = "";
    }, 3000)
  }
}

function logIn(gameState) {
  if (gameState === "titleScreen") {
    window.location.href = "./auth/login.html"
  } else {
    authCantText.textContent = "Cannot log in while in game. Reset to log in."
    setTimeout(() => {
      authCantText.textContent = "";
    }, 3000)
  }
}

async function uploadScore(score, replayAppleArr, replayBuffer, replayBufferClicks, gameMode) {
  if (!currentUser) {
    return;
  }
  const uid = currentUser.uid;
  const todayUTC = new Date().toISOString().slice(0, 10);
  const userRef = doc(db, "users", uid);
  const todayScoreRef = gameMode == "filtered" ? doc(db, "highScores", todayUTC, "scores", uid) : doc(db, "highScoresClassic", todayUTC, "scores", uid);
  const allTimeScoreRef = gameMode == "filtered" ? doc(db, "highScores", "allTime", "scores", uid) : doc(db, "highScoresClassic", "allTime", "scores", uid)
  let username = null;
  let todayScore = 0;
  let allTimeScore = 0;
  try {
      await runTransaction(db, async (transaction) => {
        const userSnapshot = await transaction.get(userRef);
        const todayScoreSnapshot = await transaction.get(todayScoreRef);
        const allTimeScoreSnapshot = await transaction.get(allTimeScoreRef);
  
        if (userSnapshot.exists()) {
          username = userSnapshot.data().username;
          if (username == null) {
            return;
          }
        } else {
          return;
        }

        if (todayScoreSnapshot.exists()) {
          todayScore = todayScoreSnapshot.data().score;
        }


        if (allTimeScoreSnapshot.exists()) {
          allTimeScore = allTimeScoreSnapshot.data().score;
        }

        if (score > todayScore) {
          transaction.set(todayScoreRef, {username, score, replayAppleArr, replayBuffer, replayBufferClicks});
        }

        if (score > allTimeScore) {
          transaction.set(allTimeScoreRef, {username, score, replayAppleArr, replayBuffer, replayBufferClicks});
        }
      });
    } catch (e) {
      alert("Score upload failed");
    }
}

// Leaderboards
const allTimeQuery = query(
  collection(db, "highScores", "allTime", "scores"),
  orderBy("score", "desc"),
  limit(10),
);


const todayQuery = query(
  collection(db, "highScores", new Date().toISOString().slice(0, 10), "scores"),
  orderBy("score", "desc"),
  limit(10),
);

const allTimeClassicQuery = query(
  collection(db, "highScoresClassic", "allTime", "scores"),
  orderBy("score", "desc"),
  limit(10),
);

const todayClassicQuery = query(
  collection(db, "highScoresClassic", new Date().toISOString().slice(0, 10), "scores"),
  orderBy("score", "desc"),
  limit(10),
);

let unsubscribeAllTime = null;
let unsubscribeToday = null;
let unsubscribeAllTimeClassic = null;
let unsubscribeTodayClassic = null;

function subscribeLeaderboards(mode) {
  if (mode == "filtered") {
    if (!unsubscribeAllTime) {
      unsubscribeAllTime = onSnapshot(
        allTimeQuery,
        (snapshot) => updateLeaderboard(snapshot, "#all-time-leaderboard"),
        (error) => {
          alert(error);
        }
      );
    }
    if (!unsubscribeToday) {
      unsubscribeToday = onSnapshot(
        todayQuery,
        (snapshot) => updateLeaderboard(snapshot, "#today-leaderboard"),
        (error) => {
          alert(error);
        }
      );
    }
  } else if (mode == "classic") {
    if (!unsubscribeAllTimeClassic) {
      unsubscribeAllTimeClassic = onSnapshot(
        allTimeClassicQuery,
        (snapshot) => updateLeaderboard(snapshot, "#all-time-leaderboard"),
        (error) => {
          alert(error);
        }
      );
    }
    if (!unsubscribeTodayClassic) {
      unsubscribeTodayClassic = onSnapshot(
        todayClassicQuery,
        (snapshot) => updateLeaderboard(snapshot, "#today-leaderboard"),
        (error) => {
          alert(error);
        }
      );
    }
  }
}

function unsubscribeLeaderboards(mode) {
  if (mode == "filtered") {
    if (unsubscribeAllTime) {
      unsubscribeAllTime();
      unsubscribeAllTime = null;
    }
    if (unsubscribeToday) {
      unsubscribeToday();
      unsubscribeToday = null;
    }
  } else if (mode == "classic") {
    if (unsubscribeAllTimeClassic) {
      unsubscribeAllTimeClassic();
      unsubscribeAllTimeClassic = null;
    }
    if (unsubscribeTodayClassic) {
      unsubscribeTodayClassic();
      unsubscribeTodayClassic = null;
    }
  }
}

function updateLeaderboard(snapshot, leaderboardSelector) {
  const topScores = snapshot.docs.map((doc) => doc.data());
  let position = 1;
  const leaderboard = document.querySelector(leaderboardSelector)
  leaderboard.replaceChildren();
  
  const topLeaderboard = document.createElement("div");
  topLeaderboard.classList.add("top-leaderboard");
  const topText = document.createElement("span");
  topText.textContent = leaderboardSelector == "#all-time-leaderboard" ? "All Time" : "Today";
  topLeaderboard.appendChild(topText);
  leaderboard.appendChild(topLeaderboard);


  for (const topScore of topScores) {
    const username = topScore.username;
    const aScore = topScore.score;
    const leaderboardElement = document.createElement("div");
    leaderboardElement.classList.add("leaderboard-element");
    const leaderboardElement2 = document.createElement("div");
    leaderboardElement2.classList.add("leaderboard-element2");
    const leaderboardElement3 = document.createElement("div");
    leaderboardElement3.classList.add("leaderboard-element3");
    const posSpan = document.createElement("span");
    posSpan.classList.add("pos-span");
    posSpan.textContent = position++;
    const userSpan = document.createElement("span");
    userSpan.classList.add("user-span");
    userSpan.textContent = username;
    const scoreSpan = document.createElement("span");
    scoreSpan.textContent = aScore;
    const replaySpan = document.createElement("span");
    replaySpan.classList.add("replay-span");
    replaySpan.textContent = "View"
    replaySpan.addEventListener("click", (e) => {
      const inGame = playReplay(topScore);
      if (inGame) {
        authCantText.textContent = "Cannot load replay while in game. Reset to lead replay.";
        setTimeout(() => {
          authCantText.textContent = "";
        }, 3000)
      }
    });
    leaderboardElement2.appendChild(posSpan);
    leaderboardElement2.appendChild(userSpan);
    leaderboardElement3.appendChild(scoreSpan);
    leaderboardElement3.appendChild(replaySpan);
    leaderboard.appendChild(leaderboardElement);
    leaderboardElement.appendChild(leaderboardElement2)
    leaderboardElement.appendChild(leaderboardElement3)
  }
}


export {uploadScore, subscribeLeaderboards, unsubscribeLeaderboards, logOut, logIn};