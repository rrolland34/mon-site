// core/answerParser.js

// Le signe moins typographique représente le même opérateur que le moins ASCII.
export function normalizeMathMinus(value) {
  return typeof value === "string" ? value.replaceAll("\u2212", "-") : value;
}

/**
 * Normalise une réponse saisie par l'utilisateur.
 *
 * Exemples :
 * " 01,5 "       -> "1.5"
 * "\\frac{1}{2}" -> "1/2"
 * "\\dfrac{1}{2}" -> "1/2"
 * "10^3"         -> "1000"
 */
export function normalizeAnswer(value) {
  if (value === null || value === undefined) {
    return "";
  }

  return normalizeMathMinus(String(value))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "")
    .replace(/\{,\}/g, ".")
    .replace(",", ".")
    .replace(/^0+(\d)/, "$1")
    .replace(/\\\(|\\\)|\\\[|\\\]/g, "")
    .replace(/\\,|~/g, "")
    .replace(/\\(?:d)?frac{(-?\d+(?:\.\d+)?)}{(-?\d+(?:\.\d+)?)}/g,"$1/$2")
    .replace(/10\^(-?\d+)/g, (_, exponent) =>
      String(Math.pow(10, Number(exponent)))
    );
}

export function numericLimit(unit = "") {
  return { valid: false, value: null, unit, indeterminate: true, errorCode: "NUMBER_RANGE",
    diagnostic: { kind: "numeric-limit", code: "NUMBER_RANGE" } };
}

export function conversionLimited(value, original) {
  return !Number.isFinite(value) || (value === 0 && original !== 0);
}

export function unavailableReference(result) {
  return { valid: false, indeterminate: true, diagnostic: {
    kind: result.indeterminate ? 'reference-limit' : 'reference-invalid',
    code: result.diagnostic?.code ?? result.errorCode ?? 'INVALID_REFERENCE'
  } };
}

/**
 * Transforme une réponse normalisée en valeur numérique et unité.
 */
export function parseAnswer(value) {
  const normalizedValue = normalizeAnswer(value);

  const match = normalizedValue.match(
    /^(.+?)([a-z]*|%)$/
  );

  if (!match) {
    return {
      valid: false,
      value: null,
      unit: ""
    };
  }

  const valueString = match[1];
  const unit = match[2];

  let numericValue;
  function outsideRange(part) {
    return /^-?\d+(?:\.\d+)?$/.test(part) &&
      (!Number.isFinite(Number(part)) || (Number(part) === 0 && /[1-9]/.test(part)));
  }

  /*
  * Cas d'une somme de plusieurs termes :
  *
  * 50+508/1000
  * 508/1000+50
  * 72+3/10+6/100+9/1000
  */
  if (valueString.includes("+")) {
    const terms = valueString.split("+");

    let sum = 0;

    for (const term of terms) {
      let termValue;

      if (
        /^-?\d+(?:\.\d+)?\/-?\d+(?:\.\d+)?$/.test(term)
      ) {
        if (term.split("/").some(outsideRange)) return numericLimit(unit);
        const [numerator, denominator] =
          term.split("/").map(Number);

        if (denominator === 0) {
          return {
            valid: false,
            value: null,
            unit
          };
        }

        termValue =
          numerator / denominator;
        if (conversionLimited(termValue, numerator)) return numericLimit(unit);
      } else if (
        /^-?\d+(?:\.\d+)?$/.test(term)
      ) {
        if (outsideRange(term)) return numericLimit(unit);
        termValue = Number(term);
      } else {
        return {
          valid: false,
          value: null,
          unit
        };
      }

      if (!Number.isFinite(termValue)) return numericLimit(unit);

      sum += termValue;
    }

    numericValue = sum;
  }

  /*
   * Cas d'une fraction simple :
   * 508/1000
   */
  else if (
    /^-?\d+(?:\.\d+)?\/-?\d+(?:\.\d+)?$/.test(valueString)
  ) {
    if (valueString.split("/").some(outsideRange)) return numericLimit(unit);
    const [numerator, denominator] = valueString
      .split("/")
      .map(Number);

    if (denominator === 0) {
      return {
        valid: false,
        value: null,
        unit
      };
    }

    numericValue = numerator / denominator;
    if (conversionLimited(numericValue, numerator)) return numericLimit(unit);
  }

  /*
   * Cas d'un nombre simple :
   * 50
   * 50.508
   */
  else if (
    /^-?\d+(?:\.\d+)?$/.test(valueString)
  ) {
    if (outsideRange(valueString)) return numericLimit(unit);
    numericValue = Number(valueString);
  }

  /*
   * Toute autre expression est invalide.
   */
  else {
    return {
      valid: false,
      value: null,
      unit
    };
  }

  if (!Number.isFinite(numericValue)) return numericLimit(unit);

  if (unit === "%") {
    numericValue /= 100;
  }

  return {
    valid: true,
    value: numericValue,
    unit
  };
}
