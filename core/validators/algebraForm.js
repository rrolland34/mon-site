import { gcd } from "../rationalArithmetic.js";

function unwrap(node) {
  while (node.type === "parentheses") node = node.expression;
  return node;
}

function startsWithNumber(node) {
  while (node.type === "power") node = node.base;
  return node.type === "number";
}

// Les clés des sommes viennent du calcul exact déjà effectué. Les produits
// restent des listes de facteurs, pour ne pas distribuer lors de la réduction.
export function inspectAlgebraForm(root, data) {
  const shape = { developed: true, reduced: true, irreducible: true };
  const constant = node => data.get(node).constant;
  const zero = node => constant(node)?.numerator === 0n;
  const unit = node => {
    const value = constant(node);
    return value?.denominator === 1n && (value.numerator === 1n || value.numerator === -1n);
  };

  function atom(node, base) {
    const value = constant(node);
    return {
      factors: value ? [] : [{ base, power: 1n }],
      numbers: value ? [value] : [],
      divisors: [],
      negative: false
    };
  }

  function termKey(term) {
    return JSON.stringify(term.factors.map(({ base, power }) => [base, String(power)]).sort());
  }

  // Comparer les facteurs croisés avant toute annulation. Aucun produit de
  // grands entiers supplémentaires, même pour des quotients imbriqués.
  function checkFraction(term) {
    const top = [], bottom = [];
    for (const { numerator, denominator } of term.numbers) {
      top.push(numerator);
      bottom.push(denominator);
    }
    for (const { numerator, denominator } of term.divisors) {
      top.push(denominator);
      bottom.push(numerator);
    }
    if (top.some(a => bottom.some(b => gcd(a, b) > 1n))) shape.irreducible = false;
  }

  function visit(input, inProduct = false) {
    const node = unwrap(input);
    switch (node.type) {
      case "number":
      case "variable":
        return atom(node, data.get(node).factorKey);

      case "unaryPlus":
      case "unaryMinus": {
        const part = visit(node.operand, inProduct);
        if (node.type === "unaryPlus") {
          shape.reduced = false;
          return part;
        }
        if (part.sum) shape.developed = false;
        if (part.negative || zero(node)) shape.reduced = false;
        return { ...part, negative: !part.negative, sum: undefined };
      }

      case "add":
      case "subtract": {
        const left = visit(node.left);
        const right = visit(node.right);
        if (node.type === "subtract" && right.sum) shape.developed = false;
        const sum = [...(left.sum ?? [termKey(left)]), ...(right.sum ?? [termKey(right)])];
        if (zero(node.left) || zero(node.right) || right.negative ||
            new Set(sum).size !== sum.length) shape.reduced = false;
        return { ...atom(node, data.get(node).factorKey), sum };
      }

      case "power": {
        const base = visit(node.base);
        visit(node.exponent);
        const power = constant(node.exponent).numerator;
        if (base.sum && power > 1n) shape.developed = false;
        if (power < 2n || constant(node.base) || unwrap(node.base).type === "power" ||
            (base.negative && power % 2n === 0n)) shape.reduced = false;
        const part = atom(node, data.get(node.base).factorKey);
        if (part.factors.length) part.factors[0].power = power;
        return part;
      }

      case "multiply":
      case "divide": {
        const left = visit(node.left, true);
        const right = visit(node.right, true);
        const divide = node.type === "divide";
        if (left.sum || (!divide && right.sum)) shape.developed = false;
        const part = {
          factors: [...left.factors, ...right.factors],
          numbers: [...left.numbers, ...(divide ? right.divisors : right.numbers)],
          divisors: [...left.divisors, ...(divide ? right.numbers : right.divisors)],
          negative: left.negative !== right.negative
        };
        if (zero(node.left) || unit(node.right) || (left.negative && right.negative) ||
            part.numbers.length > 1 || part.divisors.length > 1 ||
            new Set(part.factors.map(f => f.base)).size !== part.factors.length) {
          shape.reduced = false;
        }
        if (divide) {
          if (constant(node.right).numerator < 0n || left.divisors.length || right.divisors.length) {
            shape.reduced = false;
          }
        } else {
          if (unit(node.left) || zero(node.right)) shape.reduced = false;
          // Garder le séparateur devant un nombre ou un signe non parenthésé.
          if (!node.implicit && !startsWithNumber(node.right) &&
              !["unaryMinus", "unaryPlus"].includes(node.right.type)) shape.reduced = false;
        }
        if (!inProduct && part.divisors.length && shape.irreducible) checkFraction(part);
        return part;
      }
    }
  }

  visit(root);
  return shape;
}
