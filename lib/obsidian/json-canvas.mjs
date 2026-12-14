const MAX_CANVAS_BYTES = 1024 * 1024;
const MAX_NODES = 250;
const MAX_EDGES = 500;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const SIDES = new Set(["top", "right", "bottom", "left"]);
const ENDS = new Set(["none", "arrow"]);

function cleanText(value, limit = 4000) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/<\/?(?:script|iframe|object|embed|style|form)[^>]*>/gi, "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, limit);
}

function stableId(prefix, seed) {
  let hash = 0x811c9dc5;
  for (const char of String(seed)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return prefix + "-" + (hash >>> 0).toString(16).padStart(8, "0");
}

function safeHttpUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

export function validateJsonCanvas(value) {
  const errors = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, errors: ["Canvas root must be an object."] };
  }
  const nodes = value.nodes ?? [];
  const edges = value.edges ?? [];
  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    return { valid: false, errors: ["Canvas nodes and edges must be arrays when present."] };
  }
  if (nodes.length > MAX_NODES) errors.push("Canvas exceeds the 250-node limit.");
  if (edges.length > MAX_EDGES) errors.push("Canvas exceeds the 500-edge limit.");

  const nodeIds = new Set();
  for (const [index, node] of nodes.entries()) {
    const label = "node[" + index + "]";
    if (!node || typeof node !== "object" || Array.isArray(node)) {
      errors.push(label + " must be an object.");
      continue;
    }
    if (typeof node.id !== "string" || !ID_PATTERN.test(node.id)) errors.push(label + " has an invalid id.");
    else if (nodeIds.has(node.id)) errors.push(label + " duplicates id " + node.id + ".");
    else nodeIds.add(node.id);

    if (!["text", "file", "link", "group"].includes(node.type)) errors.push(label + " has an unsupported node type.");
    for (const key of ["x", "y", "width", "height"]) {
      if (!Number.isInteger(node[key])) errors.push(label + "." + key + " must be an integer.");
    }
    if (Number.isInteger(node.width) && (node.width < 40 || node.width > 10000)) errors.push(label + ".width is outside the supported range.");
    if (Number.isInteger(node.height) && (node.height < 40 || node.height > 10000)) errors.push(label + ".height is outside the supported range.");

    if (node.type === "text" && (typeof node.text !== "string" || node.text.length > 20000)) errors.push(label + " must contain text (maximum 20,000 characters).");
    if (node.type === "link" && !safeHttpUrl(node.url)) errors.push(label + " must use an HTTP(S) URL without embedded credentials.");
    if (node.type === "file") {
      if (typeof node.file !== "string" || !node.file || node.file.startsWith("/") || node.file.includes("\\") || node.file.split("/").includes("..")) {
        errors.push(label + " must use a relative vault file path without traversal.");
      }
    }
    if (node.type === "group" && node.background !== undefined) {
      const path = node.background;
      if (typeof path !== "string" || path.startsWith("/") || path.includes("\\") || path.split("/").includes("..")) errors.push(label + " has an unsafe group background path.");
    }
    if (node.color !== undefined && typeof node.color !== "string") errors.push(label + ".color must be a string.");
  }

  const edgeIds = new Set();
  for (const [index, edge] of edges.entries()) {
    const label = "edge[" + index + "]";
    if (!edge || typeof edge !== "object" || Array.isArray(edge)) {
      errors.push(label + " must be an object.");
      continue;
    }
    if (typeof edge.id !== "string" || !ID_PATTERN.test(edge.id)) errors.push(label + " has an invalid id.");
    else if (edgeIds.has(edge.id) || nodeIds.has(edge.id)) errors.push(label + " duplicates an existing id.");
    else edgeIds.add(edge.id);
    if (!nodeIds.has(edge.fromNode)) errors.push(label + " references a missing fromNode.");
    if (!nodeIds.has(edge.toNode)) errors.push(label + " references a missing toNode.");
    if (edge.fromNode === edge.toNode) errors.push(label + " cannot connect a node to itself.");
    if (edge.fromSide !== undefined && !SIDES.has(edge.fromSide)) errors.push(label + " has an invalid fromSide.");
    if (edge.toSide !== undefined && !SIDES.has(edge.toSide)) errors.push(label + " has an invalid toSide.");
    if (edge.fromEnd !== undefined && !ENDS.has(edge.fromEnd)) errors.push(label + " has an invalid fromEnd.");
    if (edge.toEnd !== undefined && !ENDS.has(edge.toEnd)) errors.push(label + " has an invalid toEnd.");
    if (edge.label !== undefined && (typeof edge.label !== "string" || edge.label.length > 120)) errors.push(label + " has an invalid label.");
  }
  return { valid: errors.length === 0, errors };
}

