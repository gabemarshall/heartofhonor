/** A canvas to paint a picture on, and the texture made of it. Phaser's own createCanvas keeps its canvases on the graphics chip and then reads
 *  them back, and all that waiting made every change of place a hitch. This one stays in ordinary memory until it is finished: call refresh(). */
export function paper(scene, key, width, height) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  canvas.getContext('2d', { willReadFrequently: true }); // whoever asks first decides where it is kept
  return scene.textures.addCanvas(key, canvas);
}
