// Node creation logic

namespace Creators {
  /**
   * Applies common styles to a Figma node (async for image support)
   */
  export async function applyCommonStyles(
    node: SceneNode & MinimalFillsMixin & MinimalStrokesMixin & BlendMixin,
    jsonNode: Types.JSONNode,
  ): Promise<void> {
    const style = jsonNode.style;
    if (!style) return;

    // Apply backgrounds/fills (async for image support)
    if (style.backgrounds) {
      if (style.backgrounds.length > 0) {
        const fills: Paint[] = [];
        for (const bg of style.backgrounds) {
          if (bg.type === "IMAGE" && bg.imageUrl) {
            const imageFill = await Converters.convertImageFill(bg);
            if (imageFill) fills.push(imageFill);
          } else {
            fills.push(Converters.convertBackground(bg));
          }
        }
        if (fills.length > 0) {
          (node as GeometryMixin).fills = fills;
        }
      } else {
        // Empty backgrounds array means transparent (no fills)
        (node as GeometryMixin).fills = [];
      }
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
    node: RectangleNode | FrameNode | ComponentNode,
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
   * Applies Auto Layout configuration to a frame or component
   */
  export function applyAutoLayout(
    frame: FrameNode | ComponentNode,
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
  export async function createFrame(
    jsonNode: Types.JSONNode,
  ): Promise<FrameNode> {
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

    await applyCommonStyles(frame as any, jsonNode);
    return frame;
  }

  /**
   * Creates a Figma Rectangle node
   */
  export async function createRectangle(
    jsonNode: Types.JSONNode,
  ): Promise<RectangleNode> {
    const rect = figma.createRectangle();
    rect.name = jsonNode.name;
    rect.x = jsonNode.rect[0] || 0;
    rect.y = jsonNode.rect[1] || 0;
    rect.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);

    if (jsonNode.style) {
      applyCornerRadius(rect, jsonNode.style);
    }

    await applyCommonStyles(rect as any, jsonNode);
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

    // Enhanced text properties
    if (textStyle?.textDecoration) {
      const decorationMap: Record<string, TextDecoration> = {
        NONE: "NONE",
        UNDERLINE: "UNDERLINE",
        STRIKETHROUGH: "STRIKETHROUGH",
      };
      text.textDecoration = decorationMap[textStyle.textDecoration] || "NONE";
    }

    if (textStyle?.textCase) {
      const caseMap: Record<string, TextCase> = {
        ORIGINAL: "ORIGINAL",
        UPPER: "UPPER",
        LOWER: "LOWER",
        TITLE: "TITLE",
      };
      text.textCase = caseMap[textStyle.textCase] || "ORIGINAL";
    }

    if (textStyle?.paragraphSpacing !== undefined) {
      text.paragraphSpacing = textStyle.paragraphSpacing;
    }

    if (textStyle?.textAutoResize) {
      const resizeMap: Record<
        string,
        "NONE" | "WIDTH_AND_HEIGHT" | "HEIGHT" | "TRUNCATE"
      > = {
        NONE: "NONE",
        WIDTH_AND_HEIGHT: "WIDTH_AND_HEIGHT",
        HEIGHT: "HEIGHT",
        TRUNCATE: "TRUNCATE",
      };
      text.textAutoResize = resizeMap[textStyle.textAutoResize] || "NONE";
    }

    if (textStyle?.verticalAlign) {
      const verticalMap: Record<string, "TOP" | "CENTER" | "BOTTOM"> = {
        TOP: "TOP",
        CENTER: "CENTER",
        BOTTOM: "BOTTOM",
      };
      text.textAlignVertical = verticalMap[textStyle.verticalAlign] || "TOP";
    }

    if (jsonNode.rect[2] && jsonNode.rect[3]) {
      text.resize(jsonNode.rect[2], jsonNode.rect[3]);
    }

    await applyCommonStyles(text as any, jsonNode);
    return text;
  }

  /**
   * Creates a Figma Ellipse node
   */
  export async function createEllipse(
    jsonNode: Types.JSONNode,
  ): Promise<EllipseNode> {
    const ellipse = figma.createEllipse();
    ellipse.name = jsonNode.name;
    ellipse.x = jsonNode.rect[0] || 0;
    ellipse.y = jsonNode.rect[1] || 0;
    ellipse.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);

    await applyCommonStyles(ellipse as any, jsonNode);
    return ellipse;
  }

  /**
   * Creates a Figma Line node
   */
  export async function createLine(
    jsonNode: Types.JSONNode,
  ): Promise<LineNode> {
    const line = figma.createLine();
    line.name = jsonNode.name;
    line.x = jsonNode.rect[0] || 0;
    line.y = jsonNode.rect[1] || 0;

    const length = jsonNode.rect[2] || 100;
    line.resize(length, 0);

    if (jsonNode.style?.transform?.rotation) {
      line.rotation = jsonNode.style.transform.rotation;
    }

    await applyCommonStyles(line as any, jsonNode);
    return line;
  }

  /**
   * Creates a Figma Component node (similar to Frame but as a reusable component)
   */
  export async function createComponent(
    jsonNode: Types.JSONNode,
  ): Promise<ComponentNode> {
    const component = figma.createComponent();
    component.name = jsonNode.name;
    component.x = jsonNode.rect[0] || 0;
    component.y = jsonNode.rect[1] || 0;
    component.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);

    if (jsonNode.style) {
      applyCornerRadius(component, jsonNode.style);

      if (jsonNode.style.clipsContent !== undefined) {
        component.clipsContent = jsonNode.style.clipsContent;
      }
    }

    // Apply Auto Layout
    if (jsonNode.autoLayout) {
      applyAutoLayout(component, jsonNode.autoLayout);
    } else if (jsonNode.style?.padding) {
      const padding = jsonNode.style.padding;
      component.paddingTop = padding.top ?? 0;
      component.paddingRight = padding.right ?? 0;
      component.paddingBottom = padding.bottom ?? 0;
      component.paddingLeft = padding.left ?? 0;
    }

    await applyCommonStyles(component as any, jsonNode);
    return component;
  }

