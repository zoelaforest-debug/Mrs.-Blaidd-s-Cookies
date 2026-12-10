"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const statusElement = document.querySelector("#game-status");
const healthElement = document.querySelector("#health");
const ingredientElements = [...document.querySelectorAll("[data-ingredient]")];

const ingredients = [
  {
    item: "Flour", neighbor: "Pod", title: "The Mill", color: "#70e58b", health: 3,
    dialogue: [
      { speaker: "Pod", text: "That flour is mine. You won't leave with it." },
      { speaker: "Flopsy", text: "Mrs. Blaidd only needs enough for one batch." },
      { speaker: "Pod", text: "Then try taking it from me." }
    ]
  },
  {
    item: "Butter", neighbor: "Mehl", title: "The Creamery", color: "#6e563f", health: 4,
    dialogue: [
      { speaker: "Mehl", text: "You came all this way for a little butter?" },
      { speaker: "Flopsy", text: "It's the next ingredient on Mrs. Blaidd's list." },
      { speaker: "Mehl", text: "Try getting past me, then." }
    ]
  },
  {
    item: "Sugar", neighbor: "Candy", title: "The Sweet Shop", color: "#f6a8ce", health: 5,
    dialogue: [
      { speaker: "Candy", text: "You won't get my sugar, Flopsy. My wings are quicker than you think." },
      { speaker: "Flopsy", text: "I just need some for the cookies." },
      { speaker: "Candy", text: "Then let's see if you can keep up!" }
    ]
  },
  {
    item: "Eggs", neighbor: "Roe", title: "The Henhouse", color: "#d92f3b", health: 6,
    dialogue: [
      { speaker: "Roe", text: "Those eggs are mine. Can you keep up with me?" },
      { speaker: "Flopsy", text: "I can jump higher than you can swing." },
      { speaker: "Roe", text: "Let's see you land on your feet, then." }
    ]
  }
];

