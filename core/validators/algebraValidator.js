import {
  addRational, gcd, invertRational, multiplyRational, rational, readExactDecimal, reduceRational
} from "../rationalArithmetic.js";
import { normalizeMathMinus } from "../answerParser.js";
import { checkFactorForm } from "./algebraFactorForm.js";
import { inspectAlgebraForm } from "./algebraForm.js";

export function unresolved(errorCode, kind, code = errorCode) {
  return { valid: false, indeterminate: true, errorCode, diagnostic: { kind, code } };
}

const limitsReached = new Set(["EXPRESSION_TOO_LONG", "TOO_MANY_TOKENS", "EXPRESSION_TOO_DEEP",
  "INVALID_NUMBER_RANGE", "INEXACT_NUMBER_INPUT", "COEFFICIENT_LIMIT", "EXPONENT_LIMIT",
  "MONOMIAL_LIMIT", "POLYNOMIAL_WORK_LIMIT", "RATIONAL_WORK_LIMIT"]);
const rejected = new Set(["INVALID_NUMBER", "INVALID_CHARACTER", "UNEXPECTED_TOKEN", "UNEXPECTED_END",
  "MISSING_CLOSING_PARENTHESIS", "EXPECTED_VALUE", "EMPTY_ALGEBRA_EXPRESSION",
  "NON_CONSTANT_EXPONENT", "INVALID_POLYNOMIAL_EXPONENT", "ZERO_TO_ZERO",
  "DIVISION_BY_ZERO", "NON_CONSTANT_DENOMINATOR"]);

export function algebraFailure(error) {
  if (error instanceof RangeError && limitsReached.has(error.message)) return error.message;
  if (error instanceof Error && rejected.has(error.message)) return null;
  throw error;
}

// Plafonds techniques par expression (voir docs/moteur-algebrique.md).
const limits = Object.freeze({
  length: 4096, tokens: 2048, depth: 128, exponent: 128,
  monomials: 512, operations: 20000, coefficient: (1n << 1023n) - 1n, rationalWork: 80000
});

function guard(condition, code) {
  if (!condition) throw new RangeError(code);
}

/**
 * Normalise une expression algébrique
 * sans la développer ni la réduire.
 *
 * Cette étape ne doit surtout pas
 * modifier la structure mathématique
 * de l'expression saisie.
 */
function normalizeAlgebraInput(
  userInput
) {
  if (
    userInput === null ||
    userInput === undefined
  ) {
    return "";
  }

  guard(typeof userInput !== "number" || Number.isFinite(userInput), "INVALID_NUMBER");
  const text = String(userInput);
  guard(text.length <= limits.length, "EXPRESSION_TOO_LONG");
  return normalizeMathMinus(text)
    .trim()

    // Retire les délimiteurs MathJax.
    .replace(/^\\\(/, "")
    .replace(/\\\)$/, "")

    // Fractions LaTeX simples.
    .replace(
      /\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g,
      "($1)/($2)"
    )

    // Multiplications.
    .replace(/\\times/g, "*")
    .replace(/×/g, "*")

    // Puissances usuelles.
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, digits =>
      "^" + Array.from(digits, digit => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(digit)).join(""))

    // Espaces LaTeX.
    .replace(/\\,/g, "")
    .replace(/\\ /g, "")
    .replace(/~/g, "")

    // Espaces ordinaires.
    .replace(/\s+/g, "");
}


