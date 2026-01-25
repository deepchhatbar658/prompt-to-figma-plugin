// Main plugin logic
import { validateJSON } from "./validators";
import { buildHierarchy } from "./builders/hierarchy.builder";
// Show plugin UI
figma.showUI(__html__, { width: 480, height: 600 });
// Handle messages from UI
figma.ui.onmessage = async (msg) => {
    if (msg.type === "generate") {
        try {
            // Parse JSON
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
            // Validate JSON structure
            const validation = validateJSON(input);
            if (!validation.valid) {
                figma.ui.postMessage({
                    type: "error",
                    message: "Validation errors:\n• " + validation.errors.join("\n• "),
                });
                return;
            }
            // Clear selection if requested
            if (msg.clearSelection) {
                figma.currentPage.selection = [];
            }
            // Build the design hierarchy
            const result = await buildHierarchy(input);
            // Select the created root nodes
            figma.currentPage.selection = result.rootNodes;
            // Zoom to fit the new design
            figma.viewport.scrollAndZoomIntoView(result.rootNodes);
            // Send success message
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
