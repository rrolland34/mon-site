// exercices/reperage/reperage_repere_orthonorme.js

import { presentCoordinatesQuestion } from "../coordinatesPresentation.js";

import { generateCoordinatePoint, createQCMCoordinates, figureConfig, createOrthonormalPlane } from "../generators/coordinateReading.js";


function createQCMPoints(
  point,
  name
) {

  const qcmPoints = [
    {
      x:
        point.x,

      y:
        point.y,

      name
    }
  ];


  const possibleDistractors = [
    {
      x:
        -point.x,

      y:
        point.y,

      name
    },

    {
      x:
        point.x,

      y:
        -point.y,

      name
    },

    {
      x:
        point.y,

      y:
        point.x,

      name
    },

    {
      x:
        -point.y,

      y:
        point.x,

      name
    },

    {
      x:
        point.y,

      y:
        -point.x,

      name
    }
  ];


  possibleDistractors.forEach(
    distractor => {

      const alreadyExists =
        qcmPoints.some(
          existingPoint =>
            existingPoint.x ===
              distractor.x &&
            existingPoint.y ===
              distractor.y
        );


      if (
        !alreadyExists &&
        qcmPoints.length < 4
      ) {

        qcmPoints.push(
          distractor
        );
      }
    }
  );


  return qcmPoints;
}