function decimalFromLexeme(lexeme) {
  const decimal = lexeme.replace(/\{,\}|,/g, ".");
  guard(/^(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(decimal), "INVALID_NUMBER");
  return decimal;
}

function tokenizeAlgebra(
  expression
) {
  const tokens = [];

  let index = 0;

  while (
    index <
    expression.length
  ) {
    const character =
      expression[index];

    guard(tokens.length < limits.tokens, "TOO_MANY_TOKENS");
    if (/[0-9.,]/.test(character) || expression.startsWith("{,}", index)) {
      const start = index;
      while (index < expression.length) {
        if (expression.startsWith("{,}", index)) index += 3;
        else if (/[0-9.,]/.test(expression[index])) index++;
        else break;
      }
      const lexeme = expression.slice(start, index);
      const decimal = decimalFromLexeme(lexeme);
      const value = Number(decimal);
      guard(Number.isFinite(value) && (value !== 0 || !/[1-9]/.test(decimal)), "INVALID_NUMBER_RANGE");
      tokens.push({ type: "number", value, lexeme });
      continue;
    }

    // Variable d'une seule lettre.
    if (
      /[a-zA-Z]/.test(
        character
      )
    ) {
      tokens.push({
        type:
          "variable",

        value:
          character
            .toLowerCase()
      });

      index++;

      continue;
    }

    // Opérateurs.
    if (
      "+-*/^".includes(
        character
      )
    ) {
      tokens.push({
        type:
          "operator",

        value:
          character
      });

      index++;

      continue;
    }

    // Parenthèses.
    if (
      character === "(" ||
      character === ")"
    ) {
      tokens.push({
        type:
          "parenthesis",

        value:
          character
      });

      index++;

      continue;
    }

    throw new Error(
      "INVALID_CHARACTER"
    );
  }

  return tokens;
}


export function evaluateAlgebraAst(
  node,
  variables = {}
) {
  switch (
    node.type
  ) {
    case "number":
      return node.value;


    case "variable":
      if (
        !Object.prototype.hasOwnProperty.call(
          variables,
          node.name
        )
      ) {
        throw new Error(
          "MISSING_VARIABLE_VALUE"
        );
      }

      return variables[
        node.name
      ];


    case "add":
      return (
        evaluateAlgebraAst(
          node.left,
          variables
        ) +
        evaluateAlgebraAst(
          node.right,
          variables
        )
      );


    case "subtract":
      return (
        evaluateAlgebraAst(
          node.left,
          variables
        ) -
        evaluateAlgebraAst(
          node.right,
          variables
        )
      );


    case "multiply":
      return (
        evaluateAlgebraAst(
          node.left,
          variables
        ) *
        evaluateAlgebraAst(
          node.right,
          variables
        )
      );


    case "divide":
      return (
        evaluateAlgebraAst(
          node.left,
          variables
        ) /
        evaluateAlgebraAst(
          node.right,
          variables
        )
      );


    case "power":
      return (
        evaluateAlgebraAst(
          node.base,
          variables
        ) **
        evaluateAlgebraAst(
          node.exponent,
          variables
        )
      );


    case "unaryPlus":
      return evaluateAlgebraAst(
        node.operand,
        variables
      );


    case "unaryMinus":
      return -evaluateAlgebraAst(
        node.operand,
        variables
      );


    case "parentheses":
      return evaluateAlgebraAst(
        node.expression,
        variables
      );


    default:
      throw new Error(
        "UNKNOWN_AST_NODE"
      );
  }
}


function areNumbersClose(
  value1,
  value2,
  tolerance = 1e-9
) {
  return (
    Math.abs(
      value1 - value2
    ) <= tolerance
  );
}


// Échantillon corrélé et incomplet, jamais une preuve ni un repli du validateur.

export function areAlgebraExpressionsEquivalent(
  ast1,
  ast2,
  {
    tolerance = 1e-9
  } = {}
) {
  let compared = false;
  const testValues = [
    -5,
    -3,
    -1,
    0,
    1,
    2,
    4,
    7
  ];

  for (
    const value of testValues
  ) {
    const variables = {
      x: value,
      y: value + 2,
      a: value - 1,
      b: 2 * value + 1
    };

    let result1;
    let result2;

    try {
      result1 =
        evaluateAlgebraAst(
          ast1,
          variables
        );

      result2 =
        evaluateAlgebraAst(
          ast2,
          variables
        );

    } catch (
      error
    ) {
      return false;
    }


    // Une division peut produire
    // Infinity ou NaN pour certaines
    // valeurs de test.
    if (
      !Number.isFinite(
        result1
      ) ||
      !Number.isFinite(
        result2
      )
    ) {
      continue;
    }

    compared = true;

    if (
      !areNumbersClose(
        result1,
        result2,
        tolerance
      )
    ) {
      return false;
    }
  }

  return compared;
}


function createMonomialKey(
  powers
) {
  return Object.entries(
    powers
  )
    .filter(
      ([, exponent]) =>
        exponent !== 0
    )
    .sort(
      ([variable1], [variable2]) =>
        variable1.localeCompare(
          variable2
        )
    )
    .map(
      ([variable, exponent]) =>
        `${variable}^${exponent}`
    )
    .join("*");
}


function parseMonomialKey(
  key
) {
  if (
    key === ""
  ) {
    return {};
  }

  const powers = {};

  key
    .split("*")
    .forEach(
      part => {
        const [
          variable,
          exponent
        ] =
          part.split("^");

        powers[variable] =
          Number(
            exponent
          );
      }
    );

  return powers;
}


const one = Object.freeze(rational(1n));
const minusOne = Object.freeze(rational(-1n));
const roundedInput = Symbol("roundedInput");

function checkedCoefficient(value) {
  const { numerator, denominator } = value;
  guard(numerator >= -limits.coefficient && numerator <= limits.coefficient &&
    denominator <= limits.coefficient, "COEFFICIENT_LIMIT");
  return value;
}

function readCoefficient({ lexeme, value }) {
  // Même un entier sûr peut provenir d'un décimal arrondi lors d'une copie JSON.
  guard(typeof lexeme === "string" && lexeme.length <= limits.length, "MISSING_NUMBER_LEXEME");
  const normalizedDecimal = decimalFromLexeme(lexeme);
  guard(Number(normalizedDecimal) === value && Number.isFinite(value), "INVALID_NUMBER");
  const [whole, fraction = ""] = normalizedDecimal.split(".");
  const digits = fraction.replace(/0+$/, "");
  const integer = whole.replace(/^0+/, "") || "0";
  // Un dénominateur réduit sur 1023 bits ne peut nécessiter plus de 1022 décimales.
  guard(integer.length <= 308 && digits.length <= 1022, "COEFFICIENT_LIMIT");
  const normalized = digits ? integer + "." + digits : integer;
  guard(normalized.length <= 1024, "COEFFICIENT_LIMIT");
  return checkedCoefficient(readExactDecimal(normalized));
}

function accumulate(result, key, value, charge) {
  const previous = result.get(key);
  if (previous) {
    charge(previous, value);
    value = checkedCoefficient(addRational(previous, value));
  }
  if (value.numerator === 0n) {
    result.delete(key);
    return;
  }
  guard(previous || result.size < limits.monomials, "MONOMIAL_LIMIT");
  result.set(key, value);
}

function multiplyMonomialKeys(
  key1,
  key2
) {
  const powers1 =
    parseMonomialKey(
      key1
    );

  const powers2 =
    parseMonomialKey(
      key2
    );

  const resultPowers = {
    ...powers1
  };

  for (
    const [
      variable,
      exponent
    ] of Object.entries(
      powers2
    )
  ) {
    resultPowers[variable] =
      (
        resultPowers[
          variable
        ] ?? 0
      ) +
      exponent;
    guard(resultPowers[variable] <= limits.exponent, "EXPONENT_LIMIT");
  }

  return createMonomialKey(
    resultPowers
  );
}


export function astToExactPolynomial(node) {
  return convertPolynomial(node);
}

export function inspectAlgebraAstForm(node) {
  const data = new WeakMap();
  convertPolynomial(node, null, data);
  return inspectAlgebraForm(node, data);
}

export function serializeExactPolynomial(polynomial) {
  return [...polynomial.keys()].sort().map(key => {
    const { numerator, denominator } = polynomial.get(key);
    return [key, String(numerator), String(denominator)];
  });
}

// Projection historique uniquement. Ne jamais la réutiliser pour comparer.
export function astToPolynomial(node) {
  const result = new Map();
  for (const [key, { numerator, denominator }] of astToExactPolynomial(node)) {
    result.set(key, Number(numerator) / Number(denominator));
  }
  if (unwrapParentheses(node).type === "number" && !result.size) result.set("", 0);
  return result;
}

// Pendant la validation, mémoriser uniquement les clés utiles au contrôle
// de réduction. Aucune donnée ne survit à la validation ou ne modifie l'AST.
function convertPolynomial(node, monomialKeys, formData) {
  let remaining = limits.operations;
  function spend(amount) {
    remaining -= amount;
    guard(remaining >= 0, "POLYNOMIAL_WORK_LIMIT");
  }

  let remainingRational = limits.rationalWork;
  function weight({ numerator, denominator }) {
    if (numerator < 0n) numerator = -numerator;
    if (numerator < (1n << 64n) && denominator < (1n << 64n)) return 1;
    return Math.ceil(Math.max(numerator.toString(2).length, denominator.toString(2).length) / 64);
  }

  function charge(a, b) {
    remainingRational -= weight(a) * weight(b);
    guard(remainingRational >= 0, "RATIONAL_WORK_LIMIT");
  }

  function product(a, b) {
    charge(a, b);
    if (a === one) return b;
    if (b === one) return a;
    return checkedCoefficient(reduceRational(multiplyRational(a, b)));
  }

  function multiply(a, b) {
    spend(a.size * b.size);
    const result = new Map();
    for (const [left, x] of a) {
      for (const [right, y] of b) {
        accumulate(result, multiplyMonomialKeys(left, right), product(x, y), charge);
      }
    }
    return result;
  }

  function scale(poly, factor) {
    spend(poly.size);
    const result = new Map();
    for (const [key, value] of poly) result.set(key, product(value, factor));
    return result;
  }

  function convert(current, depth, powerBase = false) {
    guard(!current[roundedInput], "INEXACT_NUMBER_INPUT");
    guard(depth <= limits.depth, "EXPRESSION_TOO_DEEP");
    spend(1);
    const polynomial = visit(current, depth);
    if (formData) {
      const constant = polynomial.size === 0 ? rational(0n) :
        polynomial.size === 1 ? polynomial.get("") : undefined;
      const factorKey = powerBase || ["add", "subtract", "variable"].includes(current.type)
        ? JSON.stringify(serializeExactPolynomial(polynomial)) : undefined;
      formData.set(current, { constant, factorKey });
    }
    if (monomialKeys) {
      monomialKeys.set(current, current.type === "number" ? "" :
        polynomial.size === 1 ? polynomial.keys().next().value : null);
    }
    return polynomial;
  }

  function visit(current, depth) {
    const child = next => convert(next, depth + 1);
    switch (current.type) {
      case "number": {
        const value = readCoefficient(current);
        return value.numerator === 0n ? new Map() : new Map([["", value]]);
      }
      case "variable":
        guard(typeof current.name === "string" && /^[a-z]$/.test(current.name), "INVALID_VARIABLE");
        return new Map([[createMonomialKey({ [current.name]: 1 }), one]]);
      case "parentheses":
        return child(current.expression);
      case "unaryPlus":
        return child(current.operand);
      case "unaryMinus":
        return scale(child(current.operand), minusOne);
      case "add":
      case "subtract": {
        const left = child(current.left);
        const right = child(current.right);
        spend(left.size + right.size);
        const result = new Map(left);
        const terms = current.type === "add" ? right : scale(right, minusOne);
        for (const [key, value] of terms) accumulate(result, key, value, charge);
        return result;
      }
      case "multiply":
        return multiply(child(current.left), child(current.right));
      case "power": {
        const power = child(current.exponent);
        guard(!power.size || (power.size === 1 && power.has("")), "NON_CONSTANT_EXPONENT");
        const { numerator, denominator } = power.get("") ?? rational(0n);
        guard(denominator === 1n && numerator >= 0n, "INVALID_POLYNOMIAL_EXPONENT");
        guard(numerator <= limits.exponent, "EXPONENT_LIMIT");
        const exponent = Number(numerator);
        const base = convert(current.base, depth + 1, true);
        guard(exponent || base.size, "ZERO_TO_ZERO");
        let result = new Map([["", one]]);
        for (let i = 0; i < exponent; i++) {
          spend(1);
          result = multiply(result, base);
        }
        return result;
      }
      case "divide": {
        const denominator = child(current.right);
        guard(denominator.size, "DIVISION_BY_ZERO");
        guard(denominator.size === 1 && denominator.has(""), "NON_CONSTANT_DENOMINATOR");
        return scale(child(current.left), invertRational(denominator.get("")));
      }
      default:
        throw new Error("UNSUPPORTED_POLYNOMIAL_NODE");
    }
  }

  return convert(node, 0);
}


function arePolynomialsEqual(left, right) {
  if (left.size !== right.size) return false;
  for (const [key, value] of left) {
    const other = right.get(key);
    if (!other || value.numerator !== other.numerator || value.denominator !== other.denominator) return false;
  }
  return true;
}

export function areAlgebraExpressionsSymbolicallyEquivalent(ast1, ast2) {
  try {
    return arePolynomialsEqual(astToExactPolynomial(ast1), astToExactPolynomial(ast2));
  } catch {
    return false;
  }
}

function unwrapParentheses(
  node
) {
  let currentNode =
    node;

  while (
    currentNode?.type ===
    "parentheses"
  ) {
    currentNode =
      currentNode.expression;
  }

  return currentNode;
}


function isAdditionOrSubtraction(
  node
) {
  const unwrappedNode =
    unwrapParentheses(
      node
    );

  return (
    unwrappedNode?.type ===
      "add" ||
    unwrappedNode?.type ===
      "subtract"
  );
}


export function isAlgebraDeveloped(
  node
) {
  if (!node) {
    return false;
  }

  switch (
    node.type
  ) {
    case "number":
    case "variable":
      return true;


    case "parentheses":
      return isAlgebraDeveloped(
        node.expression
      );


    case "unaryPlus":
    case "unaryMinus":
      return isAlgebraDeveloped(
        node.operand
      );


    case "add":
    case "subtract":
      return (
        isAlgebraDeveloped(
          node.left
        ) &&
        isAlgebraDeveloped(
          node.right
        )
      );


    case "multiply":
      if (
        isAdditionOrSubtraction(
          node.left
        ) ||
        isAdditionOrSubtraction(
          node.right
        )
      ) {
        return false;
      }

      return (
        isAlgebraDeveloped(
          node.left
        ) &&
        isAlgebraDeveloped(
          node.right
        )
      );


    case "divide":
      return (
        isAlgebraDeveloped(
          node.left
        ) &&
        isAlgebraDeveloped(
          node.right
        )
      );


    case "power": {
      const base =
        unwrapParentheses(
          node.base
        );

      if (
        base?.type === "add" ||
        base?.type === "subtract"
      ) {
        return false;
      }

      return (
        isAlgebraDeveloped(
          node.base
        ) &&
        isAlgebraDeveloped(
          node.exponent
        )
      );
    }


    default:
      return false;
  }
}


function isIntegerExponentAtLeast(node, minimum) {
  if (node?.type !== "number") return false;
  try {
    const { numerator, denominator } = readCoefficient(node);
    return denominator === 1n && numerator >= minimum;
  } catch {
    return false;
  }
}

function isMonomialAst(
  node
) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (!currentNode) {
    return false;
  }

  switch (
    currentNode.type
  ) {
    case "number":
    case "variable":
      return true;


    case "unaryPlus":
    case "unaryMinus":
      return isMonomialAst(
        currentNode.operand
      );


    case "multiply":
      return (
        isMonomialAst(
          currentNode.left
        ) &&
        isMonomialAst(
          currentNode.right
        )
      );


    case "divide": {
      const denominator =
        unwrapParentheses(
          currentNode.right
        );

      return (
        isMonomialAst(
          currentNode.left
        ) &&
        denominator?.type ===
          "number"
      );
    }


    case "power": {
      const exponent =
        unwrapParentheses(
          currentNode.exponent
        );

      return (
        isMonomialAst(
          currentNode.base
        ) &&
        isIntegerExponentAtLeast(exponent, 0n)
      );
    }


    default:
      return false;
  }
}


