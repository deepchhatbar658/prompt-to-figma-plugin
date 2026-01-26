# JSON to Design Converter - Figma Plugin

A Figma plugin that converts structured JSON input into Figma design elements with complete styling and hierarchy support.

## Features

- **Multiple Node Types**: Create frames, rectangles, text, ellipses, lines, and icons
- **Full Styling Support**: Backgrounds, strokes, effects, opacity, blend modes, and more
- **Hierarchy Building**: Automatic parent-child relationship handling
- **Validation**: Comprehensive JSON validation with helpful error messages
- **Premium UI**: Modern, dark-themed interface

## Installation

### Development Setup

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Build the plugin**:

   ```bash
   npm run build
   ```

   Or watch for changes:

   ```bash
   npm run watch
   ```

3. **Import into Figma**:
   - Open Figma Desktop
   - Go to **Plugins → Development → Import plugin from manifest**
   - Select the `manifest.json` file from this directory

## JSON Format

```json
{
  "nodes": [
    {
      "id": 1,
      "depth": 0,
      "parentId": -1,
      "name": "Frame Name",
      "order": 0,
      "type": "frame",
      "rect": [x, y, width, height],
      "style": { ... },
      "text": { ... }
    }
  ]
}
```

### Node Properties

| Property   | Type   | Required | Description                                                                      |
| ---------- | ------ | -------- | -------------------------------------------------------------------------------- |
| `id`       | number | ✓        | Unique node identifier                                                           |
| `depth`    | number | ✓        | Nesting depth (0 = root)                                                         |
| `parentId` | number | ✓        | Parent node ID (-1 for root nodes)                                               |
| `name`     | string | ✓        | Node name in Figma                                                               |
| `order`    | number | ✓        | Sibling order                                                                    |
| `type`     | string | ✓        | `frame`, `rectangle`, `text`, `ellipse`, `line`, `icon`, `component`, `instance` |
| `rect`     | array  | ✓        | `[x, y, width, height]`                                                          |
| `style`    | object |          | Styling options                                                                  |
| `text`     | object |          | Text-specific options (for text nodes)                                           |

### Style Properties

```json
{
  "style": {
    "radius": {
      "topLeft": 8,
      "topRight": 8,
      "bottomLeft": 8,
      "bottomRight": 8
    },
    "backgrounds": [
      { "type": "SOLID", "color": { "r": 0.29, "g": 0.56, "b": 0.88, "a": 1 } }
    ],
    "stroke": {
      "color": { "r": 0.8, "g": 0.8, "b": 0.8, "a": 1 },
      "weight": 1
    },
    "effects": [
      {
        "type": "DROP_SHADOW",
        "color": { "r": 0, "g": 0, "b": 0, "a": 0.25 },
        "offset": { "x": 0, "y": 4 },
        "radius": 8
      }
    ],
    "opacity": 1,
    "blendMode": "NORMAL",
    "clipsContent": true
  }
}
```

### Text Properties

```json
{
  "text": {
    "content": "Hello World",
    "fontSize": 16,
    "fontFamily": "Inter",
    "fontWeight": "Medium",
    "lineHeight": 24,
    "letterSpacing": 0,
    "textAlign": "left",
    "color": { "r": 1, "g": 1, "b": 1, "a": 1 }
  }
}
```

### Auto Layout Properties (NEW)

Enable responsive, production-ready layouts with Auto Layout:

```json
{
  "autoLayout": {
    "mode": "VERTICAL",
    "spacing": 16,
    "padding": { "top": 24, "right": 24, "bottom": 24, "left": 24 },
    "primaryAxisAlign": "MIN",
    "counterAxisAlign": "CENTER",
    "primaryAxisSizing": "AUTO",
    "counterAxisSizing": "FIXED",
    "wrap": false
  }
}
```