  /**
   * Creates an instance of a registered component
   * If overrides are specified, detaches to a frame so children can be modified
   */
  export async function createInstance(
    jsonNode: Types.JSONNode,
    registry: Map<string, ComponentNode>,
  ): Promise<InstanceNode | FrameNode> {
    const componentId = jsonNode.instanceOf!;
    const component = registry.get(componentId);

    if (!component) {
      throw new Error(
        `Component '${componentId}' not found. Make sure the component is defined before its instances.`,
      );
    }

    const instance = component.createInstance();
    instance.name = jsonNode.name;
    instance.x = jsonNode.rect[0] || 0;
    instance.y = jsonNode.rect[1] || 0;

    // If overrides are specified, detach to frame so we can modify children
    if (jsonNode.overrides && Object.keys(jsonNode.overrides).length > 0) {
      const detachedFrame = instance.detachInstance();
      detachedFrame.name = jsonNode.name;
      await applyFrameOverrides(detachedFrame, jsonNode.overrides);
      return detachedFrame;
    }

    return instance;
  }

  /**
   * Applies overrides to a detached frame (formerly instance)
   */
  async function applyFrameOverrides(
    frame: FrameNode,
    overrides: Types.InstanceOverrides,
  ): Promise<void> {
    // Override text content by node name
    if (overrides.texts) {
      for (const [nodeName, content] of Object.entries(overrides.texts)) {
        const textNode = frame.findOne(
          (n) => n.name === nodeName && n.type === "TEXT",
        ) as TextNode | null;

        if (textNode) {
          try {
            const fontName = textNode.fontName;
            if (fontName !== figma.mixed) {
              await figma.loadFontAsync(fontName);
            }
            textNode.characters = content;
          } catch (e) {
            console.error(`Could not override text for '${nodeName}':`, e);
          }
        } else {
          console.warn(`Text node '${nodeName}' not found in '${frame.name}'`);
        }
      }
    }

    // Override visibility by node name
    if (overrides.visible) {
      for (const [nodeName, isVisible] of Object.entries(overrides.visible)) {
        const node = frame.findOne((n) => n.name === nodeName);
        if (node) {
          node.visible = isVisible;
        }
      }
    }
  }

