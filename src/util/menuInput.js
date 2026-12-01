// Pure helpers for menu and pause input (IS-39), kept out of Controls so unit tests
// don't need Phaser.

/**
 * The pause menu's resume prompt for the last device used.
 * @param {string} device "keyboard" | "touch" | "gamepad"
 */
export function pauseLabel(device) {
  switch (device) {
    case 'touch':
      return 'TAP RESUME';
    case 'gamepad':
      return 'PRESS START TO RESUME';
    default:
      return 'PRESS ESC TO RESUME';
  }
}

/**
 * Edge-triggered stick direction for menus, so holding the stick moves the selection once.
 * @param {number} prev the direction returned last frame (-1, 0 or 1)
 * @param {number} value the stick axis now (-1 to 1)
 * @param {number} deadzone values inside ±deadzone count as centred
 * @returns {{ dir: number, step: number }} dir: the held direction (feed back as prev);
 *   step: -1 or 1 on the frame the stick leaves the centre (or flips), else 0
 */
export function stickStep(prev, value, deadzone) {
  const dir = value > deadzone ? 1 : value < -deadzone ? -1 : 0;
  return { dir, step: dir !== prev ? dir : 0 };
}
