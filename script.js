// Firebase
import { uploadScore, subscribeLeaderboards, unsubscribeLeaderboards, logOut, logIn } from "./firebase-main.js";

// Initial setup

// Wait for images to load
async function loadImages() {
  await Promise.all(
    Array.from(document.images).map((image) => {
      if (image.complete) {return Promise.resolve();}
      return new Promise((resolve) => image.addEventListener("load", resolve));
    }),
  );
}
await loadImages();

// Preload all fonts drawn on canvas to prevent incorrect text offset
await Promise.all([document.fonts.load("bold 64px tinos"), document.fonts.load("bold 36px tinos"), document.fonts.load("bold 30px tinos")]);

// Canvas constants
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");


// Sound control
const song = new Audio("./assets/fruit_song.mp3");
song.loop = true;
const clickSound = new Audio("./assets/click.mp3");

const muteMusicCheckbox = document.querySelector("#mute-music");
muteMusicCheckbox.addEventListener("change", (e) => {
  if(!e.target.checked) {
    song.muted = true;
  } else {
    song.currentTime = 0;
    song.muted = false;
  }
});

const volumeSlider = document.querySelector("#volume");
volumeSlider.addEventListener('input', (e) => {
  volume = e.target.value;
  song.volume = volume;
  clickSound.volume = volume;
});

let volume = volumeSlider.value;
song.volume = volume;
clickSound.volume = volume;

if (muteMusicCheckbox.checked) {
  song.muted = false;
} else {
  song.muted = true;
}

// Adding sounds to some buttons
document.querySelector("#switch").addEventListener("click", (e) => {
  clickSound.currentTime = 0;
  clickSound.play();
});

document.querySelector("#mute-music").addEventListener("click", (e) => {
  clickSound.currentTime = 0;
  clickSound.play();
})


// Game constants and variables
const APPLE_SIZE = 64;
const CANVAS_WIDTH = 1440;
const CANVAS_HEIGHT  = 940;
const FILTER = 780;
const FRUIT_COLUMNS = 17;
const FRUIT_ROWS = 10;
const GAME_MODE = Object.freeze({
  CLASSIC: "classic",
  FILTERED: "filtered",
})
const GAME_STATE = Object.freeze({
  TITLE_SCREEN: "titleScreen",
  PLAYING: "playing",
  GAME_OVER: "gameOver",
  REPLAY: "replay",
  SAVING_REPLAY: "savingReplay",
});
let score = 0;
let gameMode = GAME_MODE.FILTERED;
let gameState = GAME_STATE.TITLE_SCREEN;
let finalTime = null; // Use if the player gets a full clear.
let gameClock = 0;
let replayClock = 0;
let startTime = Date.now();
let selector = {
  xStart: null,
  yStart: null,
  xEnd: null,
  yEnd: null,
  draw: false,
};


// Apple management
let appleArr = [];
const AppleSeperation = APPLE_SIZE + 3;
const StartPosition = [(CANVAS_WIDTH - AppleSeperation * FRUIT_COLUMNS) / 2, (CANVAS_HEIGHT - AppleSeperation * FRUIT_ROWS) / 2];
const appleTexture = document.querySelector("#apple");
const appleTextureSelected = document.querySelector("#apple-selected");

class Apple {
  constructor(number, xPos, yPos) {
    this.active = true;
    this.draw = true;
    this.selected = false;
    this.number = number;
    this.xPos = xPos;
    this.yPos = yPos;
    this.xCollision = xPos + APPLE_SIZE / 2;
    this.yCollision = yPos + APPLE_SIZE / 2;
    this.xVel = Math.floor(Math.random() * 3001) - 1500;
    this.yVel = -Math.floor(Math.random() * 1001) - 500;
    this.spin = this.xVel / 100;
    this.angle = 0;
  }
}

