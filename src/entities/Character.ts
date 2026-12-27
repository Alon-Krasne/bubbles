import { Container, Graphics, Text, Texture, Assets, AnimatedSprite } from 'pixi.js';
import { GlowFilter, DropShadowFilter } from 'pixi-filters';
import { CHARACTER_SIZE, CHARACTER_SPEED, GROUND_HEIGHT } from '../game/config';
import type { ProfileCharacter } from '../hostedActivity';

const CHARACTER_FRAMES = import.meta.glob<string>('../assets/characters/*/*.webp', { eager: true, import: 'default' });

export type FigureType = 'blob' | ProfileCharacter;

function getAnimationFrames(figure: ProfileCharacter): Record<AnimationState, string[]> {
  const frame = (pose: string) => CHARACTER_FRAMES[`../assets/characters/${figure}/${figure}_${pose}.webp`];
  return {
    idle: ['idle_1', 'idle_2', 'idle_1'].map(frame),
    walk: ['walk_1', 'walk_2', 'walk_3', 'walk_2'].map(frame),
    celebrate: ['celebrate_1', 'celebrate_2'].map(frame),
  };
}

export interface CharacterConfig {
  x: number;
  color: number;
  name: string;
  isGirl: boolean;
  figureType: FigureType;
  screenHeight: number;
}

function hexToRgb(hex: number): { r: number; g: number; b: number } {
  return {
    r: (hex >> 16) & 0xff,
    g: (hex >> 8) & 0xff,
    b: hex & 0xff,
  };
}

function rgbToHex(r: number, g: number, b: number): number {
  return (Math.max(0, Math.min(255, r)) << 16) | (Math.max(0, Math.min(255, g)) << 8) | Math.max(0, Math.min(255, b));
}

function adjustColor(hex: number, amount: number): number {
  const { r, g, b } = hexToRgb(hex);
  const shift = Math.round(255 * amount);
  return rgbToHex(r + shift, g + shift, b + shift);
}

type AnimationState = 'idle' | 'walk' | 'celebrate';

export class Character extends Container {
  private body: Container;
  private nameTag: Text;
  private shadow: Graphics;

  private baseColor: number;
  private colorDark: number;
  private colorLight: number;
  private colorAccent: number;

  private isGirl: boolean;
  private figureType: FigureType;

  // Animated sprite support
  private animatedSprite: AnimatedSprite | null = null;
  private animations: Record<AnimationState, Texture[]> | null = null;
  private currentAnim: AnimationState = 'idle';
  private glowFilter: GlowFilter | null = null;

  public vx = 0;
  private bounceOffset = 0;
  private squish = 1;
  private targetSquish = 1;
  private animationTime = 0;

  readonly charWidth = CHARACTER_SIZE;
  readonly charHeight = CHARACTER_SIZE;

  constructor(config: CharacterConfig) {
    super();

    this.baseColor = config.color;
    this.colorDark = adjustColor(config.color, -0.22);
    this.colorLight = adjustColor(config.color, 0.22);
    this.colorAccent = adjustColor(config.color, -0.12);
    this.isGirl = config.isGirl;
    this.figureType = config.figureType;

    this.x = config.x;
    this.y = config.screenHeight - GROUND_HEIGHT - CHARACTER_SIZE + 10;

    // Shadow
    this.shadow = new Graphics();
    this.addChild(this.shadow);

    // Body container (for squish transform)
    this.body = new Container();
    this.body.x = this.charWidth / 2;
    this.body.y = this.charHeight / 2;
    this.addChild(this.body);

    // Name tag
    this.nameTag = new Text({
      text: config.name,
      style: {
        fontFamily: 'Rubik, Assistant, Arial, sans-serif',
        fontSize: 18,
        fontWeight: 'bold',
        fill: 0x2d3436,
      },
    });
    this.nameTag.anchor.set(0.5);
    this.nameTag.y = -15;
    this.nameTag.x = this.charWidth / 2;
    this.addChild(this.nameTag);

    // Build the body
    if (this.figureType === 'blob') {
      this.buildBlobBody();
    } else {
      this.loadAnimatedSprite(this.figureType);
    }

    this.drawShadow();
  }

