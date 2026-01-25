// Conversion utilities

namespace Converters {
  /**
   * Converts NodeColor to Figma RGB format
   */
  export function toFigmaColor(color: Types.NodeColor): RGB {
    return {
      r: Math.max(0, Math.min(1, color.r)),
      g: Math.max(0, Math.min(1, color.g)),
      b: Math.max(0, Math.min(1, color.b)),
    };
  }

  /**
   * Converts NodeColor to Figma RGBA format
   */
  export function toFigmaRGBA(color: Types.NodeColor): RGBA {
    return {
      ...toFigmaColor(color),
      a: color.a !== undefined ? Math.max(0, Math.min(1, color.a)) : 1,
    };
  }

  /**
   * Converts NodeBackground to Figma Paint
   */
  export function convertBackground(bg: Types.NodeBackground): Paint {
    if (bg.type === "SOLID" && bg.color) {
      return {
        type: "SOLID",
        color: toFigmaColor(bg.color),
        opacity: bg.opacity ?? bg.color.a ?? 1,
      };
    }

    if (
      (bg.type === "GRADIENT_LINEAR" || bg.type === "GRADIENT_RADIAL") &&
      bg.gradientStops
    ) {
      const gradientStops: ColorStop[] = bg.gradientStops.map((stop) => ({
        position: stop.position,
        color: toFigmaRGBA(stop.color),
      }));

      return {
        type: bg.type,
        gradientStops,
        gradientTransform: bg.gradientTransform || [
          [1, 0, 0],
          [0, 1, 0],
        ],
      };
    }

    // Default to a transparent fill
    return {
      type: "SOLID",
      color: { r: 0, g: 0, b: 0 },
      opacity: 0,
    };
  }

  /**
   * Converts image URL to Figma ImagePaint (async)
   */
  export async function convertImageFill(
    bg: Types.NodeBackground,
  ): Promise<ImagePaint | null> {
    if (bg.type !== "IMAGE" || !bg.imageUrl) return null;

    try {
      const image = await figma.createImageAsync(bg.imageUrl);
      return {
        type: "IMAGE",
        imageHash: image.hash,
        scaleMode: bg.scaleMode || "FILL",
      };
    } catch (error) {
      console.warn(`Failed to load image: ${bg.imageUrl}`, error);
      return null;
    }
  }

  /**
   * Converts NodeEffect to Figma Effect
   */
  export function convertEffect(effect: Types.NodeEffect): Effect {
    const baseEffect = {
      visible: effect.visible ?? true,
    };

    if (effect.type === "DROP_SHADOW" || effect.type === "INNER_SHADOW") {
      return {
        ...baseEffect,
        type: effect.type,
        color: effect.color
          ? toFigmaRGBA(effect.color)
          : { r: 0, g: 0, b: 0, a: 0.25 },
        offset: effect.offset || { x: 0, y: 4 },
        radius: effect.radius ?? 4,
        spread: effect.spread ?? 0,
        blendMode: "NORMAL" as BlendMode,
      };
    }

    if (effect.type === "LAYER_BLUR" || effect.type === "BACKGROUND_BLUR") {
      return {
        ...baseEffect,
        type: effect.type,
        radius: effect.radius ?? 4,
        blurType: "NORMAL" as const,
      };
    }

    return {
      type: "LAYER_BLUR",
      visible: false,
      radius: 0,
      blurType: "NORMAL" as const,
    };
  }

  /**
   * Maps blend mode string to Figma BlendMode enum
   */
  export function mapBlendMode(mode: string): BlendMode {
    const modeMap: Record<string, BlendMode> = {
      PASS_THROUGH: "PASS_THROUGH",
      NORMAL: "NORMAL",
      DARKEN: "DARKEN",
      MULTIPLY: "MULTIPLY",
      LINEAR_BURN: "LINEAR_BURN",
      COLOR_BURN: "COLOR_BURN",
      LIGHTEN: "LIGHTEN",
      SCREEN: "SCREEN",
      LINEAR_DODGE: "LINEAR_DODGE",
      COLOR_DODGE: "COLOR_DODGE",
      OVERLAY: "OVERLAY",
      SOFT_LIGHT: "SOFT_LIGHT",
      HARD_LIGHT: "HARD_LIGHT",
      DIFFERENCE: "DIFFERENCE",
      EXCLUSION: "EXCLUSION",
      HUE: "HUE",
      SATURATION: "SATURATION",
      COLOR: "COLOR",
      LUMINOSITY: "LUMINOSITY",
    };

    return modeMap[mode.toUpperCase()] || "NORMAL";
  }
}