function createAppleArray() {
  const appleArr = [];
  while (true) {
    appleArr.length = 0;
    let sum = 0;
    for (let y = 0; y < FRUIT_ROWS; y++) {
      const row = [];
      for (let x = 0; x < FRUIT_COLUMNS; x++) {
        const xPos = StartPosition[0] + AppleSeperation * x;
        const yPos = StartPosition[1] + AppleSeperation * y;
        let number = Math.floor(Math.random() * 9) + 1;
        if (y === FRUIT_ROWS - 1 && x === FRUIT_COLUMNS - 1) { // Last apple
          number = 10 - sum % 10;
        }
        row.push(new Apple(number, xPos, yPos));
        sum += number;
      }
      appleArr.push(row);
    }
    if (appleArr[FRUIT_ROWS - 1][FRUIT_COLUMNS - 1].number !== 10) {
      if (gameMode === GAME_MODE.CLASSIC) {
        break;
      } else if (gameMode === GAME_MODE.FILTERED && sum <= FILTER) {
        break;
      }
    }
  }
  return appleArr;
}


// Replay management
let replayBuffer = resetBuffer();
let replayBufferClicks = resetBuffer();
let replayAppleArr  = null;

function resetBuffer() {
  const buffer = [];
  for (let i = 0; i < 120; i++) {
    buffer.push([]);
  }
  return buffer;
}

function fixReplayBufferSize(buffer) {
  const n = buffer.length;

  if (n <= 60) {
    return buffer;
  }

  const newBuffer = [];
  const step = (n - 1) / (60 - 1);

  for (let i = 0; i < 60; i++) {
    const index = Math.round(i * step);
    newBuffer.push(buffer[index]);
  }

  return newBuffer;
}

function fixReplayAppleArray(arr) {
  arr = [...arr]
  const newArr = [];
  for (let y = 0; y < FRUIT_ROWS; y++) {
    const row = [];
    for (let x = 0; x < FRUIT_COLUMNS; x++) {
      row.push(arr.shift());
    }
    newArr.push(row);
  }
  return newArr;
}

function playReplay(topScore) {
  if (gameState === GAME_STATE.PLAYING || gameState === GAME_STATE.REPLAY) {
    return true;
  }
  resetVariablesForGame(GAME_STATE.REPLAY, topScore);
  return false;
}

export {playReplay};


// Selector management
function updateSelector(e) {
  // Scaling because css makes canvas display differently from internal size
  if (gameState === GAME_STATE.PLAYING) {
    const scaleX = canvas.width / canvas.clientWidth;
    const scaleY = canvas.height / canvas.clientHeight;
    if (!selector.draw) {
      selector.xStart = e.offsetX * scaleX;
      selector.yStart = e.offsetY * scaleY;
      selector.draw = true;
    }
    selector.xEnd = e.offsetX * scaleX;
    selector.yEnd = e.offsetY * scaleY;
    replayBuffer[Math.floor(gameClock / 1000)].push({time: gameClock, ...selector})
  }
}

function checkCollision(remove) {
  if (gameState === GAME_STATE.GAME_OVER) {
    return false;
  }
  let [xStart, xEnd] = (selector.xStart < selector.xEnd)
  ? [selector.xStart, selector.xEnd]
  : [selector.xEnd, selector.xStart];

  let [yStart, yEnd] = (selector.yStart < selector.yEnd)
  ? [selector.yStart, selector.yEnd]
  : [selector.yEnd, selector.yStart];

  const selectedApples = appleArr.flat().filter((apple) => apple.active && apple.xCollision >= xStart && apple.xCollision <= xEnd && apple.yCollision >= yStart && apple.yCollision <= yEnd);
  const sum = selectedApples.reduce((runningSum, apple) => runningSum + apple.number, 0);


  appleArr.flat().forEach(apple => {
    apple.selected = false;
  });

  selectedApples.forEach(apple => {
    apple.selected = true;
  });

  
  if (sum === 10) {
    if (remove) {
      clickSound.currentTime = 0;
      clickSound.play()
      let previous = null;
      selectedApples.forEach((apple) => {
        if (previous) {
          apple.xVel = Math.sign(apple.xVel) === Math.sign(previous.xVel) ? -apple.xVel : apple.xVel;
        }
        previous = apple;
        apple.active = false;
        score++;
      });
    }
    return true;
  }
  return false
}

