// Chromium flags shared by playwright.config.js and scripts/ (IS-38).
//
// WebGL runs in software in headless Chromium without a GPU. ANGLE on Vulkan picks Mesa's llvmpipe
// when it's installed (`mesa-vulkan-drivers`; CI installs it), which is multi-threaded and about 3x
// faster than SwiftShader here: on 4 CPUs, 22.7 fps vs 7.8 for one game, 11.7 vs 4.4 for two. Below
// about 5 fps Phaser caps each frame's delta, game time falls behind the clock and waves miss their
// timeouts. Without Mesa, Chromium falls back to its bundled SwiftShader Vulkan driver.
export const GL_ARGS = ['--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'];

// Title music starts without a click, and nothing is heard while tests run.
export const AUDIO_ARGS = ['--autoplay-policy=no-user-gesture-required', '--mute-audio'];
