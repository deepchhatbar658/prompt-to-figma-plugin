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
    // Image fill properties
    imageUrl?: string; // URL to fetch image from
    scaleMode?: "FILL" | "FIT" | "CROP" | "TILE";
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
    // Enhanced text properties
    textDecoration?: "NONE" | "UNDERLINE" | "STRIKETHROUGH";
    textCase?: "ORIGINAL" | "UPPER" | "LOWER" | "TITLE";
    paragraphSpacing?: number;
    textAutoResize?: "NONE" | "WIDTH_AND_HEIGHT" | "HEIGHT" | "TRUNCATE";
    verticalAlign?: "TOP" | "CENTER" | "BOTTOM";
  }

  // Icon configuration
  export interface NodeIcon {
    name: string; // Iconify format: "prefix:name" (e.g., "mdi:home", "lucide:star")
    color?: NodeColor; // Icon fill color
  }

  // Auto Layout configuration for frames
  export interface AutoLayout {
    mode: "NONE" | "HORIZONTAL" | "VERTICAL";
    spacing?: number; // Gap between children (default: 0)
    padding?: {
      top?: number;
      right?: number;
      bottom?: number;
      left?: number;
    };
    primaryAxisAlign?: "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN";
    counterAxisAlign?: "MIN" | "CENTER" | "MAX" | "BASELINE" | "STRETCH";
    primaryAxisSizing?: "FIXED" | "AUTO"; // AUTO = HUG content
    counterAxisSizing?: "FIXED" | "AUTO";
    wrap?: boolean; // Enable wrap mode
  }

  // Child sizing within Auto Layout parent
  export interface LayoutChild {
    layoutAlign?: "INHERIT" | "STRETCH" | "MIN" | "CENTER" | "MAX";
    layoutGrow?: number; // 0 = fixed size, 1 = fill container
  }

  // Constraints for positioning in non-auto-layout frames
  export interface Constraints {
    horizontal?: "MIN" | "CENTER" | "MAX" | "STRETCH" | "SCALE";
    vertical?: "MIN" | "CENTER" | "MAX" | "STRETCH" | "SCALE";
  }

  // Instance override support for component instances
  export interface InstanceOverrides {
    // Override text content by node name
    texts?: Record<string, string>;
    // Override fills by node name (future support)
    fills?: Record<string, NodeBackground[]>;
    // Override visibility by node name
    visible?: Record<string, boolean>;
  }

  export interface JSONNode {
    id: number;
    depth: number;
    parentId: number;
    name: string;
    order: number;
    type:
      | "frame"
      | "rectangle"
      | "text"
      | "ellipse"
      | "line"
      | "component"
      | "instance"
      | "icon";
    rect: number[];
    style?: NodeStyle;
    text?: NodeText;
    autoLayout?: AutoLayout; // For frames with Auto Layout
    layoutChild?: LayoutChild; // For children inside Auto Layout frames
    constraints?: Constraints; // For responsive positioning
    // Component properties
    componentId?: string; // Unique ID for component definition
    // Instance properties
    instanceOf?: string; // References componentId to instantiate
    overrides?: InstanceOverrides; // Override properties for instances
    // Icon properties
    icon?: NodeIcon; // Icon configuration for icon nodes
  }

  export interface JSONInput {
    nodes: JSONNode[];
  }

  export interface ValidationResult {
    valid: boolean;
    errors: string[];
  }
}