  private buildBlobBody() {
    const blob = new Graphics();

    // Main body circle
    blob.circle(0, 0, this.charWidth / 2);
    blob.fill(this.baseColor);
    blob.stroke({ color: this.colorDark, width: 3 });

    // Cheeks (blush)
    const blushColor = this.isGirl ? 0xff9696 : 0x96c8ff;
    blob.ellipse(-20, 8, 8, 5);
    blob.fill({ color: blushColor, alpha: 0.5 });
    blob.ellipse(20, 8, 8, 5);
    blob.fill({ color: blushColor, alpha: 0.5 });

    // Eye whites
    blob.ellipse(-12, -5, 10, 12);
    blob.fill(0xffffff);
    blob.ellipse(12, -5, 10, 12);
    blob.fill(0xffffff);

    // Pupils
    blob.circle(-12, -3, 5);
    blob.fill(0x2d3436);
    blob.circle(12, -3, 5);
    blob.fill(0x2d3436);

    // Eye shine
    blob.circle(-14, -6, 2);
    blob.fill(0xffffff);
    blob.circle(10, -6, 2);
    blob.fill(0xffffff);

    // Smile
    blob.arc(0, 5, 10, 0.1 * Math.PI, 0.9 * Math.PI);
    blob.stroke({ color: 0x2d3436, width: 2.5 });

    // Arms
    blob.ellipse(-this.charWidth / 2 - 5, -10, 12, 8);
    blob.fill(this.baseColor);
    blob.stroke({ color: this.colorDark, width: 2 });

    blob.ellipse(this.charWidth / 2 + 5, -10, 12, 8);
    blob.fill(this.baseColor);
    blob.stroke({ color: this.colorDark, width: 2 });

    // Feet
    blob.ellipse(-15, this.charHeight / 2 - 5, 10, 6);
    blob.fill(this.baseColor);
    blob.stroke({ color: this.colorDark, width: 2 });

    blob.ellipse(15, this.charHeight / 2 - 5, 10, 6);
    blob.fill(this.baseColor);
    blob.stroke({ color: this.colorDark, width: 2 });

    // Bow for girl
    if (this.isGirl) {
      // Left ribbon
      blob.moveTo(-5, -this.charHeight / 2 + 5);
      blob.quadraticCurveTo(-25, -this.charHeight / 2 - 10, -20, -this.charHeight / 2 + 15);
      blob.quadraticCurveTo(-10, -this.charHeight / 2 + 5, -5, -this.charHeight / 2 + 5);
      blob.fill(this.colorAccent);
      blob.stroke({ color: this.colorDark, width: 2 });

      // Right ribbon
      blob.moveTo(5, -this.charHeight / 2 + 5);
      blob.quadraticCurveTo(25, -this.charHeight / 2 - 10, 20, -this.charHeight / 2 + 15);
      blob.quadraticCurveTo(10, -this.charHeight / 2 + 5, 5, -this.charHeight / 2 + 5);
      blob.fill(this.colorAccent);
      blob.stroke({ color: this.colorDark, width: 2 });

      // Center knot
      blob.circle(0, -this.charHeight / 2 + 8, 6);
      blob.fill(this.colorAccent);
      blob.stroke({ color: this.colorDark, width: 2 });
    }

    this.body.addChild(blob);
  }

