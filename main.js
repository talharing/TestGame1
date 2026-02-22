const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const WORLD_HEIGHT = 10000;

const config = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: "#000000",
  parent: "game-container",
  pixelArt: true, // Prevents jitter during movement
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 0 },
      debug: false,
    },
  },
  scene: {
    preload,
    create,
    update,
  },
};

let player;
let cursors;
let playerLoadFailed = false;
let score = 0;
let scoreText;
let lives = 3;
let livesText;
let collectibles;
let hazards;
let bgBlocks;
let isGameOver = false;
let isInvulnerable = false;
let gameOverUI;
let winUI;
let bgMusic;
let collectSound;
let damageSound;

function preload() {
  this.load.on("loaderror", (file) => {
    if (file && file.key === "player") {
      playerLoadFailed = true;
      // eslint-disable-next-line no-console
      console.error(
        `Failed to load player texture from "${file.url}". Make sure the file exists at TestGame1/assets/player.png and run via a local server (http://localhost:8080).`
      );
    }
  });

  this.load.image("player", "assets/player.png");

  // Audio files
  this.load.audio("bgMusic", "assets/bgMusic.mp3");
  this.load.audio("collect", "assets/collect.mp3");
  this.load.audio("damage", "assets/damage.mp3");
}

function create() {
  // Reset game state variables
  score = 0;
  lives = 3;
  isGameOver = false;
  isInvulnerable = false;

  const startX = GAME_WIDTH / 2;
  const startY = 9500; // Start near the bottom of the 10,000px world

  // World and camera bounds for a tall world
  this.physics.world.setBounds(0, 0, GAME_WIDTH, WORLD_HEIGHT);
  this.cameras.main.setBounds(0, 0, GAME_WIDTH, WORLD_HEIGHT);

  // Reset camera position to player's starting position
  this.cameras.main.setScroll(startX - GAME_WIDTH / 2, startY - GAME_HEIGHT / 2);

  // Gradient background zones that stay fixed in the world
  bgBlocks = this.add.group();
  const zoneColors = [0x1a1a2e, 0x16213e, 0x0f3460, 0x533483, 0x1a237e, 0x0d47a1];
  const zoneHeight = WORLD_HEIGHT / zoneColors.length;

  for (let i = 0; i < zoneColors.length; i++) {
    const color = zoneColors[i];
    const block = this.add.rectangle(
      GAME_WIDTH / 2,
      i * zoneHeight + zoneHeight / 2,
      GAME_WIDTH,
      zoneHeight,
      color
    );
    block.setDepth(-1000); // Behind everything
    bgBlocks.add(block);
  }

  // Player
  if (playerLoadFailed || !this.textures.exists("player")) {
    const size = 50;
    player = this.add.rectangle(startX, startY, size, size, 0xffffff);
    this.physics.add.existing(player);
    player.body.setCollideWorldBounds(true);
    player.setDepth(100); // In front of background

    this.add
      .text(10, 10, 'Missing "assets/player.png" (see console).', {
        fontFamily:
          'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: "16px",
        color: "#ffffff",
        backgroundColor: "rgba(0,0,0,0.35)",
        padding: { x: 8, y: 6 },
      })
      .setDepth(999);
  } else {
    player = this.physics.add.sprite(startX, startY, "player");

    const TARGET_SIZE = 80;
    const maxDimension = Math.max(player.width, player.height) || 1;
    const scale = TARGET_SIZE / maxDimension;
    player.setScale(scale);
    player.setFlipX(true); // Flip the player image before game starts
    player.setDepth(100); // In front of background

    player.body.setCollideWorldBounds(true);
  }

  // Camera setup - manual deadzone system will be handled in update()
  this.cameras.main.setRoundPixels(true); // Prevents jitter

  // Audio setup (with error handling for missing files)
  try {
    if (this.sound.get("bgMusic")) {
      // Stop any existing background music
      this.sound.stopByKey("bgMusic");
    }
    if (this.cache.audio.exists("bgMusic")) {
      bgMusic = this.sound.add("bgMusic", { loop: true, volume: 0.5 });
      bgMusic.play();
    }
    if (this.cache.audio.exists("collect")) {
      collectSound = this.sound.add("collect", { volume: 0.7 });
    }
    if (this.cache.audio.exists("damage")) {
      damageSound = this.sound.add("damage", { volume: 0.7 });
    }
  } catch (error) {
    // Audio files may not exist, continue without them
    // eslint-disable-next-line no-console
    console.warn("Some audio files may be missing. Game will continue without sound.");
  }

  // Input
  cursors = this.input.keyboard.createCursorKeys();

  // Score & lives UI (fixed to camera)
  scoreText = this.add.text(16, 16, `Score: ${score}`, {
    fontSize: "20px",
    color: "#ffffff",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI"',
    stroke: "#000000",
    strokeThickness: 3,
  });
  scoreText.setScrollFactor(0);
  scoreText.setDepth(999);

  livesText = this.add.text(16, 42, `Lives: ${lives}`, {
    fontSize: "20px",
    color: "#ffffff",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI"',
    stroke: "#000000",
    strokeThickness: 3,
  });
  livesText.setScrollFactor(0);
  livesText.setDepth(999);

  // Game Over UI (hidden by default)
  gameOverUI = this.add.container(0, 0);
  gameOverUI.setDepth(2000);
  gameOverUI.setScrollFactor(0);

  const goOverlay = this.add.rectangle(
    GAME_WIDTH / 2,
    GAME_HEIGHT / 2,
    GAME_WIDTH,
    GAME_HEIGHT,
    0x000000,
    0.8
  );
  goOverlay.setScrollFactor(0); // Fixed to camera
  const goText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, "GAME OVER", {
    fontSize: "40px",
    color: "#ffffff",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI"',
  });
  goText.setOrigin(0.5);
  goText.setScrollFactor(0); // Fixed to camera

  const retryText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20, "RETRY", {
    fontSize: "28px",
    color: "#ffcc00",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI"',
    backgroundColor: "#333333",
    padding: { x: 16, y: 8 },
  });
  retryText.setOrigin(0.5);
  retryText.setScrollFactor(0); // Fixed to camera
  retryText.setInteractive({ useHandCursor: true });
  retryText.on("pointerdown", () => {
    this.scene.restart();
  });

  gameOverUI.add([goOverlay, goText, retryText]);
  gameOverUI.setVisible(false);

  // Win UI (hidden by default)
  winUI = this.add.container(0, 0);
  winUI.setDepth(2000);
  winUI.setScrollFactor(0);

  const winOverlay = this.add.rectangle(
    GAME_WIDTH / 2,
    GAME_HEIGHT / 2,
    GAME_WIDTH,
    GAME_HEIGHT,
    0xffd700,
    0.7
  );
  winOverlay.setScrollFactor(0); // Fixed to camera
  const winText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, "YOU WIN!", {
    fontSize: "40px",
    color: "#000000",
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI"',
  });
  winText.setOrigin(0.5);
  winText.setScrollFactor(0); // Fixed to camera

  const winRetryText = this.add.text(
    GAME_WIDTH / 2,
    GAME_HEIGHT / 2 + 20,
    "PLAY AGAIN",
    {
      fontSize: "28px",
      color: "#000000",
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI"',
      backgroundColor: "#ffffff",
      padding: { x: 16, y: 8 },
    }
  );
  winRetryText.setOrigin(0.5);
  winRetryText.setScrollFactor(0); // Fixed to camera
  winRetryText.setInteractive({ useHandCursor: true });
  winRetryText.on("pointerdown", () => {
    this.scene.restart();
  });

  winUI.add([winOverlay, winText, winRetryText]);
  winUI.setVisible(false);

  // Generate primitive textures for dots (20px circles)
  const g = this.add.graphics();
  g.fillStyle(0xffff00, 1);
  g.fillCircle(10, 10, 10);
  g.generateTexture("dotYellow", 20, 20);
  g.clear();

  g.fillStyle(0xff0000, 1);
  g.fillCircle(10, 10, 10);
  g.generateTexture("dotRed", 20, 20);
  g.destroy();

  // Static groups for yellow (points) and red (enemies) dots
  collectibles = this.physics.add.staticGroup();
  hazards = this.physics.add.staticGroup();

  // Scatter yellow points throughout the tall world
  const numCollectibles = 80;
  for (let i = 0; i < numCollectibles; i++) {
    const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
    const y = Phaser.Math.Between(100, WORLD_HEIGHT - 200);
    const dot = collectibles.create(x, y, "dotYellow");
    dot.setDepth(50);
  }

  // Scatter red enemies throughout the tall world
  const numHazards = 50;
  for (let i = 0; i < numHazards; i++) {
    const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
    const y = Phaser.Math.Between(100, WORLD_HEIGHT - 200);
    const dot = hazards.create(x, y, "dotRed");
    dot.setDepth(50);
  }

  // Overlaps
  this.physics.add.overlap(player, collectibles, handleCollect, null, this);
  this.physics.add.overlap(player, hazards, handleHit, null, this);
}