function generateQuestions() {

  const usedCoordinates = [];


  const pointA =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointB =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointC =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointD =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointE =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointF =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointG =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointH =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointI =
    generateCoordinatePoint(Math.random, usedCoordinates);

  const pointJ =
    generateCoordinatePoint(Math.random, usedCoordinates);


  const figureA =
    createOrthonormalPlane();

  const figureB =
    createOrthonormalPlane();

  const figureC =
    createOrthonormalPlane();

  const figureD =
    createOrthonormalPlane();

  const figureE =
    createOrthonormalPlane();

  const figureF =
    createOrthonormalPlane();

  const figureG =
    createOrthonormalPlane();

  const figureH =
    createOrthonormalPlane();

  const figureI =
    createOrthonormalPlane();

  const figureJ =
    createOrthonormalPlane();


  const qcmPointsA =
    createQCMPoints(
      pointA,
      "A"
    );

  const qcmCoordinatesB =
    createQCMCoordinates(
      pointB,
      "B"
    );

  const qcmPointsC =
    createQCMPoints(
      pointC,
      "C"
    );

  const qcmCoordinatesD =
    createQCMCoordinates(
      pointD,
      "D"
    );

  const qcmPointsE =
    createQCMPoints(
      pointE,
      "E"
    );

  const qcmCoordinatesF =
    createQCMCoordinates(
      pointF,
      "F"
    );

  const qcmPointsG =
    createQCMPoints(
      pointG,
      "G"
    );

  const qcmCoordinatesH =
    createQCMCoordinates(
      pointH,
      "H"
    );

  const qcmPointsI =
    createQCMPoints(
      pointI,
      "I"
    );

  const qcmCoordinatesJ =
    createQCMCoordinates(
      pointJ,
      "J"
    );


  const question1 = {

    id:
      "q1",

    title:
      "Repérage",

    subtitle:
      "Repérage dans un repère orthonormé",

    answerMode:
      "point",

    question: {

      point: `
        <div>
          <p>
            Placer le point
            \\(\\mathrm{A}(${pointA.x}\\,;\\,${pointA.y})\\)
            dans le repère.
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureA}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer le point
            \\(\\mathrm{A}(${pointA.x}\\,;\\,${pointA.y})\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureA}
          </div>
        </div>
      `
    },

    figureConfig,

    qcmPoints:
      qcmPointsA,

    answerPoint: {

      x:
        pointA.x,

      y:
        pointA.y,

      name:
        "A"
    }
  };


  const question2 = {

    id:
      "q2",

    title:
      "Repérage",

    subtitle:
      "Lire les coordonnées d'un point",

    question: {

      direct: `
        <div>
          <p>
            Donner les coordonnées
            du point \\(\\mathrm{B}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureB}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer les coordonnées
            du point \\(\\mathrm{B}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureB}
          </div>
        </div>
      `
    },

    answers: [
      `B(${pointB.x};${pointB.y})`
    ],

    possible_answers:
      qcmCoordinatesB,

    answerRule: {

      type:
        "coordinates",

      valueRule: {

        type:
          "integer"
      }
    },

    figureConfig,

    givenPoint: {

      x:
        pointB.x,

      y:
        pointB.y,

      name:
        "B"
    }
  };


  const question3 = {

    id:
      "q3",

    title:
      "Repérage",

    subtitle:
      "Repérage dans un repère orthonormé",

    answerMode:
      "point",

    question: {

      point: `
        <div>
          <p>
            Placer le point
            \\(\\mathrm{C}(${pointC.x}\\,;\\,${pointC.y})\\)
            dans le repère.
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureC}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer le point
            \\(\\mathrm{C}(${pointC.x}\\,;\\,${pointC.y})\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureC}
          </div>
        </div>
      `
    },

    figureConfig,

    qcmPoints:
      qcmPointsC,

    answerPoint: {

      x:
        pointC.x,

      y:
        pointC.y,

      name:
        "C"
    }
  };


  const question4 = {

    id:
      "q4",

    title:
      "Repérage",

    subtitle:
      "Lire les coordonnées d'un point",

    question: {

      direct: `
        <div>
          <p>
            Donner les coordonnées
            du point \\(\\mathrm{D}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureD}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer les coordonnées
            du point \\(\\mathrm{D}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureD}
          </div>
        </div>
      `
    },

    answers: [
      `D(${pointD.x};${pointD.y})`
    ],

    possible_answers:
      qcmCoordinatesD,

    answerRule: {

      type:
        "coordinates",

      valueRule: {

        type:
          "integer"
      }
    },

    figureConfig,

    givenPoint: {

      x:
        pointD.x,

      y:
        pointD.y,

      name:
        "D"
    }
  };


  const question5 = {

    id:
      "q5",

    title:
      "Repérage",

    subtitle:
      "Repérage dans un repère orthonormé",

    answerMode:
      "point",

    question: {

      point: `
        <div>
          <p>
            Placer le point
            \\(\\mathrm{E}(${pointE.x}\\,;\\,${pointE.y})\\)
            dans le repère.
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureE}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer le point
            \\(\\mathrm{E}(${pointE.x}\\,;\\,${pointE.y})\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureE}
          </div>
        </div>
      `
    },

    figureConfig,

    qcmPoints:
      qcmPointsE,

    answerPoint: {

      x:
        pointE.x,

      y:
        pointE.y,

      name:
        "E"
    }
  };


  const question6 = {

    id:
      "q6",

    title:
      "Repérage",

    subtitle:
      "Lire les coordonnées d'un point",

    question: {

      direct: `
        <div>
          <p>
            Donner les coordonnées
            du point \\(\\mathrm{F}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureF}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer les coordonnées
            du point \\(\\mathrm{F}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureF}
          </div>
        </div>
      `
    },

    answers: [
      `F(${pointF.x};${pointF.y})`
    ],

    possible_answers:
      qcmCoordinatesF,

    answerRule: {

      type:
        "coordinates",

      valueRule: {

        type:
          "integer"
      }
    },

    figureConfig,

    givenPoint: {

      x:
        pointF.x,

      y:
        pointF.y,

      name:
        "F"
    }
  };


  const question7 = {

    id:
      "q7",

    title:
      "Repérage",

    subtitle:
      "Repérage dans un repère orthonormé",

    answerMode:
      "point",

    question: {

      point: `
        <div>
          <p>
            Placer le point
            \\(\\mathrm{G}(${pointG.x}\\,;\\,${pointG.y})\\)
            dans le repère.
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureG}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer le point
            \\(\\mathrm{G}(${pointG.x}\\,;\\,${pointG.y})\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureG}
          </div>
        </div>
      `
    },

    figureConfig,

    qcmPoints:
      qcmPointsG,

    answerPoint: {

      x:
        pointG.x,

      y:
        pointG.y,

      name:
        "G"
    }
  };


  const question8 = {

    id:
      "q8",

    title:
      "Repérage",

    subtitle:
      "Lire les coordonnées d'un point",

    question: {

      direct: `
        <div>
          <p>
            Donner les coordonnées
            du point \\(\\mathrm{H}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureH}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer les coordonnées
            du point \\(\\mathrm{H}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureH}
          </div>
        </div>
      `
    },

    answers: [
      `H(${pointH.x};${pointH.y})`
    ],

    possible_answers:
      qcmCoordinatesH,

    answerRule: {

      type:
        "coordinates",

      valueRule: {

        type:
          "integer"
      }
    },

    figureConfig,

    givenPoint: {

      x:
        pointH.x,

      y:
        pointH.y,

      name:
        "H"
    }
  };


  const question9 = {

    id:
      "q9",

    title:
      "Repérage",

    subtitle:
      "Repérage dans un repère orthonormé",

    answerMode:
      "point",

    question: {

      point: `
        <div>
          <p>
            Placer le point
            \\(\\mathrm{I}(${pointI.x}\\,;\\,${pointI.y})\\)
            dans le repère.
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureI}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer le point
            \\(\\mathrm{I}(${pointI.x}\\,;\\,${pointI.y})\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureI}
          </div>
        </div>
      `
    },

    figureConfig,

    qcmPoints:
      qcmPointsI,

    answerPoint: {

      x:
        pointI.x,

      y:
        pointI.y,

      name:
        "I"
    }
  };


  const question10 = {

    id:
      "q10",

    title:
      "Repérage",

    subtitle:
      "Lire les coordonnées d'un point",

    question: {

      direct: `
        <div>
          <p>
            Donner les coordonnées
            du point \\(\\mathrm{J}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureJ}
          </div>
        </div>
      `,

      qcm: `
        <div>
          <p>
            Parmi les quatre propositions,
            déterminer les coordonnées
            du point \\(\\mathrm{J}\\).
          </p>

          <div
            class="question-display question-with-figure"
          >
            ${figureJ}
          </div>
        </div>
      `
    },

    answers: [
      `J(${pointJ.x};${pointJ.y})`
    ],

    possible_answers:
      qcmCoordinatesJ,

    answerRule: {

      type:
        "coordinates",

      valueRule: {

        type:
          "integer"
      }
    },

    figureConfig,

    givenPoint: {

      x:
        pointJ.x,

      y:
        pointJ.y,

      name:
        "J"
    }
  };


  return [
    question1,
    question2,
    question3,
    question4,
    question5,
    question6,
    question7,
    question8,
    question9,
    question10
  ].map(question => ({ ...presentCoordinatesQuestion(question), exportCartesianFigure: true }));
}


export default {

  title:
    "Repérage dans un repère orthonormé",

  shuffle:
    false,

  generateQuestions,

  questions:
    generateQuestions()
};