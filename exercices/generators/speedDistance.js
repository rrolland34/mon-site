import { formatAnswer } from "../../core/answerFormatting.js";

/**
 * Limite les imprécisions liées
 * aux nombres flottants.
 */
export function roundValue(
  value
) {
  return Number(
    value.toFixed(
      10
    )
  );
}

/**
 * Arrondit une valeur destinée
 * à être affichée dans un QCM.
 */
export function roundQCMValue(
  value
) {
  return Number(
    value.toFixed(
      2
    )
  );
}

/**
 * Convertit une durée décimale
 * en heures et minutes.
 *
 * Exemple :
 * 2,4 h → 2 h 24 min
 */
export function convertDecimalHoursToDuration(
  decimalHours
) {

  const totalMinutes =
    Math.round(
      decimalHours *
      60
    );

  const hours =
    Math.floor(
      totalMinutes /
      60
    );

  const minutes =
    totalMinutes %
    60;

  return {
    hours,
    minutes,
    totalMinutes
  };
}

/**
 * Forme visible d’une durée
 * dans les questions.
 */
export function formatDurationForMath({
  hours,
  minutes
}) {

  if (
    minutes === 0
  ) {
    return (
      `${hours}\\ \\text{h}`
    );
  }

  return (
    `${hours}\\ \\text{h}\\ ` +
    `${minutes}\\ \\text{min}`
  );
}

/**
 * Forme technique d’une longueur.
 */
export function createRawLength(
  value,
  unit
) {

  return (
    `${String(
      roundValue(
        value
      )
    )} ${unit}`
  );
}

/**
 * Affichage MathJax d’un nombre
 * suivi d’une unité.
 */
export function formatMeasureForMath(
  value,
  unit
) {

  return (
    `${formatAnswer(
      roundValue(
        value
      ),
      "math"
    )}\\ \\text{${unit}}`
  );
}

/**
 * Affichage MathJax d’une réponse.
 */
export function createMeasureDisplayAnswer(
  value,
  unit
) {

  return (
    `\\(${formatMeasureForMath(
      value,
      unit
    )}\\)`
  );
}

/**
 * Construit quatre réponses numériques
 * distinctes pour un QCM.
 *
 * La bonne réponse reste en première
 * position avant le mélange du QCM.
 */
export function createNumericPossibleAnswers({
  correctValue,
  unit,
  distractorCandidates,
  minValue = 0,
  maxValue = Infinity
}) {

  const roundedCorrectValue =
    roundQCMValue(
      correctValue
    );

  const distractors =
    [];

  for (
    const candidate
    of distractorCandidates
  ) {

    const roundedCandidate =
      roundQCMValue(
        candidate
      );

    const isUsable =
      Number.isFinite(
        roundedCandidate
      ) &&
      roundedCandidate >=
        minValue &&
      roundedCandidate <=
        maxValue &&
      roundedCandidate !==
        roundedCorrectValue &&
      !distractors.includes(
        roundedCandidate
      );

    if (
      isUsable
    ) {
      distractors.push(
        roundedCandidate
      );
    }

    if (
      distractors.length === 3
    ) {
      break;
    }
  }


  /*
   * Valeurs de secours proches de
   * la bonne réponse si plusieurs
   * distracteurs sont identiques
   * ou hors de l’intervalle imposé.
   */
  let offset =
    1;

  while (
    distractors.length < 3
  ) {

    const directions = [
      1,
      -1
    ];

    for (
      const direction
      of directions
    ) {

      const fallbackValue =
        roundQCMValue(
          roundedCorrectValue +
          direction *
          offset
        );

      const isUsable =
        fallbackValue >=
          minValue &&
        fallbackValue <=
          maxValue &&
        fallbackValue !==
          roundedCorrectValue &&
        !distractors.includes(
          fallbackValue
        );

      if (
        isUsable
      ) {
        distractors.push(
          fallbackValue
        );
      }

      if (
        distractors.length === 3
      ) {
        break;
      }
    }

    offset++;
  }


  return [
    `${formatAnswer(
      roundedCorrectValue
    )} ${unit}`,

    ...distractors.map(
      value =>
        `${formatAnswer(
          value
        )} ${unit}`
    )
  ];
}

/**
 * 2. Calculer une distance
 * connaissant la vitesse et le temps.
 */
export function createDistanceQuestion(
  speed,
  durationInHours,
  { distractorCandidates } = {}
) {

  const duration =
    convertDecimalHoursToDuration(
      durationInHours
    );

  const distance =
    roundValue(
      speed *
      durationInHours
    );

  const possibleAnswers =
    createNumericPossibleAnswers({
      correctValue:
        distance,

      unit:
        "km",

      distractorCandidates: distractorCandidates ?? [
        speed /
          durationInHours,

        speed,

        distance /
          2,

        distance *
          2,

        distance +
          speed,

        Math.abs(
          distance -
          speed
        )
      ],

      minValue:
        1,

      maxValue:
        1500
    });


  return {
    question: `
      <div class="two-line-question">
        <div>
          Un automobiliste roule à la vitesse
          moyenne de
        </div>

        <div>
          \\(${formatMeasureForMath(
            speed,
            "km/h"
          )}\\)
          pendant
          \\(${formatDurationForMath(
            duration
          )}\\).
        </div>

        <div>
          Quelle distance, en kilomètres,
          a-t-il parcourue ?
        </div>
      </div>
    `,

    answers: [
      createRawLength(
        distance,
        "km"
      )
    ],

    display_answer:
      createMeasureDisplayAnswer(
        distance,
        "km"
      ),

    possible_answers:
      possibleAnswers,

    answerRule: {
      type:
        "length",

      requiredUnit:
        "km"
    }
  };
}
