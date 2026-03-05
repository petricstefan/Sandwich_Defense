// =====================================================================
// SANDWICH DEFENSE: A Simple Browser-Based Game
// =====================================================================
// This is a Plants vs. Zombies-style game where the player throws
// sandwiches at zombies to convert them into normal people.
// =====================================================================

// =====================================================================
// CONFIGURATION & CONSTANTS
// These values are easy to tweak to change difficulty!
// =====================================================================

const CONFIG = {
    // Canvas settings
    canvasWidth: 1000,
    canvasHeight: 600,

    // Player settings
    playerX: 50,
    playerY: 300,
    playerSize: 30,
    playerSpeed: 5,
    minAimAngle: -Math.PI / 2, // Can aim down (negative angle)
    maxAimAngle: Math.PI / 2, // Can aim up (positive angle)

    // Sandwich settings
    sandwichSpeed: 8,
    sandwichSize: 8,
    sandwichCooldown: 300, // milliseconds between throws

    // Zombie settings
    zombieSize: 25,
    zombieBaseSpeed: 1.5,
    zombieMaxSpeed: 3,
    zombieSpawnInterval: 2000, // milliseconds - zombies spawn every 2 seconds

    // Game settings
    startingLives: 3,
    pointsPerZombieConverted: 10,
    winScore: 100,

    // Difficulty scaling
    difficultyIncreaseInterval: 15000, // Increase difficulty every 15 seconds
    spawnRateIncreasePerWave: 1.1, // Multiply spawn interval by this
    speedIncreasePerWave: 1.05, // Multiply zombie speed by this
};

// =====================================================================
// GAME STATE
// Keeps track of everything in the game
// =====================================================================

const gameState = {
    isRunning: false,
    isPaused: false,
    score: 0,
    lives: CONFIG.startingLives,
    wave: 1,
    zombiesConverted: 0, // Counter for zombies converted
    sandwichesThrown: 0, // Counter for sandwiches thrown
    startTime: 0,
    lastSpawnTime: 0,
    lastSandwichThrowTime: 0,

    player: null,
    zombies: [],
    sandwiches: [],
    particles: [],

    canvas: null,
    ctx: null,

    // For difficulty scaling
    currentSpawnInterval: CONFIG.zombieSpawnInterval,
    currentZombieSpeed: CONFIG.zombieBaseSpeed,
};

// =====================================================================
// UTILITY FUNCTIONS
// =====================================================================

/**
 * Simple distance calculation between two points
 */