const villageWorldWidth = 2200;
const villageHouseCenters = [350, 850, 1350, 1850];
const mrsHousePalette = {
  wall: "#f2e7ca", roof: "#633039", roofEdge: "#3f2025", trim: "#815b44",
  door: "#5c3b2b", glass: "#97dce9", shrub: "#28582f", flower: "#e34ca9", chimney: "#a1341c"
};
const neighborHousePalettes = [
  { wall: "#d8ecc2", roof: "#39714b", roofEdge: "#214432", trim: "#557849", door: "#f1e87c", glass: "#93ddeb", shrub: "#286137", flower: "#df4da6", chimney: "#8a3922" },
  { wall: "#e5d8c8", roof: "#20264d", roofEdge: "#11152f", trim: "#79563e", door: "#a9cbea", glass: "#9ee3ed", shrub: "#2e653c", flower: "#e9c94f", chimney: "#814c3c" },
  { wall: "#ffe0ed", roof: "#cf6c9d", roofEdge: "#903d65", trim: "#fff0dc", door: "#91d5ea", glass: "#a7edfa", shrub: "#356b3e", flower: "#e93fa7", chimney: "#9f4d45" },
  { wall: "#fff0ad", roof: "#8d2935", roofEdge: "#561c2a", trim: "#264c87", door: "#f4cc4b", glass: "#9bdef4", shrub: "#2d6638", flower: "#e644a9", chimney: "#8e3b2f" }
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
let walkClock = 0;
let walkStrength = 0;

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
  walkClock = 0;
  walkStrength = 0;
  setMessage("Flopsy: Walk to the front door and press E.");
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
    player = { x: 80, y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
    setMessage("She needs flour, butter, sugar, and eggs. Visit the marked neighbor to begin.");
    return;
  }

  if (scene === "village") {
    if (stageIndex < ingredients.length) {
      const targetX = villageHouseCenters[stageIndex];
      if (Math.abs(player.x - targetX) < 105) {
        startBattle(false);
      } else {
        setMessage(`Find ${ingredients[stageIndex].neighbor} at ${ingredients[stageIndex].title}.`);
      }
      return;
    }
    if (player.x < 130) {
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
    color: definition.color,
    facing: Math.sign(player.x - 740) || -1,
    gaitPhase: 0,
    gaitStrength: 0,
    tonguePhase: "idle",
    tongueTimer: 1.2,
    tongueDirection: -1,
    tongueHit: false,
    wingPhase: 0,
    wingState: "idle",
    wingTimer: 1.1,
    windX: 0,
    windDirection: -1,
    windHit: false,
    roeState: "idle",
    roeTimer: 0.8,
    roeAttackType: "scratch",
    roeDirection: Math.sign(player.x - 740) || -1,
    roeHit: false
  };
  setMessage(`${bossDialogue[0].speaker}: ${bossDialogue[0].text} Press E to continue.`);
}

function advanceBossDialogue() {
  dialogueIndex += 1;
  if (dialogueIndex >= bossDialogue.length) {
    scene = "battle";
    setMessage(`${boss.name} attacks! Dodge to stay safe; press Space to kick and reduce their health.`);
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
  player = { x: villageHouseCenters[stageIndex - 1], y: 410, facing: 1, jumpHeight: 0, jumpVelocity: 0 };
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
  player.kickTimer = 0.28;
  player.kickFacing = player.facing;
  const horizontalDistance = player.x - boss.x;
  const isMehlFight = !finalFight && stageIndex === 1;
  const isRoeFight = !finalFight && stageIndex === 3;
  if (isMehlFight) {
    const isBehind = horizontalDistance * boss.facing < 0;
    const isFacingMehl = player.facing === Math.sign(-horizontalDistance);
    if (Math.abs(horizontalDistance) >= 118) {
      setMessage("Get closer to Mehl before kicking.");
      return;
    }
    if (!isBehind || !isFacingMehl) {
      setMessage("Mehl is watching the front! Get behind him and face him to kick.");
      return;
    }
  } else if (isRoeFight) {
    if (Math.abs(horizontalDistance) >= 112) {
      setMessage("Get close to Roe before kicking.");
      return;
    }
    if (boss.roeState !== "recovery") {
      setMessage("Jump over Roe's scratch and tail whip, then kick while he recovers.");
      return;
    }
  } else if (Math.abs(horizontalDistance) >= 94) {
    attackCooldown = 0.42;
    return;
  }
  attackCooldown = 0.42;
  if (isMehlFight || isRoeFight || Math.abs(horizontalDistance) < 94) {
    boss.hp -= 1;
    if (boss.hp <= 0) finishBattle();
  }
}

function handleKeyDown(event) {
  const key = event.key === " " ? "Space" : event.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(key)) event.preventDefault();
  keys.add(key.toLowerCase());
  if (!event.repeat && ["w", "arrowup"].includes(key.toLowerCase()) && player.jumpHeight === 0) {
    player.jumpVelocity = 340;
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

function drawPerson(x, floorY, shirt, isPlayer = false, facing = 1, jumpHeight = 0, gaitPhase = 0, gaitStrength = 0, scale = 1.35) {
  const stride = Math.sin(gaitPhase) * 3 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 1.5 * gaitStrength;
  const y = floorY - jumpHeight - bob;
  context.save();
  context.fillStyle = "rgb(38 57 45 / 35%)";
  context.fillRect(x - 17 * scale, floorY - 2, 34 * scale, 5);
  context.translate(x, floorY);
  context.scale(scale, scale);
  context.translate(-x, -floorY);
  context.fillStyle = isPlayer ? "#e3c18b" : "#e4c9a5";
  context.fillRect(x - 8, y - 52, 18, 19);
  context.fillRect(x + facing * 8, y - 44, 4, 5);
  context.fillStyle = isPlayer ? "#493b31" : "#b8b2a1";
  context.fillRect(x - 10, y - 57, 21, 9);
  context.fillRect(x - 10, y - 50, 5, 8);
  context.fillRect(x - 8, y - 59, 14, 3);
  context.fillStyle = "#26392d";
  context.fillRect(x + facing * 4, y - 44, 3, 3);
  context.fillRect(x + facing * 8, y - 37, 3, 2);
  context.fillStyle = shirt;
  context.fillRect(x - 12, y - 33, 25, 24);
  context.fillRect(x + facing * 8, y - 30 + Math.cos(gaitPhase) * gaitStrength * 2, 7, 18);
  context.fillStyle = isPlayer ? "#e8c86f" : "#e7dfc7";
  context.fillRect(x - 4, y - 31, 10, 4);
  context.fillRect(x + 2, y - 24, 3, 3);
  context.fillRect(x + 2, y - 16, 3, 3);
  context.fillStyle = "rgb(255 255 255 / 28%)";
  context.fillRect(x - 9, y - 29, 3, 14);
  context.fillStyle = "#51463a";
  context.fillRect(x - 9 + stride, y - 10, 8, 10);
  context.fillRect(x + 3 - stride, y - 10, 8, 10);
  context.fillStyle = "#2f2924";
  context.fillRect(x - 10 + stride, y - 2, 10, 3);
  context.fillRect(x + 2 - stride, y - 2, 10, 3);
  context.restore();
}

function drawMrsBlaidd(x, floorY, facing = -1, scale = 1.12, frontal = false, gaitPhase = 0, gaitStrength = 0) {
  const stride = Math.sin(gaitPhase) * 3 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 1.5 * gaitStrength;
  context.save();
  context.fillStyle = "rgb(38 57 45 / 35%)";
  context.fillRect(x - 38, floorY - 2, 76, 6);
  context.translate(x, floorY - bob);
  context.scale(scale, scale);
  context.translate(-x, -floorY);

  context.fillStyle = "#292a2d";
  context.fillRect(x - 22 + stride, floorY - 25, 13, 25);
  context.fillRect(x + 10 - stride, floorY - 25, 13, 25);
  context.fillStyle = "#755b3b";
  context.fillRect(x - 28, floorY - 5, 23, 8);
  context.fillRect(x + 5, floorY - 5, 23, 8);
  context.fillStyle = "#94764e";
  context.fillRect(x - 25, floorY - 5, 14, 3);
  context.fillRect(x + 8, floorY - 5, 14, 3);

  context.strokeStyle = "#5a171b";
  context.lineWidth = 9;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x - 25, floorY - 69);
  context.lineTo(x - 37, floorY - 47);
  context.moveTo(x + 25, floorY - 69);
  context.lineTo(x + 37, floorY - 47);
  context.stroke();
  context.fillStyle = "#292a2d";
  context.fillRect(x - 42, floorY - 49, 10, 9);
  context.fillRect(x + 32, floorY - 49, 10, 9);
  context.fillStyle = "#5a171b";
  context.beginPath();
  context.ellipse(x, floorY - 54, 37, 34, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#35171a";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#762329";
  context.beginPath();
  context.ellipse(x - 21, floorY - 52, 12, 24, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 21, floorY - 52, 12, 24, 0.15, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#421417";
  context.fillRect(x - 4, floorY - 76, 8, 43);
  context.fillRect(x - 23, floorY - 26, 46, 5);

  context.fillStyle = "#b5c8c0";
  context.fillRect(x - 14, floorY - 77, 28, 50);
  context.fillRect(x - 20, floorY - 37, 40, 8);
  context.fillStyle = "#d2dfd8";
  context.fillRect(x - 9, floorY - 72, 4, 38);
  context.fillStyle = "#8eaaa0";
  context.fillRect(x + 9, floorY - 71, 3, 35);

  context.fillStyle = "#242528";
  context.fillRect(x - 40, floorY - 67, 12, 24);
  context.fillRect(x + 28, floorY - 67, 12, 24);
  context.fillRect(x - 42, floorY - 47, 15, 11);
  context.fillRect(x + 27, floorY - 47, 15, 11);

  context.fillStyle = "#eee1bc";
  context.fillRect(x - 17, floorY - 121, 34, 31);
  context.fillRect(x - 22, floorY - 113, 44, 18);
  context.fillStyle = "#d8d1c0";
  context.fillRect(x - 21, floorY - 124, 42, 8);
  context.fillRect(x - 24, floorY - 119, 5, 15);
  context.fillRect(x + 19, floorY - 119, 5, 15);
  context.fillStyle = "#38383a";
  context.fillRect(x - 13, floorY - 116, 28, 27);
  if (frontal) {
    context.fillRect(x - 20, floorY - 112, 40, 24);
    context.fillStyle = "#f0e9df";
    context.fillRect(x - 14, floorY - 109, 10, 7);
    context.fillRect(x + 4, floorY - 109, 10, 7);
    context.fillStyle = "#17181a";
    context.fillRect(x - 10, floorY - 108, 4, 5);
    context.fillRect(x + 6, floorY - 108, 4, 5);
    context.fillStyle = "#201d1e";
    context.fillRect(x - 16, floorY - 114, 13, 4);
    context.fillRect(x + 3, floorY - 114, 13, 4);
    context.fillStyle = "#555457";
    context.fillRect(x - 7, floorY - 98, 14, 8);
    context.fillStyle = "#17181a";
    context.fillRect(x - 4, floorY - 96, 3, 2);
    context.fillRect(x + 2, floorY - 96, 3, 2);
    context.fillRect(x - 2, floorY - 87, 4, 6);
    context.fillStyle = "#d2c2a2";
    context.beginPath();
    context.ellipse(x, floorY - 92, 12, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#403538";
    context.fillRect(x - 4, floorY - 97, 8, 4);
    context.strokeStyle = "#b8a47e";
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x - 10, floorY - 108, 7, 0, Math.PI * 2);
    context.arc(x + 10, floorY - 108, 7, 0, Math.PI * 2);
    context.moveTo(x - 3, floorY - 108);
    context.lineTo(x + 3, floorY - 108);
    context.moveTo(x - 17, floorY - 108);
    context.lineTo(x - 21, floorY - 106);
    context.moveTo(x + 17, floorY - 108);
    context.lineTo(x + 21, floorY - 106);
    context.stroke();
    context.strokeStyle = "#463b3d";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(x - 6, floorY - 85);
    context.quadraticCurveTo(x, floorY - 81, x + 6, floorY - 85);
    context.stroke();
  } else {
    context.fillRect(x + facing * 10, floorY - 108, 12, 11);
    context.fillStyle = "#e8dcc0";
    context.fillRect(x + facing * 15, floorY - 104, 7, 5);
    context.fillStyle = "#17181a";
    context.fillRect(x + facing * 8, floorY - 110, 4, 4);
    context.fillRect(x + facing * 18, floorY - 99, 3, 2);
    context.strokeStyle = "#b8a47e";
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x + facing * 13, floorY - 107, 7, 0, Math.PI * 2);
    context.moveTo(x + facing * 20, floorY - 107);
    context.lineTo(x + facing * 24, floorY - 106);
    context.stroke();
    context.fillStyle = "#d2c2a2";
    context.beginPath();
    context.ellipse(x + facing * 20, floorY - 93, 10, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#403538";
    context.fillRect(x + facing * 24, floorY - 97, 5, 4);
  }

  context.fillStyle = "#e9dfc6";
  context.fillRect(x - 24, floorY - 125, 10, 12);
  context.fillRect(x - 13, floorY - 132, 11, 12);
  context.fillRect(x - 2, floorY - 135, 12, 13);
  context.fillRect(x + 9, floorY - 131, 12, 13);
  context.fillRect(x + 17, floorY - 122, 11, 13);
  context.fillRect(x - 25, floorY - 112, 9, 10);
  context.fillRect(x + 18, floorY - 112, 10, 10);
  context.fillStyle = "#f8f0da";
  context.fillRect(x - 11, floorY - 131, 4, 4);
  context.fillRect(x + 2, floorY - 134, 4, 4);
  context.fillRect(x + 14, floorY - 129, 4, 4);

  context.fillStyle = "#693d42";
  context.fillRect(x - 27, floorY - 72, 7, 28);
  context.fillRect(x + 21, floorY - 70, 7, 25);
  context.fillStyle = "#d9b866";
  context.fillRect(x + 4, floorY - 72, 4, 4);
  context.fillRect(x + 4, floorY - 60, 4, 4);
  context.fillRect(x + 4, floorY - 48, 4, 4);
  context.restore();
}

function drawMehl(x, floorY, facing = -1, gaitPhase = 0, gaitStrength = 0) {
  const stride = Math.sin(gaitPhase) * 4 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 1.5 * gaitStrength;
  context.save();
  context.fillStyle = "rgb(38 57 45 / 35%)";
  context.fillRect(x - 48, floorY - 2, 96, 6);
  context.translate(x, floorY - bob);
  context.scale(1.25 * facing, 1.25);
  context.translate(-x, -floorY);

  context.fillStyle = "#252226";
  context.fillRect(x - 28 + stride, floorY - 40, 17, 40);
  context.fillRect(x + 11 - stride, floorY - 40, 17, 40);
  context.fillStyle = "#45406f";
  context.beginPath();
  context.ellipse(x - 18 + stride, floorY - 36, 15, 27, -0.08, 0, Math.PI * 2);
  context.ellipse(x + 18 - stride, floorY - 36, 15, 27, 0.08, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#51447d";
  context.fillRect(x - 31 + stride, floorY - 59, 24, 7);
  context.fillRect(x + 7 - stride, floorY - 59, 24, 7);

  context.fillStyle = "#080b38";
  context.beginPath();
  context.moveTo(x - 36, floorY - 113);
  context.lineTo(x + 36, floorY - 113);
  context.lineTo(x + 49, floorY - 57);
  context.lineTo(x - 49, floorY - 57);
  context.closePath();
  context.fill();
  context.strokeStyle = "#05072a";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#14174b";
  context.fillRect(x - 45, floorY - 106, 13, 43);
  context.fillRect(x + 32, floorY - 106, 13, 43);
  context.fillStyle = "#a9cbea";
  context.fillRect(x - 13, floorY - 111, 26, 47);
  context.fillStyle = "#bad5ed";
  context.fillRect(x - 8, floorY - 107, 5, 37);
  context.fillStyle = "#05072a";
  context.fillRect(x - 17, floorY - 110, 5, 47);
  context.fillRect(x + 12, floorY - 110, 5, 47);

  context.strokeStyle = "#080b38";
  context.lineWidth = 12;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x - 36, floorY - 100);
  context.lineTo(x - 54, floorY - 66 + stride);
  context.moveTo(x + 36, floorY - 100);
  context.lineTo(x + 54, floorY - 66 - stride);
  context.stroke();
  context.fillStyle = "#8d6439";
  context.beginPath();
  context.ellipse(x - 56, floorY - 61 + stride, 12, 9, 0, 0, Math.PI * 2);
  context.ellipse(x + 56, floorY - 61 - stride, 12, 9, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#a37232";
  context.beginPath();
  context.ellipse(x, floorY - 145, 39, 38, 0, 0, Math.PI * 2);
  context.ellipse(x + 16, floorY - 169, 21, 17, 0.3, 0, Math.PI * 2);
  context.ellipse(x - 32, floorY - 152, 15, 31, -0.5, 0, Math.PI * 2);
  context.ellipse(x + 34, floorY - 147, 16, 28, 0.3, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#754d2b";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#fffdf4";
  context.beginPath();
  context.ellipse(x + 16, floorY - 142, 41, 28, 0.06, 0, Math.PI * 2);
  context.ellipse(x + 43, floorY - 135, 22, 19, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#a37232";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#a37232";
  context.fillRect(x + 8, floorY - 170, 24, 11);
  context.fillStyle = "#fffdf4";
  context.beginPath();
  context.ellipse(x + 10, floorY - 155, 11, 12, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#080817";
  context.beginPath();
  context.arc(x + 14, floorY - 155, 4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.fillRect(x + 12, floorY - 157, 2, 2);
  context.fillStyle = "#111018";
  context.beginPath();
  context.moveTo(x + 12, floorY - 173);
  context.lineTo(x + 29, floorY - 169);
  context.lineTo(x + 19, floorY - 165);
  context.closePath();
  context.fill();
  context.fillStyle = "#111018";
  context.beginPath();
  context.ellipse(x + 62, floorY - 138, 8, 6, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fffdf4";
  context.beginPath();
  context.ellipse(x + 38, floorY - 116, 22, 12, 0.08, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#302018";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x + 21, floorY - 117);
  context.quadraticCurveTo(x + 47, floorY - 101, x + 67, floorY - 121);
  context.stroke();

  context.restore();
}

function drawCandy(x, floorY, facing = -1, gaitPhase = 0, gaitStrength = 0, wingPhase = 0, wingStrength = 0) {
  const stride = Math.sin(gaitPhase) * 4 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 1.5 * gaitStrength;
  const flap = Math.sin(wingPhase) * 0.62 * wingStrength;
  context.save();
  context.fillStyle = "rgb(38 57 45 / 30%)";
  context.fillRect(x - 70, floorY - 2, 140, 6);
  context.translate(x, floorY - bob);
  context.scale(1.4, 1.4);
  context.translate(-x, -floorY);

  const drawWing = (side) => {
    context.save();
    context.translate(x + side * 34, floorY - 91);
    context.rotate(side * flap);
    context.fillStyle = "#fffbed";
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(side * 32, -25, side * 67, -42);
    context.lineTo(side * 108, -67);
    context.quadraticCurveTo(side * 104, -35, side * 91, -12);
    context.quadraticCurveTo(side * 112, 6, side * 92, 24);
    context.quadraticCurveTo(side * 78, 42, side * 58, 25);
    context.quadraticCurveTo(side * 38, 48, side * 23, 24);
    context.quadraticCurveTo(side * 10, 34, 0, 15);
    context.closePath();
    context.fill();
    context.strokeStyle = "#d8ceb0";
    context.lineWidth = 2.5;
    context.stroke();
    context.strokeStyle = "#e8e1c0";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(side * 20, 12);
    context.quadraticCurveTo(side * 58, -4, side * 92, 24);
    context.moveTo(side * 40, 10);
    context.lineTo(side * 75, 30);
    context.stroke();
    context.restore();
  };
  drawWing(-1);
  drawWing(1);

  context.fillStyle = "#f2a66f";
  context.fillRect(x - 18 + stride, floorY - 48, 13, 43);
  context.fillRect(x + 5 - stride, floorY - 48, 13, 43);
  context.fillStyle = "#f2a66f";
  context.beginPath();
  context.ellipse(x - 23 + stride, floorY - 4, 22, 10, 0, 0, Math.PI * 2);
  context.ellipse(x + 22 - stride, floorY - 4, 22, 10, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#db895a";
  context.fillRect(x - 33 + stride, floorY - 3, 10, 3);
  context.fillRect(x - 20 + stride, floorY - 1, 10, 3);
  context.fillRect(x + 14 - stride, floorY - 3, 10, 3);
  context.fillRect(x + 27 - stride, floorY - 1, 10, 3);

  context.fillStyle = "#fffbed";
  context.fillRect(x - 20, floorY - 121, 40, 29);
  context.beginPath();
  context.moveTo(x - 43, floorY - 104);
  context.lineTo(x + 43, floorY - 104);
  context.lineTo(x + 63, floorY - 35);
  context.quadraticCurveTo(x + 4, floorY - 13, x - 63, floorY - 35);
  context.closePath();
  context.fill();
  context.fillStyle = "#ffa9d2";
  context.beginPath();
  context.moveTo(x - 31, floorY - 105);
  context.lineTo(x + 31, floorY - 105);
  context.lineTo(x + 67, floorY - 36);
  context.quadraticCurveTo(x + 5, floorY - 4, x - 67, floorY - 36);
  context.closePath();
  context.fill();
  context.strokeStyle = "#d879a8";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#f58ebf";
  context.fillRect(x - 26, floorY - 100, 52, 6);

  context.fillStyle = "#fffbed";
  context.beginPath();
  context.ellipse(x, floorY - 151, 59, 57, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#d8ceb0";
  context.lineWidth = 3;
  context.stroke();
  context.beginPath();
  context.ellipse(x - 19, floorY - 202, 9, 25, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 17, floorY - 202, 9, 25, 0.15, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#eee5c7";
  context.beginPath();
  context.ellipse(x - 19, floorY - 202, 4, 17, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 17, floorY - 202, 4, 17, 0.15, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#ffffff";
  context.beginPath();
  context.ellipse(x - 27, floorY - 159, 20, 25, 0, 0, Math.PI * 2);
  context.ellipse(x + 27, floorY - 159, 20, 25, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#3e9bed";
  context.beginPath();
  context.arc(x - 25, floorY - 158, 10, 0, Math.PI * 2);
  context.arc(x + 29, floorY - 158, 10, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#17202a";
  context.beginPath();
  context.arc(x - 22, floorY - 158, 4, 0, Math.PI * 2);
  context.arc(x + 32, floorY - 158, 4, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#19191b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x - 46, floorY - 179);
  context.quadraticCurveTo(x - 28, floorY - 190, x - 10, floorY - 180);
  context.moveTo(x + 10, floorY - 180);
  context.quadraticCurveTo(x + 29, floorY - 190, x + 47, floorY - 177);
  context.stroke();

  context.fillStyle = "#f49b4e";
  context.beginPath();
  context.moveTo(x - 10, floorY - 133);
  context.lineTo(x + 10, floorY - 133);
  context.lineTo(x + 29, floorY - 119);
  context.lineTo(x, floorY - 110);
  context.lineTo(x - 29, floorY - 119);
  context.closePath();
  context.fill();
  context.fillStyle = "#d77b3f";
  context.fillRect(x - 20, floorY - 121, 40, 3);
  context.restore();
}

function drawRoe(x, floorY, facing = -1, gaitPhase = 0, gaitStrength = 0, attackType = "idle", attackProgress = 0) {
  const stride = Math.sin(gaitPhase) * 5 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 2 * gaitStrength;
  context.save();
  context.fillStyle = "rgb(38 57 45 / 35%)";
  context.fillRect(x - 64, floorY - 2, 128, 6);
  context.translate(x, floorY - bob);
  context.scale(1.28 * facing, 1.28);
  context.translate(-x, -floorY);

  context.strokeStyle = "#d92f3b";
  context.lineWidth = 15;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x - 22, floorY - 60);
  context.bezierCurveTo(x - 64, floorY - 40, x - 76, floorY - 16 + stride, x - 106, floorY - 22 + stride);
  context.stroke();
  context.fillStyle = "#0a2856";
  for (const tailSpot of [-48, -72, -94]) {
    context.beginPath();
    context.arc(x + tailSpot, floorY - 24 + stride * (tailSpot / -106), 7, 0, Math.PI * 2);
    context.fill();
  }
  context.beginPath();
  context.arc(x - 111, floorY - 22 + stride, 12, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#d92f3b";
  context.strokeStyle = "#bd2533";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x - 29, floorY - 173);
  context.lineTo(x - 42, floorY - 221);
  context.quadraticCurveTo(x - 45, floorY - 230, x - 38, floorY - 225);
  context.lineTo(x - 7, floorY - 177);
  context.closePath();
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(x + 7, floorY - 177);
  context.lineTo(x + 14, floorY - 238);
  context.quadraticCurveTo(x + 15, floorY - 247, x + 21, floorY - 238);
  context.lineTo(x + 42, floorY - 171);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#d92f3b";
  context.beginPath();
  context.ellipse(x, floorY - 164, 55, 53, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#7d1727";
  context.lineWidth = 4;
  context.stroke();
  context.fillStyle = "#0a2856";
  [[-31, -190, 11], [-8, -199, 10], [17, -188, 9], [-43, -156, 8], [39, -154, 8]].forEach(([spotX, spotY, radius]) => {
    context.beginPath();
    context.arc(x + spotX, floorY + spotY, radius, 0, Math.PI * 2);
    context.fill();
  });
  context.fillStyle = "#fff0ad";
  context.beginPath();
  context.ellipse(x - 22, floorY - 159, 21, 14, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 22, floorY - 159, 21, 14, 0.1, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#d5a528";
  context.beginPath();
  context.ellipse(x - 19, floorY - 159, 4, 9, 0, 0, Math.PI * 2);
  context.ellipse(x + 24, floorY - 159, 4, 9, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#130d13";
  context.lineWidth = 6;
  context.beginPath();
  context.moveTo(x - 46, floorY - 177);
  context.lineTo(x - 7, floorY - 168);
  context.moveTo(x + 4, floorY - 168);
  context.lineTo(x + 44, floorY - 179);
  context.stroke();
  context.fillStyle = "#131019";
  context.beginPath();
  context.moveTo(x + 29, floorY - 143);
  context.lineTo(x + 46, floorY - 148);
  context.lineTo(x + 31, floorY - 137);
  context.closePath();
  context.fill();
  context.strokeStyle = "#131019";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x + 30, floorY - 136);
  context.lineTo(x + 16, floorY - 129);
  context.lineTo(x + 28, floorY - 123);
  context.stroke();

  context.fillStyle = "#d92f3b";
  context.fillRect(x - 47, floorY - 110, 14, 49);
  context.fillRect(x + 33, floorY - 110, 14, 49);
  context.fillStyle = "#0a2856";
  context.fillRect(x - 48, floorY - 91, 16, 8);
  context.fillRect(x + 32, floorY - 92, 16, 8);

  context.fillStyle = "#ffd94a";
  context.beginPath();
  context.moveTo(x - 34, floorY - 117);
  context.lineTo(x + 34, floorY - 117);
  context.lineTo(x + 48, floorY - 61);
  context.lineTo(x - 48, floorY - 61);
  context.closePath();
  context.fill();
  context.strokeStyle = "#a97b32";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#ffe778";
  context.fillRect(x - 25, floorY - 108, 50, 5);
  context.fillRect(x - 32, floorY - 68, 64, 5);

  context.fillStyle = "#499cf0";
  context.beginPath();
  context.moveTo(x - 43, floorY - 66);
  context.lineTo(x + 43, floorY - 66);
  context.lineTo(x + 39, floorY - 30);
  context.quadraticCurveTo(x, floorY - 20, x - 39, floorY - 30);
  context.closePath();
  context.fill();
  context.strokeStyle = "#173a76";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#297ed1";
  context.fillRect(x - 4, floorY - 62, 8, 29);

  context.strokeStyle = "#d92f3b";
  context.lineWidth = 13;
  context.beginPath();
  context.moveTo(x - 38, floorY - 104);
  context.lineTo(x - 59, floorY - 72 + stride);
  context.moveTo(x + 38, floorY - 104);
  context.lineTo(x + 60, floorY - 72 - stride);
  context.stroke();
  context.fillStyle = "#d92f3b";
  context.beginPath();
  context.arc(x - 62, floorY - 70 + stride, 13, 0, Math.PI * 2);
  context.arc(x + 63, floorY - 70 - stride, 13, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "#d92f3b";
  context.lineWidth = 16;
  context.beginPath();
  context.moveTo(x - 20 + stride, floorY - 31);
  context.lineTo(x - 24 + stride, floorY - 5);
  context.moveTo(x + 20 - stride, floorY - 31);
  context.lineTo(x + 24 - stride, floorY - 5);
  context.stroke();
  context.fillStyle = "#79a8dc";
  context.beginPath();
  context.ellipse(x - 27 + stride, floorY - 5, 28, 17, -0.08, 0, Math.PI * 2);
  context.ellipse(x + 28 - stride, floorY - 5, 28, 17, 0.08, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#eff7ff";
  context.beginPath();
  context.ellipse(x - 10 + stride, floorY - 8, 13, 12, 0, 0, Math.PI * 2);
  context.ellipse(x + 46 - stride, floorY - 8, 13, 12, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#e4f2ff";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x - 37 + stride, floorY - 19);
  context.lineTo(x - 19 + stride, floorY - 3);
  context.moveTo(x + 17 - stride, floorY - 19);
  context.lineTo(x + 35 - stride, floorY - 3);
  context.stroke();

  if (attackType === "windup-scratch") {
    context.strokeStyle = "#d92f3b";
    context.lineWidth = 12;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x + 38, floorY - 103);
    context.lineTo(x + 54 + attackProgress * 12, floorY - 150);
    context.stroke();
    context.strokeStyle = "#f5d5d5";
    context.lineWidth = 3;
    for (let claw = 0; claw < 3; claw += 1) {
      context.beginPath();
      context.moveTo(x + 52 + attackProgress * 12, floorY - 151 + claw * 4);
      context.lineTo(x + 63 + attackProgress * 12, floorY - 157 + claw * 4);
      context.stroke();
    }
  }
  if (attackType === "windup-tail") {
    context.strokeStyle = "#d92f3b";
    context.lineWidth = 16;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x - 25, floorY - 59);
    context.quadraticCurveTo(x - 72, floorY - 145, x - 116, floorY - 93);
    context.stroke();
    context.strokeStyle = "#0a2856";
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x - 71, floorY - 111);
    context.lineTo(x - 81, floorY - 111);
    context.stroke();
  }
  if (attackType === "scratch" && attackProgress > 0) {
    const reach = 40 + attackProgress * 92;
    context.strokeStyle = "#d92f3b";
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(x + 40, floorY - 104);
    context.lineTo(x + reach, floorY - 62);
    context.stroke();
    context.strokeStyle = "#f5d5d5";
    context.lineWidth = 3;
    for (let claw = 0; claw < 3; claw += 1) {
      context.beginPath();
      context.moveTo(x + reach - 5, floorY - 62 + claw * 5);
      context.lineTo(x + reach + 9, floorY - 57 + claw * 5);
      context.stroke();
    }
  }
  if (attackType === "tail" && attackProgress > 0) {
    context.strokeStyle = "#d92f3b";
    context.lineWidth = 16;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x - 25, floorY - 59);
    context.quadraticCurveTo(x + 35, floorY - 8, x + 105 * attackProgress, floorY - 24);
    context.stroke();
    context.strokeStyle = "#0a2856";
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x + 47, floorY - 30);
    context.lineTo(x + 58, floorY - 24);
    context.stroke();
  }
  context.restore();
}

function drawPod(x, floorY, scale = 1.35, gaitPhase = 0, gaitStrength = 0, tonguePhase = "idle", tongueProgress = 0, tongueDirection = 1) {
  const stride = Math.sin(gaitPhase) * 5 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 2.5 * gaitStrength;
  context.save();
  context.fillStyle = "rgb(38 57 45 / 30%)";
  context.fillRect(x - 58, floorY - 2, 116, 6);
  context.translate(x, floorY - bob);
  context.scale(scale, scale);
  context.translate(-x, -floorY);

  context.strokeStyle = "#64d982";
  context.lineWidth = 12;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x - 15, floorY - 30);
  context.lineTo(x - 21 + stride, floorY - 7);
  context.moveTo(x + 15, floorY - 30);
  context.lineTo(x + 21 - stride, floorY - 7);
  context.stroke();
  context.fillStyle = "#71e58b";
  context.beginPath();
  context.ellipse(x - 23 + stride, floorY - 5, 15, 7, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 23 - stride, floorY - 5, 15, 7, 0.15, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#71e58b";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x - 28 + stride, floorY - 5);
  context.lineTo(x - 37 + stride, floorY - 1);
  context.moveTo(x - 22 + stride, floorY - 4);
  context.lineTo(x - 27 + stride, floorY + 2);
  context.moveTo(x + 28 - stride, floorY - 5);
  context.lineTo(x + 37 - stride, floorY - 1);
  context.moveTo(x + 22 - stride, floorY - 4);
  context.lineTo(x + 27 - stride, floorY + 2);
  context.stroke();

  context.strokeStyle = "#64d982";
  context.lineWidth = 13;
  context.beginPath();
  context.moveTo(x - 30, floorY - 83);
  context.lineTo(x - 73, floorY - 67 + stride);
  context.moveTo(x + 30, floorY - 83);
  context.lineTo(x + 73, floorY - 67 - stride);
  context.stroke();
  context.fillStyle = "#71e58b";
  context.beginPath();
  context.arc(x - 77, floorY - 66 + stride, 12, 0, Math.PI * 2);
  context.arc(x + 77, floorY - 66 - stride, 12, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#64d982";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x - 83, floorY - 68 + stride);
  context.lineTo(x - 94, floorY - 74 + stride);
  context.moveTo(x - 84, floorY - 64 + stride);
  context.lineTo(x - 96, floorY - 63 + stride);
  context.moveTo(x + 83, floorY - 68 - stride);
  context.lineTo(x + 94, floorY - 74 - stride);
  context.moveTo(x + 84, floorY - 64 - stride);
  context.lineTo(x + 96, floorY - 63 - stride);
  context.stroke();

  context.fillStyle = "#f4ff91";
  context.beginPath();
  context.moveTo(x - 31, floorY - 99);
  context.lineTo(x + 31, floorY - 99);
  context.lineTo(x + 54, floorY - 25);
  context.lineTo(x - 54, floorY - 25);
  context.closePath();
  context.fill();
  context.fillStyle = "#e4f875";
  context.fillRect(x - 25, floorY - 95, 50, 7);
  context.fillRect(x - 48, floorY - 31, 96, 5);

  context.fillStyle = "#70e58b";
  context.beginPath();
  context.ellipse(x, floorY - 119, 56, 49, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#339c55";
  context.lineWidth = 4;
  context.stroke();
  context.beginPath();
  context.ellipse(x - 31, floorY - 151, 28, 31, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 31, floorY - 151, 28, 31, 0.15, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.ellipse(x - 31, floorY - 153, 20, 23, 0, 0, Math.PI * 2);
  context.ellipse(x + 31, floorY - 153, 20, 23, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#319a54";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#15181a";
  context.beginPath();
  context.arc(x - 27, floorY - 151, 7, 0, Math.PI * 2);
  context.arc(x + 35, floorY - 151, 7, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.fillRect(x - 30, floorY - 155, 3, 3);
  context.fillRect(x + 32, floorY - 155, 3, 3);

  context.strokeStyle = "#17191b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x - 49, floorY - 170);
  context.lineTo(x - 57, floorY - 178);
  context.moveTo(x - 43, floorY - 175);
  context.lineTo(x - 44, floorY - 185);
  context.moveTo(x + 49, floorY - 170);
  context.lineTo(x + 57, floorY - 178);
  context.moveTo(x + 43, floorY - 175);
  context.lineTo(x + 44, floorY - 185);
  context.stroke();

  context.fillStyle = "#56c975";
  [[-17, -122], [-7, -131], [7, -126], [18, -115], [1, -113]].forEach(([offsetX, offsetY]) => {
    context.fillRect(x + offsetX, floorY + offsetY, 5, 5);
  });
  context.strokeStyle = "#243b2c";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x - 28, floorY - 111);
  context.quadraticCurveTo(x - 17, floorY - 122, x - 7, floorY - 111);
  context.quadraticCurveTo(x + 5, floorY - 99, x + 17, floorY - 111);
  context.quadraticCurveTo(x + 27, floorY - 120, x + 34, floorY - 108);
  context.stroke();
  if (tonguePhase !== "idle") {
    const tongueLength = tonguePhase === "windup" ? 14 : 156 * tongueProgress;
    context.fillStyle = "#29362e";
    context.beginPath();
    context.ellipse(x, floorY - 105, 10, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#ef7f82";
    context.lineWidth = 14;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x, floorY - 104);
    context.lineTo(x + tongueDirection * tongueLength, floorY - 104 - tongueProgress * 12);
    context.stroke();
    context.strokeStyle = "#d85e75";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + tongueDirection * 12, floorY - 107);
    context.lineTo(x + tongueDirection * tongueLength, floorY - 104 - tongueProgress * 12);
    context.stroke();
    context.fillStyle = "#f59ba0";
    context.beginPath();
    context.ellipse(x + tongueDirection * tongueLength, floorY - 104 - tongueProgress * 12, 8, 5, 0, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "#d12574";
  for (let petal = 0; petal < 5; petal += 1) {
    const angle = (petal / 5) * Math.PI * 2;
    context.beginPath();
    context.arc(x - 43 + Math.cos(angle) * 7, floorY - 118 + Math.sin(angle) * 7, 5, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = "#f4d45c";
  context.beginPath();
  context.arc(x - 43, floorY - 118, 4, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawFlopsy(x, floorY, facing = 1, jumpHeight = 0, gaitPhase = 0, gaitStrength = 0, kickTimer = 0, kickFacing = facing) {
  const stride = Math.sin(gaitPhase) * 5 * gaitStrength;
  const bob = Math.abs(Math.sin(gaitPhase)) * 2.5 * gaitStrength;
  const basketBob = Math.cos(gaitPhase) * 2 * gaitStrength;
  const kickProgress = kickTimer > 0 ? Math.sin(Math.min(1, 1 - kickTimer / 0.28) * Math.PI) : 0;
  const side = facing >= 0 ? 1 : -1;
  const basketX = x + side * 76 + Math.sin(gaitPhase) * 2 * gaitStrength;
  const basketY = floorY + basketBob;

  context.save();
  context.fillStyle = "rgb(38 57 45 / 30%)";
  context.fillRect(x - 44, floorY - 2, 88, 6);
  context.translate(x, floorY - jumpHeight - bob);
  context.scale(1.05, 1.05);
  context.translate(-x, -floorY);

  context.lineCap = "round";
  context.lineWidth = 14;
  context.strokeStyle = "#e8b8b2";
  context.beginPath();
  context.moveTo(x + side * 20, floorY - 82);
  context.lineTo(x + side * 52, basketY - 48);
  context.stroke();
  context.fillStyle = "#e8b8b2";
  context.beginPath();
  context.arc(x + side * 53, basketY - 47, 10, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#e8b8b2";
  context.fillRect(x - 20 + stride, floorY - 25, 13, 25);
  context.fillRect(x + 7 - stride, floorY - 25, 13, 25);
  context.fillStyle = "#f2d879";
  context.beginPath();
  context.ellipse(x - 22 + stride, floorY - 1, 18, 9, -0.15, 0, Math.PI * 2);
  context.ellipse(x + 21 - stride, floorY - 1, 18, 9, 0.15, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff3c0";
  context.fillRect(x - 33 + stride, floorY - 3, 5, 3);
  context.fillRect(x + 10 - stride, floorY - 3, 5, 3);

  context.fillStyle = "#ffca88";
  context.beginPath();
  context.moveTo(x - 23, floorY - 92);
  context.lineTo(x + 21, floorY - 92);
  context.lineTo(x + 49, floorY - 22);
  context.lineTo(x - 43, floorY - 22);
  context.closePath();
  context.fill();
  context.fillStyle = "#f5ad6e";
  context.fillRect(x - 29, floorY - 31, 65, 5);
  context.fillRect(x - 19, floorY - 84, 38, 7);
  context.fillStyle = "#fff5d5";
  context.fillRect(x - 5, floorY - 78, 10, 20);
  context.fillRect(x - 10, floorY - 73, 20, 10);
  context.fillStyle = "#f2d879";
  context.fillRect(x - 2, floorY - 70, 4, 4);

  context.fillStyle = "#e8b8b2";
  context.beginPath();
  context.ellipse(x - 18, floorY - 119, 17, 48, -0.12, 0, Math.PI * 2);
  context.ellipse(x + 17, floorY - 127, 17, 59, 0.12, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#d99698";
  context.beginPath();
  context.ellipse(x - 18, floorY - 119, 8, 36, -0.12, 0, Math.PI * 2);
  context.ellipse(x + 17, floorY - 127, 8, 47, 0.12, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#e8b8b2";
  context.beginPath();
  context.ellipse(x, floorY - 91, 48, 47, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#a56870";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#f4c9bf";
  context.beginPath();
  context.ellipse(x - 31, floorY - 93, 14, 14, 0, 0, Math.PI * 2);
  context.ellipse(x + 31, floorY - 93, 14, 14, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.ellipse(x - 17, floorY - 98, 11, 16, 0, 0, Math.PI * 2);
  context.ellipse(x + 17, floorY - 98, 11, 16, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#83c2c7";
  context.beginPath();
  context.ellipse(x - 15, floorY - 97, 4, 9, 0, 0, Math.PI * 2);
  context.ellipse(x + 19, floorY - 97, 4, 9, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#987d57";
  context.fillRect(x - 27, floorY - 115, 20, 4);
  context.fillRect(x + 7, floorY - 115, 20, 4);
  context.fillStyle = "#c98382";
  context.beginPath();
  context.ellipse(x, floorY - 82, 6, 4, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#a66e6d";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, floorY - 78);
  context.lineTo(x, floorY - 72);
  context.lineTo(x - 7, floorY - 69);
  context.moveTo(x, floorY - 72);
  context.lineTo(x + 7, floorY - 69);
  context.stroke();

  context.strokeStyle = "#8e7753";
  context.lineWidth = 5;
  context.beginPath();
  context.arc(basketX, basketY - 37, 25, Math.PI, 0);
  context.stroke();
  context.fillStyle = "#9b815b";
  context.beginPath();
  context.moveTo(basketX - 25, basketY - 37);
  context.lineTo(basketX - 20, basketY - 8);
  context.lineTo(basketX + 20, basketY - 8);
  context.lineTo(basketX + 25, basketY - 37);
  context.closePath();
  context.fill();
  context.strokeStyle = "#6e5940";
  context.lineWidth = 3;
  for (let stripe = -14; stripe <= 14; stripe += 9) {
    context.beginPath();
    context.moveTo(basketX + stripe, basketY - 35);
    context.lineTo(basketX + stripe * 0.7, basketY - 10);
    context.stroke();
  }
  context.fillStyle = "#a64732";
  context.beginPath();
  context.ellipse(basketX, basketY - 35, 18, 8, -0.3, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#d58b54";
  context.fillRect(basketX - 8, basketY - 39, 3, 3);
  context.fillRect(basketX + 2, basketY - 34, 3, 3);

  if (kickProgress > 0) {
    const kickSide = kickFacing >= 0 ? 1 : -1;
    const footX = x + kickSide * (28 + kickProgress * 34);
    const footY = floorY - 20 - kickProgress * 17;
    context.strokeStyle = "#e8b8b2";
    context.lineWidth = 12;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x + kickSide * 8, floorY - 40);
    context.lineTo(footX - kickSide * 6, footY + 2);
    context.stroke();
    context.fillStyle = "#f2d879";
    context.beginPath();
    context.ellipse(footX, footY, 18, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#fff3c0";
    context.fillRect(footX + kickSide * 8, footY - 2, 5, 3);
  }

  context.restore();
}

function drawOutdoorBackdrop() {
  context.fillStyle = "#70c8ed";
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = "#ffe27c";
  context.beginPath();
  context.arc(830, 76, 35, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff0a3";
  [[830, 28, 4, 12], [830, 112, 4, 12], [782, 76, 12, 4], [866, 76, 12, 4]].forEach(([x, y, width, height]) => {
    context.fillRect(x, y, width, height);
  });

  context.fillStyle = "#f4fcff";
  [[130, 105], [420, 72], [700, 145]].forEach(([x, y]) => {
    context.beginPath();
    context.arc(x, y, 22, 0, Math.PI * 2);
    context.arc(x + 25, y - 10, 28, 0, Math.PI * 2);
    context.arc(x + 55, y, 21, 0, Math.PI * 2);
    context.fillRect(x - 1, y - 1, 57, 22);
    context.fill();
    context.fillStyle = "#ffffff";
    context.fillRect(x + 9, y - 17, 18, 4);
    context.fillStyle = "#f4fcff";
  });

  context.fillStyle = "#9cda7d";
  context.beginPath();
  context.moveTo(0, 340);
  context.bezierCurveTo(180, 260, 310, 315, 480, 330);
  context.bezierCurveTo(660, 350, 800, 260, 960, 300);
  context.lineTo(960, 540);
  context.lineTo(0, 540);
  context.closePath();
  context.fill();
  context.fillStyle = "#70bd55";
  context.beginPath();
  context.moveTo(0, 380);
  context.bezierCurveTo(180, 330, 340, 385, 520, 365);
  context.bezierCurveTo(710, 340, 820, 390, 960, 350);
  context.lineTo(960, 540);
  context.lineTo(0, 540);
  context.closePath();
  context.fill();

  const grassPixels = [
    [18, 351], [78, 365], [142, 344], [226, 359], [275, 374], [329, 349],
    [376, 365], [462, 356], [525, 347], [582, 366], [640, 350], [742, 359],
    [785, 344], [887, 358], [938, 371], [47, 529], [127, 514], [225, 532],
    [311, 510], [427, 529], [588, 522], [684, 530], [835, 516], [942, 529]
  ];
  context.fillStyle = "#a2d96d";
  grassPixels.forEach(([x, y], index) => {
    context.fillRect(x, y, index % 3 === 0 ? 5 : 3, index % 2 === 0 ? 4 : 3);
  });

  const flowers = [
    [24, 382, "#fff8e8"], [64, 467, "#f5a9c5"], [105, 398, "#fff3a3"],
    [158, 505, "#fff8e8"], [201, 375, "#eeb0d1"], [248, 482, "#fff3a3"],
    [298, 396, "#fff8e8"], [346, 520, "#f5a9c5"], [394, 378, "#fff3a3"],
    [449, 489, "#fff8e8"], [506, 405, "#f5a9c5"], [552, 515, "#fff3a3"],
    [606, 380, "#fff8e8"], [658, 475, "#f5a9c5"], [708, 398, "#fff3a3"],
    [761, 510, "#fff8e8"], [812, 372, "#f5a9c5"], [864, 468, "#fff3a3"],
    [916, 397, "#fff8e8"]
  ];
  flowers.forEach(([x, y, color]) => {
    context.strokeStyle = "#378c4a";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, y + 3);
    context.lineTo(x - 1, y + 12);
    context.stroke();
    context.fillStyle = color;
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * Math.PI * 2;
      context.beginPath();
      context.arc(x + Math.cos(angle) * 4, y + Math.sin(angle) * 4, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = "#f5c84f";
    context.beginPath();
    context.arc(x, y, 2.5, 0, Math.PI * 2);
    context.fill();
  });
}

function drawPorch() {
  drawOutdoorBackdrop();
  context.fillStyle = "#d8bd82";
  context.fillRect(420, 365, 120, 175);
  context.fillStyle = "#c4a66a";
  context.fillRect(410, 365, 140, 16);
  context.fillStyle = "#eadbb5";
  context.fillRect(260, 100, 440, 265);
  context.fillStyle = "#a9473c";
  context.fillRect(235, 82, 490, 38);
  context.fillStyle = "#48654a";
  context.fillRect(415, 207, 130, 158);
  context.fillStyle = "#354c3a";
  context.fillRect(425, 218, 110, 53);
  context.fillRect(425, 281, 110, 72);
  context.fillStyle = "#607b55";
  context.fillRect(435, 228, 90, 34);
  context.fillStyle = "#d5a847";
  context.fillRect(528, 278, 8, 8);
  context.fillStyle = "#9b533e";
  for (let x = 245; x < 710; x += 38) {
    context.fillRect(x, 91, 28, 6);
    context.fillRect(x + 8, 102, 12, 4);
  }
  context.fillStyle = "#d7c58e";
  context.fillRect(294, 154, 88, 6);
  context.fillRect(578, 154, 88, 6);
  context.fillStyle = "#f6df9c";
  context.fillRect(336, 160, 4, 80);
  context.fillRect(620, 160, 4, 80);
  context.fillStyle = "#6e8d61";
  context.fillRect(292, 244, 92, 8);
  context.fillRect(576, 244, 92, 8);
  context.fillStyle = "#5c3b25";
  context.fillRect(432, 286, 6, 6);
  context.fillRect(459, 286, 6, 6);
  context.fillRect(486, 286, 6, 6);
  context.fillRect(513, 286, 6, 6);
  context.fillStyle = "#7892a0";
  context.fillRect(300, 160, 76, 80);
  context.fillRect(584, 160, 76, 80);
  drawText("MRS. BLAIDD", 480, 70, 18, "#fffdf6", "center");
  drawText("FRONT DOOR", 480, 392, 15, "#26392d", "center");
  drawFlopsy(player.x, player.y, player.facing, player.jumpHeight, walkClock, walkStrength, player.kickTimer, player.kickFacing);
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
    context.fillStyle = "#93683e";
    context.fillRect(x + 15, 290, 5, 76);
    context.fillRect(x + 24, 289, 68, 3);
    context.fillRect(x + 29, 373, 73, 3);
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
  context.fillStyle = "#aeb0b1";
  context.fillRect(405, 205, 150, 4);
  context.fillRect(414, 246, 132, 4);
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
  context.fillStyle = "#c2c3c4";
  context.fillRect(424, 253, 112, 4);
  context.fillStyle = "#393a3b";
  context.fillRect(399, 398, 162, 10);
  context.fillStyle = "#b4b5b6";
  context.fillRect(430, 403, 100, 4);
  drawMrsBlaidd(690, 410, -1, 1.65, true, walkClock, walkStrength);
  drawFlopsy(player.x, player.y, player.facing, player.jumpHeight, walkClock, walkStrength, player.kickTimer, player.kickFacing);
  drawDialogue(isFinal ? "Something is wrong" : "A neighbor's kitchen", isFinal ? "The oven hums behind Mrs. Blaidd." : "Mrs. Blaidd has a recipe and a favor to ask.");
}

function drawVillageHouse(centerX, label, palette, cleared = false, isHome = false) {
  const scale = isHome ? 0.55 : 1;
  const left = centerX - 145;
  context.save();
  context.translate(centerX, 420);
  context.scale(scale, scale);
  context.translate(-centerX, -420);
  context.fillStyle = "rgb(38 57 45 / 22%)";
  context.fillRect(left - 8, 411, 310, 12);

  context.fillStyle = palette.chimney;
  context.fillRect(centerX + 82, 77, 43, 110);
  context.fillStyle = palette.roofEdge;
  context.fillRect(centerX + 76, 72, 55, 14);
  context.fillStyle = "#888180";
  context.beginPath();
  context.arc(centerX + 94, 60, 16, 0, Math.PI * 2);
  context.arc(centerX + 115, 55, 20, 0, Math.PI * 2);
  context.arc(centerX + 137, 62, 15, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = palette.roofEdge;
  context.beginPath();
  context.moveTo(left - 18, 242);
  context.lineTo(centerX, 121);
  context.lineTo(left + 308, 242);
  context.lineTo(left + 293, 258);
  context.lineTo(centerX, 157);
  context.lineTo(left + 5, 258);
  context.closePath();
  context.fill();
  context.fillStyle = palette.roof;
  context.beginPath();
  context.moveTo(left - 3, 237);
  context.lineTo(centerX, 132);
  context.lineTo(left + 293, 237);
  context.lineTo(left + 283, 245);
  context.lineTo(centerX, 148);
  context.lineTo(left + 7, 245);
  context.closePath();
  context.fill();

  context.fillStyle = cleared ? (palette.clearedWall || palette.wall) : palette.wall;
  context.fillRect(left, 231, 290, 189);
  context.fillStyle = "rgb(255 255 255 / 24%)";
  for (let plank = 0; plank < 5; plank += 1) {
    context.fillRect(left + 12, 248 + plank * 31, 266, 3);
  }

  context.fillStyle = palette.trim;
  context.beginPath();
  context.arc(centerX, 203, 38, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = palette.glass;
  context.beginPath();
  context.arc(centerX, 203, 29, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = palette.roofEdge;
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(centerX, 176);
  context.lineTo(centerX, 230);
  context.moveTo(centerX - 27, 203);
  context.lineTo(centerX + 27, 203);
  context.stroke();

  const windows = [centerX - 91, centerX + 91];
  windows.forEach((windowX) => {
    context.fillStyle = palette.trim;
    context.fillRect(windowX - 37, 276, 74, 73);
    context.fillStyle = palette.glass;
    context.fillRect(windowX - 29, 284, 58, 57);
    context.fillStyle = palette.roofEdge;
    context.fillRect(windowX - 4, 284, 8, 57);
    context.fillRect(windowX - 29, 308, 58, 8);
    context.fillStyle = "rgb(255 255 255 / 40%)";
    context.fillRect(windowX - 22, 291, 15, 4);
  });

  for (const shrubX of [centerX - 112, centerX + 112]) {
    context.fillStyle = palette.shrub;
    context.beginPath();
    context.arc(shrubX - 25, 398, 26, 0, Math.PI * 2);
    context.arc(shrubX, 389, 32, 0, Math.PI * 2);
    context.arc(shrubX + 25, 399, 24, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = palette.flower;
    for (let blossom = -1; blossom <= 1; blossom += 1) {
      context.beginPath();
      context.arc(shrubX + blossom * 20, 386 + Math.abs(blossom) * 5, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.fillStyle = palette.trim;
  context.fillRect(centerX - 29, 326, 58, 94);
  context.fillStyle = palette.door;
  context.fillRect(centerX - 21, 334, 42, 86);
  context.fillStyle = palette.roofEdge;
  context.fillRect(centerX + 11, 374, 5, 5);
  context.fillStyle = palette.trim;
  context.fillRect(centerX - 42, 413, 84, 8);
  context.fillRect(centerX - 51, 421, 102, 7);

  if (!isHome) drawText(label, centerX, 178, 16, "#fff7e2", "center");
  if (cleared) {
    context.fillStyle = "#fff4bf";
    context.fillRect(centerX - 7, 265, 14, 14);
    drawText("DONE", centerX, 277, 9, "#48654a", "center");
  }
  context.restore();
  if (isHome) drawText(label, centerX, 274, 13, "#fff7e2", "center");
}

function drawVillage() {
  drawOutdoorBackdrop();
  const cameraX = Math.max(0, Math.min(villageWorldWidth - 960, player.x - 390));
  context.save();
  context.translate(-cameraX, 0);
  context.fillStyle = "#71bd55";
  context.fillRect(0, 365, villageWorldWidth, 175);
  context.fillStyle = "#d5c18e";
  context.fillRect(0, 431, villageWorldWidth, 48);
  context.fillStyle = "#c2ad79";
  context.fillRect(0, 431, villageWorldWidth, 7);
  context.fillStyle = "#e5d19c";
  context.fillRect(0, 473, villageWorldWidth, 6);
  for (let flowerX = 28; flowerX < villageWorldWidth; flowerX += 84) {
    const flowerY = flowerX % 2 === 0 ? 397 : 518;
    context.fillStyle = flowerX % 3 === 0 ? "#fff4d8" : "#f0a8c6";
    context.fillRect(flowerX, flowerY, 5, 5);
    context.fillRect(flowerX - 5, flowerY + 5, 5, 5);
    context.fillRect(flowerX + 5, flowerY + 5, 5, 5);
    context.fillStyle = "#e6c85c";
    context.fillRect(flowerX, flowerY + 5, 5, 5);
  }

  drawVillageHouse(120, "MRS. BLAIDD'S HOUSE", mrsHousePalette, false, true);
  villageHouseCenters.forEach((centerX, index) => {
    const definition = ingredients[index];
    drawVillageHouse(centerX, index < stageIndex ? `${definition.item} FOUND` : definition.title, neighborHousePalettes[index], index < stageIndex);
    if (index === stageIndex && stageIndex < ingredients.length) {
      context.fillStyle = "#fff4bf";
      context.beginPath();
      context.moveTo(centerX, 91);
      context.lineTo(centerX + 11, 104);
      context.lineTo(centerX, 117);
      context.lineTo(centerX - 11, 104);
      context.closePath();
      context.fill();
    }
  });
  drawFlopsy(player.x, player.y, player.facing, player.jumpHeight, walkClock, walkStrength, player.kickTimer, player.kickFacing);
  context.restore();
  drawDialogue("The neighborhood", stageIndex < ingredients.length ? `Next: ${ingredients[stageIndex].neighbor} at ${ingredients[stageIndex].title}.` : "All four ingredients are gathered. Return left to Mrs. Blaidd's house.");
}

function drawWindGust(x, floorY, direction, phase) {
  context.save();
  context.globalAlpha = 0.72;
  context.strokeStyle = "#d8f6ff";
  context.lineWidth = 5;
  context.lineCap = "round";
  for (let ribbon = 0; ribbon < 4; ribbon += 1) {
    const trail = x - direction * (ribbon * 22 + phase * 34);
    const y = floorY - 112 + ribbon * 22;
    context.beginPath();
    context.moveTo(trail - direction * 34, y + 8);
    context.quadraticCurveTo(trail, y - 10, trail + direction * 34, y + 2);
    context.quadraticCurveTo(trail + direction * 58, y + 14, trail + direction * 82, y - 2);
    context.stroke();
  }
  context.restore();
}

function drawBattle() {
  const roomPalettes = [
    { wall: "#e4d7b6", floor: "#876744", trim: "#b08a54", panel: "#c7a978", detail: "#785638" },
    { wall: "#e5ebdf", floor: "#6f7558", trim: "#c4bd95", panel: "#cbd6c1", detail: "#858b68" },
    { wall: "#d8eeee", floor: "#718477", trim: "#e5bad0", panel: "#bddcd9", detail: "#b27694" },
    { wall: "#e7e9d8", floor: "#79694d", trim: "#c0ad7b", panel: "#ced3b5", detail: "#917c58" }
  ];
  const room = finalFight
    ? { wall: "#59473b", floor: "#714537", trim: "#d18b50", panel: "#9e533d", detail: "#b96b46" }
    : roomPalettes[stageIndex];
  context.fillStyle = room.wall;
  context.fillRect(0, 0, 960, 540);
  context.fillStyle = room.floor;
  context.fillRect(0, 340, 960, 200);
  context.fillStyle = room.panel;
  context.fillRect(0, 115, 960, 225);
  context.strokeStyle = room.trim;
  context.lineWidth = 8;
  context.strokeRect(16, 120, 928, 215);
  context.fillStyle = room.trim;
  context.fillRect(0, 326, 960, 12);
  context.fillStyle = room.detail;
  for (let panel = 0; panel < 10; panel += 1) {
    const panelX = 28 + panel * 92;
    context.fillRect(panelX, 145, 68, 5);
    context.fillRect(panelX, 298, 68, 5);
    context.fillRect(panelX + 6, 156, 4, 128);
  }
  context.fillStyle = room.trim;
  for (let board = 0; board < 8; board += 1) {
    context.fillRect(0, 368 + board * 22, 960, 3);
  }

  if (!finalFight && stageIndex === 0) {
    context.strokeStyle = room.detail;
    context.lineWidth = 10;
    context.beginPath();
    context.arc(122, 240, 56, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 7;
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (spoke / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(122, 240);
      context.lineTo(122 + Math.cos(angle) * 50, 240 + Math.sin(angle) * 50);
      context.stroke();
    }
    context.fillStyle = "#f2e7ca";
    context.beginPath();
    context.ellipse(822, 303, 52, 29, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(882, 303, 52, 29, 0, 0, Math.PI * 2);
    context.fill();
  } else if (!finalFight && stageIndex === 1) {
    context.fillStyle = room.detail;
    context.fillRect(42, 226, 190, 8);
    context.fillRect(42, 314, 190, 8);
    for (let bottle = 0; bottle < 5; bottle += 1) {
      context.fillStyle = bottle % 2 === 0 ? "#f4e8bf" : "#c2d5bf";
      context.fillRect(58 + bottle * 34, 263, 22, 50);
      context.fillStyle = "#b48e58";
      context.fillRect(64 + bottle * 34, 251, 10, 12);
    }
    context.fillStyle = room.trim;
    context.fillRect(790, 267, 100, 10);
    context.fillRect(806, 277, 11, 61);
    context.fillRect(862, 277, 11, 61);
  } else if (!finalFight && stageIndex === 2) {
    context.fillStyle = room.detail;
    context.fillRect(43, 216, 225, 10);
    context.fillRect(692, 216, 225, 10);
    for (let jar = 0; jar < 5; jar += 1) {
      context.fillStyle = ["#f0a3c6", "#e9d777", "#8dd3df", "#d1a5e1", "#f2c47e"][jar];
      context.fillRect(58 + jar * 40, 168, 24, 44);
      context.fillRect(705 + jar * 40, 168, 24, 44);
      context.fillStyle = "#fff4dd";
      context.fillRect(62 + jar * 40, 164, 16, 6);
      context.fillRect(709 + jar * 40, 164, 16, 6);
    }
  } else if (!finalFight && stageIndex === 3) {
    context.strokeStyle = room.detail;
    context.lineWidth = 9;
    for (let perch = 0; perch < 3; perch += 1) {
      const perchY = 171 + perch * 61;
      context.beginPath();
      context.moveTo(36, perchY);
      context.lineTo(284, perchY + 13);
      context.moveTo(676, perchY + 13);
      context.lineTo(924, perchY);
      context.stroke();
    }
    context.fillStyle = "#f3edda";
    for (let egg = 0; egg < 4; egg += 1) {
      context.beginPath();
      context.ellipse(108 + egg * 25, 303, 9, 14, -0.15, 0, Math.PI * 2);
      context.ellipse(748 + egg * 25, 303, 9, 14, 0.15, 0, Math.PI * 2);
      context.fill();
    }
  }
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
    if (finalFight) drawMrsBlaidd(boss.x, boss.y, 0, 1.65, true, boss.gaitPhase, boss.gaitStrength);
    else if (stageIndex === 0) {
      let tongueProgress = 0;
      if (boss.tonguePhase === "strike") tongueProgress = 1 - boss.tongueTimer / 0.34;
      if (boss.tonguePhase === "retract") tongueProgress = boss.tongueTimer / 0.2;
      drawPod(boss.x, boss.y, 1.35, boss.gaitPhase, boss.gaitStrength, boss.tonguePhase, tongueProgress, boss.tongueDirection);
    }
    else if (stageIndex === 1) drawMehl(boss.x, boss.y, boss.facing, boss.gaitPhase, boss.gaitStrength);
    else if (stageIndex === 2) {
      const wingStrength = boss.wingState === "gust" ? 1 : boss.wingState === "windup" ? 0.35 : 0;
      drawCandy(boss.x, boss.y, boss.facing, boss.gaitPhase, boss.gaitStrength, boss.wingPhase, wingStrength);
    }
    else if (stageIndex === 3) {
      let attackProgress = 0;
      if (boss.roeState === "windup") attackProgress = 1 - boss.roeTimer / 0.58;
      else if (boss.roeState === "scratch" || boss.roeState === "tail") attackProgress = 1 - boss.roeTimer / 0.36;
      const attackPose = boss.roeState === "windup"
        ? `windup-${boss.roeAttackType}`
        : boss.roeState === "scratch" || boss.roeState === "tail" ? boss.roeState : "idle";
      drawRoe(boss.x, boss.y, boss.facing, boss.gaitPhase, boss.gaitStrength, attackPose, attackProgress);
    }
    else drawPerson(boss.x, boss.y, boss.color, false, -1, 0, boss.gaitPhase, boss.gaitStrength);
    context.fillStyle = "#26392d";
    context.fillRect(375, 28, 210, 14);
    context.fillStyle = "#a9473c";
    context.fillRect(378, 31, 204 * (boss.hp / boss.maxHp), 8);
    drawText(`${boss.name}  ${boss.hp}/${boss.maxHp}`, 480, 22, 16, "#fffdf6", "center");
  }
  if (boss && !finalFight && stageIndex === 2 && boss.wingState === "gust") {
    drawWindGust(boss.windX, boss.y, boss.windDirection, boss.wingPhase);
  }
  drawFlopsy(player.x, player.y, player.facing, player.jumpHeight, walkClock, walkStrength, player.kickTimer, player.kickFacing);
  if (scene === "bossDialogue") {
    const line = bossDialogue[dialogueIndex];
    drawDialogue(line.speaker, line.text, "Press E to continue");
  } else if (scene === "battle" && !finalFight && stageIndex === 0) {
    drawDialogue("Pod's tongue attack", "Jump or retreat to dodge; kick to reduce Pod's health.");
  } else if (scene === "battle" && !finalFight && stageIndex === 1) {
    drawDialogue("Mehl is chasing Flopsy", "Run to evade, get behind him, then kick to reduce his health.");
  } else if (scene === "battle" && !finalFight && stageIndex === 2) {
    drawDialogue("Candy's wing gust", "Move to dodge the wind; kick to reduce Candy's health.");
  } else if (scene === "battle" && !finalFight && stageIndex === 3) {
    drawDialogue("Roe's scratch and tail whip", "Jump to dodge, then kick Roe to reduce his health.");
  } else {
    drawDialogue("Face the neighbor", "Dodge to stay safe; press Space to kick and reduce boss health.");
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

function updatePodTongue(delta) {
  const distance = player.x - boss.x;
  boss.gaitStrength = Math.max(0, boss.gaitStrength - delta * 7);

  if (boss.tonguePhase === "idle") {
    if (Math.abs(distance) > 160) {
      boss.x += Math.sign(distance) * 34 * delta;
      boss.gaitPhase += delta * 9;
      boss.gaitStrength = Math.min(1, boss.gaitStrength + delta * 7);
    }
    if (Math.abs(distance) > 235) return;
    boss.tongueTimer -= delta;
    if (boss.tongueTimer <= 0) {
      boss.tonguePhase = "windup";
      boss.tongueTimer = 0.52;
      boss.tongueDirection = Math.sign(distance) || -1;
      boss.tongueHit = false;
      setMessage("Pod draws back its tongue! Wait for the lash, then jump or move back!");
    }
    return;
  }

  boss.tongueTimer -= delta;
  if (boss.tonguePhase === "windup" && boss.tongueTimer <= 0) {
    boss.tonguePhase = "strike";
    boss.tongueTimer = 0.34;
  } else if (boss.tonguePhase === "strike") {
    const tongueProgress = Math.min(1, 1 - boss.tongueTimer / 0.34);
    const tongueReach = 210 * tongueProgress;
    const playerInTonguePath = boss.tongueDirection * distance >= 0
      && boss.tongueDirection * distance <= tongueReach + 12;
    if (!boss.tongueHit && playerInTonguePath && player.jumpHeight < 26) {
      boss.tongueHit = true;
      takeDamage();
      if (scene !== "battle" || !boss) return;
    }
    if (boss.tongueTimer <= 0) {
      boss.tonguePhase = "retract";
      boss.tongueTimer = 0.2;
    }
  } else if (boss.tonguePhase === "retract" && boss.tongueTimer <= 0) {
    boss.tonguePhase = "idle";
    boss.tongueTimer = 1.25;
    setMessage("Pod's tongue snaps back! Move in and strike while it recovers.");
  }
}

function updateCandyWings(delta) {
  const distance = player.x - boss.x;
  boss.wingPhase += delta * 18;

  if (boss.wingState === "idle") {
    if (Math.abs(distance) > 170) {
      boss.facing = Math.sign(distance);
      boss.x += boss.facing * 68 * delta;
      boss.gaitPhase += delta * 8;
      boss.gaitStrength = Math.min(1, boss.gaitStrength + delta * 6);
      return;
    }
    boss.gaitStrength = Math.max(0, boss.gaitStrength - delta * 7);
    boss.wingTimer -= delta;
    if (boss.wingTimer <= 0) {
      boss.wingState = "windup";
      boss.wingTimer = 0.58;
      boss.windDirection = Math.sign(distance) || -1;
      boss.windHit = false;
      setMessage("Candy spreads her wings! Get moving before the gust!");
    }
    return;
  }

  boss.wingTimer -= delta;
  if (boss.wingState === "windup" && boss.wingTimer <= 0) {
    boss.wingState = "gust";
    boss.wingTimer = 3.1;
    boss.windX = boss.x + boss.windDirection * 72;
    setMessage("The gust is coming! Keep moving to outrun it, then close in!");
  } else if (boss.wingState === "gust") {
    const gustSpeed = 180;
    boss.windX += boss.windDirection * gustSpeed * delta;
    const gustIsNear = Math.abs(player.x - boss.windX) < 44;
    const isMoving = keys.has("a") || keys.has("d") || keys.has("arrowleft") || keys.has("arrowright");
    if (!boss.windHit && gustIsNear && !isMoving && player.jumpHeight < 26) {
      boss.windHit = true;
      takeDamage();
      if (scene !== "battle" || !boss) return;
    }
    const gustLeftArena = boss.windDirection < 0 ? boss.windX < 0 : boss.windX > 960;
    if (boss.wingTimer <= 0 || gustLeftArena) {
      boss.wingState = "recovery";
      boss.wingTimer = 1.65;
      setMessage("Candy's wings are tired! Get close and strike now!");
    }
  } else if (boss.wingState === "recovery" && boss.wingTimer <= 0) {
    boss.wingState = "idle";
    boss.wingTimer = 1.05;
  }
}

function updateRoeCombat(delta) {
  const distance = player.x - boss.x;
  boss.gaitStrength = Math.max(0, boss.gaitStrength - delta * 7);

  if (boss.roeState === "idle") {
    if (Math.abs(distance) > 172) {
      boss.facing = Math.sign(distance);
      boss.x += boss.facing * 46 * delta;
      boss.gaitPhase += delta * 9;
      boss.gaitStrength = Math.min(1, boss.gaitStrength + delta * 7);
      return;
    }
    boss.roeTimer -= delta;
    if (boss.roeTimer <= 0) {
      boss.roeState = "windup";
      boss.roeTimer = 0.58;
      boss.roeDirection = Math.sign(distance) || boss.facing;
      boss.facing = boss.roeDirection;
      const attackName = boss.roeAttackType === "scratch" ? "scratch" : "tail whip";
      setMessage(`Roe winds up a ${attackName}! Jump over it!`);
    }
    return;
  }

  boss.roeTimer -= delta;
  if (boss.roeState === "windup" && boss.roeTimer <= 0) {
    boss.roeState = boss.roeAttackType;
    boss.roeTimer = 0.36;
    boss.roeHit = false;
    setMessage(boss.roeAttackType === "scratch" ? "Roe swipes low! Jump!" : "Roe lashes his tail low! Jump!");
  } else if (boss.roeState === "scratch" || boss.roeState === "tail") {
    const progress = Math.min(1, 1 - boss.roeTimer / 0.36);
    const reach = boss.roeState === "scratch" ? 165 * progress : 155 * progress;
    const targetDistance = boss.roeDirection * distance;
    const playerInAttackLane = targetDistance >= 0 && targetDistance <= reach + 16;
    if (!boss.roeHit && playerInAttackLane && player.jumpHeight < 45) {
      boss.roeHit = true;
      takeDamage();
      if (scene !== "battle" || !boss) return;
    }
    if (boss.roeTimer <= 0) {
      boss.roeState = "recovery";
      boss.roeTimer = 1.05;
      setMessage("Roe's attack missed! Jump in and kick while he's off balance!");
    }
  } else if (boss.roeState === "recovery" && boss.roeTimer <= 0) {
    boss.roeState = "idle";
    boss.roeTimer = 0.45;
    boss.roeAttackType = boss.roeAttackType === "scratch" ? "tail" : "scratch";
  }
}

function update(delta) {
  const isMehlFight = scene === "battle" && !finalFight && stageIndex === 1;
  const isCandyFight = scene === "battle" && !finalFight && stageIndex === 2;
  const playerSpeed = isMehlFight ? 112 : isCandyFight ? 205 : 190;
  const speed = playerSpeed * delta;
  player.kickTimer = Math.max(0, (player.kickTimer || 0) - delta);
  let dx = 0;
  if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
  if (keys.has("d") || keys.has("arrowright")) dx += 1;
  if (scene !== "ending" && scene !== "bossDialogue") {
    const maxPlayerX = scene === "village" ? villageWorldWidth - 28 : 932;
    player.x = Math.max(28, Math.min(maxPlayerX, player.x + dx * speed));
    if (dx !== 0) {
      player.facing = Math.sign(dx);
      walkClock += delta * 11;
      walkStrength = Math.min(1, walkStrength + delta * 7);
    } else {
      walkStrength = Math.max(0, walkStrength - delta * 7);
    }
    player.jumpHeight += player.jumpVelocity * delta;
    player.jumpVelocity -= 680 * delta;
    if (player.jumpHeight < 0) {
      player.jumpHeight = 0;
      player.jumpVelocity = 0;
    }
  }
  if (keys.has("space")) attack();
  if (scene === "battle" && boss) {
    if (!finalFight && stageIndex === 0) {
      updatePodTongue(delta);
    } else if (!finalFight && stageIndex === 1) {
      const distance = player.x - boss.x;
      if (Math.abs(distance) > 80) {
        boss.facing = Math.sign(distance);
        boss.x += boss.facing * 96 * delta;
        boss.gaitPhase += delta * 9;
        boss.gaitStrength = Math.min(1, boss.gaitStrength + delta * 7);
      } else {
        boss.gaitStrength = Math.max(0, boss.gaitStrength - delta * 7);
        if (Math.abs(distance) < 62 && player.jumpHeight < 26) takeDamage();
      }
    } else if (!finalFight && stageIndex === 2) {
      updateCandyWings(delta);
    } else if (!finalFight && stageIndex === 3) {
      updateRoeCombat(delta);
    } else {
      const distance = player.x - boss.x;
      if (Math.abs(distance) > 42) {
        boss.facing = Math.sign(distance);
        boss.x += boss.facing * 34 * delta;
        boss.gaitPhase += delta * 9;
        boss.gaitStrength = Math.min(1, boss.gaitStrength + delta * 7);
      } else if (player.jumpHeight < 26) {
        boss.gaitStrength = Math.max(0, boss.gaitStrength - delta * 7);
        takeDamage();
      } else {
        boss.gaitStrength = Math.max(0, boss.gaitStrength - delta * 7);
      }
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
    if (key === "arrowup" && player.jumpHeight === 0) player.jumpVelocity = 340;
    button.setPointerCapture(event.pointerId);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
    button.addEventListener(eventName, () => keys.delete(key));
  });
});
document.querySelector("[data-action='interact']").addEventListener("click", interact);

resetGame();
requestAnimationFrame(frame);
