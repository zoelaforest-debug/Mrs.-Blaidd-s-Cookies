"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const statusElement = document.querySelector("#game-status");
const healthElement = document.querySelector("#health");
const ingredientElements = [...document.querySelectorAll("[data-ingredient]")];

const ingredients = [
  {
    item: "Flour", neighbor: "Mr. Crumb", title: "The Mill", color: "#bc8751", health: 3,
    dialogue: [
      { speaker: "Mr. Crumb", text: "That flour is mine. You won't leave with it." },
      { speaker: "You", text: "Mrs. Blaidd only needs enough for one batch." },
      { speaker: "Mr. Crumb", text: "Then try taking it from me." }
    ]
  },
  {
    item: "Butter", neighbor: "Dottie Dairy", title: "The Creamery", color: "#d2ad43", health: 4,
    dialogue: [
      { speaker: "Dottie Dairy", text: "You came all this way for a little butter?" },
      { speaker: "You", text: "It's the next ingredient on Mrs. Blaidd's list." },
      { speaker: "Dottie Dairy", text: "Let's see if you can keep it." }
    ]
  },
  {
    item: "Sugar", neighbor: "The Candyman", title: "The Sweet Shop", color: "#bd6d77", health: 5,
    dialogue: [
      { speaker: "The Candyman", text: "Sugar makes everything sweeter. Almost everything." },
      { speaker: "You", text: "I just need some for the cookies." },
      { speaker: "The Candyman", text: "Then come closer, little taste-tester." }
    ]
  },
  {
    item: "Eggs", neighbor: "Old Hensley", title: "The Henhouse", color: "#79905a", health: 6,
    dialogue: [
      { speaker: "Old Hensley", text: "Those eggs are guarded for a reason." },
      { speaker: "You", text: "Why? What is Mrs. Blaidd really making?" },
      { speaker: "Old Hensley", text: "Ask her yourself, if you make it back." }
    ]
  }
];

