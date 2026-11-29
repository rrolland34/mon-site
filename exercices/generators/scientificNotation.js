import { formatAnswer } from "../../core/answerFormatting.js";
import { melangerTableau } from "../../core/tableaux.js";

export function cleanNumber(
  value
) {
  return Number(
    value.toPrecision(
      12
    )
  );
}

function scientificText(
  coefficient,
  exponent
) {
  return (
    `${cleanNumber(
      coefficient
    )}*10^${exponent}`
  );
}

export function scientificLatex(
  coefficient,
  exponent
) {
  return (
    `${formatAnswer(
      coefficient,
      "math"
    )}` +
    `\\times 10^{${exponent}}`
  );
}

function isAllowedScientificExponent(
  exponent
) {
  return (
    exponent !== 0 &&
    exponent !== 1
  );
}

export function createDistinctAnswers(
  correctAnswer,
  distractors,
  random
) {
  const answers = [
    String(
      correctAnswer
    )
  ];

  for (
    const distractor
    of distractors
  ) {

    const value =
      String(
        distractor
      );

    if (
      !answers.includes(
        value
      )
    ) {
      answers.push(
        value
      );
    }

    if (
      answers.length === 4
    ) {
      break;
    }
  }

  return melangerTableau(
    answers,
    random
  );
}

function createScientificDistractors(
  coefficient,
  exponent
) {
  const candidates =
    [];

  const addCandidate = (
    candidateCoefficient,
    candidateExponent
  ) => {

    if (
      !isAllowedScientificExponent(
        candidateExponent
      )
    ) {
      return;
    }

    const candidate =
      scientificText(
        candidateCoefficient,
        candidateExponent
      );

    if (
      !candidates.includes(
        candidate
      )
    ) {
      candidates.push(
        candidate
      );
    }
  };


  addCandidate(
    coefficient,
    exponent + 1
  );

  addCandidate(
    coefficient,
    exponent - 1
  );

  addCandidate(
    cleanNumber(
      coefficient * 10
    ),
    exponent - 1
  );

  addCandidate(
    cleanNumber(
      coefficient / 10
    ),
    exponent + 1
  );

  addCandidate(
    -coefficient,
    exponent
  );

  addCandidate(
    coefficient,
    exponent + 2
  );

  addCandidate(
    coefficient,
    exponent - 2
  );

  addCandidate(
    cleanNumber(
      coefficient + 1
    ),
    exponent
  );

  addCandidate(
    cleanNumber(
      coefficient - 1
    ),
    exponent
  );


  return candidates;
}

export function createScientificQuestion({
  id,
  subtitle,
  coefficient,
  exponent,
  random
}) {

  const value =
    cleanNumber(
      coefficient *
      10 ** exponent
    );


  const answer =
    scientificText(
      coefficient,
      exponent
    );


  const distractors =
    createScientificDistractors(
      coefficient,
      exponent
    );


  const possibleAnswers =
    createDistinctAnswers(
      answer,
      distractors,
      random
    );


  return {
    id,

    title:
      "Écriture scientifique",

    subtitle,

    question: {
      direct: `
        <div>
          <p>
            Donner l'écriture scientifique
            du nombre suivant :
          </p>

          <p class="question-expression">
            \\[
              ${formatAnswer(
                value,
                "math"
              )}
            \\]
          </p>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer l'écriture scientifique
            du nombre suivant :
          </p>

          <p class="question-expression">
            \\[
              ${formatAnswer(
                value,
                "math"
              )}
            \\]
          </p>
        </div>
      `
    },

    answers: [
      answer
    ],

    possible_answers:
      possibleAnswers,

    answerRule: {
      type:
        "scientificNotation",

      expectedValue:
        value
    },

    inputTools: [
      "power"
    ]
  };
}
