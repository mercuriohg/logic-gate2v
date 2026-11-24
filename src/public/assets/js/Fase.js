(function () {
  "use strict";

  const configElement = document.getElementById("circuit-config");
  const board = document.getElementById("circuit-board");
  if (!configElement || !board) return;

  const status = document.getElementById("fase-resultado");
  const inputContainer = document.getElementById("circuit-inputs");
  const gateContainer = document.getElementById("circuit-gates");
  const wireLayer = document.getElementById("circuit-wires");
  const led = document.getElementById("circuit-led");
  const ledValue = document.getElementById("circuit-led-value");
  const gateSummary = document.getElementById("gate-palette");
  const config = JSON.parse(configElement.textContent);

  if (!window.CircuitLogic || !Array.isArray(config.initialInputs) ||
      typeof config.csrf !== "string" || !Array.isArray(config.gates) ||
      ![0, 1].includes(config.expectedOutput) ||
      !Number.isInteger(config.slotCount) || config.slotCount < 1 || config.slotCount > 16 ||
      !config.connections || !Array.isArray(config.connections.slots) ||
      config.connections.slots.length !== config.slotCount ||
      typeof config.connections.output !== "string") {
    throw new Error("A configuração do simulador está incompleta.");
  }

  const inputs = config.initialInputs.map((value, index) => {
    if (value !== "0" && value !== "1") {
      throw new Error(`Estado inicial inválido para a Entrada ${index + 1}.`);
    }
    return { id: `input-${index + 1}`, value: Number(value) };
  });
  if (inputs.length < 1 || inputs.length > 8) {
    throw new Error("A fase deve ter entre 1 e 8 entradas.");
  }

  const gateDefinitions = config.gates.map(({ type, quantity }) => ({ type, quantity: Number(quantity) }));
  const activeTypes = Array(config.slotCount).fill(null);
  let selectedType = null;
  let gates = [];
  let connections = [];
  const pinElements = new Map();
  const inputPinElements = new Map();
  const gateElements = new Map();
  const rowCount = Math.max(inputs.length, config.slotCount);
  const rowHeight = 112;
  const firstRowTop = 42;
  const baseBoardHeight = Math.max(480, firstRowTop + rowCount * rowHeight + 48);
  board.style.height = `${baseBoardHeight}px`;
  const ledEndpoint = { kind: "led", id: "led", pin: 0 };
  const ledInput = led.querySelector(".circuit-pin-input");
  pinElements.set(endpointKey(ledEndpoint, "input"), ledInput);

  function endpointKey(endpoint, direction) {
    return `${endpoint.kind}:${endpoint.id}:${direction}:${endpoint.pin ?? ""}`;
  }

  function setStatus(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind || "";
  }

  function makePin(endpoint, direction, label) {
    const pin = document.createElement("span");
    pin.className = `circuit-pin circuit-pin-${direction}`;
    pin.setAttribute("role", "img");
    pin.setAttribute("aria-label", label);
    pin.title = label;
    pinElements.set(endpointKey(endpoint, direction), pin);
    return pin;
  }

  function renderInput(input, index) {
    const card = document.createElement("div");
    card.className = "circuit-input";
    card.style.top = `${firstRowTop + index * rowHeight + 14}px`;

    const label = document.createElement("span");
    label.className = "circuit-input-label";
    label.textContent = `ENTRADA ${index + 1}`;
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "circuit-toggle";
    toggle.dataset.value = String(input.value);
    toggle.textContent = String(input.value);
    toggle.setAttribute("aria-label", `Alternar Entrada ${index + 1}, valor ${input.value}`);
    toggle.addEventListener("click", () => {
      input.value = input.value === 0 ? 1 : 0;
      toggle.dataset.value = String(input.value);
      toggle.textContent = String(input.value);
      toggle.setAttribute("aria-label", `Alternar Entrada ${index + 1}, valor ${input.value}`);
      evaluateCircuit();
      setStatus(`Entrada ${index + 1} alterada para ${input.value}. O circuito atualizou; pressione TEST para validar.`);
    });

    const outputPin = makePin(
      { kind: "input", id: input.id },
      "output",
      `Saída da Entrada ${index + 1}`
    );
    inputPinElements.set(endpointKey({ kind: "input", id: input.id }, "output"), outputPin);
    card.append(label, toggle, outputPin);
    inputContainer.append(card);
  }

  function renderSlot(index) {
    const type = activeTypes[index];
    const id = `slot-${index + 1}`;
    const card = document.createElement("article");
    card.className = `circuit-slot${type ? " preenchida" : " vazia"}`;
    card.style.top = `${firstRowTop + index * rowHeight}px`;
    card.setAttribute("aria-label", type ? `Caixa ${index + 1}, porta ${type}` : `Caixa ${index + 1}, vazia`);
    card.setAttribute("role", "group");

    const inputPins = document.createElement("div");
    inputPins.className = "circuit-slot-inputs";
    const inputCount = type ? window.CircuitLogic.gates[type].inputs : 2;
    for (let pin = 0; pin < inputCount; pin += 1) {
      inputPins.append(makePin(
        { kind: "gate", id, pin },
        "input",
        `Entrada ${pin + 1} da caixa ${index + 1}`
      ));
    }

    const place = document.createElement("button");
    place.type = "button";
    place.className = "circuit-slot-place";
    place.setAttribute(
      "aria-label",
      type ? `Trocar a porta da caixa ${index + 1}` : `Inserir porta na caixa ${index + 1}`
    );
    place.addEventListener("click", () => fillSlot(index));

    const label = document.createElement("span");
    label.className = "circuit-slot-label";
    label.textContent = type || `CAIXA ${index + 1}`;
    place.append(label);

    if (type) {
      const image = document.createElement("img");
      image.className = "circuit-slot-image";
      image.src = gateImage(type);
      image.alt = `Porta ${type}`;
      const output = document.createElement("span");
      output.className = "circuit-gate-value";
      output.dataset.outputValue = id;
      output.textContent = "?";
      place.append(image, output);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "circuit-gate-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Remover porta ${type} da caixa ${index + 1}`);
      remove.addEventListener("click", (event) => {
        event.stopPropagation();
        removeGate(index);
      });
      card.append(inputPins, place, remove);
      gateElements.set(id, card);
    } else {
      card.append(inputPins, place);
    }

    card.append(makePin(
      { kind: "gate", id },
      "output",
      `Saída da caixa ${index + 1}`
    ));
    gateContainer.append(card);
  }

  function gateImage(type) {
    return `/assets/img/${type.toLowerCase() === "xor" ? "xor2" : type.toLowerCase()}.png`;
  }

  function renderGateSummary() {
    gateSummary.replaceChildren();
    window.CircuitLogic.gateOrder.forEach((type) => {
      const quantity = gateDefinitions
        .filter((definition) => definition.type === type)
        .reduce((total, definition) => total + definition.quantity, 0);
      const used = activeTypes.filter((activeType) => activeType === type).length;
      const remaining = quantity - used;
      const item = document.createElement("button");
      item.type = "button";
      item.className = `gate-circuit-item${selectedType === type ? " selecionada" : ""}`;
      item.disabled = remaining <= 0;
      item.setAttribute("aria-pressed", String(selectedType === type));
      item.setAttribute("aria-label", `Selecionar porta ${type}; ${remaining} disponíveis`);
      const title = document.createElement("strong");
      title.textContent = type;
      const image = document.createElement("img");
      image.className = "gate-circuit-image";
      image.src = gateImage(type);
      image.alt = `Desenho da porta ${type}`;
      const count = document.createElement("span");
      count.textContent = `${remaining} disponíveis`;
      item.append(title, image, count);
      item.addEventListener("click", () => selectGate(type));
      gateSummary.append(item);
    });
  }

  function updateCircuit() {
    const circuit = window.CircuitLogic.buildSlottedCircuit(
      inputs,
      gateDefinitions,
      activeTypes,
      config.connections
    );
    gates = circuit.gates;
    connections = circuit.connections;
    pinElements.clear();
    inputPinElements.forEach((pin, key) => pinElements.set(key, pin));
    pinElements.set(endpointKey(ledEndpoint, "input"), ledInput);
    gateElements.clear();
    gateContainer.replaceChildren();
    activeTypes.forEach((type, index) => renderSlot(index));
    const outputMatch = /^(input|slot)-(\d+)$/.exec(config.connections.output);
    if (!outputMatch) {
      throw new Error("A conexão da saída final está inválida.");
    }
    const outputTop = firstRowTop + (Number(outputMatch[2]) - 1) * rowHeight +
      (outputMatch[1] === "slot" ? 8 : 7);
    led.style.top = `${outputTop}px`;
    renderGateSummary();
    renderWires();
    evaluateCircuit();
  }

  function selectGate(type) {
    selectedType = type;
    renderGateSummary();
    setStatus(`Porta ${type} selecionada. Clique em uma caixa vazia para inseri-la.`);
  }

  function fillSlot(index) {
    if (!selectedType) {
      setStatus("Selecione uma porta na barra inferior primeiro.", "error");
      return;
    }
    const existing = activeTypes[index];
    if (existing === selectedType) {
      setStatus(`A porta ${selectedType} já está nesta caixa.`);
      return;
    }
    const configured = gateDefinitions.find((definition) => definition.type === selectedType);
    const used = activeTypes.filter((activeType) => activeType === selectedType).length;
    if (!configured || used >= configured.quantity) {
      setStatus(`Não há mais portas ${selectedType} disponíveis nesta fase.`, "error");
      return;
    }
    activeTypes[index] = selectedType;
    updateCircuit();
    setStatus(`Porta ${selectedType} inserida na caixa ${index + 1}.`);
  }

  function removeGate(index) {
    const type = activeTypes[index];
    activeTypes[index] = null;
    updateCircuit();
    setStatus(`Porta ${type} removida e devolvida à faixa de componentes.`);
  }

  function pinCenter(pin) {
    const pinRect = pin.getBoundingClientRect();
    const boardRect = board.getBoundingClientRect();
    return {
      x: pinRect.left + pinRect.width / 2 - boardRect.left,
      y: pinRect.top + pinRect.height / 2 - boardRect.top,
    };
  }

  function renderWires() {
    wireLayer.setAttribute("viewBox", `0 0 ${board.clientWidth} ${board.clientHeight}`);
    wireLayer.replaceChildren();
    const displayedConnections = [];
    config.connections.slots.forEach((slot, index) => {
      const type = activeTypes[index];
      const inputCount = type ? window.CircuitLogic.gates[type].inputs : 2;
      for (let pin = 0; pin < inputCount; pin += 1) {
        const source = slot[`input${pin + 1}`];
        const kind = source.startsWith("input-") ? "input" : "gate";
        displayedConnections.push({
          source: { kind, id: source },
          target: { kind: "gate", id: `slot-${index + 1}`, pin },
        });
      }
    });
    const outputKind = config.connections.output.startsWith("input-") ? "input" : "gate";
    displayedConnections.push({
      source: { kind: outputKind, id: config.connections.output },
      target: { kind: "led", id: "led", pin: 0 },
    });

    displayedConnections.forEach((connection) => {
      const from = pinElements.get(endpointKey(connection.source, "output"));
      const to = pinElements.get(endpointKey(connection.target, "input"));
      if (!from || !to) {
        return;
      }
      const start = pinCenter(from);
      const end = pinCenter(to);
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
      path.setAttribute("class", "circuit-wire");
      wireLayer.append(path);
    });
  }

  function evaluateCircuit() {
    const result = window.CircuitLogic.evaluateCircuit(inputs, gates, connections);
    gateElements.forEach((element, id) => {
      const value = result.valid ? result.gateValues[id] : undefined;
      element.querySelector(`[data-output-value="${id}"]`).textContent =
        value === 0 || value === 1 ? String(value) : "?";
    });
    const output = result.valid ? result.output : null;
    led.classList.toggle("on", output === 1);
    ledValue.textContent = output === 0 || output === 1 ? String(output) : "?";
    return result;
  }

  async function submitOutput(output) {
    let response;
    let data;
    try {
      response = await fetch("/api/fase/tentativa", {
        method: "POST",
        body: new URLSearchParams({
          id: String(config.phaseId),
          saida: String(output),
          csrf_token: config.csrf,
        }),
        headers: { Accept: "application/json" },
      });
      data = await response.json();
    } catch (error) {
      console.error("Falha ao enviar o resultado do circuito.", error);
      setStatus("Não foi possível enviar o resultado ao servidor. Verifique a conexão e tente novamente.", "error");
      return;
    }
    if (!data || typeof data !== "object") {
      setStatus("O servidor retornou uma resposta inválida. Tente novamente.", "error");
      return;
    }
    if (!response.ok || data.erro) {
      setStatus(data.erro || `O servidor respondeu com erro (${response.status}).`, "error");
      return;
    }
    if (!data.acertou) {
      setStatus(
        `O LED recebeu ${output}; a saída esperada é ${config.expectedOutput}. Tentativas: ${data.tentativas}.`,
        "error"
      );
      return;
    }

    setStatus(
      data.ja_concluida
        ? "Esta fase já estava concluída."
        : `Fase concluída! +${data.xp_ganho} XP e +${data.pontos_ganhos} pontos.`,
      "success"
    );
    if (data.proxima_fase_id) {
      const next = document.createElement("a");
      next.href = `/fase?id=${Number(data.proxima_fase_id)}`;
      next.className = "btn-admin";
      next.textContent = "Avançar para a próxima fase";
      status.append(" ", next);
    }
  }

  document.getElementById("circuit-test").addEventListener("click", async () => {
    const result = evaluateCircuit();
    if (!result.valid) {
      setStatus(result.errors.join(" "), "error");
      return;
    }
    await submitOutput(result.output);
  });

  document.getElementById("circuit-reset").addEventListener("click", () => {
    inputs.forEach((input, index) => {
      input.value = Number(config.initialInputs[index]);
      const toggle = inputContainer.querySelectorAll(".circuit-toggle")[index];
      toggle.dataset.value = String(input.value);
      toggle.textContent = String(input.value);
      toggle.setAttribute("aria-label", `Alternar Entrada ${index + 1}, valor ${input.value}`);
    });
    evaluateCircuit();
    setStatus("Entradas restauradas para os valores iniciais da fase.");
  });

  document.getElementById("circuit-info-open").addEventListener("click", () => {
    document.getElementById("circuit-info").showModal();
  });

  inputs.forEach(renderInput);
  updateCircuit();
  window.addEventListener("resize", renderWires);
})();