| Property            | Type    | Values                                  | Description                       |
| ------------------- | ------- | --------------------------------------- | --------------------------------- |
| `mode`              | string  | `NONE`, `HORIZONTAL`, `VERTICAL`        | Layout direction                  |
| `spacing`           | number  | >= 0                                    | Gap between children              |
| `padding`           | object  | `{top, right, bottom, left}`            | Inner padding                     |
| `primaryAxisAlign`  | string  | `MIN`, `CENTER`, `MAX`, `SPACE_BETWEEN` | Alignment along main axis         |
| `counterAxisAlign`  | string  | `MIN`, `CENTER`, `MAX`, `BASELINE`      | Alignment along cross axis        |
| `primaryAxisSizing` | string  | `FIXED`, `AUTO` (HUG)                   | How main axis size is determined  |
| `counterAxisSizing` | string  | `FIXED`, `AUTO` (HUG)                   | How cross axis size is determined |
| `wrap`              | boolean | `true`, `false`                         | Enable wrapping                   |

### Layout Child Properties (NEW)

Control how children behave inside Auto Layout frames:

```json
{
  "layoutChild": {
    "layoutAlign": "STRETCH",
    "layoutGrow": 1
  }
}
```

| Property      | Type   | Values                                       | Description                   |
| ------------- | ------ | -------------------------------------------- | ----------------------------- |
| `layoutAlign` | string | `INHERIT`, `STRETCH`, `MIN`, `CENTER`, `MAX` | Cross-axis alignment override |
| `layoutGrow`  | number | `0` (fixed) or `1` (fill)                    | Fill remaining space          |

### Constraints Properties (NEW)

For non-auto-layout frames, control how children resize:

```json
{
  "constraints": {
    "horizontal": "STRETCH",
    "vertical": "MIN"
  }
}
```

| Property     | Type   | Values                                     | Description           |
| ------------ | ------ | ------------------------------------------ | --------------------- |
| `horizontal` | string | `MIN`, `CENTER`, `MAX`, `STRETCH`, `SCALE` | Horizontal constraint |
| `vertical`   | string | `MIN`, `CENTER`, `MAX`, `STRETCH`, `SCALE` | Vertical constraint   |

### Image Fills (NEW)

Load images from URLs into your designs:

```json
{
  "style": {
    "backgrounds": [
      {
        "type": "IMAGE",
        "imageUrl": "https://picsum.photos/400/300",
        "scaleMode": "FILL"
      }
    ]
  }
}
```

| Property    | Type   | Values                        | Description                  |
| ----------- | ------ | ----------------------------- | ---------------------------- |
| `type`      | string | `IMAGE`                       | Must be IMAGE for image fill |
| `imageUrl`  | string | Valid HTTPS URL               | URL to load image from       |
| `scaleMode` | string | `FILL`, `FIT`, `CROP`, `TILE` | How image scales in frame    |

### Enhanced Text Properties (NEW)

Additional text formatting options:

```json
{
  "text": {
    "content": "hello world",
    "textDecoration": "UNDERLINE",
    "textCase": "UPPER",
    "paragraphSpacing": 12,
    "textAutoResize": "HEIGHT",
    "verticalAlign": "CENTER"
  }
}
```

| Property           | Type   | Values                                           | Description              |
| ------------------ | ------ | ------------------------------------------------ | ------------------------ |
| `textDecoration`   | string | `NONE`, `UNDERLINE`, `STRIKETHROUGH`             | Text decoration style    |
| `textCase`         | string | `ORIGINAL`, `UPPER`, `LOWER`, `TITLE`            | Text case transformation |
| `paragraphSpacing` | number | >= 0                                             | Space between paragraphs |
| `textAutoResize`   | string | `NONE`, `WIDTH_AND_HEIGHT`, `HEIGHT`, `TRUNCATE` | Text box resize behavior |
| `verticalAlign`    | string | `TOP`, `CENTER`, `BOTTOM`                        | Vertical text alignment  |

### Components & Instances (NEW)

Create reusable components and instances with overrides:

**Define a Component:**

```json
{
  "type": "component",
  "componentId": "btn-primary",
  "name": "Primary Button",
  ...
}
```

**Create Instances:**

