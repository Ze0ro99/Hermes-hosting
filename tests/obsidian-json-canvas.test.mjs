import test from "node:test";
import assert from "node:assert/strict";
import {
  buildEvidenceCanvas,
  buildWorkflowCanvas,
  parseJsonCanvas,
  serializeJsonCanvas,
  validateJsonCanvas,
} from "../lib/obsidian/json-canvas.mjs";

const records = [
  { id: "e1", title: "Example earthquake report", summary: "Illustrative fixture only.", sourceName: "Example source", sourceUrl: "https://example.com/report", observedAt: "2026-12-07T10:00:00Z", classification: "Documented" },
  { id: "e2", title: "Example hazard report", summary: "Second synthetic fixture.", sourceUrl: "https://example.org/hazard" },
];

test("builds JSON Canvas 1.0 evidence nodes with source-linked edges", () => {
  const canvas = buildEvidenceCanvas(records);
  assert.equal(canvas.nodes[0].type, "group");
  assert.equal(canvas.nodes.filter(node => node.type === "text").length, 2);
  assert.equal(canvas.nodes.filter(node => node.type === "link").length, 2);
  assert.equal(canvas.edges.length, 2);
  assert.equal(validateJsonCanvas(canvas).valid, true);
  assert.equal(parseJsonCanvas(serializeJsonCanvas(canvas)).edges.length, 2);
});

test("rejects unsafe source URLs and content without source attribution", () => {
  assert.throws(() => buildEvidenceCanvas([{ title: "unsafe", sourceUrl: "javascript:alert(1)" }]));
  assert.throws(() => buildEvidenceCanvas([{ title: "no source", summary: "No provenance" }]));
});

test("limits evidence imports and excludes unsafe node file paths", () => {
  assert.throws(() => buildEvidenceCanvas(Array.from({ length: 31 }, (_, i) => ({ title: "e" + i, sourceUrl: "https://example.com/" + i }))));
  assert.equal(validateJsonCanvas({ nodes: [{ id: "bad", type: "file", x: 0, y: 0, width: 100, height: 100, file: "../private.md" }], edges: [] }).valid, false);
});

test("rejects duplicate IDs, dangling edges, invalid dimensions and script protocols", () => {
  const invalid = {
    nodes: [
      { id: "n1", type: "link", x: 0, y: 0, width: 100, height: 100, url: "javascript:alert(1)" },
      { id: "n1", type: "text", x: 0, y: 0, width: 0, height: 100, text: "bad" },
    ],
    edges: [{ id: "e1", fromNode: "n1", toNode: "missing" }],
  };
  assert.equal(validateJsonCanvas(invalid).valid, false);
  assert.throws(() => serializeJsonCanvas(invalid));
});

test("workflow Canvas is a draft graph and never represents executable code", () => {
  const canvas = buildWorkflowCanvas([{ title: "Observe" }, { title: "Review evidence" }, { title: "Human approval" }]);
  assert.equal(canvas.edges.length, 2);
  assert.equal(canvas.nodes.every(node => ["group", "text"].includes(node.type)), true);
  assert.equal(validateJsonCanvas(canvas).valid, true);
});