function containsReducibleNumericOperation(
  node
) {
  if (!node) {
    return false;
  }

  const currentNode =
    unwrapParentheses(
      node
    );

  switch (
    currentNode.type
  ) {
    case "number":
    case "variable":
      return false;


    case "unaryPlus":
    case "unaryMinus":
      return containsReducibleNumericOperation(
        currentNode.operand
      );


    case "add":
    case "subtract":
      return (
        containsReducibleNumericOperation(
          currentNode.left
        ) ||
        containsReducibleNumericOperation(
          currentNode.right
        )
      );


    case "multiply":
    case "divide": {
      const left =
        unwrapParentheses(
          currentNode.left
        );

      const right =
        unwrapParentheses(
          currentNode.right
        );

      if (
        left?.type ===
          "number" &&
        right?.type ===
          "number"
      ) {
        return true;
      }

      return (
        containsReducibleNumericOperation(
          currentNode.left
        ) ||
        containsReducibleNumericOperation(
          currentNode.right
        )
      );
    }


    case "power": {
      const base =
        unwrapParentheses(
          currentNode.base
        );

      const exponent =
        unwrapParentheses(
          currentNode.exponent
        );

      if (
        base?.type ===
          "number" &&
        exponent?.type ===
          "number"
      ) {
        return true;
      }

      return (
        containsReducibleNumericOperation(
          currentNode.base
        ) ||
        containsReducibleNumericOperation(
          currentNode.exponent
        )
      );
    }


    default:
      return false;
  }
}


