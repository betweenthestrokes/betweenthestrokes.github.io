(() => {
  const chips = [...document.querySelectorAll(".chip[data-filter]")];
  const cards = [...document.querySelectorAll(".product")];
  const count = document.querySelector("#shop-count");
  const isChinese = document.documentElement.lang === "zh-Hans";

  function label(shown) {
    if (isChinese) return "共 " + shown + " 本";
    return "Showing " + shown + (shown === 1 ? " workbook" : " workbooks");
  }

  function countFor(filter) {
    return cards.filter(card => {
      const price = Number(card.dataset.price);
      return filter === "all" || (filter === "free" ? price === 0 : price === Number(filter));
    }).length;
  }

  for (const chip of chips) {
    const number = chip.querySelector("span");
    if (number) number.textContent = String(countFor(chip.dataset.filter));
  }

  for (const chip of chips) {
    chip.addEventListener("click", () => {
      const filter = chip.dataset.filter;
      for (const other of chips) {
        const active = other === chip;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      }
      let shown = 0;
      for (const card of cards) {
        const price = Number(card.dataset.price);
        const visible = filter === "all" || (filter === "free" ? price === 0 : price === Number(filter));
        card.hidden = !visible;
        if (visible) shown++;
      }
      count.textContent = label(shown);
    });
  }

  count.textContent = label(cards.length);
})();
