"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const statusElement = document.querySelector("#game-status");
const healthElement = document.querySelector("#health");
const ingredientElements = [...document.querySelectorAll("[data-ingredient]")];

const ingredients = [
  { item: "Flour", neighbor: "Mr. Crumb", title: "The Mill", color: "#bc8751", health: 3 },
  { item: "Butter", neighbor: "Dottie Dairy", title: "The Creamery", color: "#d2ad43", health: 4 },
  { item: "Sugar", neighbor: "The Candyman", title: "The Sweet Shop", color: "#bd6d77", health: 5 },
  { item: "Eggs", neighbor: "Old Hensley", title: "The Henhouse", color: "#79905a", health: 6 }
];

const keys = new Set();
const playerStart = { x: 480, y: 430 };
let scene;
let player;
let stageIndex;
let collected;
let health;
let boss;
let finalFight;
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
  if (scene === "porch") {
    if (distanceBetween(player, { x: 480, y: 207 }) < 82) {
      scene = "kitchen";
      player = { x: 310, y: 345 };
      setMessage("Mrs. Blaidd lets you in. Talk to her in the kitchen.");
    } else {
      setMessage("The doorbell is by the front door.");
    }
    return;
  }

  if (scene === "kitchen") {
    if (distanceBetween(player, { x: 690, y: 305 }) > 100) {
      setMessage("Mrs. Blaidd is waiting by the counter.");
      return;
    }
    scene = "village";
    player = { x: 480, y: 465 };
    setMessage("She needs flour, butter, sugar, and eggs. Visit the marked neighbor to begin.");
    return;
  }

  if (scene === "village") {
    if (stageIndex < ingredients.length) {
      const points = [{ x: 240, y: 170 }, { x: 720, y: 170 }, { x: 240, y: 370 }, { x: 720, y: 370 }];
      const target = points[stageIndex];
      if (distanceBetween(player, target) < 82) {
        startBattle(false);
      } else {
        setMessage(`Find ${ingredients[stageIndex].neighbor} at ${ingredients[stageIndex].title}.`);
      }
      return;
    }
    if (distanceBetween(player, { x: 480, y: 475 }) < 100) {
      scene = "kitchenFinal";
      player = { x: 310, y: 345 };
      setMessage("You return with the ingredients. Mrs. Blaidd has been waiting.");
    } else {
      setMessage("Take the ingredients back to Mrs. Blaidd's house.");
    }
    return;
  }

  if (scene === "kitchenFinal") {
    if (distanceBetween(player, { x: 690, y: 305 }) < 110) {
      setMessage("The oven door slams shut. Mrs. Blaidd was never making cookies for you.");
      startBattle(true);
    } else {
      setMessage("Mrs. Blaidd is standing beside the oven.");
    }
  }
}

function startBattle(isFinal) {
  finalFight = isFinal;
  scene = "battle";
  player = { ...playerStart };
  const definition = isFinal
    ? { neighbor: "Mrs. Blaidd", title: "The Oven", color: "#a9473c", health: 8 }
    : ingredients[stageIndex];
  boss = {
    x: 480,
    y: 145,
    hp: definition.health,
    maxHp: definition.health,
    name: definition.neighbor,
    title: definition.title,
    color: definition.color
  };
  setMessage(`${definition.neighbor} blocks your way. Get close and press Space to swing.`);
}

function finishBattle() {
  if (finalFight) {
    scene = "ending";
    boss = null;
    setMessage("The oven is open. You escape with the recipe and the truth.");
    return;
  }
  const item = ingredients[stageIndex].item;
  collected.push(item);
  stageIndex += 1;
  boss = null;
  scene = "village";
  player = { x: 480, y: 465 };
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
    player = finalFight ? { x: 310, y: 345 } : { x: 480, y: 465 };
    setMessage("You catch your breath back at the house. The neighbors are still out there.");
    updateHud();
  } else {
    setMessage("Ouch! Keep your distance and watch your health.");
  }
}

