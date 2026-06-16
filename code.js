"use strict";
// Hierarchy building logic
var Builders;
(function (Builders) {
    // Component registry to store created components for instance creation
    const componentRegistry = new Map();
    /**
     * Clears the component registry (call before new builds)
     */
    function clearComponentRegistry() {
        componentRegistry.clear();
    }
    Builders.clearComponentRegistry = clearComponentRegistry;
    /**
     * Gets the component registry
     */
    function getComponentRegistry() {
        return componentRegistry;
    }
    Builders.getComponentRegistry = getComponentRegistry;
    /**
     * Builds a hierarchy of Figma nodes from JSON input
     * Uses two-pass approach: builds components first, then instances
     */
    async function buildHierarchy(input) {
        var _a, _b, _c, _d;
        // Clear registry for fresh builds
        componentRegistry.clear();
        // Separate nodes into non-instances and instances
        const nonInstanceNodes = input.nodes.filter((n) => n.type !== "instance");
        const instanceNodes = input.nodes.filter((n) => n.type === "instance");
        // Sort non-instance nodes by depth then order
        const sortedNonInstances = [...nonInstanceNodes].sort((a, b) => {
            if (a.depth !== b.depth)
                return a.depth - b.depth;
            return a.order - b.order;
        });
        // Sort instance nodes by depth then order
        const sortedInstances = [...instanceNodes].sort((a, b) => {
            if (a.depth !== b.depth)
                return a.depth - b.depth;
            return a.order - b.order;
        });
        const nodeMap = new Map();
        const rootNodes = [];
        // PASS 1: Build all non-instance nodes (components, frames, etc.)
        for (const jsonNode of sortedNonInstances) {
            const figmaNode = await Creators.createNode(jsonNode);
            nodeMap.set(jsonNode.id, figmaNode);
            // Register components for later instance creation
            if (jsonNode.type === "component" && jsonNode.componentId) {
                componentRegistry.set(jsonNode.componentId, figmaNode);
            }
            if (jsonNode.parentId === -1 || jsonNode.parentId === 0) {
                figma.currentPage.appendChild(figmaNode);
                rootNodes.push(figmaNode);
            }
            else {
                const parent = nodeMap.get(jsonNode.parentId);
                if (parent && "appendChild" in parent) {
                    const parentFrame = parent;
                    parentFrame.appendChild(figmaNode);
                    // Only set position if parent is NOT auto-layout
                    if (parentFrame.layoutMode === "NONE") {
                        figmaNode.x = jsonNode.rect[0] || 0;
                        figmaNode.y = jsonNode.rect[1] || 0;
                        if (jsonNode.constraints && "constraints" in figmaNode) {
                            Creators.applyConstraints(figmaNode, jsonNode.constraints);
                        }
                    }
                    else {
                        // Parent has auto-layout - apply layout child settings
                        if (jsonNode.layoutChild) {
                            Creators.applyLayoutChild(figmaNode, jsonNode.layoutChild);
                        }
                        // Check if parent wants STRETCH for all children
                        const parentJsonNode = input.nodes.find((n) => n.id === jsonNode.parentId);
                        if (((_a = parentJsonNode === null || parentJsonNode === void 0 ? void 0 : parentJsonNode.autoLayout) === null || _a === void 0 ? void 0 : _a.counterAxisAlign) === "STRETCH") {
                            // Apply STRETCH to child if not already set via layoutChild
                            if (!((_b = jsonNode.layoutChild) === null || _b === void 0 ? void 0 : _b.layoutAlign) &&
                                "layoutAlign" in figmaNode) {
                                figmaNode.layoutAlign = "STRETCH";
                            }
                        }
                    }
                }
                else {
                    figma.currentPage.appendChild(figmaNode);
                    rootNodes.push(figmaNode);
                }
            }
        }
        // PASS 2: Build all instance nodes (components are now complete with children)
        for (const jsonNode of sortedInstances) {
            const figmaNode = await Creators.createInstance(jsonNode, componentRegistry);
            nodeMap.set(jsonNode.id, figmaNode);
            if (jsonNode.parentId === -1 || jsonNode.parentId === 0) {
                figma.currentPage.appendChild(figmaNode);
                rootNodes.push(figmaNode);
            }
            else {
                const parent = nodeMap.get(jsonNode.parentId);
                if (parent && "appendChild" in parent) {
                    const parentFrame = parent;
                    parentFrame.appendChild(figmaNode);
                    if (parentFrame.layoutMode === "NONE") {
                        figmaNode.x = jsonNode.rect[0] || 0;
                        figmaNode.y = jsonNode.rect[1] || 0;
                        if (jsonNode.constraints && "constraints" in figmaNode) {
                            Creators.applyConstraints(figmaNode, jsonNode.constraints);
                        }
                    }
                    else {
                        // Parent has auto-layout - apply layout child settings
                        if (jsonNode.layoutChild) {
                            Creators.applyLayoutChild(figmaNode, jsonNode.layoutChild);
                        }
                        // Check if parent wants STRETCH for all children
                        const parentJsonNode = input.nodes.find((n) => n.id === jsonNode.parentId);
                        if (((_c = parentJsonNode === null || parentJsonNode === void 0 ? void 0 : parentJsonNode.autoLayout) === null || _c === void 0 ? void 0 : _c.counterAxisAlign) === "STRETCH") {
                            if (!((_d = jsonNode.layoutChild) === null || _d === void 0 ? void 0 : _d.layoutAlign) &&
                                "layoutAlign" in figmaNode) {
                                figmaNode.layoutAlign = "STRETCH";
                            }
                        }
                    }
                }
                else {
                    figma.currentPage.appendChild(figmaNode);
                    rootNodes.push(figmaNode);
                }
            }
        }
        return { count: input.nodes.length, rootNodes };
    }
    Builders.buildHierarchy = buildHierarchy;
})(Builders || (Builders = {}));
// Conversion utilities
var Converters;
(function (Converters) {
    /**
     * Converts NodeColor to Figma RGB format
     */
    function toFigmaColor(color) {
        return {
            r: Math.max(0, Math.min(1, color.r)),
            g: Math.max(0, Math.min(1, color.g)),
            b: Math.max(0, Math.min(1, color.b)),
        };
    }
    Converters.toFigmaColor = toFigmaColor;
    /**
     * Converts NodeColor to Figma RGBA format
     */
    function toFigmaRGBA(color) {
        return Object.assign(Object.assign({}, toFigmaColor(color)), { a: color.a !== undefined ? Math.max(0, Math.min(1, color.a)) : 1 });
    }
    Converters.toFigmaRGBA = toFigmaRGBA;
    /**
     * Converts NodeBackground to Figma Paint
     */
    function convertBackground(bg) {
        var _a, _b;
        if (bg.type === "SOLID" && bg.color) {
            return {
                type: "SOLID",
                color: toFigmaColor(bg.color),
                opacity: (_b = (_a = bg.opacity) !== null && _a !== void 0 ? _a : bg.color.a) !== null && _b !== void 0 ? _b : 1,
            };
        }
        if ((bg.type === "GRADIENT_LINEAR" || bg.type === "GRADIENT_RADIAL") &&
            bg.gradientStops) {
            const gradientStops = bg.gradientStops.map((stop) => ({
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
    Converters.convertBackground = convertBackground;
    /**
     * Converts image URL to Figma ImagePaint (async)
     */
    async function convertImageFill(bg) {
        if (bg.type !== "IMAGE" || !bg.imageUrl)
            return null;
        try {
            const image = await figma.createImageAsync(bg.imageUrl);
            return {
                type: "IMAGE",
                imageHash: image.hash,
                scaleMode: bg.scaleMode || "FILL",
            };
        }
        catch (error) {
            console.warn(`Failed to load image: ${bg.imageUrl}`, error);
            return null;
        }
    }
    Converters.convertImageFill = convertImageFill;
    /**
     * Converts NodeEffect to Figma Effect
     */
    function convertEffect(effect) {
        var _a, _b, _c, _d;
        const baseEffect = {
            visible: (_a = effect.visible) !== null && _a !== void 0 ? _a : true,
        };
        if (effect.type === "DROP_SHADOW" || effect.type === "INNER_SHADOW") {
            return Object.assign(Object.assign({}, baseEffect), { type: effect.type, color: effect.color
                    ? toFigmaRGBA(effect.color)
                    : { r: 0, g: 0, b: 0, a: 0.25 }, offset: effect.offset || { x: 0, y: 4 }, radius: (_b = effect.radius) !== null && _b !== void 0 ? _b : 4, spread: (_c = effect.spread) !== null && _c !== void 0 ? _c : 0, blendMode: "NORMAL" });
        }
        if (effect.type === "LAYER_BLUR" || effect.type === "BACKGROUND_BLUR") {
            return Object.assign(Object.assign({}, baseEffect), { type: effect.type, radius: (_d = effect.radius) !== null && _d !== void 0 ? _d : 4, blurType: "NORMAL" });
        }
        return {
            type: "LAYER_BLUR",
            visible: false,
            radius: 0,
            blurType: "NORMAL",
        };
    }
    Converters.convertEffect = convertEffect;
    /**
     * Maps blend mode string to Figma BlendMode enum
     */
    function mapBlendMode(mode) {
        const modeMap = {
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
    Converters.mapBlendMode = mapBlendMode;
})(Converters || (Converters = {}));
// Node creation logic
var Creators;
(function (Creators) {
    /**
     * Applies common styles to a Figma node (async for image support)
     */
    async function applyCommonStyles(node, jsonNode) {
        var _a;
        const style = jsonNode.style;
        if (!style)
            return;
        // Apply backgrounds/fills (async for image support)
        if (style.backgrounds) {
            if (style.backgrounds.length > 0) {
                const fills = [];
                for (const bg of style.backgrounds) {
                    if (bg.type === "IMAGE" && bg.imageUrl) {
                        const imageFill = await Converters.convertImageFill(bg);
                        if (imageFill)
                            fills.push(imageFill);
                    }
                    else {
                        fills.push(Converters.convertBackground(bg));
                    }
                }
                if (fills.length > 0) {
                    node.fills = fills;
                }
            }
            else {
                // Empty backgrounds array means transparent (no fills)
                node.fills = [];
            }
        }
        // Apply stroke
        if (style.stroke) {
            if (style.stroke.color) {
                node.strokes = [
                    {
                        type: "SOLID",
                        color: Converters.toFigmaColor(style.stroke.color),
                        opacity: (_a = style.stroke.color.a) !== null && _a !== void 0 ? _a : 1,
                    },
                ];
            }
            if (style.stroke.weight !== undefined) {
                node.strokeWeight = style.stroke.weight;
            }
            if (style.stroke.individualStrokeWeights && "strokeTopWeight" in node) {
                const weights = style.stroke.individualStrokeWeights;
                const frameNode = node;
                if (weights.top !== undefined)
                    frameNode.strokeTopWeight = weights.top;
                if (weights.right !== undefined)
                    frameNode.strokeRightWeight = weights.right;
                if (weights.bottom !== undefined)
                    frameNode.strokeBottomWeight = weights.bottom;
                if (weights.left !== undefined)
                    frameNode.strokeLeftWeight = weights.left;
            }
        }
        // Apply effects
        if (style.effects) {
            if (style.effects.length > 0) {
                node.effects = style.effects.map(Converters.convertEffect);
            }
            else {
                // Empty effects array means no effects
                node.effects = [];
            }
        }
        // Apply opacity
        if (style.opacity !== undefined) {
            node.opacity = style.opacity;
        }
        // Apply blend mode
        if (style.blendMode) {
            node.blendMode = Converters.mapBlendMode(style.blendMode);
        }
        // Apply mask
        if (style.isMask && "isMask" in node) {
            node.isMask = true;
        }
    }
    Creators.applyCommonStyles = applyCommonStyles;
    /**
     * Applies corner radius to a node
     */
    function applyCornerRadius(node, style) {
        var _a, _b, _c, _d;
        if (style.radius === undefined)
            return;
        if (typeof style.radius === "number") {
            node.cornerRadius = style.radius;
        }
        else {
            node.topLeftRadius = (_a = style.radius.topLeft) !== null && _a !== void 0 ? _a : 0;
            node.topRightRadius = (_b = style.radius.topRight) !== null && _b !== void 0 ? _b : 0;
            node.bottomLeftRadius = (_c = style.radius.bottomLeft) !== null && _c !== void 0 ? _c : 0;
            node.bottomRightRadius = (_d = style.radius.bottomRight) !== null && _d !== void 0 ? _d : 0;
        }
    }
    Creators.applyCornerRadius = applyCornerRadius;
    /**
     * Applies Auto Layout configuration to a frame or component
     */
    function applyAutoLayout(frame, autoLayout) {
        var _a, _b, _c, _d;
        // Set layout mode
        frame.layoutMode =
            autoLayout.mode === "HORIZONTAL"
                ? "HORIZONTAL"
                : autoLayout.mode === "VERTICAL"
                    ? "VERTICAL"
                    : "NONE";
        if (frame.layoutMode === "NONE")
            return;
        // Spacing between items
        if (autoLayout.spacing !== undefined) {
            frame.itemSpacing = autoLayout.spacing;
        }
        // Padding
        if (autoLayout.padding) {
            frame.paddingTop = (_a = autoLayout.padding.top) !== null && _a !== void 0 ? _a : 0;
            frame.paddingRight = (_b = autoLayout.padding.right) !== null && _b !== void 0 ? _b : 0;
            frame.paddingBottom = (_c = autoLayout.padding.bottom) !== null && _c !== void 0 ? _c : 0;
            frame.paddingLeft = (_d = autoLayout.padding.left) !== null && _d !== void 0 ? _d : 0;
        }
        // Primary axis alignment (main axis)
        if (autoLayout.primaryAxisAlign) {
            const alignMap = {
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
            // Note: STRETCH is handled specially - it's applied to children, not the frame itself
            if (autoLayout.counterAxisAlign !== "STRETCH") {
                const alignMap = {
                    MIN: "MIN",
                    CENTER: "CENTER",
                    MAX: "MAX",
                    BASELINE: "BASELINE",
                };
                frame.counterAxisAlignItems =
                    alignMap[autoLayout.counterAxisAlign] || "MIN";
            }
            // STRETCH will be handled in builders.ts when adding children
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
    Creators.applyAutoLayout = applyAutoLayout;
    /**
     * Applies constraints to a node
     */
    function applyConstraints(node, constraints) {
        const horizontalMap = {
            MIN: "MIN",
            CENTER: "CENTER",
            MAX: "MAX",
            STRETCH: "STRETCH",
            SCALE: "SCALE",
        };
        const verticalMap = {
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
    Creators.applyConstraints = applyConstraints;
    /**
     * Applies layout child properties (for items inside auto-layout frames)
     */
    function applyLayoutChild(node, layoutChild) {
        if ("layoutAlign" in node) {
            if (layoutChild.layoutAlign) {
                node.layoutAlign = layoutChild.layoutAlign;
            }
            if (layoutChild.layoutGrow !== undefined) {
                node.layoutGrow = layoutChild.layoutGrow;
            }
        }
    }
    Creators.applyLayoutChild = applyLayoutChild;
    /**
     * Creates a Figma Frame node
     */
    async function createFrame(jsonNode) {
        var _a, _b, _c, _d, _e;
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
        }
        else if ((_a = jsonNode.style) === null || _a === void 0 ? void 0 : _a.padding) {
            // Only apply padding if NOT using Auto Layout
            const padding = jsonNode.style.padding;
            frame.paddingTop = (_b = padding.top) !== null && _b !== void 0 ? _b : 0;
            frame.paddingRight = (_c = padding.right) !== null && _c !== void 0 ? _c : 0;
            frame.paddingBottom = (_d = padding.bottom) !== null && _d !== void 0 ? _d : 0;
            frame.paddingLeft = (_e = padding.left) !== null && _e !== void 0 ? _e : 0;
        }
        // Apply constraints
        if (jsonNode.constraints) {
            applyConstraints(frame, jsonNode.constraints);
        }
        await applyCommonStyles(frame, jsonNode);
        return frame;
    }
    Creators.createFrame = createFrame;
    /**
     * Creates a Figma Rectangle node
     */
    async function createRectangle(jsonNode) {
        const rect = figma.createRectangle();
        rect.name = jsonNode.name;
        rect.x = jsonNode.rect[0] || 0;
        rect.y = jsonNode.rect[1] || 0;
        rect.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);
        if (jsonNode.style) {
            applyCornerRadius(rect, jsonNode.style);
        }
        await applyCommonStyles(rect, jsonNode);
        return rect;
    }
    Creators.createRectangle = createRectangle;
    /**
     * Creates a Figma Text node
     */
    async function createText(jsonNode) {
        var _a;
        const text = figma.createText();
        text.name = jsonNode.name;
        text.x = jsonNode.rect[0] || 0;
        text.y = jsonNode.rect[1] || 0;
        const textStyle = jsonNode.text;
        const fontFamily = (textStyle === null || textStyle === void 0 ? void 0 : textStyle.fontFamily) || "Inter";
        const fontWeight = (textStyle === null || textStyle === void 0 ? void 0 : textStyle.fontWeight) || "Regular";
        let fontStyle = "Regular";
        if (typeof fontWeight === "number") {
            if (fontWeight <= 100)
                fontStyle = "Thin";
            else if (fontWeight <= 200)
                fontStyle = "ExtraLight";
            else if (fontWeight <= 300)
                fontStyle = "Light";
            else if (fontWeight <= 400)
                fontStyle = "Regular";
            else if (fontWeight <= 500)
                fontStyle = "Medium";
            else if (fontWeight <= 600)
                fontStyle = "SemiBold";
            else if (fontWeight <= 700)
                fontStyle = "Bold";
            else if (fontWeight <= 800)
                fontStyle = "ExtraBold";
            else
                fontStyle = "Black";
        }
        else if (typeof fontWeight === "string") {
            fontStyle = fontWeight;
        }
        await figma.loadFontAsync({ family: "Inter", style: "Regular" });
        text.characters = (textStyle === null || textStyle === void 0 ? void 0 : textStyle.content) || "";
        let targetFont = { family: fontFamily, style: fontStyle };
        if (fontFamily !== "Inter" || fontStyle !== "Regular") {
            try {
                await figma.loadFontAsync(targetFont);
                text.fontName = targetFont;
            }
            catch (e) {
                console.warn(`Font "${fontFamily} ${fontStyle}" not found, using Inter Regular`);
            }
        }
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.fontSize) {
            text.fontSize = textStyle.fontSize;
        }
        if ((textStyle === null || textStyle === void 0 ? void 0 : textStyle.lineHeight) !== undefined) {
            if (typeof textStyle.lineHeight === "number") {
                text.lineHeight = { value: textStyle.lineHeight, unit: "PIXELS" };
            }
            else if (typeof textStyle.lineHeight === "object") {
                text.lineHeight = textStyle.lineHeight;
            }
        }
        if ((textStyle === null || textStyle === void 0 ? void 0 : textStyle.letterSpacing) !== undefined) {
            text.letterSpacing = { value: textStyle.letterSpacing, unit: "PIXELS" };
        }
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.textAlign) {
            const alignMap = {
                left: "LEFT",
                center: "CENTER",
                right: "RIGHT",
                justify: "JUSTIFIED",
                justified: "JUSTIFIED",
            };
            text.textAlignHorizontal =
                alignMap[textStyle.textAlign.toLowerCase()] || "LEFT";
        }
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.color) {
            text.fills = [
                {
                    type: "SOLID",
                    color: Converters.toFigmaColor(textStyle.color),
                    opacity: (_a = textStyle.color.a) !== null && _a !== void 0 ? _a : 1,
                },
            ];
        }
        // Enhanced text properties
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.textDecoration) {
            const decorationMap = {
                NONE: "NONE",
                UNDERLINE: "UNDERLINE",
                STRIKETHROUGH: "STRIKETHROUGH",
            };
            text.textDecoration = decorationMap[textStyle.textDecoration] || "NONE";
        }
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.textCase) {
            const caseMap = {
                ORIGINAL: "ORIGINAL",
                UPPER: "UPPER",
                LOWER: "LOWER",
                TITLE: "TITLE",
            };
            text.textCase = caseMap[textStyle.textCase] || "ORIGINAL";
        }
        if ((textStyle === null || textStyle === void 0 ? void 0 : textStyle.paragraphSpacing) !== undefined) {
            text.paragraphSpacing = textStyle.paragraphSpacing;
        }
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.textAutoResize) {
            const resizeMap = {
                NONE: "NONE",
                WIDTH_AND_HEIGHT: "WIDTH_AND_HEIGHT",
                HEIGHT: "HEIGHT",
                TRUNCATE: "TRUNCATE",
            };
            text.textAutoResize = resizeMap[textStyle.textAutoResize] || "NONE";
        }
        if (textStyle === null || textStyle === void 0 ? void 0 : textStyle.verticalAlign) {
            const verticalMap = {
                TOP: "TOP",
                CENTER: "CENTER",
                BOTTOM: "BOTTOM",
            };
            text.textAlignVertical = verticalMap[textStyle.verticalAlign] || "TOP";
        }
        if (jsonNode.rect[2] && jsonNode.rect[3]) {
            text.resize(jsonNode.rect[2], jsonNode.rect[3]);
        }
        await applyCommonStyles(text, jsonNode);
        return text;
    }
    Creators.createText = createText;
    /**
     * Creates a Figma Ellipse node
     */
    async function createEllipse(jsonNode) {
        const ellipse = figma.createEllipse();
        ellipse.name = jsonNode.name;
        ellipse.x = jsonNode.rect[0] || 0;
        ellipse.y = jsonNode.rect[1] || 0;
        ellipse.resize(jsonNode.rect[2] || 100, jsonNode.rect[3] || 100);
        await applyCommonStyles(ellipse, jsonNode);
        return ellipse;
    }
    Creators.createEllipse = createEllipse;
    /**
     * Creates a Figma Line node
     */
    async function createLine(jsonNode) {
        var _a, _b;
        const line = figma.createLine();
        line.name = jsonNode.name;
        line.x = jsonNode.rect[0] || 0;
        line.y = jsonNode.rect[1] || 0;
        const length = jsonNode.rect[2] || 100;
        line.resize(length, 0);
        if ((_b = (_a = jsonNode.style) === null || _a === void 0 ? void 0 : _a.transform) === null || _b === void 0 ? void 0 : _b.rotation) {
            line.rotation = jsonNode.style.transform.rotation;
        }
        await applyCommonStyles(line, jsonNode);
        return line;
    }
    Creators.createLine = createLine;
    /**
     * Creates a Figma Component node (similar to Frame but as a reusable component)
     */
    async function createComponent(jsonNode) {
        var _a, _b, _c, _d, _e;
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
        }
        else if ((_a = jsonNode.style) === null || _a === void 0 ? void 0 : _a.padding) {
            const padding = jsonNode.style.padding;
            component.paddingTop = (_b = padding.top) !== null && _b !== void 0 ? _b : 0;
            component.paddingRight = (_c = padding.right) !== null && _c !== void 0 ? _c : 0;
            component.paddingBottom = (_d = padding.bottom) !== null && _d !== void 0 ? _d : 0;
            component.paddingLeft = (_e = padding.left) !== null && _e !== void 0 ? _e : 0;
        }
        await applyCommonStyles(component, jsonNode);
        return component;
    }
    Creators.createComponent = createComponent;
    /**
     * Creates an instance of a registered component
     * If overrides are specified, detaches to a frame so children can be modified
     */
    async function createInstance(jsonNode, registry) {
        const componentId = jsonNode.instanceOf;
        const component = registry.get(componentId);
        if (!component) {
            throw new Error(`Component '${componentId}' not found. Make sure the component is defined before its instances.`);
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
    Creators.createInstance = createInstance;
    /**
     * Applies overrides to a detached frame (formerly instance)
     */
    async function applyFrameOverrides(frame, overrides) {
        // Override text content by node name
        if (overrides.texts) {
            for (const [nodeName, content] of Object.entries(overrides.texts)) {
                const textNode = frame.findOne((n) => n.name === nodeName && n.type === "TEXT");
                if (textNode) {
                    try {
                        const fontName = textNode.fontName;
                        if (fontName !== figma.mixed) {
                            await figma.loadFontAsync(fontName);
                        }
                        textNode.characters = content;
                    }
                    catch (e) {
                        console.error(`Could not override text for '${nodeName}':`, e);
                    }
                }
                else {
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
    // Note: Instance overrides are handled by detaching to frame and using applyFrameOverrides
    /**
     * Creates an icon from Iconify API
     * Fetches SVG and converts to Figma vector
     */
    async function createIcon(jsonNode) {
        var _a;
        const iconConfig = jsonNode.icon;
        if (!iconConfig || !iconConfig.name) {
            throw new Error(`Icon node '${jsonNode.name}' requires icon.name property`);
        }
        // Parse icon name (format: "prefix:name")
        const [prefix, name] = iconConfig.name.split(":");
        if (!prefix || !name) {
            throw new Error(`Invalid icon name '${iconConfig.name}'. Use format 'prefix:name' (e.g., 'mdi:home')`);
        }
        // Fetch SVG from Iconify API
        const iconUrl = `https://api.iconify.design/${prefix}/${name}.svg`;
        let svgData;
        try {
            const response = await fetch(iconUrl);
            if (!response.ok) {
                throw new Error(`Icon '${iconConfig.name}' not found`);
            }
            svgData = await response.text();
        }
        catch (error) {
            throw new Error(`Failed to fetch icon '${iconConfig.name}': ${error instanceof Error ? error.message : "Unknown error"}`);
        }
        // Create Figma node from SVG
        let iconFrame;
        try {
            const svgNode = figma.createNodeFromSvg(svgData);
            iconFrame = svgNode;
        }
        catch (error) {
            throw new Error(`Failed to create icon from SVG: ${error instanceof Error ? error.message : "Unknown error"}`);
        }
        // Set name and position
        iconFrame.name = jsonNode.name;
        iconFrame.x = jsonNode.rect[0] || 0;
        iconFrame.y = jsonNode.rect[1] || 0;
        // Clip content to prevent overflow
        iconFrame.clipsContent = true;
        // Resize icon to specified dimensions
        const targetWidth = jsonNode.rect[2] || 24;
        const targetHeight = jsonNode.rect[3] || 24;
        iconFrame.resize(targetWidth, targetHeight);
        // Apply color to all vector children
        if (iconConfig.color) {
            const fillColor = {
                type: "SOLID",
                color: Converters.toFigmaColor(iconConfig.color),
                opacity: (_a = iconConfig.color.a) !== null && _a !== void 0 ? _a : 1,
            };
            // Find all vector nodes and apply color
            const vectors = iconFrame.findAll((node) => node.type === "VECTOR" || node.type === "BOOLEAN_OPERATION");
            for (const vector of vectors) {
                if ("fills" in vector) {
                    vector.fills = [fillColor];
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
    Creators.createIcon = createIcon;
    /**
     * Factory function to create nodes
     */
    async function createNode(jsonNode) {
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
    Creators.createNode = createNode;
})(Creators || (Creators = {}));
// Main plugin logic
figma.showUI(__html__, { width: 420, height: 640 });
// Persistent storage for the API key.
// figma.clientStorage is the only Figma-supported way to persist data
// across plugin sessions from the UI iframe. window.localStorage is NOT
// reliable inside the plugin iframe (sandboxed origin, often ephemeral).
const CLIENT_STORAGE_KEY = "opencode_go_api_key";
const MODEL_STORAGE_KEY = "opencode_go_model";
async function handleStorageGet(key) {
    try {
        return await figma.clientStorage.getAsync(key);
    }
    catch (e) {
        console.error("[PromptToFigma] clientStorage.getAsync failed:", e);
        return undefined;
    }
}
async function handleStorageSet(key, value) {
    try {
        await figma.clientStorage.setAsync(key, value);
    }
    catch (e) {
        console.error("[PromptToFigma] clientStorage.setAsync failed:", e);
        throw e;
    }
}
async function handleStorageDelete(key) {
    try {
        await figma.clientStorage.deleteAsync(key);
    }
    catch (e) {
        console.error("[PromptToFigma] clientStorage.deleteAsync failed:", e);
    }
}
// ============================================
// OpenCode Go API caller (via Cloudflare Worker)
// ============================================
// The plugin UI iframe cannot reach opencode.ai directly because the
// browser enforces CORS preflight on cross-origin fetch, and OpenCode's
// gateway does not return Access-Control-Allow-Origin headers. We use
// a Cloudflare Worker proxy deployed at OPENCODE_PROXY_URL that adds
// the appropriate CORS headers and forwards requests to OpenCode.
// The main thread is no longer the primary escape — the proxy handles
// CORS so the UI could eventually call it directly if desired.
const OPENCODE_PROXY_URL = "https://prompt-to-figma-opencode-proxy.chhatbar.workers.dev";
const OPENCODE_GO_API_URL = OPENCODE_PROXY_URL + "/chat/completions";
async function callOpencode(args) {
    const body = Object.assign(Object.assign({ model: args.model, messages: [{ role: "system", content: args.systemPrompt }, ...args.messages], stream: false }, (args.temperature !== undefined ? { temperature: args.temperature } : {})), (args.maxTokens !== undefined ? { max_tokens: args.maxTokens } : {}));
    // Figma sandbox fetch: signature (url, init?) -> Promise<FetchResponse>
    const response = await fetch(OPENCODE_GO_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + args.apiKey,
            // Identify the plugin as the source of the request. Many LLM
            // gateways (OpenRouter, OpenCode, etc.) honor these for
            // attribution, abuse tracking, and per-app rate limits. The
            // value is the plugin name as it would appear in a web URL.
            "HTTP-Referer": "https://prompt-to-figma.plugin",
            "X-Title": "Prompt to Figma",
        },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const rawText = await response.text();
        let parsed = rawText;
        try {
            parsed = JSON.parse(rawText);
        }
        catch (_) {
            // keep as text
        }
        const serverMsg = (parsed && parsed.error && (parsed.error.message || parsed.error)) ||
            parsed.message ||
            (typeof parsed === "string" ? parsed : "") ||
            "HTTP " + response.status;
        throw new Error("API " + response.status + ": " + serverMsg);
    }
    const data = await response.json();
    const content = data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : "";
    const truncated = data.choices &&
        data.choices[0] &&
        data.choices[0].finish_reason === "length";
    return { content: String(content || ""), truncated: !!truncated, raw: data };
}
figma.ui.onmessage = async (msg) => {
    // -----------------------------------------------------------------
    // clientStorage bridge — UI asks main thread to read/write the key
    // because localStorage in the Figma plugin iframe is not persistent.
    // -----------------------------------------------------------------
    if (msg.type === "get-api-key") {
        const value = await handleStorageGet(CLIENT_STORAGE_KEY);
        figma.ui.postMessage({
            type: "get-api-key-result",
            requestId: msg.requestId,
            value: value || "",
        });
        return;
    }
    if (msg.type === "set-api-key") {
        try {
            await handleStorageSet(CLIENT_STORAGE_KEY, String(msg.value || ""));
            figma.ui.postMessage({
                type: "set-api-key-result",
                requestId: msg.requestId,
                ok: true,
            });
        }
        catch (e) {
            figma.ui.postMessage({
                type: "set-api-key-result",
                requestId: msg.requestId,
                ok: false,
                error: e instanceof Error ? e.message : "Unknown storage error",
            });
        }
        return;
    }
    if (msg.type === "delete-api-key") {
        await handleStorageDelete(CLIENT_STORAGE_KEY);
        figma.ui.postMessage({
            type: "delete-api-key-result",
            requestId: msg.requestId,
            ok: true,
        });
        return;
    }
    if (msg.type === "get-model") {
        const value = await handleStorageGet(MODEL_STORAGE_KEY);
        figma.ui.postMessage({
            type: "get-model-result",
            requestId: msg.requestId,
            value: value || "",
        });
        return;
    }
    if (msg.type === "set-model") {
        try {
            await handleStorageSet(MODEL_STORAGE_KEY, String(msg.value || ""));
            figma.ui.postMessage({
                type: "set-model-result",
                requestId: msg.requestId,
                ok: true,
            });
        }
        catch (e) {
            figma.ui.postMessage({
                type: "set-model-result",
                requestId: msg.requestId,
                ok: false,
                error: e instanceof Error ? e.message : "Unknown storage error",
            });
        }
        return;
    }
    // -----------------------------------------------------------------
    // OpenCode Go API proxy — UI sends the prompt, main thread fetches
    // the AI response (no CORS in the main thread sandbox).
    // -----------------------------------------------------------------
    if (msg.type === "call-opencode") {
        const requestId = msg.requestId || "no-id";
        try {
            if (!msg.apiKey) {
                throw new Error("API key is empty");
            }
            const result = await callOpencode({
                apiKey: String(msg.apiKey),
                model: String(msg.model || "deepseek-v4-flash"),
                systemPrompt: String(msg.systemPrompt || ""),
                messages: (msg.messages || []).map(function (m) {
                    const r = String(m.role || "user");
                    const role = r === "assistant" || r === "system" ? r : "user";
                    return { role: role, content: String(m.content || "") };
                }),
                temperature: msg.temperature,
                maxTokens: msg.maxTokens,
            });
            figma.ui.postMessage({
                type: "call-opencode-result",
                requestId: requestId,
                ok: true,
                content: result.content,
                truncated: result.truncated,
            });
        }
        catch (e) {
            const errMsg = e instanceof Error ? e.message : "Unknown API error";
            console.error("[PromptToFigma] call-opencode failed:", errMsg);
            figma.ui.postMessage({
                type: "call-opencode-result",
                requestId: requestId,
                ok: false,
                error: errMsg,
            });
        }
        return;
    }
    // -----------------------------------------------------------------
    // List models — fetches the live catalog from /v1/models (no auth
    // required). Used by the UI to populate the model dropdown so we
    // don't have to hardcode the list.
    // -----------------------------------------------------------------
    if (msg.type === "list-models") {
        const requestId = msg.requestId || "no-id";
        try {
            const response = await fetch(OPENCODE_PROXY_URL + "/models", { method: "GET" });
            if (!response.ok) {
                throw new Error("GET /v1/models failed: HTTP " + response.status);
            }
            const data = await response.json();
            const ids = [];
            if (data && Array.isArray(data.data)) {
                for (const m of data.data) {
                    if (m && typeof m.id === "string")
                        ids.push(m.id);
                }
            }
            figma.ui.postMessage({
                type: "list-models-result",
                requestId: requestId,
                ok: true,
                ids: ids,
            });
        }
        catch (e) {
            const errMsg = e instanceof Error ? e.message : "Failed to list models";
            console.error("[PromptToFigma] list-models failed:", errMsg);
            figma.ui.postMessage({
                type: "list-models-result",
                requestId: requestId,
                ok: false,
                error: errMsg,
            });
        }
        return;
    }
    // Handle AI-generated design rendering
    if (msg.type === "render-design") {
        try {
            const designJson = msg.json;
            // Validate the JSON
            const validation = Validators.validateJSON(designJson);
            if (!validation.valid) {
                figma.ui.postMessage({
                    type: "render-error",
                    message: "Validation errors: " + validation.errors.slice(0, 3).join(", "),
                });
                return;
            }
            // Build the design
            const result = await Builders.buildHierarchy(designJson);
            figma.currentPage.selection = result.rootNodes;
            figma.viewport.scrollAndZoomIntoView(result.rootNodes);
            // Get the root node name for the response
            const rootName = (designJson.nodes[0] && designJson.nodes[0].name) || "Design";
            figma.ui.postMessage({
                type: "render-success",
                designName: rootName,
                nodeCount: result.count,
            });
        }
        catch (error) {
            figma.ui.postMessage({
                type: "render-error",
                message: error instanceof Error ? error.message : "Unknown error occurred",
            });
        }
    }
    // Handle clear context
    if (msg.type === "clear-context") {
        console.log("Context cleared");
    }
    // Legacy: Handle direct JSON generation (for testing/backward compatibility)
    if (msg.type === "generate") {
        try {
            let input;
            try {
                input = JSON.parse(msg.json || "");
            }
            catch (e) {
                figma.ui.postMessage({
                    type: "error",
                    message: "Invalid JSON format. Please check your input.",
                });
                return;
            }
            const validation = Validators.validateJSON(input);
            if (!validation.valid) {
                figma.ui.postMessage({
                    type: "error",
                    message: "Validation errors:\n• " + validation.errors.join("\n• "),
                });
                return;
            }
            if (msg.clearSelection) {
                figma.currentPage.selection = [];
            }
            const result = await Builders.buildHierarchy(input);
            figma.currentPage.selection = result.rootNodes;
            figma.viewport.scrollAndZoomIntoView(result.rootNodes);
            figma.ui.postMessage({
                type: "success",
                message: `Successfully created ${result.count} node${result.count !== 1 ? "s" : ""}!`,
            });
        }
        catch (error) {
            figma.ui.postMessage({
                type: "error",
                message: `Error: ${error instanceof Error ? error.message : "Unknown error occurred"}`,
            });
        }
    }
    if (msg.type === "cancel") {
        figma.closePlugin();
    }
};
// Style-related type definitions
// Validation logic
var Validators;
(function (Validators) {
    /**
     * Validates a color object
     */
    function validateColor(color, path) {
        const errors = [];
        if (!color)
            return errors;
        if (typeof color.r !== "number" || color.r < 0 || color.r > 1) {
            errors.push(`${path}.r must be a number between 0 and 1`);
        }
        if (typeof color.g !== "number" || color.g < 0 || color.g > 1) {
            errors.push(`${path}.g must be a number between 0 and 1`);
        }
        if (typeof color.b !== "number" || color.b < 0 || color.b > 1) {
            errors.push(`${path}.b must be a number between 0 and 1`);
        }
        if (color.a !== undefined &&
            (typeof color.a !== "number" || color.a < 0 || color.a > 1)) {
            errors.push(`${path}.a must be a number between 0 and 1`);
        }
        return errors;
    }
    Validators.validateColor = validateColor;
    /**
     * Validates Auto Layout configuration
     */
    function validateAutoLayout(autoLayout, prefix) {
        const errors = [];
        if (!autoLayout)
            return errors;
        const validModes = ["NONE", "HORIZONTAL", "VERTICAL"];
        if (autoLayout.mode && !validModes.includes(autoLayout.mode)) {
            errors.push(`${prefix}.autoLayout.mode must be one of: ${validModes.join(", ")}`);
        }
        const validPrimaryAlign = ["MIN", "CENTER", "MAX", "SPACE_BETWEEN"];
        if (autoLayout.primaryAxisAlign &&
            !validPrimaryAlign.includes(autoLayout.primaryAxisAlign)) {
            errors.push(`${prefix}.autoLayout.primaryAxisAlign must be one of: ${validPrimaryAlign.join(", ")}`);
        }
        const validCounterAlign = ["MIN", "CENTER", "MAX", "BASELINE", "STRETCH"];
        if (autoLayout.counterAxisAlign &&
            !validCounterAlign.includes(autoLayout.counterAxisAlign)) {
            errors.push(`${prefix}.autoLayout.counterAxisAlign must be one of: ${validCounterAlign.join(", ")}`);
        }
        const validSizing = ["FIXED", "AUTO"];
        if (autoLayout.primaryAxisSizing &&
            !validSizing.includes(autoLayout.primaryAxisSizing)) {
            errors.push(`${prefix}.autoLayout.primaryAxisSizing must be one of: ${validSizing.join(", ")}`);
        }
        if (autoLayout.counterAxisSizing &&
            !validSizing.includes(autoLayout.counterAxisSizing)) {
            errors.push(`${prefix}.autoLayout.counterAxisSizing must be one of: ${validSizing.join(", ")}`);
        }
        return errors;
    }
    Validators.validateAutoLayout = validateAutoLayout;
    /**
     * Validates Constraints configuration
     */
    function validateConstraints(constraints, prefix) {
        const errors = [];
        if (!constraints)
            return errors;
        const validValues = ["MIN", "CENTER", "MAX", "STRETCH", "SCALE"];
        if (constraints.horizontal &&
            !validValues.includes(constraints.horizontal)) {
            errors.push(`${prefix}.constraints.horizontal must be one of: ${validValues.join(", ")}`);
        }
        if (constraints.vertical && !validValues.includes(constraints.vertical)) {
            errors.push(`${prefix}.constraints.vertical must be one of: ${validValues.join(", ")}`);
        }
        return errors;
    }
    Validators.validateConstraints = validateConstraints;
    /**
     * Validates a single JSON node
     */
    function validateNode(node, index) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
        const errors = [];
        const prefix = `nodes[${index}]`;
        // Required fields
        if (typeof node.id !== "number") {
            errors.push(`${prefix}.id is required and must be a number`);
        }
        if (typeof node.depth !== "number") {
            errors.push(`${prefix}.depth is required and must be a number`);
        }
        if (typeof node.parentId !== "number") {
            errors.push(`${prefix}.parentId is required and must be a number`);
        }
        if (typeof node.name !== "string") {
            errors.push(`${prefix}.name is required and must be a string`);
        }
        if (typeof node.order !== "number") {
            errors.push(`${prefix}.order is required and must be a number`);
        }
        // Node type validation
        const validTypes = [
            "frame",
            "rectangle",
            "text",
            "ellipse",
            "line",
            "component",
            "instance",
            "icon",
        ];
        if (!validTypes.includes(node.type)) {
            errors.push(`${prefix}.type must be one of: ${validTypes.join(", ")}`);
        }
        // Rect validation
        if (!Array.isArray(node.rect) || node.rect.length < 4) {
            errors.push(`${prefix}.rect must be an array with at least 4 elements [x, y, width, height]`);
        }
        // Component validation
        if (node.type === "component" && !node.componentId) {
            errors.push(`${prefix} component node requires 'componentId' property`);
        }
        // Instance validation
        if (node.type === "instance" && !node.instanceOf) {
            errors.push(`${prefix} instance node requires 'instanceOf' property`);
        }
        // Text node validation
        if (node.type === "text" &&
            (!node.text || typeof node.text.content !== "string")) {
            errors.push(`${prefix}.text.content is required for text nodes`);
        }
        // Icon node validation
        if (node.type === "icon") {
            if (!node.icon || !node.icon.name) {
                errors.push(`${prefix}.icon.name is required for icon nodes`);
            }
            else if (!node.icon.name.includes(":")) {
                errors.push(`${prefix}.icon.name must be in format 'prefix:name' (e.g., 'mdi:home')`);
            }
            if ((_a = node.icon) === null || _a === void 0 ? void 0 : _a.color) {
                errors.push(...validateColor(node.icon.color, `${prefix}.icon.color`));
            }
        }
        // Style color validations
        if ((_c = (_b = node.style) === null || _b === void 0 ? void 0 : _b.stroke) === null || _c === void 0 ? void 0 : _c.color) {
            errors.push(...validateColor(node.style.stroke.color, `${prefix}.style.stroke.color`));
        }
        if ((_d = node.style) === null || _d === void 0 ? void 0 : _d.backgrounds) {
            node.style.backgrounds.forEach((bg, bgIndex) => {
                if (bg.color) {
                    errors.push(...validateColor(bg.color, `${prefix}.style.backgrounds[${bgIndex}].color`));
                }
            });
        }
        if ((_e = node.text) === null || _e === void 0 ? void 0 : _e.color) {
            errors.push(...validateColor(node.text.color, `${prefix}.text.color`));
        }
        // Auto Layout validation
        if (node.autoLayout) {
            errors.push(...validateAutoLayout(node.autoLayout, prefix));
        }
        // Constraints validation
        if (node.constraints) {
            errors.push(...validateConstraints(node.constraints, prefix));
        }
        // Enhanced text properties validation
        if ((_f = node.text) === null || _f === void 0 ? void 0 : _f.textDecoration) {
            const validDecorations = ["NONE", "UNDERLINE", "STRIKETHROUGH"];
            if (!validDecorations.includes(node.text.textDecoration)) {
                errors.push(`${prefix}.text.textDecoration must be one of: ${validDecorations.join(", ")}`);
            }
        }
        if ((_g = node.text) === null || _g === void 0 ? void 0 : _g.textCase) {
            const validCases = ["ORIGINAL", "UPPER", "LOWER", "TITLE"];
            if (!validCases.includes(node.text.textCase)) {
                errors.push(`${prefix}.text.textCase must be one of: ${validCases.join(", ")}`);
            }
        }
        if ((_h = node.text) === null || _h === void 0 ? void 0 : _h.textAutoResize) {
            const validModes = ["NONE", "WIDTH_AND_HEIGHT", "HEIGHT", "TRUNCATE"];
            if (!validModes.includes(node.text.textAutoResize)) {
                errors.push(`${prefix}.text.textAutoResize must be one of: ${validModes.join(", ")}`);
            }
        }
        if ((_j = node.text) === null || _j === void 0 ? void 0 : _j.verticalAlign) {
            const validAligns = ["TOP", "CENTER", "BOTTOM"];
            if (!validAligns.includes(node.text.verticalAlign)) {
                errors.push(`${prefix}.text.verticalAlign must be one of: ${validAligns.join(", ")}`);
            }
        }
        // Image background scaleMode validation
        if ((_k = node.style) === null || _k === void 0 ? void 0 : _k.backgrounds) {
            node.style.backgrounds.forEach((bg, bgIndex) => {
                if (bg.type === "IMAGE" && bg.scaleMode) {
                    const validModes = ["FILL", "FIT", "CROP", "TILE"];
                    if (!validModes.includes(bg.scaleMode)) {
                        errors.push(`${prefix}.style.backgrounds[${bgIndex}].scaleMode must be one of: ${validModes.join(", ")}`);
                    }
                }
            });
        }
        return errors;
    }
    Validators.validateNode = validateNode;
    /**
     * Validates the entire JSON input
     */
    function validateJSON(input) {
        const errors = [];
        if (!input || typeof input !== "object") {
            return { valid: false, errors: ["Input must be a valid JSON object"] };
        }
        if (!Array.isArray(input.nodes)) {
            return { valid: false, errors: ['Input must contain a "nodes" array'] };
        }
        if (input.nodes.length === 0) {
            return { valid: false, errors: ["Nodes array cannot be empty"] };
        }
        // Validate each node
        input.nodes.forEach((node, index) => {
            errors.push(...validateNode(node, index));
        });
        // Check for circular references and missing parents
        const nodeIds = new Set(input.nodes.map((n) => n.id));
        input.nodes.forEach((node, index) => {
            if (node.parentId !== -1 &&
                node.parentId !== 0 &&
                !nodeIds.has(node.parentId)) {
                errors.push(`nodes[${index}].parentId (${node.parentId}) references a non-existent node`);
            }
            if (node.parentId === node.id) {
                errors.push(`nodes[${index}] has circular reference (parentId equals id)`);
            }
        });
        return { valid: errors.length === 0, errors };
    }
    Validators.validateJSON = validateJSON;
})(Validators || (Validators = {}));
