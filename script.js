const header = document.querySelector("[data-header]");
const menu = document.querySelector(".menu-toggle");
const languages = document.querySelector(".language-switch");
const languageButtons = document.querySelectorAll("[data-lang-switch]");
const translatable = document.querySelectorAll("[data-zh]");

document.querySelector("#year").textContent = new Date().getFullYear();

const setLanguage = (language) => {
  const chinese = language === "zh";
  document.documentElement.lang = chinese ? "zh-CN" : "en";
  document.title = chinese ? "尹诚 | 机器人学习与具身智能" : "Cheng Yin | Robot learning and embodied AI";

  translatable.forEach((element) => {
    element.dataset.en ??= element.textContent.trim();
    element.textContent = chinese ? element.dataset.zh : element.dataset.en;
  });
  document.querySelectorAll("[data-href-zh]").forEach((link) => {
    link.dataset.hrefEn ??= link.href;
    link.href = chinese ? link.dataset.hrefZh : link.dataset.hrefEn;
  });
  document.querySelectorAll("[data-label-zh]").forEach((element) => {
    element.dataset.labelEn ??= element.getAttribute("aria-label");
    element.setAttribute("aria-label", chinese ? element.dataset.labelZh : element.dataset.labelEn);
  });
  document.querySelectorAll("[data-alt-zh]").forEach((image) => {
    image.dataset.altEn ??= image.alt;
    image.alt = chinese ? image.dataset.altZh : image.dataset.altEn;
  });
  languageButtons.forEach((button) => {
    const active = button.dataset.langSwitch === document.documentElement.lang.slice(0, 2);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
};

let preferredLanguage = "en";
try {
  preferredLanguage = localStorage.getItem("language");
} catch {
  // The page also works when the browser blocks storage.
}
setLanguage(preferredLanguage);
languages.hidden = false;

languageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setLanguage(button.dataset.langSwitch);
    try {
      localStorage.setItem("language", button.dataset.langSwitch);
    } catch {
      // Keep the selection for this page view.
    }
  });
});

menu.hidden = false;
menu.addEventListener("click", () => {
  menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
});

document.addEventListener("click", (event) => {
  if (!header.contains(event.target) || event.target.closest("a")) {
    menu.setAttribute("aria-expanded", "false");
  }
});
header.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    menu.setAttribute("aria-expanded", "false");
    menu.focus();
  }
});
