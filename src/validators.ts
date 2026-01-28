// Validation logic

namespace Validators {
  /**
   * Validates a color object
   */
  export function validateColor(
    color: Types.NodeColor | null | undefined,
    path: string,
  ): string[] {
    const errors: string[] = [];
    if (!color) return errors;

    if (typeof color.r !== "number" || color.r < 0 || color.r > 1) {
      errors.push(`${path}.r must be a number between 0 and 1`);
    }
    if (typeof color.g !== "number" || color.g < 0 || color.g > 1) {
      errors.push(`${path}.g must be a number between 0 and 1`);
    }
    if (typeof color.b !== "number" || color.b < 0 || color.b > 1) {
      errors.push(`${path}.b must be a number between 0 and 1`);
    }
    if (
      color.a !== undefined &&
      (typeof color.a !== "number" || color.a < 0 || color.a > 1)
    ) {
      errors.push(`${path}.a must be a number between 0 and 1`);
    }

    return errors;
  }

  /**
   * Validates Auto Layout configuration
   */
  export function validateAutoLayout(
    autoLayout: Types.AutoLayout | undefined,
    prefix: string,
  ): string[] {
    const errors: string[] = [];
    if (!autoLayout) return errors;

    const validModes = ["NONE", "HORIZONTAL", "VERTICAL"];
    if (autoLayout.mode && !validModes.includes(autoLayout.mode)) {
      errors.push(
        `${prefix}.autoLayout.mode must be one of: ${validModes.join(", ")}`,
      );
    }

    const validPrimaryAlign = ["MIN", "CENTER", "MAX", "SPACE_BETWEEN"];
    if (
      autoLayout.primaryAxisAlign &&
      !validPrimaryAlign.includes(autoLayout.primaryAxisAlign)
    ) {
      errors.push(
        `${prefix}.autoLayout.primaryAxisAlign must be one of: ${validPrimaryAlign.join(", ")}`,
      );
    }

    const validCounterAlign = ["MIN", "CENTER", "MAX", "BASELINE", "STRETCH"];
    if (
      autoLayout.counterAxisAlign &&
      !validCounterAlign.includes(autoLayout.counterAxisAlign)
    ) {
      errors.push(
        `${prefix}.autoLayout.counterAxisAlign must be one of: ${validCounterAlign.join(", ")}`,
      );
    }

    const validSizing = ["FIXED", "AUTO"];
    if (
      autoLayout.primaryAxisSizing &&
      !validSizing.includes(autoLayout.primaryAxisSizing)
    ) {
      errors.push(
        `${prefix}.autoLayout.primaryAxisSizing must be one of: ${validSizing.join(", ")}`,
      );
    }
    if (
      autoLayout.counterAxisSizing &&
      !validSizing.includes(autoLayout.counterAxisSizing)
    ) {
      errors.push(
        `${prefix}.autoLayout.counterAxisSizing must be one of: ${validSizing.join(", ")}`,
      );
    }

    return errors;
  }

  /**
   * Validates Constraints configuration
   */
  export function validateConstraints(
    constraints: Types.Constraints | undefined,
    prefix: string,
  ): string[] {
    const errors: string[] = [];
    if (!constraints) return errors;

    const validValues = ["MIN", "CENTER", "MAX", "STRETCH", "SCALE"];
    if (
      constraints.horizontal &&
      !validValues.includes(constraints.horizontal)
    ) {
      errors.push(
        `${prefix}.constraints.horizontal must be one of: ${validValues.join(", ")}`,
      );
    }
    if (constraints.vertical && !validValues.includes(constraints.vertical)) {
      errors.push(
        `${prefix}.constraints.vertical must be one of: ${validValues.join(", ")}`,
      );
    }

    return errors;
  }

  /**
   * Validates a single JSON node
   */
  export function validateNode(node: Types.JSONNode, index: number): string[] {
    const errors: string[] = [];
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
      errors.push(
        `${prefix}.rect must be an array with at least 4 elements [x, y, width, height]`,
      );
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
    if (
      node.type === "text" &&
      (!node.text || typeof node.text.content !== "string")
    ) {
      errors.push(`${prefix}.text.content is required for text nodes`);
    }

    // Icon node validation
    if (node.type === "icon") {
      if (!node.icon || !node.icon.name) {
        errors.push(`${prefix}.icon.name is required for icon nodes`);
      } else if (!node.icon.name.includes(":")) {
        errors.push(
          `${prefix}.icon.name must be in format 'prefix:name' (e.g., 'mdi:home')`,
        );
      }
      if (node.icon?.color) {
        errors.push(...validateColor(node.icon.color, `${prefix}.icon.color`));
      }
    }

    // Style color validations
    if (node.style?.stroke?.color) {
      errors.push(
        ...validateColor(
          node.style.stroke.color,
          `${prefix}.style.stroke.color`,
        ),
      );
    }

    if (node.style?.backgrounds) {
      node.style.backgrounds.forEach((bg, bgIndex) => {
        if (bg.color) {
          errors.push(
            ...validateColor(
              bg.color,
              `${prefix}.style.backgrounds[${bgIndex}].color`,
            ),
          );
        }
      });
    }

    if (node.text?.color) {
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
    if (node.text?.textDecoration) {
      const validDecorations = ["NONE", "UNDERLINE", "STRIKETHROUGH"];
      if (!validDecorations.includes(node.text.textDecoration)) {
        errors.push(
          `${prefix}.text.textDecoration must be one of: ${validDecorations.join(", ")}`,
        );
      }
    }

    if (node.text?.textCase) {
      const validCases = ["ORIGINAL", "UPPER", "LOWER", "TITLE"];
      if (!validCases.includes(node.text.textCase)) {
        errors.push(
          `${prefix}.text.textCase must be one of: ${validCases.join(", ")}`,
        );
      }
    }

    if (node.text?.textAutoResize) {
      const validModes = ["NONE", "WIDTH_AND_HEIGHT", "HEIGHT", "TRUNCATE"];
      if (!validModes.includes(node.text.textAutoResize)) {
        errors.push(
          `${prefix}.text.textAutoResize must be one of: ${validModes.join(", ")}`,
        );
      }
    }

    if (node.text?.verticalAlign) {
      const validAligns = ["TOP", "CENTER", "BOTTOM"];
      if (!validAligns.includes(node.text.verticalAlign)) {
        errors.push(
          `${prefix}.text.verticalAlign must be one of: ${validAligns.join(", ")}`,
        );
      }
    }

    // Image background scaleMode validation
    if (node.style?.backgrounds) {
      node.style.backgrounds.forEach((bg, bgIndex) => {
        if (bg.type === "IMAGE" && bg.scaleMode) {
          const validModes = ["FILL", "FIT", "CROP", "TILE"];
          if (!validModes.includes(bg.scaleMode)) {
            errors.push(
              `${prefix}.style.backgrounds[${bgIndex}].scaleMode must be one of: ${validModes.join(", ")}`,
            );
          }
        }
      });
    }

    return errors;
  }

  /**
   * Validates the entire JSON input
   */
  export function validateJSON(input: Types.JSONInput): Types.ValidationResult {
    const errors: string[] = [];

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
      if (
        node.parentId !== -1 &&
        node.parentId !== 0 &&
        !nodeIds.has(node.parentId)
      ) {
        errors.push(
          `nodes[${index}].parentId (${node.parentId}) references a non-existent node`,
        );
      }
      if (node.parentId === node.id) {
        errors.push(
          `nodes[${index}] has circular reference (parentId equals id)`,
        );
      }
    });

    return { valid: errors.length === 0, errors };
  }
}