function update() {
  if (isGameOver) {
    return;
  }

  const speed = 250;

  // Reset velocity each frame
  player.body.setVelocity(0);

  // Horizontal movement
  if (cursors.left.isDown) {
    player.body.setVelocityX(-speed);
  } else if (cursors.right.isDown) {
    player.body.setVelocityX(speed);
  }

  // Vertical movement - allow up and down movement
  if (cursors.up.isDown) {
    player.body.setVelocityY(-speed);
  } else if (cursors.down.isDown) {
    player.body.setVelocityY(speed);
  }

  // Normalize diagonal movement so it isn't faster
  if (player.body.velocity.lengthSq() > 0) {
    player.body.velocity.normalize().scale(speed);
  }

  // Sprite flipping based on velocity direction
  if (typeof player.setFlipX === "function") {
    if (player.body.velocity.x < 0) {
      player.setFlipX(true); // Moving left, face left
    } else if (player.body.velocity.x > 0) {
      player.setFlipX(false); // Moving right, face right
    }
  }

  // Cinemachine-style camera with deadzone
  const cam = this.cameras.main;
  const deadzoneWidth = 200; // Width of deadzone box
  const deadzoneHeight = 150; // Height of deadzone box
  const lerpSpeed = 0.05; // Smooth follow speed

  // Calculate deadzone bounds (centered on camera)
  const deadzoneLeft = cam.scrollX + GAME_WIDTH / 2 - deadzoneWidth / 2;
  const deadzoneRight = cam.scrollX + GAME_WIDTH / 2 + deadzoneWidth / 2;
  const deadzoneTop = cam.scrollY + GAME_HEIGHT / 2 - deadzoneHeight / 2;
  const deadzoneBottom = cam.scrollY + GAME_HEIGHT / 2 + deadzoneHeight / 2;

  // Check if player is outside deadzone
  let targetX = cam.scrollX;
  let targetY = cam.scrollY;

  if (player.x < deadzoneLeft) {
    // Player left of deadzone - move camera left
    targetX = player.x - GAME_WIDTH / 2 + deadzoneWidth / 2;
  } else if (player.x > deadzoneRight) {
    // Player right of deadzone - move camera right
    targetX = player.x - GAME_WIDTH / 2 - deadzoneWidth / 2;
  }

  if (player.y < deadzoneTop) {
    // Player above deadzone - move camera up
    targetY = player.y - GAME_HEIGHT / 2 + deadzoneHeight / 2;
  } else if (player.y > deadzoneBottom) {
    // Player below deadzone - move camera down
    targetY = player.y - GAME_HEIGHT / 2 - deadzoneHeight / 2;
  }

  // Smoothly lerp camera to target position
  cam.scrollX = Phaser.Math.Linear(cam.scrollX, targetX, lerpSpeed);
  cam.scrollY = Phaser.Math.Linear(cam.scrollY, targetY, lerpSpeed);
}

