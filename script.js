/* ==========================================================================
   João Protásio | Sites e sistemas sob medida
   script.js - interações sem dependências externas.

   Responsabilidades:
   - cabeçalho ao rolar, link ativo e barra de progresso;
   - menu mobile em <dialog> com foco preso e retorno de foco;
   - revelação suave de blocos, com fallback para menos movimento;
   - FAQ exclusivo com <details> nativo;
   - painel de briefing que valida os campos e abre o WhatsApp com a
     mensagem pronta, sem armazenar nem enviar dados pelo site;
   - CTA fixo no mobile após a primeira dobra.

   Contrato de dados: os gatilhos usam data-briefing-trigger, data-interest e
   data-source. O interesse é o valor da opção correspondente em #briefing-interest.
   A única configuração de contato é CONFIG.whatsappNumber.
   ========================================================================== */
(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     Configuração e conteúdo
     ------------------------------------------------------------------------ */
  const CONFIG = {
    whatsappNumber: "5561984013177"
  };

  const INTERESTS = Object.freeze({
    "site-institucional": { label: "Um site institucional", message: "um site institucional" },
    "landing-page": { label: "Uma landing page", message: "uma landing page" },
    "ecommerce": { label: "Um e-commerce ou catálogo digital", message: "um e-commerce ou catálogo digital" },
    "sistema": { label: "Um sistema web ou SaaS", message: "um sistema web ou SaaS" },
    "automacao": { label: "Uma automação ou integração", message: "uma automação ou integração" },
    "plugin": { label: "Um plugin ou ferramenta sob medida", message: "um plugin ou ferramenta sob medida" },
    "ia": { label: "Uma solução com IA", message: "uma solução com inteligência artificial" },
    "outro": { label: "Outro projeto digital", message: "um projeto digital" }
  });

  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------------------
     Utilitários
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const reducedMotion = () => root.dataset.motion === "off";
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));
  const motionButton = $(".motion-switch");
  function updateMotion() {
    motionButton.setAttribute("aria-pressed", String(!reducedMotion()));
    motionButton.title = reducedMotion() ? "Ativar animações" : "Reduzir movimento";
    document.dispatchEvent(new Event("motionchange"));
  }
  motionButton.hidden = false;
  updateMotion();
  motionButton.addEventListener("click", () => {
    root.dataset.motion = reducedMotion() ? "on" : "off";
    root.setAttribute("data-animated-preview", "");
    updateMotion();
  });
  motionPreference.addEventListener("change", () => {
    if (root.hasAttribute("data-animated-preview")) return;
    root.dataset.motion = motionPreference.matches ? "off" : "on";
    updateMotion();
  });

  // Um ciclo ocupa no mínimo uma tela. Cópias decorativas ficam fora da árvore de acessibilidade.
  const rail = $(".rail");
  const list = $(".toolbelt-list", rail);
  const repeated = list.cloneNode(true);
  repeated.setAttribute("aria-hidden", "true");
  rail.append(repeated);

  const getScrollY = () => window.scrollY || window.pageYOffset || 0;

  function waUrl(text) {
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  function getFocusable(container) {
    const selector = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "summary",
      "[tabindex]:not([tabindex='-1'])"
    ].join(",");

    return $$(selector, container).filter((element) => {
      if (element.hasAttribute("hidden") || element.closest("[hidden]")) return false;
      return element.getClientRects().length > 0;
    });
  }

  function trapTabKey(event, dialog) {
    if (event.key !== "Tab" || !dialog || !dialog.open) return;

    const focusable = getFocusable(dialog);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ------------------------------------------------------------------------
     Elementos
     ------------------------------------------------------------------------ */
  const header = $("[data-header]");
  const progressBar = $("[data-scroll-progress]");
  const desktopLinks = $$(".desktop-nav a");
  const navSections = desktopLinks
    .map((link) => ({ link, section: $(link.getAttribute("href")) }))
    .filter((item) => item.section);
  const menuOpenButton = $("[data-menu-open]");
  const menuDialog = $("#mobile-menu");
  const briefingDialog = $("#briefing-dialog");
  const mobileCta = $("[data-mobile-cta]");
  const hero = $(".hero");
  const faqRoot = $("[data-faq]");
  const yearSlots = $$("[data-year]");

  briefingDialog.setAttribute("aria-labelledby", "briefing-title");

  /* ------------------------------------------------------------------------
     Trava de rolagem para diálogos abertos
     ------------------------------------------------------------------------ */
  function syncScrollLock() {
    const hasOpenDialog = Boolean($("dialog[open]"));
    root.classList.toggle("is-locked", hasOpenDialog);
  }

  /* ------------------------------------------------------------------------
     Cabeçalho, link ativo, progresso e CTA fixo
     ------------------------------------------------------------------------ */
  function updateActiveNav(y) {
    const probe = y + (header ? header.offsetHeight : 80) + 140;
    let activeId = "";

    navSections.forEach(({ section }) => {
      const top = section.getBoundingClientRect().top + y;
      const bottom = top + section.offsetHeight;
      if (probe >= top && probe < bottom) activeId = section.id;
    });

    desktopLinks.forEach((link) => {
      const isActive = link.getAttribute("href") === `#${activeId}`;
      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function updateScrollUi() {
    const y = getScrollY();

    if (header) header.classList.toggle("is-scrolled", y > 14);

    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.transform = `scaleX(${progress})`;
    }

    updateActiveNav(y);

    if (mobileCta && hero) {
      const threshold = hero.offsetHeight - (header?.offsetHeight || 0);
      mobileCta.classList.toggle("is-visible", y > threshold);
    }


  }

  let scrollTicking = false;
  function requestScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      scrollTicking = false;
      updateScrollUi();
    });
  }

  /* ------------------------------------------------------------------------
     Menu mobile
     ------------------------------------------------------------------------ */
  let pendingMenuTarget = null;
  let menuClosedByNavigation = false;

  function setMenuButtonState(isOpen) {
    if (!menuOpenButton) return;
    menuOpenButton.setAttribute("aria-expanded", String(isOpen));
    menuOpenButton.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
  }

  function openMenu() {
    if (!menuDialog || typeof menuDialog.showModal !== "function" || menuDialog.open) return;

    pendingMenuTarget = null;
    menuClosedByNavigation = false;
    menuDialog.showModal();
    setMenuButtonState(true);
    syncScrollLock();

    const closeButton = $("[data-menu-close]", menuDialog);
    if (closeButton) closeButton.focus({ preventScroll: true });
  }

  function closeMenu() {
    if (menuDialog && menuDialog.open) menuDialog.close();
  }

  function handleMenuClosed() {
    setMenuButtonState(false);
    root.classList.remove("menu-open");
    syncScrollLock();

    if (menuClosedByNavigation && pendingMenuTarget) {
      const target = pendingMenuTarget;
      pendingMenuTarget = null;
      menuClosedByNavigation = false;

      target.focus({ preventScroll: true });
      target.scrollIntoView({
        behavior: reducedMotion() ? "auto" : "smooth",
        block: "start"
      });
      if (target.id) window.history.replaceState(null, "", `#${target.id}`);
      window.setTimeout(updateScrollUi, 80);
      return;
    }

    if (menuOpenButton && menuOpenButton.getClientRects().length > 0) {
      menuOpenButton.focus({ preventScroll: true });
    }
    updateScrollUi();
  }

  if (menuOpenButton && menuDialog) {
    menuOpenButton.addEventListener("click", openMenu);

    $$("[data-menu-close]", menuDialog).forEach((button) => {
      button.addEventListener("click", closeMenu);
    });

    $$("[data-menu-link]", menuDialog).forEach((link) => {
      link.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;

        const hash = link.getAttribute("href") || "";
        if (!hash.startsWith("#") || hash.length < 2) return;

        const target = document.getElementById(hash.slice(1));
        if (!target) return;

        event.preventDefault();
        pendingMenuTarget = target;
        menuClosedByNavigation = true;
        closeMenu();
      });
    });

    menuDialog.addEventListener("close", handleMenuClosed);
    menuDialog.addEventListener("keydown", (event) => trapTabKey(event, menuDialog));
    menuDialog.addEventListener("cancel", () => {
      menuClosedByNavigation = false;
      pendingMenuTarget = null;
    });
  }

  const desktopMq = window.matchMedia("(min-width: 1060px)");
  const handleDesktopChange = (event) => {
    if (event.matches && menuDialog && menuDialog.open) {
      menuClosedByNavigation = false;
      pendingMenuTarget = null;
      closeMenu();
    }
  };
  if (typeof desktopMq.addEventListener === "function") {
    desktopMq.addEventListener("change", handleDesktopChange);
  } else if (typeof desktopMq.addListener === "function") {
    desktopMq.addListener(handleDesktopChange);
  }

  /* ------------------------------------------------------------------------
     Briefing rápido -> WhatsApp
     ------------------------------------------------------------------------ */
  const briefingForm = $("#briefing-form");
  const briefingFormView = $("[data-briefing-form-view]", briefingDialog);
  const briefingReadyView = $("[data-briefing-ready]", briefingDialog);
  const briefingScroll = $("[data-briefing-scroll]", briefingDialog);
  const briefingName = $("#briefing-name");
  const briefingInterest = $("#briefing-interest");
  const briefingIdea = $("#briefing-idea");
  const briefingIdeaCount = $("#briefing-idea-count");
  const briefingContext = $("[data-briefing-context]", briefingDialog);
  const briefingContextText = $("[data-briefing-context-text]", briefingDialog);
  const briefingSummary = $("#briefing-error-summary", briefingDialog);
  const briefingReadyTitle = $("[data-briefing-ready-title]", briefingDialog);
  const briefingReadyLead = $("[data-briefing-ready-lead]", briefingDialog);
  const briefingPreview = $("[data-briefing-preview]", briefingDialog);
  const briefingFinalLink = $("[data-briefing-final-link]", briefingDialog);
  const briefingStatus = $("#briefing-status", briefingDialog);

  const fieldErrors = {
    name: { field: briefingName, error: $("#briefing-name-error", briefingDialog) },
    interest: { field: briefingInterest, error: $("#briefing-interest-error", briefingDialog) },
    idea: { field: briefingIdea, error: $("#briefing-idea-error", briefingDialog) }
  };

  let lastBriefingTrigger = null;
  let lastWhatsappUrl = "";

  function setFieldError(key, message) {
    const { field, error } = fieldErrors[key];
    error.textContent = message;
    error.hidden = !message;
    if (message) {
      field.setAttribute("aria-invalid", "true");
    } else {
      field.removeAttribute("aria-invalid");
    }
  }

  function updateErrorSummary() {
    const hasError = Object.values(fieldErrors).some(({ field }) => field.getAttribute("aria-invalid") === "true");
    briefingSummary.hidden = !hasError;
  }

  function clearErrors() {
    Object.keys(fieldErrors).forEach((key) => setFieldError(key, ""));
    briefingSummary.hidden = true;
  }

  function validateName() {
    const value = briefingName.value.trim();
    if (!value) return "Me diga como posso te chamar.";
    if (value.length < 2) return "Digite pelo menos 2 letras no seu nome.";
    return "";
  }

  function validateInterest() {
    const value = briefingInterest.value;
    return value && Object.prototype.hasOwnProperty.call(INTERESTS, value)
      ? ""
      : "Escolha o que você quer desenvolver.";
  }

  function validateIdea() {
    return briefingIdea.value.length > 500 ? "Use no máximo 500 caracteres." : "";
  }

  const validators = {
    name: validateName,
    interest: validateInterest,
    idea: validateIdea
  };

  function revalidateField(key) {
    const { field } = fieldErrors[key];
    if (field.getAttribute("aria-invalid") !== "true" && key !== "name") return;
    setFieldError(key, validators[key]());
    updateErrorSummary();
  }

  function syncInterestContext() {
    const interest = INTERESTS[briefingInterest.value];
    briefingContext.hidden = !interest;
    briefingContextText.textContent = interest ? interest.label : "";
  }

  function updateIdeaCounter() {
    briefingIdeaCount.textContent = `${briefingIdea.value.length}/500`;
  }

  function buildMessage(name, interestKey, idea) {
    const interest = INTERESTS[interestKey] || INTERESTS.outro;
    let message = `Olá, João! Vi seu site e gostaria de conversar sobre ${interest.message}.`;
    message += `\n\nMeu nome é ${name}.`;
    if (idea) message += `\n\nSobre a ideia: ${idea}`;
    return message;
  }

  function showFormView() {
    briefingReadyView.hidden = true;
    briefingFormView.hidden = false;
    briefingDialog.setAttribute("aria-labelledby", "briefing-title");
    if (briefingScroll) briefingScroll.scrollTop = 0;
  }

  function openBriefing(trigger) {
    if (!briefingDialog || typeof briefingDialog.showModal !== "function") return;

    lastBriefingTrigger = trigger || document.activeElement;

    const requestedInterest = trigger ? trigger.getAttribute("data-interest") || "" : "";
    if (requestedInterest && Object.prototype.hasOwnProperty.call(INTERESTS, requestedInterest)) {
      briefingInterest.value = requestedInterest;
    }

    syncInterestContext();
    clearErrors();
    showFormView();

    if (!briefingDialog.open) {
      briefingDialog.showModal();
      root.classList.add("briefing-open");
      syncScrollLock();
    }

    window.requestAnimationFrame(() => {
      briefingName.focus({ preventScroll: true });
    });
  }

  function closeBriefing() {
    if (briefingDialog && briefingDialog.open) briefingDialog.close();
  }

  function handleBriefingClosed() {
    root.classList.remove("briefing-open");
    syncScrollLock();

    const trigger = lastBriefingTrigger;

    // O foco e devolvido no proximo tick para vencer a restauracao nativa do
    // <dialog> e garantir que o CTA fixo do mobile ja esteja visivel de novo.
    window.setTimeout(() => {
      if (
        trigger &&
        typeof trigger.focus === "function" &&
        trigger.isConnected &&
        trigger.getClientRects().length > 0 &&
        document.activeElement !== trigger
      ) {
        trigger.focus({ preventScroll: true });
      }
    }, 0);

    updateScrollUi();
  }

  function handleBriefingSubmit(event) {
    event.preventDefault();

    const nameMessage = validateName();
    const interestMessage = validateInterest();
    const ideaMessage = validateIdea();

    setFieldError("name", nameMessage);
    setFieldError("interest", interestMessage);
    setFieldError("idea", ideaMessage);
    updateErrorSummary();

    if (nameMessage || interestMessage || ideaMessage) {
      const firstInvalid = [briefingName, briefingInterest, briefingIdea].find(
        (field) => field.getAttribute("aria-invalid") === "true"
      );
      if (firstInvalid) firstInvalid.focus({ preventScroll: false });
      return;
    }

    const name = briefingName.value.trim().replace(/\s+/g, " ");
    const interestKey = briefingInterest.value;
    const idea = briefingIdea.value.trim();
    const message = buildMessage(name, interestKey, idea);
    const url = waUrl(message);
    const firstName = name.split(/\s+/)[0].slice(0, 40);

    lastWhatsappUrl = url;

    let popupOpened = false;
    try {
      const popup = window.open(url, "_blank");
      if (popup) {
        popupOpened = true;
        try {
          popup.opener = null;
        } catch (error) {
          // Alguns navegadores não permitem alterar opener; a nova aba continua segura.
        }
      }
    } catch (error) {
      popupOpened = false;
    }

    briefingPreview.textContent = message;
    briefingFinalLink.setAttribute("href", url);
    briefingReadyTitle.textContent = firstName ? `Tudo pronto, ${firstName}!` : "Tudo pronto!";
    briefingReadyLead.textContent = popupOpened
      ? "O WhatsApp foi aberto em outra aba. Se ele não abriu, use o botão abaixo para continuar."
      : "Sua mensagem está pronta. O navegador não abriu outra aba automaticamente; use o botão abaixo para continuar.";
    briefingStatus.textContent = popupOpened
      ? `Mensagem pronta, ${firstName}. O WhatsApp foi aberto em outra aba.`
      : `Mensagem pronta, ${firstName}. Use o botão Abrir o WhatsApp para continuar.`;

    briefingFormView.hidden = true;
    briefingReadyView.hidden = false;
    briefingDialog.setAttribute("aria-labelledby", "briefing-ready-title");
    if (briefingScroll) briefingScroll.scrollTop = 0;
    briefingReadyTitle.focus({ preventScroll: true });

    // O Firefox pode devolver o foco ao botão ou ao body quando a nova aba
    // termina de abrir, depois do foco imediato acima. Repetimos o foco por
    // um curto período; a função não age se o título já está focado ou se a
    // pessoa já está usando outro controle do painel.
    window.setTimeout(focusBriefingReadyOnReturn, 120);
    window.setTimeout(focusBriefingReadyOnReturn, 300);
    window.setTimeout(focusBriefingReadyOnReturn, 600);
  }

  // Ao abrir o WhatsApp em outra aba, alguns navegadores (como o Firefox)
  // ignoram o foco programático enquanto a aba original está em segundo plano.
  // Quando a pessoa volta para o site, o foco é levado ao título da confirmação,
  // desde que o painel continue aberto e o foco ainda não esteja dentro dele.
  function focusBriefingReadyOnReturn() {
    if (!briefingDialog || !briefingDialog.open) return;
    if (!briefingReadyView || briefingReadyView.hidden) return;
    if (document.visibilityState === "hidden") return;

    const active = document.activeElement;
    if (active && active !== briefingDialog && briefingDialog.contains(active)) return;

    briefingReadyTitle.focus({ preventScroll: true });
  }

  window.addEventListener("focus", focusBriefingReadyOnReturn);
  document.addEventListener("visibilitychange", focusBriefingReadyOnReturn);

  if (
    briefingDialog &&
    briefingForm &&
    briefingFormView &&
    briefingReadyView &&
    briefingName &&
    briefingInterest &&
    briefingIdea
  ) {
    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-briefing-trigger]");
      if (!trigger) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      if (typeof briefingDialog.showModal !== "function") return;

      event.preventDefault();
      openBriefing(trigger);
    });

    $$("[data-briefing-close]", briefingDialog).forEach((button) => {
      button.addEventListener("click", closeBriefing);
    });

    briefingDialog.addEventListener("click", (event) => {
      if (event.target === briefingDialog) closeBriefing();
    });

    briefingDialog.addEventListener("close", handleBriefingClosed);
    briefingDialog.addEventListener("keydown", (event) => trapTabKey(event, briefingDialog));

    briefingForm.addEventListener("submit", handleBriefingSubmit);

    briefingName.addEventListener("input", () => revalidateField("name"));
    briefingName.addEventListener("blur", () => {
      if (briefingName.value.trim() !== "") revalidateField("name");
    });

    briefingInterest.addEventListener("change", () => {
      syncInterestContext();
      setFieldError("interest", validateInterest());
      updateErrorSummary();
    });

    briefingIdea.addEventListener("input", () => {
      updateIdeaCounter();
      revalidateField("idea");
    });

    const editButton = $("[data-briefing-edit]", briefingDialog);
    if (editButton) {
      editButton.addEventListener("click", () => {
        briefingReadyView.hidden = true;
        briefingFormView.hidden = false;
        briefingDialog.setAttribute("aria-labelledby", "briefing-title");
        if (briefingScroll) briefingScroll.scrollTop = 0;
        briefingName.focus({ preventScroll: true });
      });
    }

    updateIdeaCounter();
    syncInterestContext();
  }

  /* ------------------------------------------------------------------------
     FAQ: uma resposta aberta por vez, sem impedir que todas fechem
     ------------------------------------------------------------------------ */
  if (faqRoot) {
    const items = $$(".faq-item", faqRoot);
    items.forEach((item) => {
      item.addEventListener("toggle", () => {
        if (!item.open) return;
        items.forEach((other) => {
          if (other !== item && other.open) other.open = false;
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Inicialização
     ------------------------------------------------------------------------ */
  yearSlots.forEach((slot) => {
    slot.textContent = String(new Date().getFullYear());
  });

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", requestScrollUpdate);
  window.addEventListener("pageshow", requestScrollUpdate);
  window.addEventListener("load", requestScrollUpdate, { once: true });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(requestScrollUpdate).catch(() => {});
  }

  // A prévia ampliada mantém as animações da demonstração.
  const preview = $("#project-dialog");
  if (typeof preview.showModal === "function") {
    $$(".case .expand").forEach((button) => {
      button.hidden = false;
      button.addEventListener("click", () => {
        const project = button.closest(".case");
        $("#preview-title").textContent = $("h3", project).textContent;
        const demo = $(".project-demo", project).cloneNode(true);
        $(".preview-content", preview).replaceChildren(demo);
        preview.showModal();
        syncScrollLock();
      });
    });
    preview.addEventListener("close", () => {
      $(".preview-content", preview).replaceChildren();
      syncScrollLock();
    });
    preview.addEventListener("click", (event) => {
      if (event.target === preview) preview.close();
    });
  }

  // Luz nos cards e deslocamento suave dos ícones da abertura.
  const tiles = $(".floaters");
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || reducedMotion()) return;
    const rect = hero.getBoundingClientRect();
    tiles.style.setProperty("--dx", (event.clientX / rect.width - 0.5) * 30 + "px");
    tiles.style.setProperty("--dy", ((event.clientY - rect.top) / rect.height - 0.5) * 26 + "px");
  });
  hero.addEventListener("pointerleave", () => {
    tiles.style.removeProperty("--dx");
    tiles.style.removeProperty("--dy");
  });
  [hero, $(".projects")].forEach((section) => {
    section.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" || reducedMotion()) return;
      const rect = section.getBoundingClientRect();
      section.style.setProperty("--spot-x", event.clientX - rect.left + "px");
      section.style.setProperty("--spot-y", event.clientY - rect.top + "px");
    });
  });

  $$(".service-card, .case, .step, .about-card").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" || reducedMotion()) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--x", event.clientX - rect.left + "px");
      card.style.setProperty("--y", event.clientY - rect.top + "px");
      card.style.setProperty("--pitch", (0.5 - (event.clientY - rect.top) / rect.height) * 6 + "deg");
      card.style.setProperty("--yaw", ((event.clientX - rect.left) / rect.width - 0.5) * 7 + "deg");
    });
  });


  updateScrollUi();
  window.setTimeout(updateScrollUi, 120);
  window.setTimeout(updateScrollUi, 900);

  /* API mínima para testes locais e depuração. Não coleta nem altera dados. */
  window.JoaoProtasio = Object.freeze({
    whatsappNumber: CONFIG.whatsappNumber,
    getLastWhatsappUrl: () => lastWhatsappUrl,
    interests: Object.freeze(Object.keys(INTERESTS))
  });
})();