const keys = new Set();
const playerStart = { x: 150, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
let scene;
let player;
let stageIndex;
let collected;
let health;
let boss;
let finalFight;
let bossDialogue = [];
let dialogueIndex = 0;
let attackCooldown;
let damageCooldown;
let lastTime = 0;

function setMessage(text) {
  document.querySelector("#game-status").textContent = text;
}

function resetGame() {
  scene = "porch";
  player = { ...playerStart };
  stageIndex = 0;
  collected = [];
  health = 5;
  boss = null;
  finalFight = false;
  bossDialogue = [];
  dialogueIndex = 0;
  attackCooldown = 0;
  damageCooldown = 0;
  setMessage("Walk to the front door and press E.");
  updateHud();
}

function updateHud() {
  healthElement.textContent = `${"♥ ".repeat(health).trim()}${"♡ ".repeat(5 - health)}`;
  healthElement.setAttribute("aria-label", `${health} of 5 health`);
  ingredientElements.forEach((element) => {
    element.classList.toggle("collected", collected.includes(element.dataset.ingredient));
  });
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function interact() {
  if (scene === "bossDialogue") {
    advanceBossDialogue();
    return;
  }

  if (scene === "porch") {
    if (Math.abs(player.x - 480) < 82) {
      scene = "kitchen";
      player = { x: 210, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
      setMessage("Mrs. Blaidd lets you in. Talk to her in the kitchen.");
    } else {
      setMessage("The doorbell is by the front door.");
    }
    return;
  }

  if (scene === "kitchen") {
    if (Math.abs(player.x - 690) > 100) {
      setMessage("Mrs. Blaidd is waiting by the counter.");
      return;
    }
    scene = "village";
    player = { x: 45, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
    setMessage("She needs flour, butter, sugar, and eggs. Visit the marked neighbor to begin.");
    return;
  }

  if (scene === "village") {
    if (stageIndex < ingredients.length) {
      const points = [{ x: 140 }, { x: 365 }, { x: 595 }, { x: 820 }];
      const target = points[stageIndex];
      if (Math.abs(player.x - target.x) < 82) {
        startBattle(false);
      } else {
        setMessage(`Find ${ingredients[stageIndex].neighbor} at ${ingredients[stageIndex].title}.`);
      }
      return;
    }
    if (player.x < 105) {
      scene = "kitchenFinal";
      player = { x: 210, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
      setMessage("You return with the ingredients. Mrs. Blaidd has been waiting.");
    } else {
      setMessage("Take the ingredients back to Mrs. Blaidd's house.");
    }
    return;
  }

  if (scene === "kitchenFinal") {
    if (Math.abs(player.x - 690) < 110) {
      setMessage("The oven door slams shut. Mrs. Blaidd was never making cookies for you.");
      startBattle(true);
    } else {
      setMessage("Mrs. Blaidd is standing beside the oven.");
    }
  }
}

function startBattle(isFinal) {
  finalFight = isFinal;
  scene = "bossDialogue";
  player = { x: 220, y: 420, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
  const definition = isFinal
    ? {
        neighbor: "Mrs. Blaidd", title: "The Oven", color: "#a9473c", health: 8,
        dialogue: [
          { speaker: "Mrs. Blaidd", text: "You brought every ingredient. What a good neighbor." },
          { speaker: "You", text: "Why did you lock the oven? What are you making?" },
          { speaker: "Mrs. Blaidd", text: "The final ingredient is you." }
        ]
      }
    : ingredients[stageIndex];
  bossDialogue = definition.dialogue;
  dialogueIndex = 0;
  boss = {
    x: 740,
    y: 420,
    hp: definition.health,
    maxHp: definition.health,
    name: definition.neighbor,
    title: definition.title,
    color: definition.color
  };
  setMessage(`${bossDialogue[0].speaker}: ${bossDialogue[0].text} Press E to continue.`);
}

function advanceBossDialogue() {
  dialogueIndex += 1;
  if (dialogueIndex >= bossDialogue.length) {
    scene = "battle";
    setMessage(`${boss.name} attacks! Move, jump, and press Space to swing.`);
    return;
  }
  const line = bossDialogue[dialogueIndex];
  setMessage(`${line.speaker}: ${line.text} Press E to continue.`);
}

function finishBattle() {
  if (finalFight) {
    scene = "ending";
    boss = null;
    bossDialogue = [];
    setMessage("The oven is open. You escape with the recipe and the truth.");
    return;
  }
  const item = ingredients[stageIndex].item;
  collected.push(item);
  stageIndex += 1;
  boss = null;
  bossDialogue = [];
  scene = "village";
  player = { x: 45, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
  setMessage(`${item} collected. ${stageIndex < ingredients.length ? "The next neighbor is marked on the map." : "Return to Mrs. Blaidd's kitchen."}`);
  updateHud();
}

function takeDamage() {
  if (damageCooldown > 0) return;
  health -= 1;
  damageCooldown = 1.1;
  updateHud();
  if (health <= 0) {
    health = 5;
    scene = finalFight ? "kitchenFinal" : "village";
    boss = null;
    bossDialogue = [];
    player = finalFight
      ? { x: 210, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 }
      : { x: 45, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
    setMessage("You catch your breath back at the house. The neighbors are still out there.");
    updateHud();
  } else {
    setMessage("Ouch! Keep your distance and watch your health.");
  }
}

function attack() {
  if (scene !== "battle" || !boss || attackCooldown > 0) return;
  attackCooldown = 0.42;
  if (Math.abs(player.x - boss.x) < 94) {
    boss.hp -= 1;
    if (boss.hp <= 0) finishBattle();
  }
}

function handleKeyDown(event) {
  const key = event.key === " " ? "Space" : event.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(key)) event.preventDefault();
  keys.add(key.toLowerCase());
  if (!event.repeat && ["w", "arrowup"].includes(key.toLowerCase()) && player.jumpHeight === 0) {
    player.jumpVelocity = 265;
  }
  if (!event.repeat && ["e", "enter"].includes(key.toLowerCase())) interact();
}

function handleKeyUp(event) {
  const key = event.key === " " ? "Space" : event.key;
  keys.delete(key.toLowerCase());
}

function drawText(text, x, y, size = 20, color = "#26392d", align = "left") {
  context.fillStyle = color;
  context.font = `bold ${size}px Georgia, serif`;
  context.textAlign = align;
  context.fillText(text, x, y);
}

function drawPerson(x, floorY, shirt, isPlayer = false, facing = 1, jumpHeight = 0) {
  const y = floorY - jumpHeight;
  context.fillStyle = "rgb(38 57 45 / 35%)";
  context.fillRect(x - 17, floorY - 2, 34, 5);
  context.fillStyle = isPlayer ? "#e3c18b" : "#e4c9a5";
  context.fillRect(x - 8, y - 52, 18, 19);
  context.fillStyle = isPlayer ? "#493b31" : "#b8b2a1";
  context.fillRect(x - 10, y - 57, 21, 9);
  context.fillRect(x - 10, y - 50, 5, 8);
  context.fillStyle = "#26392d";
  context.fillRect(x + facing * 4, y - 44, 3, 3);
  context.fillStyle = shirt;
  context.fillRect(x - 12, y - 33, 25, 24);
  context.fillRect(x + facing * 8, y - 30, 7, 18);
  context.fillStyle = "#51463a";
  context.fillRect(x - 9, y - 10, 8, 10);
  context.fillRect(x + 3, y - 10, 8, 10);
}

function drawPorch() {
  context.fillStyle = "#83a46d";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#c5b88e";
  context.fillRect(0, 410, 960, 130);
  context.fillStyle = "#b7a678";
  context.fillRect(0, 410, 960, 14);
  context.fillStyle = "#eadbb5";
  context.fillRect(260, 100, 440, 265);
  context.fillStyle = "#a9473c";
  context.fillRect(235, 82, 490, 38);
  context.fillStyle = "#48654a";
  context.fillRect(415, 207, 130, 158);
  context.fillStyle = "#d5a847";
  context.fillRect(528, 278, 8, 8);
  context.fillStyle = "#7892a0";
  context.fillRect(300, 160, 76, 80);
  context.fillRect(584, 160, 76, 80);
  drawText("MRS. BLAIDD", 480, 70, 18, "#fffdf6", "center");
  drawText("FRONT DOOR", 480, 392, 15, "#26392d", "center");
  drawPerson(player.x, player.y, "#a9473c", true, player.facing, player.jumpHeight);
  drawDialogue("Ring the bell", "A warm light glows beyond the curtains.");
}

function drawKitchen(isFinal = false) {
  context.fillStyle = "#003a43";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#704c2f";
  context.fillRect(0, 0, 340, 150);
  context.fillRect(650, 0, 310, 150);
  context.fillStyle = "#5c3c25";
  context.fillRect(0, 142, 340, 12);
  context.fillRect(650, 142, 310, 12);
  context.strokeStyle = "#5a3b24";
  context.lineWidth = 9;
  context.strokeRect(16, 15, 142, 116);
  context.strokeRect(176, 15, 142, 116);
  context.strokeRect(666, 15, 132, 116);
  context.strokeRect(814, 15, 130, 116);
  context.fillStyle = "#684628";
  context.fillRect(0, 232, 960, 176);
  context.fillStyle = "#855b35";
  context.fillRect(0, 220, 960, 25);
  context.fillStyle = "#563820";
  context.fillRect(0, 245, 960, 10);
  context.fillStyle = "#795332";
  for (let x = 18; x < 950; x += 148) {
    context.fillRect(x, 273, 126, 116);
    context.strokeStyle = "#563820";
    context.lineWidth = 7;
    context.strokeRect(x + 8, 281, 110, 100);
    context.fillStyle = "#563820";
    context.fillRect(x + 102, 327, 6, 8);
    context.fillStyle = "#795332";
  }
  context.fillStyle = "#4c321f";
  context.fillRect(0, 408, 960, 132);
  context.fillStyle = "#573a23";
  context.fillRect(0, 408, 960, 12);

  context.fillStyle = "#555556";
  context.fillRect(368, 183, 224, 240);
  context.fillStyle = "#777779";
  context.fillRect(380, 172, 200, 30);
  context.fillRect(376, 199, 208, 22);
  context.fillStyle = "#424344";
  context.fillRect(392, 217, 176, 12);
  context.fillStyle = "#353637";
  for (const x of [423, 480, 537]) {
    context.beginPath();
    context.arc(x, 239, 8, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = "#373839";
  context.fillRect(405, 260, 150, 143);
  context.fillStyle = isFinal ? "#ffd875" : "#fff4c4";
  context.fillRect(414, 270, 132, 123);
  context.fillStyle = isFinal ? "#ffe69a" : "#ffedaa";
  context.beginPath();
  context.moveTo(420, 355);
  context.lineTo(501, 274);
  context.lineTo(522, 274);
  context.lineTo(438, 362);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(455, 385);
  context.lineTo(526, 310);
  context.lineTo(541, 310);
  context.lineTo(471, 385);
  context.closePath();
  context.fill();
  context.fillStyle = "#99999a";
  context.fillRect(396, 250, 168, 10);
  context.fillStyle = "#393a3b";
  context.fillRect(399, 398, 162, 10);
  drawPerson(690, 410, isFinal ? "#44362f" : "#738b65", false, -1);
  drawPerson(player.x, player.y, "#a9473c", true, player.facing, player.jumpHeight);
  drawDialogue(isFinal ? "Something is wrong" : "A neighbor's kitchen", isFinal ? "The oven hums behind Mrs. Blaidd." : "Mrs. Blaidd has a recipe and a favor to ask.");
}

function drawVillage() {
  context.fillStyle = "#7d9d68";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#cbb98c";
  context.fillRect(0, 420, 960, 120);
  context.fillStyle = "#b8a779";
  context.fillRect(0, 420, 960, 8);
  context.fillStyle = "#9e8a65";
  context.fillRect(0, 440, 960, 5);
  const points = [{ x: 140 }, { x: 365 }, { x: 595 }, { x: 820 }];
  points.forEach((point, index) => {
    const definition = ingredients[index];
    const cleared = index < stageIndex;
    context.fillStyle = cleared ? "#d9d0ad" : index === stageIndex ? definition.color : "#92796a";
    context.fillRect(point.x - 62, 250, 124, 170);
    context.fillStyle = "#a9473c";
    context.fillRect(point.x - 72, 232, 144, 24);
    context.fillStyle = "#e8d9b6";
    context.fillRect(point.x - 45, 277, 36, 44);
    context.fillRect(point.x + 10, 277, 36, 44);
    context.fillStyle = "#48654a";
    context.fillRect(point.x - 13, 355, 26, 65);
    drawText(cleared ? `${definition.item} ✓` : definition.title, point.x, 217, 16, "#26392d", "center");
    if (index === stageIndex && stageIndex < ingredients.length) {
      context.fillStyle = "#fff4bf";
      context.fillRect(point.x - 4, 194, 8, 8);
      context.fillRect(point.x - 12, 202, 24, 3);
    }
  });
  context.fillStyle = "#eadbb5";
  context.fillRect(20, 270, 75, 150);
  context.fillStyle = "#48654a";
  context.fillRect(40, 350, 35, 70);
  drawText(stageIndex < ingredients.length ? "HOME" : "RETURN", 58, 258, 14, "#26392d", "center");
  drawPerson(player.x, player.y, "#a9473c", true, player.facing, player.jumpHeight);
  drawDialogue("The neighborhood", stageIndex < ingredients.length ? `Next: ${ingredients[stageIndex].neighbor} at ${ingredients[stageIndex].title}.` : "All four ingredients are gathered. Go home.");
}

function drawBattle() {
  context.fillStyle = finalFight ? "#59473b" : "#807b5b";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = finalFight ? "#714537" : "#69805b";
  context.fillRect(0, 340, 960, 200);
  context.fillStyle = finalFight ? "#9e533d" : "#ad9870";
  context.fillRect(0, 115, 960, 225);
  context.strokeStyle = finalFight ? "#d18b50" : "#e1d3a6";
  context.lineWidth = 8;
  context.strokeRect(16, 120, 928, 215);
  if (finalFight) {
    context.fillStyle = "#e98b46";
    context.fillRect(400, 74, 160, 28);
    context.fillStyle = "#ffcb64";
    context.fillRect(430, 48, 100, 26);
    drawText("OVEN", 480, 47, 18, "#fff5d8", "center");
  } else {
    context.fillStyle = "#eadfbd";
    context.fillRect(0, 72, 960, 32);
    drawText(ingredients[stageIndex].title.toUpperCase(), 480, 94, 18, "#26392d", "center");
  }
  if (boss) {
    drawPerson(boss.x, boss.y, boss.color, false, -1);
    context.fillStyle = "#26392d";
    context.fillRect(375, 28, 210, 14);
    context.fillStyle = "#a9473c";
    context.fillRect(378, 31, 204 * (boss.hp / boss.maxHp), 8);
    drawText(`${boss.name}  ${boss.hp}/${boss.maxHp}`, 480, 22, 16, "#fffdf6", "center");
  }
  drawPerson(player.x, player.y, "#a9473c", true, player.facing, player.jumpHeight);
  if (scene === "bossDialogue") {
    const line = bossDialogue[dialogueIndex];
    drawDialogue(line.speaker, line.text, "Press E to continue");
  } else {
    drawDialogue("Face the neighbor", "Move left and right, jump with W or Up, then press Space to swing.");
  }
}

function drawDialogue(title, subtitle, prompt = "") {
  context.fillStyle = "rgb(255 253 246 / 94%)";
  context.fillRect(26, 446, 908, 78);
  context.fillStyle = "#a9473c";
  context.fillRect(26, 446, 5, 78);
  drawText(title, 48, 471, 16);
  context.fillStyle = "#536454";
  context.font = "14px Georgia, serif";
  context.textAlign = "left";
  context.fillText(subtitle, 48, 493);
  if (prompt) {
    context.fillStyle = "#a9473c";
    context.font = "bold 12px Consolas, monospace";
    context.fillText(prompt, 48, 513);
  }
}

function render() {
  if (scene === "porch") drawPorch();
  else if (scene === "kitchen") drawKitchen(false);
  else if (scene === "kitchenFinal") drawKitchen(true);
  else if (scene === "village") drawVillage();
  else if (scene === "battle" || scene === "bossDialogue") drawBattle();
  else if (scene === "ending") {
    context.fillStyle = "#344c3a";
    context.fillRect(0, 0, 960, 540);
    drawText("THE END", 480, 225, 46, "#fff4bf", "center");
    drawText("The recipe was never worth the price.", 480, 275, 22, "#fffdf6", "center");
    drawText("Press Start over to play again", 480, 330, 17, "#d7dfc9", "center");
  }
}

function update(delta) {
  const speed = 190 * delta;
  let dx = 0;
  if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
  if (keys.has("d") || keys.has("arrowright")) dx += 1;
  if (scene !== "ending" && scene !== "bossDialogue") {
    player.x = Math.max(28, Math.min(932, player.x + dx * speed));
    if (dx !== 0) player.facing = Math.sign(dx);
    player.jumpHeight += player.jumpVelocity * delta;
    player.jumpVelocity -= 680 * delta;
    if (player.jumpHeight < 0) {
      player.jumpHeight = 0;
      player.jumpVelocity = 0;
    }
  }
  if (keys.has("space")) attack();
  if (scene === "battle" && boss) {
    const distance = player.x - boss.x;
    if (Math.abs(distance) > 42) {
      boss.x += Math.sign(distance) * 34 * delta;
    } else if (player.jumpHeight > -24) {
      takeDamage();
    }
  }
  attackCooldown = Math.max(0, attackCooldown - delta);
  damageCooldown = Math.max(0, damageCooldown - delta);
}

function frame(time) {
  const delta = Math.min((time - lastTime) / 1000 || 0, 0.04);
  lastTime = time;
  update(delta);
  render();
  requestAnimationFrame(frame);
}

document.addEventListener("keydown", handleKeyDown);
document.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", () => keys.clear());

document.querySelector("#restart").addEventListener("click", resetGame);
document.querySelectorAll("[data-control]").forEach((button) => {
  const key = button.dataset.control.toLowerCase();
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    keys.add(key);
    if (key === "arrowup" && player.jumpHeight === 0) player.jumpVelocity = 265;
    button.setPointerCapture(event.pointerId);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
    button.addEventListener(eventName, () => keys.delete(key));
  });
});
document.querySelector("[data-action='interact']").addEventListener("click", interact);

resetGame();
requestAnimationFrame(frame);