function distance(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Check collision between two circles (used for sandwich + zombie)
 */
function circleCollision(x1, y1, r1, x2, y2, r2) {
    const dist = distance(x1, y1, x2, y2);
    return dist < r1 + r2;
}

/**
 * Check if a point is within bounds
 */
function isOutOfBounds(x, y) {
    return x < -50 || x > gameState.canvas.width + 50 ||
           y < -50 || y > gameState.canvas.height + 50;
}

// =====================================================================
// PLAYER OBJECT
// Represents the player: a kid standing behind the defensive line
// =====================================================================

class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = CONFIG.playerSize;
        this.aimAngle = 0; // Straight right initially (toward zombies)
        this.lastThrowTime = 0;
    }

    /**
     * Handle keyboard input for aiming
     */
    handleInput(keys) {
        // Arrow keys adjust aim angle
        if (keys['ArrowUp']) {
            this.aimAngle = Math.min(CONFIG.maxAimAngle, this.aimAngle + CONFIG.playerSpeed * 0.02);
        }
        if (keys['ArrowDown']) {
            this.aimAngle = Math.max(CONFIG.minAimAngle, this.aimAngle - CONFIG.playerSpeed * 0.02);
        }

        // Spacebar to throw sandwich
        if (keys[' ']) {
            this.throwSandwich();
        }
    }

    /**
     * Create a new sandwich projectile
     */
    throwSandwich() {
        const now = Date.now();
        if (now - this.lastThrowTime < CONFIG.sandwichCooldown) {
            return; // Too soon to throw again
        }

        this.lastThrowTime = now;

        // Arm origin point (where sandwich launches from)
        const armOriginX = this.x + this.size / 4;
        const armOriginY = this.y - 5;

        // Calculate sandwich spawn position (in front of player arm)
        const spawnDistance = this.size + CONFIG.sandwichSize;
        const spawnX = armOriginX + Math.cos(this.aimAngle) * spawnDistance;
        const spawnY = armOriginY + Math.sin(this.aimAngle) * spawnDistance;

        // Calculate sandwich velocity based on aim angle (matches visual direction)
        const velocity = {
            x: Math.cos(this.aimAngle) * CONFIG.sandwichSpeed,
            y: Math.sin(this.aimAngle) * CONFIG.sandwichSpeed,
        };

        gameState.sandwiches.push(new Sandwich(spawnX, spawnY, velocity));
        gameState.sandwichesThrown += 1; // Track sandwich count
    }

    /**
     * Draw the player on canvas
     */
    draw(ctx) {
        // Draw defensive line
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 5]);
        ctx.beginPath();
        ctx.moveTo(0, this.y - 50);
        ctx.lineTo(0, this.y + 50);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw backpack (behind the body)
        ctx.fillStyle = '#E74C3C';
        ctx.fillRect(this.x - this.size / 2.5, this.y + 5, this.size * 0.66, this.size * 0.8);
        
        // Backpack straps
        ctx.strokeStyle = '#C0392B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.x - this.size / 4, this.y + 8);
        ctx.lineTo(this.x - this.size / 4, this.y + this.size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(this.x + this.size / 4, this.y + 8);
        ctx.lineTo(this.x + this.size / 4, this.y + this.size);
        ctx.stroke();

        // Draw body (shirt)
        ctx.fillStyle = '#4ECDC4';
        ctx.fillRect(this.x - this.size / 3, this.y, this.size * 0.66, this.size);

        // Draw head (circle)
        ctx.fillStyle = '#FDBCB4'; // Skin tone
        ctx.beginPath();
        ctx.arc(this.x, this.y - 15, this.size / 2, 0, Math.PI * 2);
        ctx.fill();

        // Draw simple hair
        ctx.fillStyle = '#8B4513'; // Brown hair
        ctx.beginPath();
        ctx.arc(this.x, this.y - 18, this.size / 2, 0, Math.PI, true);
        ctx.fill();

        // Draw eyes
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(this.x - this.size / 6, this.y - 17, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.x + this.size / 6, this.y - 17, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Draw smile
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y - 13, this.size / 4, 0, Math.PI);
        ctx.stroke();

        // Draw sandwich launcher arm (pointing in aim direction)
        ctx.strokeStyle = '#FDBCB4';
        ctx.lineWidth = 4;
        ctx.beginPath();
        const armLength = this.size * 1.2;
        ctx.moveTo(this.x + this.size / 4, this.y - 5);
        ctx.lineTo(
            this.x + this.size / 4 + Math.cos(this.aimAngle) * armLength,
            this.y - 5 + Math.sin(this.aimAngle) * armLength
        );
        ctx.stroke();

        // Draw aim indicator (yellow line showing direction of throw)
        ctx.strokeStyle = '#FFD93D';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        const aimLength = this.size * 2.5;
        ctx.moveTo(this.x + this.size / 4, this.y - 5);
        ctx.lineTo(
            this.x + this.size / 4 + Math.cos(this.aimAngle) * aimLength,
            this.y - 5 + Math.sin(this.aimAngle) * aimLength
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw aim angle indicator text
        ctx.fillStyle = '#333';
        ctx.font = 'bold 14px Arial';
        const angleInDegrees = Math.round((this.aimAngle * 180) / Math.PI);
        ctx.fillText(`Angle: ${angleInDegrees}°`, 10, 30);
    }
}

// =====================================================================
// SANDWICH OBJECT
// Represents a projectile thrown by the player
// =====================================================================

class Sandwich {
    constructor(x, y, velocity) {
        this.x = x;
        this.y = y;
        this.velocity = velocity;
        this.size = CONFIG.sandwichSize;
        this.active = true;
    }

    /**
     * Update sandwich position
     */
    update() {
        if (!this.active) return;

        this.x += this.velocity.x;
        this.y += this.velocity.y;

        // Remove sandwich if it goes out of bounds
        if (isOutOfBounds(this.x, this.y)) {
            this.active = false;
        }
    }

    /**
     * Draw sandwich as a simple rectangle with a pattern
     */
    draw(ctx) {
        if (!this.active) return;

        // Sandwich body (golden-brown color)
        ctx.fillStyle = '#D4A574';
        ctx.fillRect(this.x - this.size, this.y - this.size / 2, this.size * 2, this.size);

        // Lettuce stripes
        ctx.fillStyle = '#95E1D3';
        ctx.fillRect(this.x - this.size / 2, this.y - this.size / 3, this.size, 4);
        ctx.fillRect(this.x - this.size / 2, this.y + this.size / 3, this.size, 4);

        // Cheese square
        ctx.fillStyle = '#FFD93D';
        ctx.fillRect(this.x - this.size / 3, this.y - this.size / 4, this.size * 0.66, this.size / 2);
    }
}

