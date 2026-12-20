// core/validators/powerValidator.js

export function validatePower({
  userInput,
  expectedValue,
  expectedBase = null,
  allowOneForZeroExponent = true
}) {

  if (!Number.isFinite(expectedValue)) return { valid: false, indeterminate: true,
    diagnostic: { kind: "configuration", code: "INVALID_EXPECTED_VALUE" } };
  const limit = { valid: false, indeterminate: true, errorCode: "INVALID_POWER_VALUE",
    diagnostic: { kind: "numeric-limit", code: "NUMBER_RANGE" } };
  const normalized =
    String(userInput)
      .trim()
      .replace(
        /\s+/g,
        ""
      )
      .replace(
        ",",
        "."
      )
      .replace(
        /²/g,
        "^2"
      )
      .replace(
        /\^\{(-?\d+)\}/g,
        "^$1"
      )
      .replace(
        /\^\((-?\d+)\)/g,
        "^$1"
      );


  if (
    allowOneForZeroExponent &&
    normalized === "1" &&
    expectedValue === 1
  ) {
    return {
      valid: true,
      errorCode: null
    };
  }


  const match =
    normalized.match(
      /^(?:(\d+(?:\.\d+)?)|\((-?\d+(?:\.\d+)?)\))\^(-?\d+)$/
    );


  if (!match) {
    return {
      valid: false,

      errorCode:
        "INVALID_POWER_FORMAT"
    };
  }


  const base =
    Number(
      match[1] ??
      match[2]
    );

  const exponent =
    Number(
      match[3]
    );

  if (!Number.isFinite(base) || (base === 0 && /[1-9]/.test(match[1] ?? match[2]))) return limit;
  if (expectedBase !== null && base !== expectedBase) {
    return { valid: false, errorCode: "INVALID_POWER_FORMAT" };
  }


  if (
    base === 0 &&
    exponent <= 0
  ) {
    return {
      valid: false,

      errorCode:
        "INVALID_POWER_VALUE"
    };
  }


  if (!Number.isSafeInteger(exponent)) return limit;
  const value =
    base ** exponent;


  if (!Number.isFinite(value) || (value === 0 && base !== 0)) return limit;


  const tolerance =
    1e-12;


  const valid =
    Math.abs(
      value -
      expectedValue
    ) <=
    tolerance *
    Math.max(
      1,
      Math.abs(expectedValue)
    );


  return {
    valid,

    errorCode:
      valid
        ? null
        : "WRONG_POWER"
  };
}
