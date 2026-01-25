// Hierarchy building logic

namespace Builders {
  /**
   * Builds a hierarchy of Figma nodes from JSON input
   */
  export async function buildHierarchy(
    input: Types.JSONInput,
  ): Promise<{ count: number; rootNodes: SceneNode[] }> {
    const sortedNodes = [...input.nodes].sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      return a.order - b.order;
    });

    const nodeMap = new Map<number, SceneNode>();
    const rootNodes: SceneNode[] = [];

    for (const jsonNode of sortedNodes) {
      const figmaNode = await Creators.createNode(jsonNode);
      nodeMap.set(jsonNode.id, figmaNode);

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

            // Apply constraints for non-auto-layout children
            if (jsonNode.constraints && "constraints" in figmaNode) {
              Creators.applyConstraints(
                figmaNode as SceneNode & ConstraintMixin,
                jsonNode.constraints,
              );
            }
          } else {
            // Apply layout child properties for auto-layout children
            if (jsonNode.layoutChild) {
              Creators.applyLayoutChild(figmaNode, jsonNode.layoutChild);
            }
          }
        } else {
          figma.currentPage.appendChild(figmaNode);
          rootNodes.push(figmaNode);
        }
      }
    }

    return { count: sortedNodes.length, rootNodes };
  }
}