function collectAdditiveTerms(
  node,
  terms = []
) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (
    currentNode.type ===
    "add"
  ) {
    collectAdditiveTerms(
      currentNode.left,
      terms
    );

    collectAdditiveTerms(
      currentNode.right,
      terms
    );

    return terms;
  }

  if (
    currentNode.type ===
    "subtract"
  ) {
    collectAdditiveTerms(
      currentNode.left,
      terms
    );

    terms.push({
      node:
        currentNode.right,

      sign:
        -1
    });

    return terms;
  }

  terms.push({
    node:
      currentNode,

    sign:
      1
  });

  return terms;
}


function getMonomialKeyFromAst(node, keys) {
  if (node.type === "number") return "";
  if (keys?.has(node)) return keys.get(node);
  try {
    const polynomial =
      astToExactPolynomial(
        node
      );

    if (
      polynomial.size !== 1
    ) {
      return null;
    }

    return (
      polynomial.keys()
        .next()
        .value ?? ""
    );

  } catch (
    error
  ) {
    return null;
  }
}


function getAstStructureKey(
  node
) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (!currentNode) {
    return "";
  }


  switch (
    currentNode.type
  ) {
    case "number": {
      const { numerator, denominator } = readCoefficient(currentNode);
      return `number:${numerator}/${denominator}`;
    }


    case "variable":
      return `variable:${currentNode.name}`;


    case "unaryPlus":
      return getAstStructureKey(
        currentNode.operand
      );


    case "unaryMinus":
      return (
        `negative(` +
        `${getAstStructureKey(
          currentNode.operand
        )}` +
        `)`
      );


    case "add":
    case "subtract":
    case "multiply":
    case "divide":
      return (
        `${currentNode.type}(` +
        `${getAstStructureKey(
          currentNode.left
        )},` +
        `${getAstStructureKey(
          currentNode.right
        )}` +
        `)`
      );


    case "power":
      return (
        `power(` +
        `${getAstStructureKey(
          currentNode.base
        )},` +
        `${getAstStructureKey(
          currentNode.exponent
        )}` +
        `)`
      );


    default:
      return "";
  }
}


