import { renderMath, clearMath } from "./mathRendering.js";
import { correctionHtml, correctionColor } from './correctionColors.js';
// core/stepCorrectionRenderer.js

// Les scènes cumulatives contiennent déjà toute la démonstration courante.
// Une scène sans texte sépare deux démonstrations (par exemple le parallélisme
// puis Thalès) : conserver la version complète de chacune, sans répétitions.
export function createCompleteCorrectionScene(scenes, { cumulative = false } = {}) {
  const contents = [];
  let pending = "";
  for (const scene of scenes) {
    if (cumulative) {
      if (scene.html) pending = scene.html;
      else if (pending) { contents.push(pending); pending = ""; }
    } else if (scene.html) contents.push(scene.html);
  }
  if (pending) contents.push(pending);
  return {
    ...scenes[scenes.length - 1],
    html: contents.map(html => `<div>${html}</div>`).join("")
  };
}

export function renderStepCorrection({
  container,
  scene,
  alignmentSteps,
  renderFigure,
  onReady
}) {
  if (!container || !scene) {
    return;
  }

  clearMath(container);
  container.innerHTML = "";

  const sceneLayout =
    document.createElement(
      "div"
    );

  sceneLayout.className =
    "step-correction-layout";

  if (
    scene.figure &&
    typeof renderFigure === "function"
  ) {
    const figureContainer =
      document.createElement(
        "div"
      );

    figureContainer.className =
      "step-correction-figure";

    figureContainer.innerHTML =
      correctionHtml(renderFigure(
        scene.figure
      ));

    sceneLayout.appendChild(
      figureContainer
    );
  }

  if (scene.sideContent) {
    const sideContainer =
      document.createElement(
        "div"
      );

    sideContainer.className =
      "step-correction-side";

    sideContainer.innerHTML =
      correctionHtml(scene.sideContent.html ?? "");

    if (scene.sideContent.color) {
      sideContainer.style.color =
        correctionColor(scene.sideContent.color);
    }

    sceneLayout.appendChild(
      sideContainer
    );
  }

  container.appendChild(
    sceneLayout
  );

  if (scene.html) {
    const contentContainer =
      document.createElement(
        "div"
      );

    contentContainer.className =
      "step-correction-content";

    contentContainer.innerHTML =
      correctionHtml(scene.html);

    container.appendChild(
      contentContainer
    );
  }

  // Mesurer le calcul entier dans la même passe MathJax, sans afficher les
  // étapes suivantes. La largeur reste identique lors des allers-retours.
  const row = alignmentSteps && scene.html?.includes('algebra-step-formula')
    ? container.querySelector('.algebra-step-formula:not([data-identity])') : null;
  let ruler;
  if (row) {
    ruler = document.createElement('div');
    ruler.setAttribute('aria-hidden', 'true');
    ruler.style.cssText = 'position:absolute;visibility:hidden;width:max-content;height:0;overflow:hidden';
    ruler.innerHTML = alignmentSteps.filter(s => !s.html.includes('data-identity')).map(s => s.html).join('');
    container.appendChild(ruler);
  }

  // Snapshot targets: late MathJax work only sees the old, detached scene.
  const targets = Array.from(container.children);
  const isCurrent = () => container.isConnected !== false &&
    targets.every(target => Array.from(container.children).includes(target));
  return renderMath(container, { targets }).then(async rendered => {
    if (ruler && isCurrent()) {
      // Forcer la demande des polices avant de mesurer les glyphes définitifs.
      ruler.getBoundingClientRect();
      await document.fonts?.ready;
      if (!isCurrent()) return rendered;
      if (rendered) {
        // Une fraction de pixel perdue dans la conversion px/em peut isoler le A.
        const em = (ruler.getBoundingClientRect().width + 0.5) / parseFloat(getComputedStyle(row).fontSize);
        row.parentElement.style.setProperty('--algebra-width', 'min(100%, ' + em + 'em)');
      }
      globalThis.MathJax?.typesetClear?.([ruler]);
      targets.splice(targets.indexOf(ruler), 1);
      ruler.remove();
    }
    if (isCurrent()) onReady?.({ rendered, isCurrent });
    return rendered;
  });
}
