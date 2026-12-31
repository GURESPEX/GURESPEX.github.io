import * as THREE from "three";
import type { Sheet } from "../lib/desk";
import { cobaltColor, font, ink, paperColor } from "./materials";

export const SHEET_W = 1.75;
export const SHEET_H = 2.4;
const PX_W = 768;
const PX_H = 1050;

/** The ink mark, drawn around the current origin. */
export function drawMark(g: CanvasRenderingContext2D, size: number, turn: number) {
  g.save();
  g.rotate(turn);
  g.strokeStyle = g.fillStyle = cobaltColor;
  g.globalAlpha = 0.9;
  g.lineWidth = size * 0.05;
  g.strokeRect(-size, -size * 0.36, size * 2, size * 0.72);
  g.lineWidth = size * 0.016;
  g.strokeRect(-size * 0.93, -size * 0.29, size * 1.86, size * 0.58);
  g.font = font(size * 0.36, 750, true);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("Approved", 0, size * 0.03, size * 1.7);
  g.restore();
}

/** A piece of paper with a drawing on it that can roll up to fit a tube. */
export class PaperSheet {
  readonly canvas = Object.assign(document.createElement("canvas"), { width: PX_W, height: PX_H });
  readonly texture = new THREE.CanvasTexture(this.canvas);
  readonly geometry = new THREE.PlaneGeometry(SHEET_W, SHEET_H, 28, 1);
  readonly material = new THREE.MeshStandardMaterial({
    map: this.texture,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  private flat = this.geometry.attributes.position.clone();

  constructor() {
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  draw(paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    const g = this.canvas.getContext("2d")!;
    g.fillStyle = paperColor;
    g.fillRect(0, 0, PX_W, PX_H);
    g.fillStyle = ink;
    paint(g, PX_W, PX_H);
    this.texture.needsUpdate = true;
  }

  /** 0 lies flat, 1 is a closed roll. */
  roll(k: number) {
    const to = this.geometry.attributes.position;
    const amount = Math.max(k, 0.0001) * Math.PI * 2;
    const radius = SHEET_W / amount;
    for (let i = 0; i < to.count; i++) {
      const a = this.flat.getX(i) / radius;
      to.setXYZ(i, radius * Math.sin(a), this.flat.getY(i), radius * (1 - Math.cos(a)));
    }
    to.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

export function drawWork(paper: PaperSheet, sheet: Sheet, seal?: "approved" | "refused") {
  paper.draw((g, w) => {
    g.font = font(30, 500);
    g.fillStyle = "#434c54";
    g.fillText(`${sheet.agent} agent, revision ${sheet.rev}`, 60, 96);
    g.fillStyle = ink;
    g.font = font(58, 680, true);
    const words = sheet.title.split(" ");
    let line = "";
    let y = 176;
    for (const word of words) {
      if (g.measureText(`${line} ${word}`).width > w - 120) {
        g.fillText(line, 60, y);
        y += 64;
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    g.fillText(line, 60, y);

    // The change, then one tick for each test.
    y += 72;
    g.font = "500 27px ui-monospace, Consolas, Menlo, monospace";
    sheet.lines.forEach((code, i) => {
      if (sheet.caught && i === sheet.fix?.line) {
        g.fillStyle = "#f3b9ae";
        g.fillRect(44, y + i * 42 - 31, w - 88, 42);
      }
      g.fillStyle = ink;
      g.fillText(code, 60, y + i * 42);
    });
    y += sheet.lines.length * 42 + 44;
    g.font = font(32, 600);
    g.fillStyle = sheet.failing ? "#a3200f" : "#14572f";
    g.fillText(
      sheet.failing
        ? `${sheet.failing} of ${sheet.tests} tests fail`
        : `${sheet.tests} of ${sheet.tests} tests pass`,
      60,
      y,
    );
    for (let i = 0; i < sheet.tests; i++) {
      const bad = i < sheet.failing;
      g.fillStyle = bad ? "#a3200f" : "#2c7a4b";
      g.fillRect(60 + (i % 9) * 40, y + 28 + Math.floor(i / 9) * 40, 28, 28);
    }
    g.strokeStyle = "#8b949c";
    g.lineWidth = 3;
    g.setLineDash([12, 10]);
    g.strokeRect(w - 440, 800, 380, 170);
    g.setLineDash([]);
    if (seal === "refused") {
      g.strokeStyle = "#c22a14";
      g.lineWidth = 9;
      g.strokeRect(36, y - 50, 410, 170);
    }
    if (seal === "approved" || sheet.caught) {
      g.translate(w - 250, 885);
      drawMark(g, 200, -0.09);
      if (sheet.caught) {
        g.fillStyle = "#c22a14";
        g.rotate(-0.4);
        g.fillRect(-230, -8, 460, 16);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
  });
}
