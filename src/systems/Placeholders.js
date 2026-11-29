import Phaser from 'phaser';
// Placeholder textures drawn at runtime so the game runs before real art exists.
// Each key is only created if the asset pack didn't already load a texture with
// that key, so dropping the final art into the pack replaces these automatically.

/**
 * @param {Phaser.Scene} scene
 * @param {string} key
 * @param {number} w
 * @param {number} h
 * @param {(ctx: CanvasRenderingContext2D) => void} draw
 */
function make(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) {
    return;
  }

  const tex = scene.textures.createCanvas(key, w, h);
  draw(tex.getContext());
  tex.refresh();
}

/** @param {Phaser.Scene} scene */
export function createPlaceholders(scene) {
  // Player fighter: 96x96 olive arrowhead (Ironswarm placeholder).
  make(scene, 'player-ship', 96, 96, (c) => {
    c.fillStyle = '#a3b37a';
    c.beginPath();
    c.moveTo(48, 6);
    c.lineTo(84, 84);
    c.lineTo(48, 68);
    c.lineTo(12, 84);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffb627';
    c.fillRect(44, 30, 8, 18);
  });

  // Player shot: 6x24 bar.
  make(scene, 'player-bullet', 6, 24, (c) => {
    c.fillStyle = '#fff7c2';
    c.fillRect(0, 0, 6, 24);
    c.fillStyle = '#ffb627';
    c.fillRect(1, 4, 4, 20);
  });

  // Drone bug: 80x80 brass body with gunmetal wings (Ironswarm placeholder).
  make(scene, 'enemy-drone', 80, 80, (c) => {
    c.fillStyle = '#4a505c';
    c.beginPath();
    c.ellipse(20, 34, 16, 10, -0.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(60, 34, 16, 10, 0.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c99a3b';
    c.beginPath();
    c.ellipse(40, 42, 14, 22, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff3b3b';
    c.fillRect(33, 52, 4, 4);
    c.fillRect(43, 52, 4, 4);
  });

  // Wasp diver: 80x80 long banded body, two pairs of blade wings, steel stinger (faces down).
  make(scene, 'enemy-wasp', 80, 80, (c) => {
    c.fillStyle = '#4a505c';
    c.beginPath();
    c.ellipse(22, 28, 18, 6, -0.35, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(58, 28, 18, 6, 0.35, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(24, 42, 14, 5, -0.15, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(56, 42, 14, 5, 0.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c99a3b';
    c.beginPath();
    c.ellipse(40, 36, 9, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1c1e24';
    for (const y of [18, 28, 38]) c.fillRect(31, y, 18, 4);
    c.fillStyle = '#b5562a';
    c.beginPath();
    c.ellipse(40, 52, 8, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8a93a3';
    c.beginPath();
    c.moveTo(36, 58);
    c.lineTo(44, 58);
    c.lineTo(40, 76);
    c.closePath();
    c.fill();
    c.fillStyle = '#ff3b3b';
    c.fillRect(35, 50, 3, 3);
    c.fillRect(42, 50, 3, 3);
  });

  // Beetle (2 hits): 80x80 riveted gunmetal shell, brass plates, front cannon (faces down).
  const beetle = (cracked) => (c) => {
    c.fillStyle = '#3a3f4a';
    c.beginPath();
    c.ellipse(40, 38, 30, 28, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c99a3b';
    c.beginPath();
    c.ellipse(28, 34, 12, 18, 0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(52, 34, 12, 18, -0.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#b5562a';
    c.fillRect(38, 12, 4, 46);
    c.fillStyle = '#8a93a3';
    c.fillRect(35, 60, 10, 16);
    for (const [x, y] of [
      [20, 24],
      [60, 24],
      [18, 46],
      [62, 46],
    ])
      c.fillRect(x - 2, y - 2, 4, 4);
    c.fillStyle = '#ff3b3b';
    c.fillRect(31, 58, 4, 4);
    c.fillRect(45, 58, 4, 4);
    if (cracked) {
      c.fillStyle = '#ff7a1a';
      c.beginPath();
      c.ellipse(40, 36, 9, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1c1e24';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(16, 22);
      c.lineTo(28, 34);
      c.lineTo(22, 50);
      c.stroke();
      c.beginPath();
      c.moveTo(64, 26);
      c.lineTo(52, 38);
      c.lineTo(58, 54);
      c.stroke();
    }
  };
  make(scene, 'enemy-beetle', 80, 80, beetle(false));
  make(scene, 'enemy-beetle-damaged', 80, 80, beetle(true));

  // Enemy shot (IS-9): 8x20 furnace slug with a hot core.
  make(scene, 'enemy-bullet', 8, 20, (c) => {
    c.fillStyle = '#ff3b3b';
    c.beginPath();
    c.ellipse(4, 10, 4, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff7a1a';
    c.beginPath();
    c.ellipse(4, 11, 2.5, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff7c2';
    c.fillRect(3, 12, 2, 4);
  });

  // Hive Queen: 256x256, facing down. The hexagonal brass/gunmetal carapace leaves
  // the centre column open from below so the furnace core (the weak point) is exposed
  // between the sawblade mandibles. IS-12 replaces these by key.
  const queen = (damaged) => (c) => {
    const hex = (cx, cy, r) => {
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      c.closePath();
    };
    // Blade wings.
    c.fillStyle = '#4a505c';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(128 + s * 60, 90);
      c.lineTo(128 + s * 126, 40);
      c.lineTo(128 + s * 112, 150);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(128 + s * 60, 130);
      c.lineTo(128 + s * 124, 170);
      c.lineTo(128 + s * 86, 196);
      c.closePath();
      c.fill();
    }
    // Copper abdomen at the back (top).
    c.fillStyle = '#b5562a';
    c.beginPath();
    c.ellipse(128, 34, 44, 30, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3a3f4a';
    for (const y of [20, 34, 48]) c.fillRect(92, y, 72, 4);
    // Carapace.
    c.fillStyle = '#3a3f4a';
    hex(128, 124, 92);
    c.fill();
    c.fillStyle = '#c99a3b';
    hex(128, 124, 76);
    c.fill();
    c.fillStyle = '#3a3f4a';
    hex(128, 124, 50);
    c.fill();
    // Open channel below the core.
    c.fillStyle = '#1c1e24';
    c.fillRect(100, 140, 56, 90);
    // Piston arms.
    c.fillStyle = '#8a93a3';
    for (const s of [-1, 1]) c.fillRect(128 + s * 70 - 6, 160, 12, 44);
    // Sawblade mandibles flanking the opening.
    for (const s of [-1, 1]) {
      const mx = 128 + s * 50,
        my = 214;
      c.fillStyle = '#8a93a3';
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2,
          r = i % 2 ? 22 : 28;
        c[i ? 'lineTo' : 'moveTo'](mx + Math.cos(a) * r, my + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
      c.fillStyle = '#3a3f4a';
      c.beginPath();
      c.arc(mx, my, 8, 0, Math.PI * 2);
      c.fill();
    }
    // Red optic visor eyes either side of the channel.
    c.fillStyle = '#ff3b3b';
    c.fillRect(84, 176, 12, 6);
    c.fillRect(160, 176, 12, 6);
    // Rivets.
    c.fillStyle = '#8a93a3';
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      c.fillRect(128 + Math.cos(a) * 84 - 3, 124 + Math.sin(a) * 84 - 3, 6, 6);
    }
    // Furnace core (the weak point): the most saturated element.
    const coreR = damaged ? 34 : 30;
    const g = c.createRadialGradient(128, 136, 2, 128, 136, coreR);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#fff7c2');
    g.addColorStop(0.7, '#ff7a1a');
    g.addColorStop(1, '#b5562a');
    c.fillStyle = g;
    c.beginPath();
    c.arc(128, 136, coreR, 0, Math.PI * 2);
    c.fill();
    if (damaged) {
      c.strokeStyle = '#1c1e24';
      c.lineWidth = 4;
      for (const [pts] of [
        [
          [
            [60, 90],
            [86, 112],
            [74, 140],
          ],
        ],
        [
          [
            [196, 96],
            [170, 120],
            [184, 150],
          ],
        ],
        [
          [
            [110, 60],
            [124, 84],
          ],
        ],
      ]) {
        c.beginPath();
        pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
        c.stroke();
      }
      c.fillStyle = '#ff7a1a';
      for (const [x, y] of [
        [78, 118],
        [178, 128],
        [118, 74],
        [150, 96],
      ])
        c.fillRect(x, y, 5, 5);
    }
  };
  make(scene, 'boss-queen', 256, 256, queen(false));
  make(scene, 'boss-queen-damaged', 256, 256, queen(true));

  // 1x1 white pixel for flashes and simple particles.
  // IS-17 power-ups (placeholders until the IS-18 art).
  // Capsules: 40x40 brass pill with an emblem.
  const capsule = (emblem) => (c) => {
    c.fillStyle = '#3a3f4a';
    c.beginPath();
    c.roundRect(4, 1, 32, 38, 12);
    c.fill();
    c.fillStyle = '#c99a3b';
    c.beginPath();
    c.roundRect(6, 3, 28, 34, 10);
    c.fill();
    c.fillStyle = '#14161b';
    c.beginPath();
    c.roundRect(10, 8, 20, 24, 6);
    c.fill();
    emblem(c);
  };
  make(
    scene,
    'powerup-spread',
    40,
    40,
    capsule((c) => {
      c.strokeStyle = '#ffb627';
      c.lineWidth = 3;
      for (const dx of [-6, 0, 6]) {
        c.beginPath();
        c.moveTo(20 + dx * 0.4, 29);
        c.lineTo(20 + dx, 11);
        c.stroke();
      }
    }),
  );
  make(
    scene,
    'powerup-life',
    40,
    40,
    capsule((c) => {
      c.fillStyle = '#a3b37a';
      c.beginPath();
      c.moveTo(20, 10);
      c.lineTo(28, 29);
      c.lineTo(20, 25);
      c.lineTo(12, 29);
      c.closePath();
      c.fill();
    }),
  );

  // Carrier marker: 96x96 furnace-glow ring drawn under the enemy.
  make(scene, 'fx-carrier', 96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 18, 48, 48, 47);
    g.addColorStop(0, 'rgba(255,122,26,0)');
    g.addColorStop(0.6, 'rgba(255,150,40,0.55)');
    g.addColorStop(0.8, 'rgba(201,154,59,0.8)');
    g.addColorStop(1, 'rgba(201,154,59,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });

  make(scene, 'pixel', 2, 2, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 2, 2);
  });
}
