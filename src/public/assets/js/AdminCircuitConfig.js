(function () {
  "use strict";

  const form = document.querySelector("#admin-new-phase form");
  const editor = document.getElementById("circuit-connection-editor");
  const inputCountField = document.getElementById("entradas-quantidade");
  const slotCountField = document.getElementById("caixas-quantidade");
  const hiddenConfig = document.getElementById("conexoes-json");
  if (!form || !editor || !inputCountField || !slotCountField || !hiddenConfig) return;

  let config = JSON.parse(editor.dataset.config);

  function currentConfig() {
    const slots = [...editor.querySelectorAll(".circuit-source-select[data-slot]")]
      .reduce((items, select) => {
        const index = Number(select.dataset.slot);
        items[index] = items[index] || {};
        items[index][select.dataset.pin] = select.value;
        return items;
      }, []);
    const output = editor.querySelector(".circuit-source-select[data-output]");
    return { slots, output: output ? output.value : config.output };
  }

  function writeConfig() {
    config = currentConfig();
    hiddenConfig.value = JSON.stringify(config);
  }

  function sourceOptions(maxSlot) {
    const options = [];
    for (let i = 1; i <= Number(inputCountField.value); i += 1) {
      options.push({ value: `input-${i}`, label: `Entrada ${i}` });
    }
    for (let i = 1; i <= maxSlot; i += 1) {
      options.push({ value: `slot-${i}`, label: `Caixa ${i}` });
    }
    return options;
  }

  function appendSelect(parent, labelText, options, selected, attributes) {
    const label = document.createElement("label");
    label.className = "circuit-connection-row";
    const text = document.createElement("span");
    text.textContent = labelText;
    const select = document.createElement("select");
    select.className = "form-control circuit-source-select";
    Object.entries(attributes).forEach(([name, value]) => {
      select.dataset[name] = value;
    });

    options.forEach(({ value, label: optionLabel }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = optionLabel;
      select.append(option);
    });
    if (options.some((option) => option.value === selected)) {
      select.value = selected;
    }
    select.addEventListener("change", writeConfig);
    label.append(text, select);
    parent.append(label);
  }

  function render() {
    config = currentConfig();
    const inputCount = Number(inputCountField.value);
    const slotCount = Number(slotCountField.value);
    editor.dataset.inputCount = String(inputCount);
    editor.dataset.slotCount = String(slotCount);
    editor.replaceChildren();

    for (let index = 0; index < slotCount; index += 1) {
      const slotNumber = index + 1;
      const slot = config.slots[index] || {};
      const sources = sourceOptions(index);
      const fallback1 = index > 0 ? `slot-${index}` : "input-1";
      const fallback2 = `input-${Math.min(2, inputCount)}`;
      const group = document.createElement("section");
      group.className = "circuit-connections-slot";
      const heading = document.createElement("h4");
      heading.textContent = `Caixa ${slotNumber}`;
      group.append(heading);
      appendSelect(group, "Entrada 1 recebe", sources, slot.input1 || fallback1, {
        slot: String(index),
        pin: "input1",
      });
      appendSelect(group, "Entrada 2 recebe", sources, slot.input2 || fallback2, {
        slot: String(index),
        pin: "input2",
      });
      editor.append(group);
    }

    const outputGroup = document.createElement("section");
    outputGroup.className = "circuit-connections-output";
    const outputOptions = sourceOptions(slotCount);
    const defaultOutput = slotCount > 0 ? `slot-${slotCount}` : "input-1";
    const outputSource = outputOptions.some((option) => option.value === config.output)
      ? config.output
      : defaultOutput;
    appendSelect(
      outputGroup,
      "Saída final recebe",
      outputOptions,
      outputSource,
      { output: "true" }
    );
    editor.append(outputGroup);
    writeConfig();
  }

  inputCountField.addEventListener("change", render);
  slotCountField.addEventListener("change", render);
  form.addEventListener("submit", writeConfig);
  render();
})();
