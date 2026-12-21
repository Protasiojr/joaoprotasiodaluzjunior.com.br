import { animate, inView } from "motion";

import { createUniverse } from "./universe.js";


const hero = document.querySelector(".hero");
const stage = hero.querySelector(".hero-visual");

const reduce = { get matches() { return document.documentElement.dataset.motion === "off"; } };
const ease = [0.22, 0.74, 0.25, 1];
createUniverse(reduce);

// As entradas só acontecem uma vez, sem ocultar o conteúdo antes de rolar.
if ("IntersectionObserver" in window) {
  inView("[data-reveal]", (element) => {
    if (reduce.matches) return;
    const index = element.matches(".service-card, .step, .case")
      ? [...element.parentElement.children].indexOf(element) % 3 : 0;
    if (element.matches(".section-head, .faq-intro")) return;
    animate(element, { opacity: [0.1, 1], y: [58, 0], scale:[.94,1] }, {
      duration: 0.76, delay: index * 0.11, ease,
      onComplete: () => element.style.removeProperty("transform")
    });
  }, { margin: "0px 0px 25px 0px" });
}
if (!reduce.matches) {
  animate(stage, { opacity: [0.25, 1], x: [80, 0], rotate: [6,0] }, { duration: 1.1, ease });
}
