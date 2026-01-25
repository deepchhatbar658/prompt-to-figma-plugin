// Node creation logic

namespace Creators {
  /**
   * Applies common styles to a Figma node
   */
  export function applyCommonStyles(
    node: SceneNode & MinimalFillsMixin & MinimalStrokesMixin & BlendMixin,
    jsonNode: Types.JSONNode,
  ): void {
    const style = jsonNode.style;
    if (!style) return;

    // Apply backgrounds/fills
    if (style.backgrounds && style.backgrounds.length > 0) {
      (node as GeometryMixin).fills = style.backgrounds.map(
        Converters.convertBackground,
      );
    }

    // Apply stroke
    if (style.stroke) {
      if (style.stroke.color) {
        (node as GeometryMixin).strokes = [
          {
            type: "SOLID",
            color: Converters.toFigmaColor(style.stroke.color),
            opacity: style.stroke.color.a ?? 1,
          },
        ];
      }
      if (style.stroke.weight !== undefined) {
        (node as GeometryMixin).strokeWeight = style.stroke.weight;
      }
      if (style.stroke.individualStrokeWeights && "strokeTopWeight" in node) {
        const weights = style.stroke.individualStrokeWeights;
        const frameNode = node as FrameNode;
        if (weights.top !== undefined) frameNode.strokeTopWeight = weights.top;
        if (weights.right !== undefined)
          frameNode.strokeRightWeight = weights.right;
        if (weights.bottom !== undefined)
          frameNode.strokeBottomWeight = weights.bottom;
        if (weights.left !== undefined)
          frameNode.strokeLeftWeight = weights.left;
      }
    }

    // Apply effects
    if (style.effects && style.effects.length > 0) {
      (node as BlendMixin).effects = style.effects.map(
        Converters.convertEffect,
      );
    }

    // Apply opacity
    if (style.opacity !== undefined) {
      (node as BlendMixin).opacity = style.opacity;
    }

    // Apply blend mode
    if (style.blendMode) {
      (node as BlendMixin).blendMode = Converters.mapBlendMode(style.blendMode);
    }

    // Apply mask
    if (style.isMask && "isMask" in node) {
      (node as any).isMask = true;
    }
  }

  /**
   * Applies corner radius to a node
   */
  export function applyCornerRadius(
    node: RectangleNode | FrameNode,
    style: Types.NodeStyle,
  ): void {
    if (style.radius === undefined) return;

    if (typeof style.radius === "number") {
      node.cornerRadius = style.radius;
    } else {
      node.topLeftRadius = style.radius.topLeft ?? 0;
      node.topRightRadius = style.radius.topRight ?? 0;
      node.bottomLeftRadius = style.radius.bottomLeft ?? 0;
      node.bottomRightRadius = style.radius.bottomRight ?? 0;
    }
  }

  /**
   * Applies Auto Layout configuration to a frame
   */
  export function applyAutoLayout(
    frame: FrameNode,
    autoLayout: Types.AutoLayout,
  ): void {
    // Set layout mode
    frame.layoutMode =
      autoLayout.mode === "HORIZONTAL"
        ? "HORIZONTAL"
        : autoLayout.mode === "VERTICAL"
          ? "VERTICAL"
          : "NONE";

    if (frame.layoutMode === "NONE") return;

    // Spacing between items
    if (autoLayout.spacing !== undefined) {
      frame.itemSpacing = autoLayout.spacing;
    }

    // Padding
    if (autoLayout.padding) {
      frame.paddingTop = autoLayout.padding.top ?? 0;
      frame.paddingRight = autoLayout.padding.right ?? 0;
      frame.paddingBottom = autoLayout.padding.bottom ?? 0;
      frame.paddingLeft = autoLayout.padding.left ?? 0;
    }

    // Primary axis alignment (main axis)
    if (autoLayout.primaryAxisAlign) {
      const alignMap: Record<
        string,
        "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN"
      > = {
        MIN: "MIN",
        CENTER: "CENTER",
        MAX: "MAX",
        SPACE_BETWEEN: "SPACE_BETWEEN",
      };
      frame.primaryAxisAlignItems =
        alignMap[autoLayout.primaryAxisAlign] || "MIN";
    }

    // Counter axis alignment (cross axis)
    if (autoLayout.counterAxisAlign) {
      const alignMap: Record<string, "MIN" | "CENTER" | "MAX" | "BASELINE"> = {
        MIN: "MIN",
        CENTER: "CENTER",
        MAX: "MAX",
        BASELINE: "BASELINE",
      };
      frame.counterAxisAlignItems =
        alignMap[autoLayout.counterAxisAlign] || "MIN";
    }

    // Sizing modes
    if (autoLayout.primaryAxisSizing) {
      frame.primaryAxisSizingMode =
        autoLayout.primaryAxisSizing === "AUTO" ? "AUTO" : "FIXED";
    }
    if (autoLayout.counterAxisSizing) {
      frame.counterAxisSizingMode =
        autoLayout.counterAxisSizing === "AUTO" ? "AUTO" : "FIXED";
    }

    // Wrap mode
    if (autoLayout.wrap) {
      frame.layoutWrap = "WRAP";
    }
  }

