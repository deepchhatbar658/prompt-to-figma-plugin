// Hierarchy building logic

namespace Builders {
  // Component registry to store created components for instance creation
  const componentRegistry = new Map<string, ComponentNode>();

  /**
   * Clears the component registry (call before new builds)
   */
  export function clearComponentRegistry(): void {
    componentRegistry.clear();
  }

  /**
   * Gets the component registry
   */
  export function getComponentRegistry(): Map<string, ComponentNode> {
    return componentRegistry;
  }

  /**
   * Builds a hierarchy of Figma nodes from JSON input
   * Uses two-pass approach: builds components first, then instances
   */
  export async function buildHierarchy(
    input: Types.JSONInput,
  ): Promise<{ count: number; rootNodes: SceneNode[] }> {
    // Clear registry for fresh builds
    componentRegistry.clear();

    // Separate nodes into non-instances and instances
    const nonInstanceNodes = input.nodes.filter((n) => n.type !== "instance");
    const instanceNodes = input.nodes.filter((n) => n.type === "instance");

    // Sort non-instance nodes by depth then order
    const sortedNonInstances = [...nonInstanceNodes].sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      return a.order - b.order;
    });

    // Sort instance nodes by depth then order
    const sortedInstances = [...instanceNodes].sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      return a.order - b.order;
    });

    const nodeMap = new Map<number, SceneNode>();
    const rootNodes: SceneNode[] = [];

    // PASS 1: Build all non-instance nodes (components, frames, etc.)
    for (const jsonNode of sortedNonInstances) {
      const figmaNode = await Creators.createNode(jsonNode);
      nodeMap.set(jsonNode.id, figmaNode);

      // Register components for later instance creation
      if (jsonNode.type === "component" && jsonNode.componentId) {
        componentRegistry.set(jsonNode.componentId, figmaNode as ComponentNode);
      }

      if (jsonNode.parentId === -1 || jsonNode.parentId === 0) {
        figma.currentPage.appendChild(figmaNode);
        rootNodes.push(figmaNode);
      } else {
        const parent = nodeMap.get(jsonNode.parentId);
        if (parent && "appendChild" in parent) {
          const parentFrame = parent as FrameNode;
          parentFrame.appendChild(figmaNode);

          // Only set position if parent is NOT auto-layout
          if (parentFrame.layoutMode === "NONE") {
            figmaNode.x = jsonNode.rect[0] || 0;
            figmaNode.y = jsonNode.rect[1] || 0;

            if (jsonNode.constraints && "constraints" in figmaNode) {
              Creators.applyConstraints(
                figmaNode as SceneNode & ConstraintMixin,
                jsonNode.constraints,
              );
            }
          } else {
            // Parent has auto-layout - apply layout child settings
            if (jsonNode.layoutChild) {
              Creators.applyLayoutChild(figmaNode, jsonNode.layoutChild);
            }

            // Check if parent wants STRETCH for all children
            const parentJsonNode = input.nodes.find(
              (n) => n.id === jsonNode.parentId,
            );
            if (parentJsonNode?.autoLayout?.counterAxisAlign === "STRETCH") {
              // Apply STRETCH to child if not already set via layoutChild
              if (
                !jsonNode.layoutChild?.layoutAlign &&
                "layoutAlign" in figmaNode
              ) {
                (figmaNode as any).layoutAlign = "STRETCH";
              }
            }
          }
        } else {
          figma.currentPage.appendChild(figmaNode);
          rootNodes.push(figmaNode);
        }
      }
    }

    // PASS 2: Build all instance nodes (components are now complete with children)
    for (const jsonNode of sortedInstances) {
      const figmaNode = await Creators.createInstance(
        jsonNode,
        componentRegistry,
      );
      nodeMap.set(jsonNode.id, figmaNode);

      if (jsonNode.parentId === -1 || jsonNode.parentId === 0) {
        figma.currentPage.appendChild(figmaNode);
        rootNodes.push(figmaNode);
      } else {
        const parent = nodeMap.get(jsonNode.parentId);
        if (parent && "appendChild" in parent) {
          const parentFrame = parent as FrameNode;
          parentFrame.appendChild(figmaNode);

          if (parentFrame.layoutMode === "NONE") {
            figmaNode.x = jsonNode.rect[0] || 0;
            figmaNode.y = jsonNode.rect[1] || 0;

            if (jsonNode.constraints && "constraints" in figmaNode) {
              Creators.applyConstraints(
                figmaNode as SceneNode & ConstraintMixin,
                jsonNode.constraints,
              );
            }
          } else {
            // Parent has auto-layout - apply layout child settings
            if (jsonNode.layoutChild) {
              Creators.applyLayoutChild(figmaNode, jsonNode.layoutChild);
            }

            // Check if parent wants STRETCH for all children
            const parentJsonNode = input.nodes.find(
              (n) => n.id === jsonNode.parentId,
            );
            if (parentJsonNode?.autoLayout?.counterAxisAlign === "STRETCH") {
              if (
                !jsonNode.layoutChild?.layoutAlign &&
                "layoutAlign" in figmaNode
              ) {
                (figmaNode as any).layoutAlign = "STRETCH";
              }
            }
          }
        } else {
          figma.currentPage.appendChild(figmaNode);
          rootNodes.push(figmaNode);
        }
      }
    }

    return { count: input.nodes.length, rootNodes };
  }
}
