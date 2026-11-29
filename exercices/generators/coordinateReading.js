import { createCartesianPlaneSVG } from "../figures/cartesianPlaneFigure.js";

export function generateCoordinatePoint(random, usedCoordinates) {

  let x;
  let y;
  let alreadyUsed;

  do {

    x =
      Math.floor(
        random() *
        9
      ) -
      4;

    y =
      Math.floor(
        random() *
        9
      ) -
      4;

    alreadyUsed =
      usedCoordinates.some(
        point =>
          point.x === x &&
          point.y === y
      );

  } while (
    x === y ||
    alreadyUsed
  );


  const point = {
    x,
    y
  };


  usedCoordinates.push(
    point
  );


  return point;
}

export function createQCMCoordinates(
  point,
  name
) {

  const qcmCoordinates = [
    `${name}(${point.x};${point.y})`
  ];


  const possibleDistractors = [
    `${name}(${-point.x};${point.y})`,
    `${name}(${point.x};${-point.y})`,
    `${name}(${point.y};${point.x})`,
    `${name}(${-point.y};${point.x})`,
    `${name}(${point.y};${-point.x})`
  ];


  possibleDistractors.forEach(
    answer => {

      if (
        !qcmCoordinates.includes(
          answer
        ) &&
        qcmCoordinates.length < 4
      ) {

        qcmCoordinates.push(
          answer
        );
      }
    }
  );


  return qcmCoordinates;
}

export const figureConfig = {

  width:
    600,

  height:
    595,


  padding: {
    left:
      45,

    right:
      20,

    top:
      20,

    bottom:
      40
  },


  range: {
    xMin:
      -5,

    xMax:
      5,

    yMin:
      -5,

    yMax:
      5
  },


  axes: {

    x: {
      show:
        true,

      step:
        1,

      strokeWidth:
        2
    },


    y: {
      show:
        true,

      step:
        1,

      strokeWidth:
        2
    }
  },


  grid: {

    main: {
      show:
        true,

      xStep:
        1,

      yStep:
        1,

      strokeWidth:
        0.7,

      opacity:
        0.45
    },


    sub: {
      show:
        false,

      xStep:
        0.2,

      yStep:
        0.2,

      strokeWidth:
        0.4,

      opacity:
        0.25
    }
  }
};

export function createOrthonormalPlane() {
  return createCartesianPlaneSVG(figureConfig).replace(
    'class="cartesian-plane"',
    'class="cartesian-plane" data-orthonormal-plane="true" style="width:100%;max-width:560px;height:auto"'
  );
}