function isNonMonomialFactor(
  node
) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (!currentNode) {
    return false;
  }

  return (
    currentNode.type === "add" ||
    currentNode.type === "subtract"
  );
}


function getTermReductionKey(node, keys) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (!currentNode) {
    return null;
  }


  const monomialKey =
    getMonomialKeyFromAst(currentNode, keys);


  if (
    monomialKey !== null
  ) {
    return (
      `monomial:` +
      `${monomialKey}`
    );
  }


  if (
    currentNode.type ===
      "multiply"
  ) {
    const left =
      unwrapParentheses(
        currentNode.left
      );

    const right =
      unwrapParentheses(
        currentNode.right
      );


    if (
      isNonMonomialFactor(
        right
      )
    ) {
      return (
        `factor:` +
        `${getAstStructureKey(
          right
        )}`
      );
    }


    if (
      isNonMonomialFactor(
        left
      )
    ) {
      return (
        `factor:` +
        `${getAstStructureKey(
          left
        )}`
      );
    }


    const rightKey =
      getTermReductionKey(currentNode.right, keys);

    if (
      rightKey?.startsWith(
        "factor:"
      )
    ) {
      return rightKey;
    }


    const leftKey =
      getTermReductionKey(currentNode.left, keys);

    if (
      leftKey?.startsWith(
        "factor:"
      )
    ) {
      return leftKey;
    }
  }


  return null;
}


function containsLikeTerms(node, keys) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (!currentNode) {
    return false;
  }


  if (
    currentNode.type === "add" ||
    currentNode.type === "subtract"
  ) {
    const terms =
      collectAdditiveTerms(
        currentNode
      );

    const encounteredKeys =
      new Set();


    for (
      const term of terms
    ) {
      const key =
        getTermReductionKey(term.node, keys);

      if (
        key !== null
      ) {
        if (
          encounteredKeys.has(
            key
          )
        ) {
          return true;
        }

        encounteredKeys.add(
          key
        );
      }
    }
  }


  switch (
    currentNode.type
  ) {
    case "number":
    case "variable":
      return false;


    case "unaryPlus":
    case "unaryMinus":
      return containsLikeTerms(currentNode.operand, keys);


    case "add":
    case "subtract":
    case "multiply":
    case "divide":
      return (
        containsLikeTerms(currentNode.left, keys) ||
        containsLikeTerms(currentNode.right, keys)
      );


    case "power":
      return (
        containsLikeTerms(currentNode.base, keys) ||
        containsLikeTerms(currentNode.exponent, keys)
      );


    default:
      return false;
  }
}


export function isAlgebraReduced(node) {
  try {
    return checkReduction(node);
  } catch {
    return false;
  }
}

function checkReduction(node, keys) {
  if (!node) {
    return false;
  }


  if (
    containsReducibleNumericOperation(
      node
    )
  ) {
    return false;
  }


  if (
    containsLikeTerms(node, keys)
  ) {
    return false;
  }


  return true;
}


function containsAdditiveFactor(
  node
) {
  const currentNode =
    unwrapParentheses(
      node
    );

  if (!currentNode) {
    return false;
  }

  if (
    currentNode.type === "add" ||
    currentNode.type === "subtract"
  ) {
    return true;
  }

  return false;
}


export function isAlgebraFactorized(
  node
) {
  if (!node) {
    return false;
  }

  const currentNode =
    unwrapParentheses(
      node
    );

  switch (
    currentNode.type
  ) {
    case "multiply":
      return (
        containsAdditiveFactor(
          currentNode.left
        ) ||
        containsAdditiveFactor(
          currentNode.right
        ) ||
        isAlgebraFactorized(
          currentNode.left
        ) ||
        isAlgebraFactorized(
          currentNode.right
        )
      );


    case "power": {
      const base =
        unwrapParentheses(
          currentNode.base
        );

      const exponent =
        unwrapParentheses(
          currentNode.exponent
        );

      return (
        (
          base?.type === "add" ||
          base?.type === "subtract"
        ) &&
        isIntegerExponentAtLeast(exponent, 2n)
      );
    }


    case "unaryPlus":
    case "unaryMinus":
      return isAlgebraFactorized(
        currentNode.operand
      );


    default:
      return false;
  }
}