function attack() {
  if (scene !== "battle" || !boss || attackCooldown > 0) return;
  attackCooldown = 0.42;
  if (distanceBetween(player, boss) < 94) {
    boss.hp -= 1;
    if (boss.hp <= 0) finishBattle();
  }
}

function handleKeyDown(event) {
  const key = event.key === " " ? "Space" : event.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(key)) event.preventDefault();
  keys.add(key.toLowerCase());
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

function drawPerson(x, y, shirt, isPlayer = false) {
  context.fillStyle = "#26392d";
  context.fillRect(x - 15, y + 22, 30, 7);
  context.fillStyle = isPlayer ? "#e3c18b" : "#e4c9a5";
  context.fillRect(x - 10, y - 10, 20, 20);
  context.fillStyle = isPlayer ? "#493b31" : "#b8b2a1";
  context.fillRect(x - 12, y - 17, 24, 10);
  context.fillStyle = shirt;
  context.fillRect(x - 15, y + 10, 30, 17);
  context.fillStyle = "#26392d";
  context.fillRect(x - 7, y - 2, 3, 3);
  context.fillRect(x + 4, y - 2, 3, 3);
  context.fillRect(x - 5, y + 34, 8, 8);
  context.fillRect(x + 2, y + 34, 8, 8);
}

function drawPorch() {
  context.fillStyle = "#83a46d";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#c5b88e";
  context.fillRect(0, 365, 960, 175);
  context.fillStyle = "#b7a678";
  context.fillRect(0, 385, 960, 14);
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
  drawPerson(player.x, player.y, "#a9473c", true);
  drawDialogue("Ring the bell", "A warm light glows beyond the curtains.");
}

function drawKitchen(isFinal = false) {
  context.fillStyle = "#e7d8b7";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#d3bd93";
  context.fillRect(0, 365, 960, 175);
  for (let x = 0; x < 960; x += 64) {
    context.fillStyle = x % 128 === 0 ? "#cbb68f" : "#d9c49d";
    context.fillRect(x, 365, 2, 175);
  }
  context.fillStyle = "#738b65";
  context.fillRect(0, 105, 960, 14);
  for (let x = 30; x < 960; x += 120) {
    context.fillStyle = "#f4edda";
    context.fillRect(x, 66, 75, 38);
  }
  context.fillStyle = "#6e5945";
  context.fillRect(570, 252, 250, 22);
  context.fillStyle = "#a9473c";
  context.fillRect(720, 140, 112, 115);
  context.fillStyle = "#e7b958";
  context.fillRect(744, 173, 64, 51);
  context.fillStyle = "#fffdf6";
  context.fillRect(80, 295, 175, 70);
  drawText("KITCHEN", 168, 338, 16, "#48654a", "center");
  drawPerson(690, 305, isFinal ? "#44362f" : "#738b65");
  drawPerson(player.x, player.y, "#a9473c", true);
  drawDialogue(isFinal ? "Something is wrong" : "A neighbor's kitchen", isFinal ? "The oven hums behind Mrs. Blaidd." : "Mrs. Blaidd has a recipe and a favor to ask.");
}

