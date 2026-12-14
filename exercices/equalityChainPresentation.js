export function formatEqualityChain(terms, prefix) {
  const chain = terms.map((term, index) =>
    String.raw`\class{${prefix}-term}{${index ? '{}=' : ''}${term}}`).join('');
  return String.raw`\(\class{${prefix}-chain}{${chain}}\)`;
}

export function equalityWrapStyles(prefix, screenCondition = ' and (max-width:900px)') {
  return `@media screen${screenCondition} {
  .flash-reader .${prefix}-formula {
    display:block; container-type:inline-size; width:100%;
  }
  .${prefix}-formula mjx-mrow.${prefix}-chain {
    display:flex; flex-wrap:wrap; justify-content:center; gap:.2em 0; max-width:100cqi;
  }
  .${prefix}-chain .${prefix}-term { flex:none; }
  .${prefix}-formula mjx-assistive-mml {
    width:1px !important; height:1px !important; overflow:hidden !important;
  }
}`;
}