  private async loadAnimatedSprite(figure: ProfileCharacter) {
    const frameDefs = getAnimationFrames(figure);

    try {
      // Load all textures
      const loadTextures = async (paths: string[]): Promise<Texture[]> => {
        const textures: Texture[] = [];
        for (const path of paths) {
          const texture = await Assets.load(path);
          textures.push(texture);
        }
        return textures;
      };

      const [idleTextures, walkTextures, celebrateTextures] = await Promise.all([
        loadTextures(frameDefs.idle),
        loadTextures(frameDefs.walk),
        loadTextures(frameDefs.celebrate),
      ]);

      this.animations = {
        idle: idleTextures,
        walk: walkTextures,
        celebrate: celebrateTextures,
      };

      // Create AnimatedSprite with idle animation
      this.animatedSprite = new AnimatedSprite(idleTextures);
      this.animatedSprite.anchor.set(0.5);
      this.animatedSprite.width = this.charWidth + 40;
      this.animatedSprite.height = this.charWidth + 40;
      this.animatedSprite.animationSpeed = 0.08;
      this.animatedSprite.play();

      // Add magical glow filter
      this.glowFilter = new GlowFilter({
        distance: 15,
        outerStrength: 1.5,
        innerStrength: 0,
        color: this.baseColor,
        quality: 0.3,
      });

      // Add drop shadow filter
      const shadowFilter = new DropShadowFilter({
        offset: { x: 0, y: 8 },
        blur: 3,
        alpha: 0.3,
        color: 0x000000,
      });

      this.animatedSprite.filters = [shadowFilter, this.glowFilter];

      this.body.addChild(this.animatedSprite);
      this.currentAnim = 'idle';
    } catch (e) {
      console.warn('Failed to load animated sprite, falling back to blob:', figure, e);
      this.buildBlobBody();
    }
  }

  private drawShadow() {
    this.shadow.clear();
    this.shadow.ellipse(this.charWidth / 2, this.charHeight + 10, 35, 12);
    this.shadow.fill({ color: 0x000000, alpha: 0.15 });
  }

  private setAnimation(anim: AnimationState) {
    if (!this.animatedSprite || !this.animations || this.currentAnim === anim) return;

    this.animatedSprite.textures = this.animations[anim];
    this.animatedSprite.loop = anim !== 'celebrate';
    this.animatedSprite.gotoAndPlay(0);
    this.currentAnim = anim;

    // When celebrate finishes, return to idle
    if (anim === 'celebrate') {
      this.animatedSprite.onComplete = () => {
        this.setAnimation('idle');
      };
    } else {
      this.animatedSprite.onComplete = undefined;
    }
  }

  /** Play the celebration animation (called when catching a bubble) */
  playCelebrate() {
    if (this.animations) {
      this.setAnimation('celebrate');
    }
  }

  update(deltaTime: number, screenWidth: number, screenHeight: number) {
    this.animationTime += deltaTime;

    // Movement
    this.x += this.vx * deltaTime;
    if (this.x < 20) this.x = 20;
    if (this.x > screenWidth - this.charWidth - 20) this.x = screenWidth - this.charWidth - 20;

    // Update Y position based on screen height
    this.y = screenHeight - GROUND_HEIGHT - CHARACTER_SIZE + 10;

    // Bounce animation
    if (Math.abs(this.vx) > 0) {
      this.bounceOffset = Math.sin(this.animationTime * 0.3) * 5;
      this.targetSquish = 0.9 + Math.abs(Math.sin(this.animationTime * 0.3)) * 0.1;
    } else {
      this.bounceOffset = Math.sin(this.animationTime * 0.08) * 2;
      this.targetSquish = 1;
    }
    this.squish += (this.targetSquish - this.squish) * 0.2;

    // Apply squish transform
    this.body.scale.set(1 / this.squish, this.squish);
    this.body.y = this.charHeight / 2 + this.bounceOffset;

    // Update shadow position
    this.shadow.y = -this.bounceOffset;

    // Update animation state based on velocity (only if not celebrating)
    if (this.animatedSprite && this.animations && this.currentAnim !== 'celebrate') {
      const isMoving = Math.abs(this.vx) > 10;
      if (isMoving && this.currentAnim !== 'walk') {
        this.setAnimation('walk');
      } else if (!isMoving && this.currentAnim !== 'idle') {
        this.setAnimation('idle');
      }

      // Flip sprite based on direction
      if (this.vx < -10) {
        this.animatedSprite.scale.x = -Math.abs(this.animatedSprite.scale.x);
      } else if (this.vx > 10) {
        this.animatedSprite.scale.x = Math.abs(this.animatedSprite.scale.x);
      }
    }

    // Animate glow pulse
    if (this.glowFilter) {
      this.glowFilter.outerStrength = 1.2 + Math.sin(this.animationTime * 0.1) * 0.6;
    }
  }

  setVelocity(vx: number) {
    this.vx = vx * CHARACTER_SPEED;
  }
}
