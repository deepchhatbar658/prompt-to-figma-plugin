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
    const validTypes = ["frame", "rectangle", "text", "ellipse", "line"];
    if (!validTypes.includes(node.type)) {
      errors.push(`${prefix}.type must be one of: ${validTypes.join(", ")}`);
    }

    // Rect validation
    if (!Array.isArray(node.rect) || node.rect.length < 4) {
      errors.push(
        `${prefix}.rect must be an array with at least 4 elements [x, y, width, height]`,
      );
    }

    // Text node validation
    if (
      node.type === "text" &&
      (!node.text || typeof node.text.content !== "string")
    ) {
      errors.push(`${prefix}.text.content is required for text nodes`);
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