function removeSelector() {
  // Check if fruit selection sums to 10
  if (gameState === GAME_STATE.PLAYING) {
    replayBufferClicks[Math.floor(gameClock / 1000)].push({time: gameClock, ...selector});
  }
  checkCollision(true);
  appleArr.flat().forEach(apple => {
    apple.selected = false;
  });
  selector.draw = false;
  canvas.removeEventListener("pointermove", updateSelector);
  document.removeEventListener("pointerup", removeSelector);
}

canvas.addEventListener("pointerdown", (e) => {
  canvas.addEventListener("pointermove", updateSelector);
  document.addEventListener("pointerup", removeSelector); // On document so selector doesnt behave weirdly when leaving canvas
});


// Game state management
function resetVariablesForGame(state, topScore) {
  if (state === GAME_STATE.PLAYING) {
    appleArr = createAppleArray();
    replayAppleArr = structuredClone(appleArr);
    replayBuffer = resetBuffer();
    replayBufferClicks = resetBuffer();
  } else if (state === GAME_STATE.REPLAY) {
    appleArr = structuredClone(fixReplayAppleArray(topScore.replayAppleArr));
    replayBuffer = topScore.replayBuffer;
    replayBufferClicks = topScore.replayBufferClicks;
  }
  gameState = state
  startTime = Date.now();
  replayClock = startTime;
  score = 0;
  song.currentTime = 0;
  clickSound.currentTime = 0;
  clickSound.play();
  song.play();
  scoreAccel = CANVAS_HEIGHT * 4;
  scoreHeight = 0;
  selector = {
    xStart: null,
    yStart: null,
    xEnd: null,
    yEnd: null,
    draw: false,
  }
}

function changeGameState(e) {
  // Scaling because css makes canvas half size
    const scaleX = canvas.width / canvas.clientWidth;
    const scaleY = canvas.height / canvas.clientHeight;
    ctx.font = "bold 64px tinos"
    const playWidth = ctx.measureText("Play").width;
    const xPlayButton = CANVAS_WIDTH / 2 - playWidth / 2 - 20;
    const yPlayButton  = CANVAS_HEIGHT  / 2 - 64 / 2 - 10;
    const xPlayButtonEnd = xPlayButton + playWidth + 40;
    const yPlaybuttonEnd = yPlayButton + 64 + 20;
    const offsetX = e.offsetX * scaleX;
    const offsetY = e.offsetY * scaleY
    ctx.font = "bold 36px tinos";
  if (gameState === GAME_STATE.TITLE_SCREEN) {
    if (offsetX >= xPlayButton && offsetX <= xPlayButtonEnd && offsetY >= yPlayButton && offsetY <= yPlaybuttonEnd) {
      e.currentTarget.addEventListener("pointerup", function ensureClick(e2) {
        const offsetX = e2.offsetX * scaleX;
        const offsetY = e2.offsetY * scaleY
         if (offsetX >= xPlayButton && offsetX <= xPlayButtonEnd && offsetY >= yPlayButton && offsetY <= yPlaybuttonEnd) {
          resetVariablesForGame(GAME_STATE.PLAYING);
         }
        e2.currentTarget.removeEventListener("pointerup", ensureClick);
      });
    }
  } else {
    // Reset button clicked
    if (offsetX >= 110 && offsetX <= 110 + 95 && offsetY >= CANVAS_HEIGHT  - 55 && offsetY <= CANVAS_HEIGHT  - 55 + 40) {
      e.currentTarget.addEventListener("pointerup", function ensureClick(e2) {
        const offsetX = e2.offsetX * scaleX;
        const offsetY = e2.offsetY * scaleY
        if (offsetX >= 110 && offsetX <= 110 + 95 && offsetY >= CANVAS_HEIGHT  - 55 && offsetY <= CANVAS_HEIGHT  - 55 + 40) {
          gameState = GAME_STATE.TITLE_SCREEN
          song.pause();
          clickSound.currentTime = 0;
          clickSound.play();
        }
        e2.currentTarget.removeEventListener("pointerup", ensureClick);
      });
    }
  }
}

