// Style-related type definitions

namespace Types {
  export interface NodeColor {
    r: number;
    g: number;
    b: number;
    a?: number;
  }

  export interface NodeRadius {
    topLeft?: number;
    topRight?: number;
    bottomLeft?: number;
    bottomRight?: number;
  }

  export interface NodeStroke {
    individualStrokeWeights?: {
      top?: number;
      right?: number;
      bottom?: number;
      left?: number;
    };
    color?: NodeColor | null;
    weight?: number;
  }

  export interface NodeEffect {
    type: "DROP_SHADOW" | "INNER_SHADOW" | "LAYER_BLUR" | "BACKGROUND_BLUR";
    color?: NodeColor;
    offset?: { x: number; y: number };
    radius?: number;
    spread?: number;
    visible?: boolean;
  }

  export interface NodeBackground {
    type: "SOLID" | "GRADIENT_LINEAR" | "GRADIENT_RADIAL" | "IMAGE";
    color?: NodeColor;
    gradientStops?: Array<{ position: number; color: NodeColor }>;
    gradientTransform?: [[number, number, number], [number, number, number]];
    opacity?: number;
  }

  export interface NodeStyle {
    radius?: NodeRadius | number;
    effects?: NodeEffect[];
    stroke?: NodeStroke;
    transform?: { rotation?: number; scale?: number };
    opacity?: number;
    blendMode?: string;
    clipsContent?: boolean;
    margin?: { top?: number; right?: number; bottom?: number; left?: number };
    padding?: { top?: number; right?: number; bottom?: number; left?: number };
    backgrounds?: NodeBackground[];
    isMask?: boolean;
  }

  export interface NodeText {
    content: string;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string | number;
    lineHeight?:
      | number
      | { value: number; unit: "PIXELS" | "PERCENT" | "AUTO" };
    letterSpacing?: number;
    textAlign?: string;
    color?: NodeColor;
  }

  export interface JSONNode {
    id: number;
    depth: number;
    parentId: number;
    name: string;
    order: number;
    type: "frame" | "rectangle" | "text" | "ellipse" | "line";
    rect: number[];
    style?: NodeStyle;
    text?: NodeText;
  }

  export interface JSONInput {
    nodes: JSONNode[];
  }

  export interface ValidationResult {
    valid: boolean;
    errors: string[];
  }
}