  /**
   * Applies constraints to a node
   */
  export function applyConstraints(
    node: SceneNode & ConstraintMixin,
    constraints: Types.Constraints,
  ): void {
    const horizontalMap: Record<string, ConstraintType> = {
      MIN: "MIN",
      CENTER: "CENTER",
      MAX: "MAX",
      STRETCH: "STRETCH",
      SCALE: "SCALE",
    };

    const verticalMap: Record<string, ConstraintType> = {
      MIN: "MIN",
      CENTER: "CENTER",
      MAX: "MAX",
      STRETCH: "STRETCH",
      SCALE: "SCALE",
    };

    node.constraints = {
      horizontal: horizontalMap[constraints.horizontal || "MIN"] || "MIN",
      vertical: verticalMap[constraints.vertical || "MIN"] || "MIN",
    };
  }

  /**
   * Applies layout child properties (for items inside auto-layout frames)
   */
  export function applyLayoutChild(
    node: SceneNode,
    layoutChild: Types.LayoutChild,
  ): void {
    if ("layoutAlign" in node) {
      if (layoutChild.layoutAlign) {
        (node as any).layoutAlign = layoutChild.layoutAlign;
      }
      if (layoutChild.layoutGrow !== undefined) {
        (node as any).layoutGrow = layoutChild.layoutGrow;
      }
    }
  }

  /**
   * Creates a Figma Frame node
   */
  export function createFrame(jsonNode: Types.JSONNode): FrameNode {
    const frame = figma.createFrame();
    frame.name = jsonNode.name;
    frame.x = jsonNode.rect[0] || 0;
    frame.y = jsonNode.rect[1] || 0;
    frame.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);

    if (jsonNode.style) {
      applyCornerRadius(frame, jsonNode.style);

      if (jsonNode.style.clipsContent !== undefined) {
        frame.clipsContent = jsonNode.style.clipsContent;
      }
    }

    // Apply Auto Layout (handles padding internally)
    if (jsonNode.autoLayout) {
      applyAutoLayout(frame, jsonNode.autoLayout);
    } else if (jsonNode.style?.padding) {
      // Only apply padding if NOT using Auto Layout
      const padding = jsonNode.style.padding;
      frame.paddingTop = padding.top ?? 0;
      frame.paddingRight = padding.right ?? 0;
      frame.paddingBottom = padding.bottom ?? 0;
      frame.paddingLeft = padding.left ?? 0;
    }

    // Apply constraints
    if (jsonNode.constraints) {
      applyConstraints(frame, jsonNode.constraints);
    }

