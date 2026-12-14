export function formatEqualityChain(terms, prefix) {
  const chain = terms.map((term, index) =>
    String.raw`\class{${prefix}-term}{${index ? '{}=' : ''}${term}}`).join('');
  return String.raw`\(\class{${prefix}-chain}{${chain}}\)`;
}

export function equalityWrapStyles(prefix) {
  return `@media screen, print {
  .${prefix}-formula {
    display:inline-block; max-width:100%; white-space:normal;
  }
  .${prefix}-formula mjx-container, .${prefix}-formula mjx-math { max-width:100%; }
  .${prefix}-formula mjx-mrow.${prefix}-chain {
    display:inline-flex; flex-wrap:wrap; align-items:baseline;
    justify-content:center; gap:.2em 0; max-width:100%;
  }
  .${prefix}-chain .${prefix}-term { flex:none; }
}
@media screen {
  .${prefix}-formula mjx-assistive-mml {
    width:1px !important; height:1px !important; overflow:hidden !important;
  }
}`;
}