export function parseJsonCanvas(source) {
  if (typeof source !== "string" || new TextEncoder().encode(source).byteLength > MAX_CANVAS_BYTES) {
    throw new TypeError("Canvas input must be text no larger than 1 MiB.");
  }
  let canvas;
  try {
    canvas = JSON.parse(source);
  } catch {
    throw new TypeError("Canvas input is not valid JSON.");
  }
  const result = validateJsonCanvas(canvas);
  if (!result.valid) throw new TypeError("Invalid JSON Canvas: " + result.errors.join(" "));
  return canvas;
}

export function serializeJsonCanvas(canvas) {
  const result = validateJsonCanvas(canvas);
  if (!result.valid) throw new TypeError("Invalid JSON Canvas: " + result.errors.join(" "));
  const output = JSON.stringify(canvas, null, 2) + "\n";
  if (new TextEncoder().encode(output).byteLength > MAX_CANVAS_BYTES) throw new TypeError("Canvas output exceeds 1 MiB.");
  return output;
}

export function buildEvidenceCanvas(records, options = {}) {
  if (!Array.isArray(records) || records.length === 0 || records.length > 30) {
    throw new TypeError("Evidence Canvas requires between 1 and 30 source-attributed records.");
  }
  const groupId = "evidence-group";
  const rowCount = Math.ceil(records.length / 2);
  const nodes = [{
    id: groupId, type: "group", x: 0, y: 0, width: 1100,
    height: 100 + rowCount * 300, label: cleanText(options.title || "Foresight evidence canvas", 120),
  }];
  const edges = [];

  records.forEach((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) throw new TypeError("Evidence record " + index + " is invalid.");
    const title = cleanText(record.title, 180);
    const summary = cleanText(record.summary, 2200);
    const sourceUrl = safeHttpUrl(record.sourceUrl);
    if (!title || !sourceUrl) throw new TypeError("Evidence record " + index + " requires a title and a safe HTTP(S) source URL.");
    const sourceName = cleanText(record.sourceName || new URL(sourceUrl).hostname, 120);
    const observedAt = cleanText(record.observedAt || "Not supplied", 80);
    const classification = cleanText(record.classification || "Unclassified", 80);
    const seed = String(record.id || title) + "|" + sourceUrl + "|" + index;
    const eventId = stableId("evidence", seed);
    const sourceId = stableId("source", seed);
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 40 + column * 540;
    const y = 60 + row * 300;

    nodes.push({
      id: eventId, type: "text", x, y, width: 480, height: 190,
      text: "# " + title + "\n\n" + (summary || "No summary supplied.") +
        "\n\nSource: " + sourceName + "\nObserved: " + observedAt +
        "\nEvidence class: " + classification,
    });
    nodes.push({
      id: sourceId, type: "link", x, y: y + 205, width: 480, height: 70,
      url: sourceUrl,
    });
    edges.push({
      id: stableId("edge", seed), fromNode: eventId, fromSide: "bottom",
      toNode: sourceId, toSide: "top", toEnd: "arrow", label: "source",
    });
  });
  const canvas = { nodes, edges };
  const result = validateJsonCanvas(canvas);
  if (!result.valid) throw new Error("Generated Canvas failed validation: " + result.errors.join(" "));
  return canvas;
}

export function buildWorkflowCanvas(steps, options = {}) {
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 30) {
    throw new TypeError("Workflow Canvas requires between 2 and 30 steps.");
  }
  const nodes = [];
  const edges = [];
  const title = cleanText(options.title || "Draft workflow", 120);
  const groupId = "workflow-group";
  nodes.push({ id: groupId, type: "group", x: 0, y: 0, width: 900, height: 160 + steps.length * 190, label: title });
  const ids = [];
  steps.forEach((step, index) => {
    const name = cleanText(step?.title, 160);
    const description = cleanText(step?.description || "", 1200);
    if (!name) throw new TypeError("Workflow step " + index + " needs a title.");
    const id = stableId("step", name + "|" + index);
    ids.push(id);
    nodes.push({ id, type: "text", x: 60, y: 70 + index * 190, width: 760, height: 140, text: "# " + name + (description ? "\n\n" + description : "") });
    if (index > 0) edges.push({ id: stableId("flow", ids[index - 1] + "|" + id), fromNode: ids[index - 1], toNode: id, fromSide: "bottom", toSide: "top", toEnd: "arrow", label: "next" });
  });
  const canvas = { nodes, edges };
  const result = validateJsonCanvas(canvas);
  if (!result.valid) throw new Error("Generated workflow Canvas failed validation: " + result.errors.join(" "));
  return canvas;
}