function getPolynomialCommonFactor(polynomial) {
  if (polynomial.size < 2) return null;
  let coefficientGcd = 0n;
  let commonPowers = null;
  for (const [key, coefficient] of polynomial) {
    if (coefficient.denominator !== 1n) return null;
    coefficientGcd = gcd(coefficientGcd, coefficient.numerator);

    const powers =
      parseMonomialKey(
        key
      );


    if (
      commonPowers ===
      null
    ) {
      commonPowers = {
        ...powers
      };

      continue;
    }


    for (
      const variable of Object.keys(
        commonPowers
      )
    ) {
      commonPowers[
        variable
      ] =
        Math.min(
          commonPowers[
            variable
          ] ?? 0,
          powers[
            variable
          ] ?? 0
        );

      if (
        commonPowers[
          variable
        ] === 0
      ) {
        delete commonPowers[
          variable
        ];
      }
    }
  }


  return {
    coefficient:
      coefficientGcd,

    powers:
      commonPowers ?? {}
  };
}


function hasNonTrivialCommonFactor(
  node
) {
  try {
    const polynomial =
      astToExactPolynomial(
        node
      );

    const commonFactor =
      getPolynomialCommonFactor(
        polynomial
      );

    if (
      !commonFactor
    ) {
      return false;
    }


    if (
      commonFactor.coefficient > 1n
    ) {
      return true;
    }


    if (
      Object.keys(
        commonFactor.powers
      ).length > 0
    ) {
      return true;
    }


    return false;

  } catch (
    error
  ) {
    return false;
  }
}


// Critère historique limité aux carrés entiers positifs.
export { createMonomialKey, parseMonomialKey, integerRoot as positiveIntegerRoot, checkedCoefficient };

function integerRoot({ numerator, denominator }) {
  if (denominator !== 1n || numerator <= 0n) return null;
  let root = 1n << BigInt(Math.ceil(numerator.toString(2).length / 2));
  while (true) {
    const next = (root + numerator / root) / 2n;
    if (next >= root) return root * root === numerator ? root : null;
    root = next;
  }
}

function isPerfectSquareMonomial(key, coefficient) {
  if (integerRoot(coefficient) === null) return false;
  const powers =
    parseMonomialKey(
      key
    );


  return Object.values(
    powers
  ).every(
    exponent =>
      exponent % 2 === 0
  );
}


function getSquareRootMonomial(
  key,
  coefficient
) {
  if (
    !isPerfectSquareMonomial(
      key,
      coefficient
    )
  ) {
    return null;
  }


  const powers =
    parseMonomialKey(
      key
    );

  const squareRootPowers = {};


  for (
    const [
      variable,
      exponent
    ] of Object.entries(
      powers
    )
  ) {
    squareRootPowers[
      variable
    ] =
      exponent / 2;
  }


  return {
    coefficient:
      integerRoot(coefficient),

    powers:
      squareRootPowers
  };
}


function multiplyMonomialData(
  monomial1,
  monomial2
) {
  const powers = {
    ...monomial1.powers
  };


  for (
    const [
      variable,
      exponent
    ] of Object.entries(
      monomial2.powers
    )
  ) {
    powers[
      variable
    ] =
      (
        powers[
          variable
        ] ?? 0
      ) +
      exponent;
  }


  return {
    coefficient:
      monomial1.coefficient *
      monomial2.coefficient,

    key:
      createMonomialKey(
        powers
      )
  };
}


export function isPerfectSquareTrinomial(
  node
) {
  try {
    const polynomial =
      astToExactPolynomial(node);


    if (
      polynomial.size !== 3
    ) {
      return false;
    }


    const terms =
      Array.from(
        polynomial.entries()
      );


    for (
      let firstIndex = 0;
      firstIndex < terms.length;
      firstIndex++
    ) {
      for (
        let secondIndex =
          firstIndex + 1;
        secondIndex < terms.length;
        secondIndex++
      ) {
        const [
          firstKey,
          firstCoefficient
        ] =
          terms[
            firstIndex
          ];

        const [
          secondKey,
          secondCoefficient
        ] =
          terms[
            secondIndex
          ];


        const firstSquareRoot =
          getSquareRootMonomial(
            firstKey,
            firstCoefficient
          );

        const secondSquareRoot =
          getSquareRootMonomial(
            secondKey,
            secondCoefficient
          );


        if (
          !firstSquareRoot ||
          !secondSquareRoot
        ) {
          continue;
        }


        const product =
          multiplyMonomialData(
            firstSquareRoot,
            secondSquareRoot
          );


        const expectedMiddleCoefficient =
          2n *
          product.coefficient;


        const remainingIndex =
          [0, 1, 2].find(
            index =>
              index !== firstIndex &&
              index !== secondIndex
          );


        const [
          middleKey,
          middleCoefficient
        ] =
          terms[
            remainingIndex
          ];


        if (
          middleKey !==
          product.key
        ) {
          continue;
        }


        if (
          middleCoefficient.denominator === 1n &&
          (middleCoefficient.numerator === expectedMiddleCoefficient ||
            middleCoefficient.numerator === -expectedMiddleCoefficient)
        ) {
          return true;
        }
      }
    }


    return false;

  } catch (
    error
  ) {
    return false;
  }
}


export function isDifferenceOfSquares(
  node
) {
  try {
    const polynomial =
      astToExactPolynomial(node);


    if (
      polynomial.size !== 2
    ) {
      return false;
    }


    const terms =
      Array.from(
        polynomial.entries()
      );


    const positiveTerms =
      terms.filter(
        ([, coefficient]) =>
          coefficient.numerator > 0n
      );

    const negativeTerms =
      terms.filter(
        ([, coefficient]) =>
          coefficient.numerator < 0n
      );


    if (
      positiveTerms.length !== 1 ||
      negativeTerms.length !== 1
    ) {
      return false;
    }


    const [
      positiveKey,
      positiveCoefficient
    ] =
      positiveTerms[0];

    const [
      negativeKey,
      negativeCoefficient
    ] =
      negativeTerms[0];


    return (
      isPerfectSquareMonomial(
        positiveKey,
        positiveCoefficient
      ) &&
      isPerfectSquareMonomial(
        negativeKey,
        rational(-negativeCoefficient.numerator, negativeCoefficient.denominator)
      )
    );

  } catch (
    error
  ) {
    return false;
  }
}