  /**
   * Applies overrides to an instance
   */
  async function applyInstanceOverrides(
    instance: InstanceNode,
    overrides: Types.InstanceOverrides,
  ): Promise<void> {
    // Override text content by node name
    if (overrides.texts) {
      for (const [nodeName, content] of Object.entries(overrides.texts)) {
        // Find all text nodes and match by name
        const allNodes = instance.findAll((n) => n.type === "TEXT");
        const textNode = allNodes.find((n) => n.name === nodeName) as
          | TextNode
          | undefined;

        if (textNode) {
          try {
            // Load the font before modifying text
            const fontName = textNode.fontName;
            if (fontName !== figma.mixed) {
              await figma.loadFontAsync(fontName);
            }
            textNode.characters = content;
          } catch (e) {
            console.error(`Could not override text for '${nodeName}':`, e);
          }
        } else {
          console.warn(
            `Text node '${nodeName}' not found in instance '${instance.name}'. Available text nodes:`,
            allNodes.map((n) => n.name),
          );
        }
      }
    }

    // Override visibility by node name
    if (overrides.visible) {
      for (const [nodeName, isVisible] of Object.entries(overrides.visible)) {
        const node = instance.findOne((n) => n.name === nodeName);
        if (node) {
          node.visible = isVisible;
        }
      }
    }
  }

  /**
   * Creates an icon from Iconify API
   * Fetches SVG and converts to Figma vector
   */
  export async function createIcon(
    jsonNode: Types.JSONNode,
  ): Promise<FrameNode> {
    const iconConfig = jsonNode.icon;
    if (!iconConfig || !iconConfig.name) {
      throw new Error(
        `Icon node '${jsonNode.name}' requires icon.name property`,
      );
    }

    // Parse icon name (format: "prefix:name")
    const [prefix, name] = iconConfig.name.split(":");
    if (!prefix || !name) {
      throw new Error(
        `Invalid icon name '${iconConfig.name}'. Use format 'prefix:name' (e.g., 'mdi:home')`,
      );
    }

    // Fetch SVG from Iconify API
    const iconUrl = `https://api.iconify.design/${prefix}/${name}.svg`;
    let svgData: string;

    try {
      const response = await fetch(iconUrl);
      if (!response.ok) {
        throw new Error(`Icon '${iconConfig.name}' not found`);
      }
      svgData = await response.text();
    } catch (error) {
      throw new Error(
        `Failed to fetch icon '${iconConfig.name}': ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }

    // Create Figma node from SVG
    let iconFrame: FrameNode;
    try {
      const svgNode = figma.createNodeFromSvg(svgData);
      iconFrame = svgNode;
    } catch (error) {
      throw new Error(
        `Failed to create icon from SVG: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }

    // Set name and position
    iconFrame.name = jsonNode.name;
    iconFrame.x = jsonNode.rect[0] || 0;
    iconFrame.y = jsonNode.rect[1] || 0;

    // Resize icon to specified dimensions
    const targetWidth = jsonNode.rect[2] || 24;
    const targetHeight = jsonNode.rect[3] || 24;
    iconFrame.resize(targetWidth, targetHeight);

    // Apply color to all vector children
    if (iconConfig.color) {
      const fillColor: SolidPaint = {
        type: "SOLID",
        color: Converters.toFigmaColor(iconConfig.color),
        opacity: iconConfig.color.a ?? 1,
      };

      // Find all vector nodes and apply color
      const vectors = iconFrame.findAll(
        (node) => node.type === "VECTOR" || node.type === "BOOLEAN_OPERATION",
      );
      for (const vector of vectors) {
        if ("fills" in vector) {
          (vector as VectorNode).fills = [fillColor];
        }
      }
    }

    // Apply layout child properties if in auto-layout parent
    if (jsonNode.layoutChild) {
      applyLayoutChild(iconFrame, jsonNode.layoutChild);
    }

    // Apply constraints
    if (jsonNode.constraints) {
      applyConstraints(iconFrame, jsonNode.constraints);
    }

    return iconFrame;
  }

  /**
   * Factory function to create nodes
   */
  export async function createNode(
    jsonNode: Types.JSONNode,
  ): Promise<SceneNode> {
    switch (jsonNode.type) {
      case "frame":
        return await createFrame(jsonNode);
      case "component":
        return await createComponent(jsonNode);
      case "rectangle":
        return await createRectangle(jsonNode);
      case "text":
        return await createText(jsonNode);
      case "ellipse":
        return await createEllipse(jsonNode);
      case "line":
        return await createLine(jsonNode);
      case "icon":
        return await createIcon(jsonNode);
      default:
        throw new Error(`Unknown node type: ${jsonNode.type}`);
    }
  }
}