function drawVillage() {
  context.fillStyle = "#7d9d68";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#cbb98c";
  context.fillRect(430, 0, 100, 540);
  context.fillRect(0, 245, 960, 70);
  context.fillStyle = "#b8a779";
  context.fillRect(448, 0, 6, 540);
  context.fillRect(506, 0, 6, 540);
  context.fillRect(0, 277, 960, 5);
  const points = [{ x: 240, y: 170 }, { x: 720, y: 170 }, { x: 240, y: 370 }, { x: 720, y: 370 }];
  points.forEach((point, index) => {
    const definition = ingredients[index];
    const cleared = index < stageIndex;
    context.fillStyle = cleared ? "#d9d0ad" : index === stageIndex ? definition.color : "#92796a";
    context.fillRect(point.x - 70, point.y - 42, 140, 80);
    context.fillStyle = "#a9473c";
    context.fillRect(point.x - 78, point.y - 48, 156, 17);
    context.fillStyle = "#48654a";
    context.fillRect(point.x - 12, point.y + 4, 24, 34);
    drawText(cleared ? `${definition.item} ✓` : definition.title, point.x, point.y + 62, 16, "#26392d", "center");
    if (index === stageIndex && stageIndex < ingredients.length) {
      context.fillStyle = "#fff4bf";
      context.fillRect(point.x - 4, point.y - 67, 8, 8);
      context.fillRect(point.x - 12, point.y - 59, 24, 3);
    }
  });
  context.fillStyle = "#eadbb5";
  context.fillRect(425, 438, 110, 54);
  drawText(stageIndex < ingredients.length ? "VILLAGE" : "HOME", 480, 520, 15, "#26392d", "center");
  drawPerson(player.x, player.y, "#a9473c", true);
  drawDialogue("The neighborhood", stageIndex < ingredients.length ? `Next: ${ingredients[stageIndex].neighbor} at ${ingredients[stageIndex].title}.` : "All four ingredients are gathered. Go home.");
}

function drawBattle() {
  context.fillStyle = finalFight ? "#59473b" : "#807b5b";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = finalFight ? "#714537" : "#69805b";
  context.fillRect(0, 355, 960, 185);
  context.fillStyle = finalFight ? "#9e533d" : "#ad9870";
  context.fillRect(110, 90, 740, 330);
  context.strokeStyle = finalFight ? "#d18b50" : "#e1d3a6";
  context.lineWidth = 8;
  context.strokeRect(130, 108, 700, 294);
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
    drawPerson(boss.x, boss.y, boss.color);
    context.fillStyle = "#26392d";
    context.fillRect(375, 28, 210, 14);
    context.fillStyle = "#a9473c";
    context.fillRect(378, 31, 204 * (boss.hp / boss.maxHp), 8);
    drawText(`${boss.name}  ${boss.hp}/${boss.maxHp}`, 480, 22, 16, "#fffdf6", "center");
  }
  drawPerson(player.x, player.y, "#a9473c", true);
  drawDialogue("Face the neighbor", "Get within range, then press Space to swing.");
}

function drawDialogue(title, subtitle) {
  context.fillStyle = "rgb(255 253 246 / 94%)";
  context.fillRect(26, 454, 908, 62);
  context.fillStyle = "#a9473c";
  context.fillRect(26, 454, 5, 62);
  drawText(title, 48, 480, 17);
  context.fillStyle = "#536454";
  context.font = "14px Georgia, serif";
  context.textAlign = "left";
  context.fillText(subtitle, 48, 502);
}

function render() {
  if (scene === "porch") drawPorch();
  else if (scene === "kitchen") drawKitchen(false);
  else if (scene === "kitchenFinal") drawKitchen(true);
  else if (scene === "village") drawVillage();
  else if (scene === "battle") drawBattle();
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
  let dy = 0;
  if (keys.has("w") || keys.has("arrowup")) dy -= 1;
  if (keys.has("s") || keys.has("arrowdown")) dy += 1;
  if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
  if (keys.has("d") || keys.has("arrowright")) dx += 1;
  const length = Math.hypot(dx, dy) || 1;
  if (scene !== "ending") {
    player.x = Math.max(28, Math.min(932, player.x + (dx / length) * speed));
    player.y = Math.max(35, Math.min(435, player.y + (dy / length) * speed));
  }
  if (keys.has("space")) attack();
  if (scene === "battle" && boss) {
    const distance = distanceBetween(player, boss) || 1;
    if (distance > 42) {
      boss.x += ((player.x - boss.x) / distance) * 34 * delta;
      boss.y += ((player.y - boss.y) / distance) * 34 * delta;
    } else {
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
    button.setPointerCapture(event.pointerId);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
    button.addEventListener(eventName, () => keys.delete(key));
  });
});
document.querySelector("[data-action='interact']").addEventListener("click", interact);

resetGame();
requestAnimationFrame(frame);