function canPolynomialBeFactorizedFurther(
  node
) {
  if (
    hasNonTrivialCommonFactor(
      node
    )
  ) {
    return true;
  }


  if (
    isDifferenceOfSquares(
      node
    )
  ) {
    return true;
  }


  if (
    isPerfectSquareTrinomial(
      node
    )
  ) {
    return true;
  }


  return false;
}


export function isAlgebraFullyFactorized(
  node
) {
  if (
    !isAlgebraFactorized(
      node
    )
  ) {
    return false;
  }


  function checkFactors(
    currentNode
  ) {
    const unwrappedNode =
      unwrapParentheses(
        currentNode
      );


    if (
      unwrappedNode.type ===
        "add" ||
      unwrappedNode.type ===
        "subtract"
    ) {
      return !canPolynomialBeFactorizedFurther(
        unwrappedNode
      );
    }


    if (
      unwrappedNode.type ===
      "multiply"
    ) {
      return (
        checkFactors(
          unwrappedNode.left
        ) &&
        checkFactors(
          unwrappedNode.right
        )
      );
    }


    if (
      unwrappedNode.type ===
      "power"
    ) {
      return checkFactors(
        unwrappedNode.base
      );
    }


    if (
      unwrappedNode.type ===
        "unaryPlus" ||
      unwrappedNode.type ===
        "unaryMinus"
    ) {
      return checkFactors(
        unwrappedNode.operand
      );
    }


    return true;
  }


  return checkFactors(
    node
  );
}


function parseAlgebraTokens(
  tokens
) {
  let position = 0;


  function currentToken() {
    return (
      tokens[position] ??
      null
    );
  }


  function consumeToken() {
    const token =
      currentToken();

    position++;

    return token;
  }


  let nesting = 0;
  function nested(parse) {
    guard(++nesting <= limits.depth, "EXPRESSION_TOO_DEEP");
    const result = parse();
    nesting--;
    return result;
  }

  function parsePrimary() {
    const token =
      currentToken();

    if (!token) {
      throw new Error(
        "UNEXPECTED_END"
      );
    }

    // Nombre.
    if (
      token.type ===
      "number"
    ) {
      consumeToken();

      // Métadonnée invisible aux parcours énumérables et à JSON.stringify.
      return Object.defineProperty(
        { type: "number", value: token.value },
        "lexeme", { value: token.lexeme }
      );
    }


    // Variable.
    if (
      token.type ===
      "variable"
    ) {
      consumeToken();

      return {
        type:
          "variable",

        name:
          token.value
      };
    }


    // Expression entre parenthèses.
    if (
      token.type ===
        "parenthesis" &&
      token.value ===
        "("
    ) {
      consumeToken();

      const expression =
        nested(parseExpression);

      const closingParenthesis =
        currentToken();

      if (
        !closingParenthesis ||
        closingParenthesis.type !==
          "parenthesis" ||
        closingParenthesis.value !==
          ")"
      ) {
        throw new Error(
          "MISSING_CLOSING_PARENTHESIS"
        );
      }

      consumeToken();

      return {
        type:
          "parentheses",

        expression
      };
    }


    throw new Error(
      "EXPECTED_VALUE"
    );
  }


  function parsePower() {
    let left =
      parsePrimary();

    const token =
      currentToken();

    if (
      token &&
      token.type ===
        "operator" &&
      token.value ===
        "^"
    ) {
      consumeToken();

      const right =
        nested(parsePower);

      left = {
        type:
          "power",

        base:
          left,

        exponent:
          right
      };
    }

    return left;
  }


  function parseUnary() {
    const token =
      currentToken();

    if (
      token &&
      token.type ===
        "operator" &&
      (
        token.value === "+" ||
        token.value === "-"
      )
    ) {
      const operator =
        token.value;

      consumeToken();

      return {
        type:
          operator === "+"
            ? "unaryPlus"
            : "unaryMinus",

        operand:
          nested(parseUnary)
      };
    }

    return parsePower();
  }


  function parseProduct() {
    let left =
      parseUnary();

    while (true) {
      const token =
        currentToken();

      if (!token) {
        break;
      }


      // Multiplication ou division
      // explicite.
      if (
        token.type ===
          "operator" &&
        (
          token.value === "*" ||
          token.value === "/"
        )
      ) {
        const operator =
          token.value;

        consumeToken();

        const right =
          parseUnary();

        left = {
          type:
            operator === "*"
              ? "multiply"
              : "divide",

          left,
          right,

          implicit:
            false
        };

        continue;
      }


      // Multiplication implicite :
      //
      // 3x
      // 2(x+3)
      // x(x+1)
      // (x+1)(x-2)
      if (
        token.type ===
          "number" ||
        token.type ===
          "variable" ||
        (
          token.type ===
            "parenthesis" &&
          token.value ===
            "("
        )
      ) {
        const right =
          parseUnary();

        left = {
          type:
            "multiply",

          left,
          right,

          implicit:
            true
        };

        continue;
      }

      break;
    }

    return left;
  }


  function parseExpression() {
    let left =
      parseProduct();

    while (true) {
      const token =
        currentToken();

      if (
        !token ||
        token.type !==
          "operator" ||
        (
          token.value !== "+" &&
          token.value !== "-"
        )
      ) {
        break;
      }

      const operator =
        token.value;

      consumeToken();

      const right =
        parseProduct();

      left = {
        type:
          operator === "+"
            ? "add"
            : "subtract",

        left,
        right
      };
    }

    return left;
  }


  const ast =
    parseExpression();


  if (
    position !==
    tokens.length
  ) {
    throw new Error(
      "UNEXPECTED_TOKEN"
    );
  }


  // Les chaînes associatives à gauche sont construites par des boucles.
  function checkDepth(node, depth) {
    guard(depth <= limits.depth, "EXPRESSION_TOO_DEEP");
    for (const child of Object.values(node)) {
      if (typeof child === "object") checkDepth(child, depth + 1);
    }
  }
  checkDepth(ast, 0);
  return ast;
}


