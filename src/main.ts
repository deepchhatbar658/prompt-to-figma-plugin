// Main plugin logic

figma.showUI(__html__, { width: 480, height: 600 });

figma.ui.onmessage = async (msg: {
  type: string;
  json?: string;
  clearSelection?: boolean;
}) => {
  if (msg.type === "generate") {
    try {
      let input: Types.JSONInput;
      try {
        input = JSON.parse(msg.json || "");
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
