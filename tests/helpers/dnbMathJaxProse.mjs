export function mathJaxProse(items) {
  return items.flatMap(tex => [...tex.matchAll(/\\text\{([^{}]*)\}/g)].map(match => match[1]))
    .join(" ").replace(/\s+/g, " ").trim();
}

export async function renderedMathJaxProse(locator) {
  const items = await locator.evaluate(element =>
    [...MathJax.startup.document.getMathItemsWithin([element])]
      .filter(item => item.typesetRoot?.isConnected && item.typesetRoot.getClientRects().length)
      .map(item => item.math));
  return mathJaxProse(items);
}