canvas.addEventListener("pointerdown", changeGameState);


// Main game loop, vsync refresh using requestAnimationFrame
ctx.font = "bold 36px tinos"
ctx.textBaseline = "middle";
const measurement = ctx.measureText("9");
const textWidth = measurement.width;
let scoreAccel = CANVAS_HEIGHT * 4;
let scoreHeight = 0;
let previousTimestamp = null;

function draw(timestamp) {
  if (!previousTimestamp) {
    previousTimestamp = timestamp;
  }
  let dt = (timestamp - previousTimestamp) / 1000;
  previousTimestamp = timestamp;
  ctx.fillStyle = "white";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(document.querySelector("#background"), 0, 0);

  if (gameState === GAME_STATE.TITLE_SCREEN) {
    ctx.fillStyle = "rgb(0 204 102)";
    ctx.font = "bold 64px tinos"
    const playWidth = ctx.measureText("Play").width;
    // PLAY BUTTON
    const xPlayButton = CANVAS_WIDTH / 2 - playWidth / 2 - 20;
    const yPlayButton  = CANVAS_HEIGHT  / 2 - 64 / 2 - 10;
    ctx.fillRect(xPlayButton, yPlayButton, playWidth + 40, 64 + 20);
    ctx.fillStyle = "white";
    ctx.fillText("Play", CANVAS_WIDTH / 2 - playWidth / 2, CANVAS_HEIGHT  / 2);
    ctx.font = "bold 36px tinos"

    // Draw reset button
    ctx.strokeStyle = "white";
    ctx.strokeRect(110, CANVAS_HEIGHT  - 55, 95, 40);
    ctx.fillStyle = "white";
    ctx.font = "bold 30px tinos"
    ctx.fillText("Reset", 122, CANVAS_HEIGHT  - 55 + 22,)
    ctx.font = "bold 36px tinos"
    requestAnimationFrame(draw);
    return;
  }

  // Update game clock and change game state if game is over
  gameClock = Date.now() - startTime;
  if (gameClock >= 120000 || score === 170) {
    if (gameState === GAME_STATE.PLAYING) {
      gameState = GAME_STATE.SAVING_REPLAY;
    } else if (gameState === GAME_STATE.REPLAY) {
      gameState = GAME_STATE.GAME_OVER;
    }
    if (score === 170) {
      finalTime = gameClock;
    }
  }

  // Draw fruit grid for every state other than title screen
  const inactiveFruit = [];
  for (let y = 0; y < FRUIT_ROWS; y++) {
    for (let x = 0; x < FRUIT_COLUMNS; x++) {
      const apple = appleArr[y][x]
      if (apple.active) {
        const texture = apple.selected ? appleTextureSelected : appleTexture;
        ctx.drawImage(texture, apple.xPos, apple.yPos);
        ctx.fillText(apple.number, apple.xPos + APPLE_SIZE / 2 - textWidth / 2, apple.yPos + APPLE_SIZE / 2 + 2); // Create good constants for this positioning later
      } else if (apple.draw) {
        inactiveFruit.push(apple);
        apple.yVel += 6000 * dt;
        apple.yPos += apple.yVel * dt;
        apple.xPos += apple.xVel * dt;
      }
    }
  }

  // Draw already selected fruit after so appears on top
  for (let apple of inactiveFruit) {
    if (apple.yPos <= CANVAS_HEIGHT ) {
      ctx.save();
      ctx.translate(apple.xPos + APPLE_SIZE / 2, apple.yPos + APPLE_SIZE / 2);
      apple.angle += apple.spin * dt;
      ctx.rotate(apple.angle);
      ctx.drawImage(appleTextureSelected, -APPLE_SIZE / 2, -APPLE_SIZE / 2);
      ctx.fillText(apple.number, -APPLE_SIZE / 2 + APPLE_SIZE / 2 - textWidth / 2, -APPLE_SIZE / 2 + APPLE_SIZE / 2 + 2);
      ctx.restore();
    } else {
      apple.draw = false;
    }
  }

    if (gameState === GAME_STATE.REPLAY) {
      const moveBufferClicks = replayBufferClicks.filter((click) => click.time > replayClock && click.time <= gameClock);
      const moveBuffer = replayBuffer.filter((pos) => pos.time > replayClock && pos.time <= gameClock);
      const selPos = moveBuffer.pop();
      if (selPos) {
        selector.xStart = selPos.xStart;
        selector.yStart = selPos.yStart;
        selector.xEnd = selPos.xEnd;
        selector.yEnd = selPos.yEnd;
        selector.draw = selPos.draw;
      }
      for (let click of moveBufferClicks) {
        selector.xStart = click.xStart;
        selector.yStart = click.yStart;
        selector.xEnd = click.xEnd;
        selector.yEnd = click.yEnd;
        selector.draw = click.draw;
        removeSelector();
      }
      replayClock = gameClock;
    }

  if (gameState === GAME_STATE.PLAYING || gameState === GAME_STATE.REPLAY) {
    // Draw selector
    if (selector.draw) {    
      let [selX, selWidth] = (selector.xStart < selector.xEnd) 
      ? [selector.xStart, selector.xEnd - selector.xStart] 
      : [selector.xEnd, selector.xStart - selector.xEnd];

      let [selY, selHeight] = (selector.yStart < selector.yEnd) 
      ? [selector.yStart, selector.yEnd - selector.yStart] 
      : [selector.yEnd, selector.yStart - selector.yEnd];
      if (selWidth === 0 && selHeight !== 0) selWidth = 1;
      if (selWidth !== 0 && selHeight === 0) selHeight = 1;
      ctx.strokeStyle = "rgb(3, 132, 252)";
      ctx.fillStyle = checkCollision() ? "rgb(255 0 0 / 40%)" : "rgb(255 180 0 / 30%)";
      ctx.strokeRect(Math.round(selX) + 0.5, Math.round(selY) + 0.5, Math.round(selWidth), Math.round(selHeight));
      ctx.fillRect(Math.round(selX) + 1, Math.round(selY) + 1, Math.round(selWidth) - 1 , Math.round(selHeight) - 1);
    }

    // Draw score
    const scoreWidth = ctx.measureText(`${score}`).width;
    ctx.fillStyle = "rgb(0, 204, 102)";
    ctx.lineWidth = 2;
    ctx.fillText(`${score}`, CANVAS_WIDTH - 110 - scoreWidth / 2, 110); // 120 for original parity


    // Draw timer
    ctx.strokeStyle = "rgb(0, 204, 102)";
    ctx.strokeRect(CANVAS_WIDTH - 120, 180, 18, 600);
    ctx.fillRect(CANVAS_WIDTH - 119, 181 + (598 / 120000) * gameClock, 16, 598 - (598 / 120000) * gameClock);
  }

  // Draw green border after selector and apples
  ctx.drawImage(document.querySelector("#foreground"), 0, 0);

    // Draw reset button
  ctx.strokeStyle = "white";
  ctx.strokeRect(110, CANVAS_HEIGHT  - 55, 95, 40);
  ctx.fillStyle = "white";
  ctx.font = "bold 30px tinos"
  ctx.fillText("Reset", 122, CANVAS_HEIGHT  - 55 + 22,)
  ctx.font = "bold 36px tinos"


  // End song if game is over
  if ((gameState === GAME_STATE.GAME_OVER || gameState === GAME_STATE.SAVING_REPLAY) && !song.paused) {
    song.pause();
  }

  // Save replay if user played game. If user watched replay this state would be skipped
  if (gameState === GAME_STATE.SAVING_REPLAY) {    
    for (let i = 0; i < replayBuffer.length; i++) {
      replayBuffer[i] = fixReplayBufferSize(replayBuffer[i]);
    }
    for (let i = 0; i < replayBufferClicks.length; i++) {
      replayBufferClicks[i] = fixReplayBufferSize(replayBufferClicks[i]);
    }
    uploadScore(score, replayAppleArr.flat(), replayBuffer.flat(), replayBufferClicks.flat(), gameMode);
    gameState = GAME_STATE.GAME_OVER;
  }

  // Draw game over
  if (gameState === GAME_STATE.GAME_OVER) {
    ctx.imageSmoothingEnabled = false;
    ctx.font = "bold 96px tinos";
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 4;
    scoreAccel -= CANVAS_HEIGHT * 15 * dt;
    scoreAccel = Math.max(scoreAccel, 800);
    scoreHeight += scoreAccel * dt;
    scoreHeight = Math.min(scoreHeight, CANVAS_HEIGHT / 2);
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, scoreHeight);
    ctx.scale(8, 8);
    ctx.drawImage(appleTexture, -APPLE_SIZE / 2, -APPLE_SIZE / 2);
    ctx.scale(1,1);
    ctx.restore();
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, scoreHeight);
    // Change text depending on if player got full clear
    let itsOverText = score < 170 ? "Score" : `Time: ${finalTime}`;
    const itsOverSize = ctx.measureText(itsOverText).width;
    ctx.fillText(itsOverText, -itsOverSize / 2, -64);
    ctx.font = "bold 120px tinos";
    const scoreSize = ctx.measureText(`${score}`).width;
    ctx.fillText(`${score}`, -scoreSize / 2, 32);
    ctx.restore();
    ctx.shadowColor = "transparent"; 
    ctx.font = "bold 36px tinos";
    ctx.imageSmoothingEnabled = true;
  }

  requestAnimationFrame(draw);
} 

