// Main plugin logic

figma.showUI(__html__, { width: 420, height: 640 });

// Message types from UI
interface PluginMessage {
  type: string;
  json?: Types.JSONInput;
  clearSelection?: boolean;
}

figma.ui.onmessage = async (msg: PluginMessage) => {
  // Handle AI-generated design rendering
  if (msg.type === "render-design") {
    try {
      const designJson = msg.json as Types.JSONInput;

      // Validate the JSON
      const validation = Validators.validateJSON(designJson);
      if (!validation.valid) {
        figma.ui.postMessage({
          type: "render-error",
          message:
            "Validation errors: " + validation.errors.slice(0, 3).join(", "),
        });
        return;
      }

      // Build the design
      const result = await Builders.buildHierarchy(designJson);
      figma.currentPage.selection = result.rootNodes as SceneNode[];
      figma.viewport.scrollAndZoomIntoView(result.rootNodes);

      // Get the root node name for the response
      const rootName =
        (designJson.nodes[0] && designJson.nodes[0].name) || "Design";

      figma.ui.postMessage({
        type: "render-success",
        designName: rootName,
        nodeCount: result.count,
      });
    } catch (error) {
      figma.ui.postMessage({
        type: "render-error",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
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
      let input: Types.JSONInput;
      try {
        input = JSON.parse((msg.json as unknown as string) || "");
      } catch (e) {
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

      figma.currentPage.selection = result.rootNodes as SceneNode[];
      figma.viewport.scrollAndZoomIntoView(result.rootNodes);

      figma.ui.postMessage({
        type: "success",
        message: `Successfully created ${result.count} node${
          result.count !== 1 ? "s" : ""
        }!`,
      });
    } catch (error) {
      figma.ui.postMessage({
        type: "error",
        message: `Error: ${
          error instanceof Error ? error.message : "Unknown error occurred"
        }`,
      });
    }
  }

  if (msg.type === "cancel") {
    figma.closePlugin();
  }
};