// These helpers are kept in case you want to spawn more dots later,
// but the initial scatter is done in create().
function spawnCollectible() {
  const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
  const y = Phaser.Math.Between(100, WORLD_HEIGHT - 200);
  const dot = collectibles.create(x, y, "dotYellow");
  dot.setDepth(50);
}

function spawnHazard() {
  const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
  const y = Phaser.Math.Between(100, WORLD_HEIGHT - 200);
  const dot = hazards.create(x, y, "dotRed");
  dot.setDepth(50);
}

function handleCollect(playerObj, dot) {
  dot.destroy();
  score += 10;
  if (scoreText) {
    scoreText.setText(`Score: ${score}`);
  }

  // Play collect sound
  try {
    if (collectSound) {
      collectSound.play();
    }
  } catch (error) {
    // Sound may not be loaded, ignore
  }

  // Win condition (changed to 100 points)
  if (!isGameOver && score >= 100 && winUI) {
    isGameOver = true;
    this.physics.pause();
    // Stop player movement
    player.body.setVelocity(0);
    player.body.setImmovable(true);
    winUI.setVisible(true);
  }
}

function handleHit(playerObj, dot) {
  if (isInvulnerable || isGameOver) {
    return;
  }

  dot.destroy();

  // Play damage sound
  try {
    if (damageSound) {
      damageSound.play();
    }
  } catch (error) {
    // Sound may not be loaded, ignore
  }

  isInvulnerable = true;
  lives -= 1;

  if (livesText) {
    livesText.setText(`Lives: ${lives}`);
  }

  // Flash red multiple times during invincibility period
  let flashCount = 0;
  const flashInterval = this.time.addEvent({
    delay: 100,
    repeat: 9, // Flash 10 times (5 red, 5 normal)
    callback: () => {
      if (typeof player.setTint === "function") {
        if (flashCount % 2 === 0) {
          player.setTint(0xff0000); // Red flash
        } else {
          player.clearTint(); // Normal
        }
        flashCount++;
      }
    },
  });

  // End invincibility after 1 second
  this.time.addEvent({
    delay: 1000,
    callback: () => {
      isInvulnerable = false;
      if (typeof player.clearTint === "function") {
        player.clearTint();
      }
      flashInterval.remove();
    },
  });

  if (lives <= 0) {
    isGameOver = true;
    this.physics.pause();
    // Stop player movement
    player.body.setVelocity(0);
    player.body.setImmovable(true);
    if (gameOverUI) {
      gameOverUI.setVisible(true);
    }
  }
}

// Start the game
// eslint-disable-next-line no-unused-vars
const game = new Phaser.Game(config);