// Change gamemode and update leaderboards to reflect current gamemode
const button = document.querySelector("#switch");
const filtered = document.querySelector("#filtered");
const classic = document.querySelector("#classic");
filtered.classList.add("selected");

function switchMode() {
  if (gameState === GAME_STATE.TITLE_SCREEN) { 
    unsubscribeLeaderboards(gameMode); // In firebase-main.js
    if (gameMode === GAME_MODE.FILTERED) {
      filtered.classList.remove("selected");
      classic.classList.add("selected");
      gameMode = GAME_MODE.CLASSIC;
    } else {
      classic.classList.remove("selected");
      filtered.classList.add("selected");
      gameMode = GAME_MODE.FILTERED;
    }
    subscribeLeaderboards(gameMode); // In firebase-main.js
  } else {
    authCantText.textContent = "Cannot switch modes while in game. Reset to switch modes."
    setTimeout(() => {
      authCantText.textContent = "";
    }, 3000);
    return;
  }
}
button.addEventListener("click", switchMode);

subscribeLeaderboards(gameMode); // In firebase-main.js

const logInButton = document.querySelector("#log-in");
const logOutButton = document.querySelector("#log-out")
const authCantText = document.querySelector("#auth-cant-text");

logOutButton.addEventListener("click", e => {
  logOut(gameState); // In firebase-main.js
});

logInButton.addEventListener("click", e => {
  logIn(gameState); // In firebase-main.js
});

requestAnimationFrame(draw);