const tolerance = 0.6;
const tokens = "mjx-mn,mjx-mo,mjx-mi,mjx-mtext";

function baseline(node) {
  // Une boîte inline sans hauteur matérialise la ligne de base du glyphe.
  const marker = document.createElement("span");
  marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  node.append(marker);
  const { top } = marker.getBoundingClientRect();
  marker.remove();
  return top;
}

function isBaseToken(node) {
  // MathJax positionne le signe de racine à part. Les chiffres du radicande restent mesurés.
  return !node.closest("mjx-script,mjx-frac,mjx-surd,mjx-assistive-mml");
}

export function measurePowerBaselines(root) {
  const math = root.querySelector("mjx-container");
  const items = [...math.querySelectorAll("mjx-mn,mjx-mo")].filter(isBaseToken);
  const lines = [];
  const halfEm = parseFloat(getComputedStyle(math).fontSize) / 2;
  for (const token of items) {
    const position = baseline(token);
    // Dans le calcul de puissances, une somme peut elle-même se replier.
    if (!lines.length || Math.abs(position - lines.at(-1)[0]) >= halfEm) lines.push([]);
    lines.at(-1).push(position);
  }
  return {
    blocks: root.querySelectorAll("mjx-container").length,
    fontSizes: [...new Set(items.map(token => getComputedStyle(token).fontSize))],
    lines: lines.map(line => ({ length: line.length, delta: Math.max(...line) - Math.min(...line) }))
  };
}

export function measureEqualityTypography(root) {
  const chain = root.querySelector("mjx-mrow[class$='-chain']");
  const items = [...chain.children];
  const lines = [];
  const issues = [];
  const sizes = new Set();
  const columnGap = parseFloat(getComputedStyle(chain).columnGap) || 0;
  const bounds = chain.getBoundingClientRect();
  const boxes = items.map(node => node.getBoundingClientRect());

  for (const [index, box] of boxes.entries()) {
    const line = lines.at(-1);
    // Identifier les rangées par leurs boîtes flex, indépendamment des glyphes.
    // Deux groupes désalignés sur une même rangée se recouvrent verticalement.
    if (!line || box.top >= line.bottom - tolerance) {
      lines.push({ indices: [index], bottom: box.bottom, width: box.width });
    } else {
      if (box.left < boxes[index - 1].right - tolerance) issues.push("overlapping-terms");
      line.indices.push(index);
      line.width += columnGap + box.width;
      line.bottom = Math.max(line.bottom, box.bottom);
    }
  }

  for (const [index, line] of lines.entries()) {
    const baseTokens = line.indices.flatMap(i => [items[i], ...items[i].querySelectorAll(tokens)]
      .filter(node => node.matches(tokens) && isBaseToken(node)));
    const positions = baseTokens.map(baseline);
    if (positions.length > 1 && Math.max(...positions) - Math.min(...positions) >= tolerance) {
      issues.push("misaligned-baseline");
    }
    for (const token of baseTokens) sizes.add(getComputedStyle(token).fontSize);

    if (index && lines[index - 1].width + columnGap + boxes[line.indices[0]].width < bounds.width - tolerance) {
      issues.push("premature-wrap");
    }
  }
  if (sizes.size > 1) issues.push("uneven-font-size");

  // Vérifier aussi les boîtes qui contiennent les numérateurs et exposants, sans
  // exiger que leurs glyphes s'alignent sur ceux du corps principal.
  const viewport = document.documentElement.clientWidth;
  if ([...boxes, bounds].some(box => box.left < -tolerance || box.right > viewport + tolerance ||
    box.left < bounds.left - tolerance || box.right > bounds.right + tolerance)) issues.push("horizontal-overflow");

  for (let node = chain; node; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (![overflowX, overflowY].some(value => ["hidden", "clip", "auto", "scroll"].includes(value))) continue;
    const box = node.getBoundingClientRect();
    const left = box.left + node.clientLeft;
    const top = box.top + node.clientTop;
    if (boxes.some(item => (overflowX !== "visible" && (item.left < left - tolerance || item.right > left + node.clientWidth + tolerance)) ||
      (overflowY !== "visible" && (item.top < top - tolerance || item.bottom > top + node.clientHeight + tolerance)))) {
      issues.push("clipped-expression");
      break;
    }
  }
  return { issues: [...new Set(issues)], lines: lines.map(line => line.indices.length), terms: items.length };
}