// =====================================================================
// ZOMBIE OBJECT
// Represents an undead creature approaching the player
// =====================================================================

class Zombie {
    constructor(x, y, speed) {
        this.x = x;
        this.y = y;
        this.size = CONFIG.zombieSize;
        this.speed = speed;
        this.state = 'zombie'; // 'zombie' or 'converted'
        this.stateChangeTime = 0;
    }

    /**
     * Update zombie position
     */
    update() {
        if (this.state === 'zombie') {
            // Move toward the player (leftward)
            this.x -= this.speed;
        } else if (this.state === 'converted') {
            // Run away to the right
            this.x += this.speed * 3; // Run faster than they were walking
        }

        // Check if zombie has reached the player's line or escaped
        if (this.x < 0) {
            return 'reached-player'; // Player loses a life
        }
        if (this.x > gameState.canvas.width + 50) {
            return 'escaped'; // Converted zombie safely escaped
        }

        return null;
    }

    /**
     * Convert this zombie to a normal person
     */
    convertToNormal() {
        this.state = 'converted';
        this.stateChangeTime = Date.now();
        gameState.score += CONFIG.pointsPerZombieConverted;
        gameState.zombiesConverted += 1;

        // Speed up all zombies every 10 conversions
        if (gameState.zombiesConverted % 10 === 0) {
            gameState.currentZombieSpeed = Math.min(
                gameState.currentZombieSpeed * 1.3,
                CONFIG.zombieMaxSpeed
            );
        }
    }

    /**
     * Draw the zombie or the converted person
     */
    draw(ctx) {
        if (this.state === 'zombie') {
            // Zombie appearance: greenish-gray color, menacing face
            ctx.fillStyle = '#5A7C59'; // Dark greenish-gray
            ctx.beginPath();
            ctx.arc(this.x, this.y - 10, this.size / 2, 0, Math.PI * 2);
            ctx.fill();

            // Zombie body (rectangle)
            ctx.fillStyle = '#6B8E6F';
            ctx.fillRect(this.x - this.size / 2.5, this.y, this.size * 0.8, this.size);
            
            // Add zombie decay marks on body
            ctx.fillStyle = '#4A5C49';
            ctx.fillRect(this.x - this.size / 3, this.y + this.size / 3, this.size / 3, this.size / 4);
            ctx.fillRect(this.x + this.size / 6, this.y + this.size / 2, this.size / 4, this.size / 3);

            // Eyes (menacing red circles)
            ctx.fillStyle = '#FF1111';
            ctx.beginPath();
            ctx.arc(this.x - this.size / 6, this.y - 12, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(this.x + this.size / 6, this.y - 12, 3.5, 0, Math.PI * 2);
            ctx.fill();
            
            // Pupils (black to make them more menacing)
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(this.x - this.size / 6, this.y - 12, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(this.x + this.size / 6, this.y - 12, 1.5, 0, Math.PI * 2);
            ctx.fill();

            // Mouth with sharp teeth
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y - 3, this.size / 3.5, 0.3, Math.PI - 0.3);
            ctx.stroke();
            
            // Draw sharp teeth
            ctx.fillStyle = '#FFF';
            const teethCount = 5;
            const mouthStart = this.x - this.size / 3;
            const mouthWidth = this.size * 0.66;
            const teethSpacing = mouthWidth / teethCount;
            
            for (let i = 0; i < teethCount; i++) {
                const toothX = mouthStart + (i + 0.5) * teethSpacing;
                // Draw sharp triangular teeth
                ctx.beginPath();
                ctx.moveTo(toothX - teethSpacing / 3, this.y - 3);
                ctx.lineTo(toothX, this.y + 3);
                ctx.lineTo(toothX + teethSpacing / 3, this.y - 3);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        } else {
            // Converted person: happier appearance
            ctx.fillStyle = '#87CEEB'; // Sky blue shirt
            ctx.beginPath();
            ctx.arc(this.x, this.y - 10, this.size / 2, 0, Math.PI * 2);
            ctx.fill();

            // Body
            ctx.fillStyle = '#87CEEB';
            ctx.fillRect(this.x - this.size / 2.5, this.y, this.size * 0.8, this.size);

            // Eyes (happy)
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(this.x - this.size / 6, this.y - 12, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(this.x + this.size / 6, this.y - 12, 3, 0, Math.PI * 2);
            ctx.fill();

            // Happy smile
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y - 5, this.size / 3, -Math.PI + 0.2, -0.2);
            ctx.stroke();
        }
    }
}

// =====================================================================
// PARTICLE OBJECT
// Simple visual effect for when sandwiches hit zombies
// =====================================================================

class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = (Math.random() - 0.5) * 4 - 2;
        this.life = 1; // 0 to 1
        this.maxLife = 0.5; // seconds
        this.createdAt = Date.now();
    }