export function parseAlgebraExpression(
  input
) {
  const normalizedInput =
    normalizeAlgebraInput(
      input
    );

  if (
    normalizedInput === ""
  ) {
    throw new Error(
      "EMPTY_ALGEBRA_EXPRESSION"
    );
  }

  const tokens =
    tokenizeAlgebra(
      normalizedInput
    );

  const ast = parseAlgebraTokens(tokens);
  // L'évaluation numérique historique reste disponible pour ces entrées.
  if (typeof input === "number" && !Number.isSafeInteger(input)) {
    Object.defineProperty(ast, roundedInput, { value: true });
  }
  return ast;
}


/** Compare d'abord les polynômes, puis contrôle la forme de la saisie. */
export function validateAlgebra({
  userInput,
  validAnswers,
  form = "equivalent",
  requireDeveloped = false,
  requireReduced = false,
  requireIrreducibleCoefficients = false,
  ...factorOptions
}) {
  if ([requireDeveloped, requireReduced, requireIrreducibleCoefficients].some(flag => typeof flag !== "boolean")) {
    return unresolved("INVALID_ALGEBRA_REQUIREMENTS", "configuration");
  }
  let userAst;
  let userPolynomial;
  const keys = form === "reduced" || form === "developedAndReduced" ? new WeakMap() : null;
  const formData = requireDeveloped || requireReduced || requireIrreducibleCoefficients
    ? new WeakMap() : null;


  try {
    userAst =
      parseAlgebraExpression(
        userInput
      );
    userPolynomial = convertPolynomial(userAst, keys, formData);

  } catch (error) {
    const cause = algebraFailure(error);
    const errorCode = "INVALID_ALGEBRA_EXPRESSION";
    return cause ? unresolved(errorCode, "exact-limit", cause) : { valid: false, errorCode };
  }

  const references = Array.isArray(validAnswers) ? validAnswers : [validAnswers];
  let pending = references.length ? null : unresolved("MISSING_VALID_ANSWERS", "configuration");
  let equivalent = false;
  for (const reference of references) {
    if (!["string", "number"].includes(typeof reference)) {
      pending ??= unresolved("INVALID_REFERENCE", "reference-invalid");
      continue;
    }
    try {
      if (arePolynomialsEqual(userPolynomial, astToExactPolynomial(parseAlgebraExpression(reference)))) {
        equivalent = true;
        break;
      }
    } catch (error) {
      const cause = algebraFailure(error);
      if (cause) pending = unresolved("REFERENCE_UNAVAILABLE", "reference-limit", cause);
      else pending ??= unresolved("INVALID_REFERENCE", "reference-invalid", error.message);
    }
  }
  if (!equivalent && !pending) return { valid: false, errorCode: "WRONG_ALGEBRA_VALUE" };

  const failure = checkForm();
  if (equivalent) {
    if (failure?.indeterminate) return { ...failure, facts: { equivalent: true, requiredForm: "indeterminate" } };
    return failure ?? { valid: true, errorCode: null };
  }
  if (failure && !failure.indeterminate) {
    return { ...failure, facts: { equivalent: "indeterminate", requiredForm: "incorrect" },
      referenceDiagnostic: pending.diagnostic };
  }
  return pending;

  function checkForm() {
    switch (form) {
      case "equivalent": break;
      case "developed":
      case "developedAndReduced":
        if (!isAlgebraDeveloped(userAst)) return { valid: false, errorCode: "NOT_DEVELOPED" };
        if (form === "developed") break;
        // La forme combinée exige ensuite la réduction.
      case "reduced":
        if (!checkReduction(userAst, keys)) return { valid: false, errorCode: "NOT_REDUCED" };
        break;
      case "factorized":
        if (!isAlgebraFactorized(userAst)) return { valid: false, errorCode: "NOT_FACTORIZED" };
        break;
      case "fullyFactorized":
        if (!isAlgebraFullyFactorized(userAst)) return { valid: false, errorCode: "NOT_FULLY_FACTORIZED" };
        break;
      default:
        return unresolved("UNKNOWN_ALGEBRA_FORM", "configuration");
    }

    const failure = checkFactorForm(userAst, userPolynomial, factorOptions);
    if (failure && !failure.indeterminate) return failure;

    if (formData) {
      const shape = inspectAlgebraForm(userAst, formData);
      if (requireDeveloped && !shape.developed) return { valid: false, errorCode: "NOT_DEVELOPED" };
      if (requireReduced && !shape.reduced) return { valid: false, errorCode: "NOT_REDUCED" };
      if (requireIrreducibleCoefficients && !shape.irreducible) {
        return { valid: false, errorCode: "NOT_IRREDUCIBLE_COEFFICIENTS" };
      }
    }

    return failure;
  }
}
