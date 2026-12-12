// Contrats sur des fragments pédagogiques. Les conteneurs HTML restent transparents.
export const rawTeX = /\\(?:[()[\]]|(?:d?frac|text|mathrm|times|class|begin|end)\b)|\$\$/;
const fragments = /<!--[\s\S]*?-->|<(?:style|script|template)\b[^>]*>[\s\S]*?<\/(?:style|script|template)\s*>|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|<\/?[a-z][\w:-]*(?:[^>"']|"[^"]*"|'[^']*')*>|[^<\\$]+|[\s\S]/gi;
const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "wbr"]);
const entities = { amp: "&", lt: "<", gt: ">", nbsp: " ", apos: "'", quot: '"', thinsp: " ", minus: "−" };
const normalized = text => String(text).replace(/[\s\u200b]+/g, " ").trim();
const decode = text => text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, entity) => {
  if (!entity.startsWith("#")) return entities[entity.toLowerCase()] ?? whole;
  const radix = entity[1].toLowerCase() === "x" ? 16 : 10;
  const point = parseInt(entity.slice(radix === 16 ? 2 : 1), radix);
  return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
});

export function sourceManifest(html, { spreadsheet = false } = {}) {
  const manifest = { tex: [], plain: [], literal: [], native: [] };
  const stack = [];
  let text = "";
  let code = "";
  const flush = () => {
    const value = normalized(decode(text));
    if (value) manifest.plain.push(value);
    text = "";
  };
  for (const token of String(html ?? "").match(fragments) ?? []) {
    const tag = /^<(\/?)([a-z][\w:-]*)\b/i.exec(token);
    if (tag) {
      flush();
      const [, closing, name] = tag, kind = name.toLowerCase();
      if (closing) {
        const index = stack.findLastIndex(item => item.kind === kind);
        if (index >= 0) {
          if (stack[index].native === "formula") {
            manifest.literal.push(normalized(decode(code)));
            code = "";
          }
          stack.length = index;
        }
        continue;
      }
      if (["style", "script", "template"].includes(kind)) continue;
      const classes = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(token);
      const names = (classes?.slice(1).find(Boolean) ?? "").split(/\s+/);
      let native;
      if (kind === "svg") native = "svg";
      if (kind === "pre" && names.includes("blocks")) native = "scratch";
      if (spreadsheet && kind === "code" && names.includes("sheet-formula")) native = "formula";
      if (spreadsheet && kind === "table" && stack.some(item => item.spreadsheetFigure)) native = "tableur";
      if (native && native !== "formula" && !stack.some(item => item.native)) manifest.native.push(native);
      if (!voidTags.has(kind) && !token.endsWith("/>")) stack.push({ kind, native, spreadsheetFigure: names.includes("spreadsheet-figure") });
      continue;
    }
    if (token.startsWith("<!--")) continue;
    const support = stack.find(item => item.native)?.native;
    if (support === "formula") code += token;
    if (support) continue;
    if (token.startsWith("\\(") || token.startsWith("\\[") || token.startsWith("$$")) {
      flush();
      manifest.tex.push(normalized(decode(token.slice(2, -2))));
    } else text += token;
  }
  flush();
  return manifest;
}

export function sourceIssues(manifest) {
  const issues = [];
  if (!manifest.tex.length && !manifest.plain.length && !manifest.literal.length && !manifest.native.length) {
    issues.push({ code: "missing-pedagogy" });
  }
  if (manifest.plain.length) issues.push({
    code: manifest.tex.length ? "hybrid-pedagogy" : "html-pedagogy",
    detail: manifest.plain.join(" / ")
  });
  if (manifest.plain.some(text => rawTeX.test(text))) issues.push({ code: "raw-tex" });
  if (manifest.tex.some(text => !text)) issues.push({ code: "empty-math" });
  return issues;
}

