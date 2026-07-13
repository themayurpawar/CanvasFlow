import { hexToRgba } from "./colors";

const colorMatch = (data: Uint8ClampedArray, index: number, r: number, g: number, b: number, a: number, tolerance: number) =>
  Math.abs(data[index] - r) <= tolerance &&
  Math.abs(data[index + 1] - g) <= tolerance &&
  Math.abs(data[index + 2] - b) <= tolerance &&
  Math.abs(data[index + 3] - a) <= tolerance;

export const floodFill = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  opacity: number,
  tolerance = 18
): boolean => {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const startX = Math.floor(x);
  const startY = Math.floor(y);
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) return false;

  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const startIndex = (startY * width + startX) * 4;
  const target = [data[startIndex], data[startIndex + 1], data[startIndex + 2], data[startIndex + 3]];
  const fill = hexToRgba(color, opacity);
  const fillA = Math.round(fill.a * 255);

  if (colorMatch(data, startIndex, fill.r, fill.g, fill.b, fillA, 0)) return false;

  const queue: Array<[number, number]> = [[startX, startY]];
  const visited = new Uint8Array(width * height);

  while (queue.length) {
    const [pointX, pointY] = queue.pop() as [number, number];
    if (pointX < 0 || pointY < 0 || pointX >= width || pointY >= height) continue;
    const pixel = pointY * width + pointX;
    if (visited[pixel]) continue;
    const index = pixel * 4;
    if (!colorMatch(data, index, target[0], target[1], target[2], target[3], tolerance)) continue;
    visited[pixel] = 1;
    data[index] = fill.r;
    data[index + 1] = fill.g;
    data[index + 2] = fill.b;
    data[index + 3] = fillA;
    queue.push([pointX + 1, pointY], [pointX - 1, pointY], [pointX, pointY + 1], [pointX, pointY - 1]);
  }

  ctx.putImageData(image, 0, 0);
  return true;
};