    applyCommonStyles(frame as any, jsonNode);
    return frame;
  }

  /**
   * Creates a Figma Rectangle node
   */
  export function createRectangle(jsonNode: Types.JSONNode): RectangleNode {
    const rect = figma.createRectangle();
    rect.name = jsonNode.name;
    rect.x = jsonNode.rect[0] || 0;
    rect.y = jsonNode.rect[1] || 0;
    rect.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);

    if (jsonNode.style) {
      applyCornerRadius(rect, jsonNode.style);
    }

    applyCommonStyles(rect as any, jsonNode);
    return rect;
  }

  /**
   * Creates a Figma Text node
   */
  export async function createText(
    jsonNode: Types.JSONNode,
  ): Promise<TextNode> {
    const text = figma.createText();
    text.name = jsonNode.name;
    text.x = jsonNode.rect[0] || 0;
    text.y = jsonNode.rect[1] || 0;

    const textStyle = jsonNode.text;
    const fontFamily = textStyle?.fontFamily || "Inter";
    const fontWeight = textStyle?.fontWeight || "Regular";

    let fontStyle = "Regular";
    if (typeof fontWeight === "number") {
      if (fontWeight <= 100) fontStyle = "Thin";
      else if (fontWeight <= 200) fontStyle = "ExtraLight";
      else if (fontWeight <= 300) fontStyle = "Light";
      else if (fontWeight <= 400) fontStyle = "Regular";
      else if (fontWeight <= 500) fontStyle = "Medium";
      else if (fontWeight <= 600) fontStyle = "SemiBold";
      else if (fontWeight <= 700) fontStyle = "Bold";
      else if (fontWeight <= 800) fontStyle = "ExtraBold";
      else fontStyle = "Black";
    } else if (typeof fontWeight === "string") {
      fontStyle = fontWeight;
    }

    await figma.loadFontAsync({ family: "Inter", style: "Regular" });
    text.characters = textStyle?.content || "";

    let targetFont = { family: fontFamily, style: fontStyle };
    if (fontFamily !== "Inter" || fontStyle !== "Regular") {
      try {
        await figma.loadFontAsync(targetFont);
        text.fontName = targetFont;
      } catch (e) {
        console.warn(
          `Font "${fontFamily} ${fontStyle}" not found, using Inter Regular`,
        );
      }
    }

    if (textStyle?.fontSize) {
      text.fontSize = textStyle.fontSize;
    }

    if (textStyle?.lineHeight !== undefined) {
      if (typeof textStyle.lineHeight === "number") {
        text.lineHeight = { value: textStyle.lineHeight, unit: "PIXELS" };
      } else if (typeof textStyle.lineHeight === "object") {
        text.lineHeight = textStyle.lineHeight;
      }
    }

    if (textStyle?.letterSpacing !== undefined) {
      text.letterSpacing = { value: textStyle.letterSpacing, unit: "PIXELS" };
    }

    if (textStyle?.textAlign) {
      const alignMap: Record<
        string,
        "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED"
      > = {
        left: "LEFT",
        center: "CENTER",
        right: "RIGHT",
        justify: "JUSTIFIED",
        justified: "JUSTIFIED",
      };
      text.textAlignHorizontal =
        alignMap[textStyle.textAlign.toLowerCase()] || "LEFT";
    }

    if (textStyle?.color) {
      text.fills = [
        {
          type: "SOLID",
          color: Converters.toFigmaColor(textStyle.color),
          opacity: textStyle.color.a ?? 1,
        },
      ];
    }

    if (jsonNode.rect[2] && jsonNode.rect[3]) {
      text.resize(jsonNode.rect[2], jsonNode.rect[3]);
    }

    applyCommonStyles(text as any, jsonNode);
    return text;
  }

  /**
   * Creates a Figma Ellipse node
   */
  export function createEllipse(jsonNode: Types.JSONNode): EllipseNode {
    const ellipse = figma.createEllipse();
    ellipse.name = jsonNode.name;
    ellipse.x = jsonNode.rect[0] || 0;
    ellipse.y = jsonNode.rect[1] || 0;
    ellipse.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);

    applyCommonStyles(ellipse as any, jsonNode);
    return ellipse;
  }

  /**
   * Creates a Figma Line node
   */
  export function createLine(jsonNode: Types.JSONNode): LineNode {
    const line = figma.createLine();
    line.name = jsonNode.name;
    line.x = jsonNode.rect[0] || 0;
    line.y = jsonNode.rect[1] || 0;

    const length = jsonNode.rect[2] || 100;
    line.resize(length, 0);

    if (jsonNode.style?.transform?.rotation) {
      line.rotation = jsonNode.style.transform.rotation;
    }

    applyCommonStyles(line as any, jsonNode);
    return line;
  }

  /**
   * Factory function to create nodes
   */
  export async function createNode(
    jsonNode: Types.JSONNode,
  ): Promise<SceneNode> {
    switch (jsonNode.type) {
      case "frame":
        return createFrame(jsonNode);
      case "rectangle":
        return createRectangle(jsonNode);
      case "text":
        return await createText(jsonNode);
      case "ellipse":
        return createEllipse(jsonNode);
      case "line":
        return createLine(jsonNode);
      default:
        throw new Error(`Unknown node type: ${jsonNode.type}`);
    }
  }
}