    /**
     * Update particle
     */
    update(deltaTime) {
        const elapsed = (Date.now() - this.createdAt) / 1000;
        this.life = 1 - (elapsed / this.maxLife);

        if (this.life <= 0) {
            return false; // Remove this particle
        }

        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.1; // Gravity

        return true;
    }

    /**
     * Draw the particle
     */
    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = '#FFD93D';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 5 * this.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// =====================================================================
// GAME OBJECT
// Main game controller and loop
// =====================================================================

class Game {
    /**
     * Initialize the game
     */
    static init() {
        gameState.canvas = document.getElementById('gameCanvas');
        gameState.ctx = gameState.canvas.getContext('2d');

        // Create player
        gameState.player = new Player(CONFIG.playerX, CONFIG.playerY);

        // Set up event listeners
        this.setupEventListeners();

        // Reset game state
        this.resetGame();
    }

    /**
     * Set up keyboard and button input
     */
    static setupEventListeners() {
        const keys = {};

        window.addEventListener('keydown', (e) => {
            keys[e.key] = true;
        });

        window.addEventListener('keyup', (e) => {
            keys[e.key] = false;
        });

        // Share keys object with game loop
        gameState.keys = keys;

        // Button listeners
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startGame();
        });

        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.togglePause();
        });

        document.getElementById('restartBtn').addEventListener('click', () => {
            this.hideGameOverScreen();
            this.resetGame();
            this.startGame();
        });
    }

    /**
     * Reset game to initial state
     */
    static resetGame() {
        gameState.score = 0;
        gameState.lives = CONFIG.startingLives;
        gameState.wave = 1;
        gameState.zombiesConverted = 0;
        gameState.sandwichesThrown = 0;
        gameState.zombies = [];
        gameState.sandwiches = [];
        gameState.particles = [];
        gameState.lastSpawnTime = Date.now();
        gameState.currentSpawnInterval = CONFIG.zombieSpawnInterval;
        gameState.currentZombieSpeed = CONFIG.zombieBaseSpeed;
        gameState.isRunning = false;
        gameState.isPaused = false;

        this.updateUI();
        document.getElementById('pauseBtn').disabled = true;
    }

    /**
     * Start the game
     */
    static startGame() {
        gameState.isRunning = true;
        gameState.startTime = Date.now();
        document.getElementById('startBtn').disabled = true;
        document.getElementById('pauseBtn').disabled = false;

        this.gameLoop();
    }

    /**
     * Toggle pause state
     */
    static togglePause() {
        gameState.isPaused = !gameState.isPaused;
        document.getElementById('pauseBtn').textContent = gameState.isPaused ? 'Resume' : 'Pause';

        if (!gameState.isPaused) {
            this.gameLoop();
        }
    }

    /**
     * Main game loop - runs every frame
     */
    static gameLoop() {
        if (!gameState.isRunning) return;
        if (gameState.isPaused) {
            requestAnimationFrame(() => this.gameLoop());
            return;
        }

        // Update game state
        this.update();

        // Render everything
        this.draw();

        // Check win/lose conditions
        this.checkGameConditions();

        // Continue the loop
        requestAnimationFrame(() => this.gameLoop());
    }

    /**
     * Update all game objects
     */
    static update() {
        // Handle player input
        gameState.player.handleInput(gameState.keys);

        // Update sandwiches and check collisions with zombies
        gameState.sandwiches = gameState.sandwiches.filter((sandwich) => {
            sandwich.update();

            if (sandwich.active) {
                // Check collision with zombies
                for (let i = gameState.zombies.length - 1; i >= 0; i--) {
                    const zombie = gameState.zombies[i];

                    if (zombie.state === 'zombie' &&
                        circleCollision(
                            sandwich.x, sandwich.y, sandwich.size,
                            zombie.x, zombie.y, zombie.size
                        )) {
                        // Hit! Convert the zombie
                        zombie.convertToNormal();
                        sandwich.active = false;

                        // Create particles for visual feedback
                        for (let j = 0; j < 8; j++) {
                            gameState.particles.push(new Particle(zombie.x, zombie.y));
                        }
                        break;
                    }
                }
            }

            return sandwich.active;
        });

        // Update zombies and check if they reached the player
        gameState.zombies = gameState.zombies.filter((zombie) => {
            const result = zombie.update();

            if (result === 'reached-player') {
                gameState.lives -= 1;
                return false; // Remove zombie
            }

            if (result === 'escaped') {
                return false; // Remove zombie
            }

            return true;
        });

        // Update particles
        gameState.particles = gameState.particles.filter((particle) => {
            return particle.update();
        });

        // Spawn new zombies
        this.spawnZombies();

        // Increase difficulty over time
        this.updateDifficulty();
    }

    /**
     * Spawn zombies at intervals
     */
    static spawnZombies() {
        const now = Date.now();

        if (now - gameState.lastSpawnTime > gameState.currentSpawnInterval) {
            gameState.lastSpawnTime = now;

            // Random Y position on the right side
            const y = Math.random() * (gameState.canvas.height - 100) + 50;

            // Create new zombie
            const zombie = new Zombie(
                gameState.canvas.width - 20,
                y,
                gameState.currentZombieSpeed
            );

            gameState.zombies.push(zombie);
        }
    }

    /**
     * Increase difficulty over time
     */
    static updateDifficulty() {
        const elapsedTime = Date.now() - gameState.startTime;
        const newWave = Math.floor(elapsedTime / CONFIG.difficultyIncreaseInterval) + 1;

        if (newWave !== gameState.wave) {
            gameState.wave = newWave;

            // Increase spawn rate (zombies spawn more frequently)
            gameState.currentSpawnInterval = CONFIG.zombieSpawnInterval /
                Math.pow(CONFIG.spawnRateIncreasePerWave, gameState.wave - 1);

            // Increase zombie speed
            gameState.currentZombieSpeed = CONFIG.zombieBaseSpeed *
                Math.pow(CONFIG.speedIncreasePerWave, gameState.wave - 1);

            // Cap maximum speed
            gameState.currentZombieSpeed = Math.min(
                gameState.currentZombieSpeed,
                CONFIG.zombieMaxSpeed
            );
        }
    }

    /**
     * Draw everything on canvas
     */
    static draw() {
        const ctx = gameState.ctx;

        // Clear canvas
        ctx.fillStyle = '#FFF9E6';
        ctx.fillRect(0, 0, gameState.canvas.width, gameState.canvas.height);

        // Draw elements
        gameState.player.draw(ctx);

        gameState.zombies.forEach((zombie) => {
            zombie.draw(ctx);
        });

        gameState.sandwiches.forEach((sandwich) => {
            sandwich.draw(ctx);
        });

        gameState.particles.forEach((particle) => {
            particle.draw(ctx);
        });

        // Draw zombie count
        ctx.fillStyle = '#333';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(`Zombies: ${gameState.zombies.length}`, gameState.canvas.width - 200, 30);
    }

    /**
     * Check win/lose conditions
     */
    static checkGameConditions() {
        // Lose: ran out of lives
        if (gameState.lives <= 0) {
            this.endGame(false);
            return;
        }

        // Update UI every frame
        this.updateUI();
    }

    /**
     * Update on-screen UI (zombies converted, sandwiches thrown, lives, wave)
     */
    static updateUI() {
        document.getElementById('zombiesConverted').textContent = gameState.zombiesConverted;
        document.getElementById('sandwichesThrown').textContent = gameState.sandwichesThrown;
        document.getElementById('lives').textContent = gameState.lives;
        document.getElementById('wave').textContent = gameState.wave;
    }

    /**
     * End the game
     */
    static endGame(won) {
        gameState.isRunning = false;
        document.getElementById('startBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = true;

        this.showGameOverScreen(won);
    }

    /**
     * Show game over modal
     */
    static showGameOverScreen(won) {
        const modal = document.getElementById('gameOverScreen');
        const title = document.getElementById('gameOverTitle');
        const message = document.getElementById('gameOverMessage');

        title.textContent = '💀 Game Over! 💀';
        const efficiency = gameState.zombiesConverted > 0 
            ? Math.round((gameState.zombiesConverted / gameState.sandwichesThrown) * 100) 
            : 0;
        message.textContent = `Zombies Converted: ${gameState.zombiesConverted} | Sandwiches Thrown: ${gameState.sandwichesThrown} | Accuracy: ${efficiency}%`;

        modal.classList.remove('hidden');
    }

    /**
     * Hide game over modal
     */
    static hideGameOverScreen() {
        const modal = document.getElementById('gameOverScreen');
        modal.classList.add('hidden');
    }
}

// =====================================================================
// INITIALIZE GAME WHEN PAGE LOADS
// =====================================================================

window.addEventListener('DOMContentLoaded', () => {
    Game.init();
});