// Exécuté dans le document du lecteur ou dans la fenêtre prête à imprimer.
// Les exclusions supplémentaires désignent des éléments d'interface connus du point d'appel.
export function inspectRendered(elements, { spreadsheet = false, exclude = "" } = {}) {
  const result = { tex: [], plain: [], literal: [], native: [], issues: [] };
  const native = spreadsheet ? "svg,pre.blocks,.spreadsheet-figure table,code.sheet-formula" : "svg,pre.blocks";
  const skip = "script,style,template,option[value=''],mjx-assistive-mml" + (exclude ? "," + exclude : "");
  const clean = text => text.replace(/[\s\u200b]+/g, " ").trim();
  const visible = node => {
    if (!node?.isConnected || !node.getClientRects().length) return false;
    const style = getComputedStyle(node);
    return style.visibility === "visible" && !node.closest("[hidden]");
  };
  const note = (code, detail) => result.issues.push({ code, detail });
  for (const root of elements.filter(Boolean)) {
    if (root.nodeType === Node.TEXT_NODE) {
      const value = clean(root.nodeValue);
      if (value && visible(root.parentElement)) result.plain.push(value);
      continue;
    }
    const isInside = node => root.contains(node) && !(node.closest(skip) && root.contains(node.closest(skip)));
    const nodes = selector => [...root.querySelectorAll(selector), ...(root.matches(selector) ? [root] : [])].filter(isInside);
    const items = [...(window.MathJax?.startup?.document?.getMathItemsWithin([root]) ?? [])];
    items.sort((left, right) => {
      const position = left.typesetRoot && right.typesetRoot ? left.typesetRoot.compareDocumentPosition(right.typesetRoot) : 0;
      if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      return 0;
    });
    for (const item of items) {
      const node = item.typesetRoot;
      if (node?.isConnected && (!isInside(node) || node.closest(native))) continue;
      if (visible(node)) result.tex.push(clean(item.math));
      else note("invisible-math", item.math);
    }
    for (const node of nodes("mjx-merror,[data-mjx-error]")) if (visible(node)) note("mathjax-error", node.textContent);
    for (const node of nodes("mjx-container,svg,table,code.sheet-formula")) {
      if (!visible(node)) continue;
      const box = node.getBoundingClientRect();
      if (box.left < -1 || box.right > innerWidth + 1) note("overflow", clean(node.textContent).slice(0, 100));
      if (node.matches("mjx-container") && box.width === 0) note("invisible-math", "Bloc MathJax de largeur nulle");
    }
    for (const node of nodes(native)) {
      const parent = node.parentElement?.closest(native);
      if ((parent && root.contains(parent)) || !visible(node)) continue;
      if (node.closest("mjx-container")) continue;
      if (node.matches("code.sheet-formula")) {
        result.literal.push(clean(node.textContent));
        if (!getComputedStyle(node).fontFamily.includes("Latin Modern Mono") || node.querySelector("mjx-container")) {
          note("spreadsheet-font", node.textContent);
        }
      } else result.native.push(node.matches("table") ? "tableur" : node.matches("pre.blocks,.blocks") || node.closest(".scratchblocks,.scratch-reasoning-program") ? "scratch" : "svg");
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || !isInside(parent) || (parent.closest(native + ",mjx-container") && root.contains(parent.closest(native + ",mjx-container")))) continue;
      const value = clean(node.nodeValue);
      if (value && visible(parent)) result.plain.push(value);
    }
  }
  return result;
}

function trimPrefix(parts, prefix) {
  const plain = [...parts];
  if (prefix) {
    while (plain.length) {
      const clean = plain[0].replace(prefix, "").trim();
      if (clean) {
        plain[0] = clean;
        break;
      }
      plain.shift();
    }
  }
  return plain;
}

export function renderedIssues(expected, actual, { structuralPrefix, checkNative = true } = {}) {
  const plain = trimPrefix(actual.plain, structuralPrefix);
  const expectedPlain = trimPrefix(expected.plain, structuralPrefix);
  const issues = actual.issues.concat(sourceIssues({ ...actual, plain }));
  const equivalent = (left, right) => left.join("\0") === right.join("\0");
  if (!equivalent(expected.tex, actual.tex)) issues.push({ code: "changed-math", expected: expected.tex, actual: actual.tex });
  if (normalized(expectedPlain.join(" ")) !== normalized(plain.join(" "))) issues.push({
    code: "changed-prose", expected: expectedPlain, actual: plain
  });
  if (!equivalent(expected.literal, actual.literal)) issues.push({ code: "changed-literal", expected: expected.literal, actual: actual.literal });
  if (checkNative) {
    for (const support of new Set(expected.native)) {
      // Scratch remplace le préformaté par un dessin SVG lors de la composition.
      if (!actual.native.includes(support) && !(support === "scratch" && actual.native.includes("svg"))) issues.push({ code: "missing-support", detail: support });
    }
  }
  return issues;
}