```json
{
  "type": "instance",
  "instanceOf": "btn-primary",
  "name": "Submit Button",
  "rect": [100, 200, 140, 48],
  "overrides": {
    "texts": { "Label": "Submit" },
    "visible": { "Icon": false }
  }
}
```

| Property      | Type   | Required | Description                           |
| ------------- | ------ | -------- | ------------------------------------- |
| `type`        | string | Yes      | `"component"` or `"instance"`         |
| `componentId` | string | Yes\*    | Unique ID for component (\*component) |
| `instanceOf`  | string | Yes\*    | Reference to componentId (\*instance) |
| `overrides`   | object | No       | Override texts/visibility             |

**Override Types:**

- `texts`: `{ "NodeName": "New Text" }` - Override text content
- `visible`: `{ "NodeName": false }` - Hide/show elements

### Icons (NEW)

Insert icons from [Iconify](https://icon-sets.iconify.design/) (150,000+ icons):

```json
{
  "type": "icon",
  "name": "Home Icon",
  "rect": [0, 0, 24, 24],
  "icon": {
    "name": "mdi:home",
    "color": { "r": 1, "g": 1, "b": 1, "a": 1 }
  }
}
```

| Property     | Type   | Required | Description                                     |
| ------------ | ------ | -------- | ----------------------------------------------- |
| `icon.name`  | string | Yes      | Icon in `prefix:name` format (e.g., `mdi:home`) |
| `icon.color` | object | No       | Icon fill color (defaults to black)             |

**Popular Icon Sets:**

| Prefix      | Name                                                           |
| ----------- | -------------------------------------------------------------- |
| `mdi`       | [Material Design Icons](https://icon-sets.iconify.design/mdi/) |
| `lucide`    | [Lucide](https://icon-sets.iconify.design/lucide/)             |
| `tabler`    | [Tabler Icons](https://icon-sets.iconify.design/tabler/)       |
| `heroicons` | [Heroicons](https://icon-sets.iconify.design/heroicons/)       |
| `phosphor`  | [Phosphor](https://icon-sets.iconify.design/ph/)               |
| `feather`   | [Feather](https://icon-sets.iconify.design/feather/)           |

## Example

```json
{
  "nodes": [
    {
      "id": 1,
      "depth": 0,
      "parentId": -1,
      "name": "Card",
      "order": 0,
      "type": "frame",
      "rect": [100, 100, 300, 200],
      "style": {
        "radius": 16,
        "backgrounds": [
          {
            "type": "SOLID",
            "color": { "r": 0.12, "g": 0.12, "b": 0.18, "a": 1 }
          }
        ],
        "effects": [
          {
            "type": "DROP_SHADOW",
            "color": { "r": 0, "g": 0, "b": 0, "a": 0.3 },
            "offset": { "x": 0, "y": 8 },
            "radius": 24
          }
        ]
      }
    },
    {
      "id": 2,
      "depth": 1,
      "parentId": 1,
      "name": "Title",
      "order": 0,
      "type": "text",
      "rect": [20, 20, 260, 32],
      "text": {
        "content": "Welcome",
        "fontSize": 24,
        "fontFamily": "Inter",
        "fontWeight": "Bold",
        "color": { "r": 1, "g": 1, "b": 1, "a": 1 }
      }
    }
  ]
}
```

## Color Format

All colors use the **0-1 range** (not 0-255):

```json
{ "r": 0.29, "g": 0.565, "b": 0.886, "a": 1 }
```

## Supported Effect Types

- `DROP_SHADOW` - External shadow
- `INNER_SHADOW` - Internal shadow
- `LAYER_BLUR` - Gaussian blur on layer
- `BACKGROUND_BLUR` - Blur behind transparent areas

## Supported Blend Modes

`NORMAL`, `DARKEN`, `MULTIPLY`, `COLOR_BURN`, `LIGHTEN`, `SCREEN`, `COLOR_DODGE`, `OVERLAY`, `SOFT_LIGHT`, `HARD_LIGHT`, `DIFFERENCE`, `EXCLUSION`, `HUE`, `SATURATION`, `COLOR`, `LUMINOSITY`

## License

MIT
