const tableInput = document.getElementById("stateTableInput");
const stateTableHead = document.getElementById("stateTableHead");
const stateTableBody = document.getElementById("stateTableBody");
const generateBtn = document.getElementById("generateBtn");
const clearBtn = document.getElementById("clearBtn");
const addRowBtn = document.getElementById("addRowBtn");
const loadExampleBtn = document.getElementById("loadExampleBtn");
const aboutBtn = document.getElementById("aboutBtn");
const timingSequenceInput = document.getElementById("timingSequenceInput");
const simulateTimingBtn = document.getElementById("simulateTimingBtn");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const exportSvgBtn = document.getElementById("exportSvgBtn");
const ffTypeSelect = document.getElementById("ffType");
const statePrefixInput = document.getElementById("statePrefix");
const statusEl = document.getElementById("status");
const encodingOutput = document.getElementById("encodingOutput");
const equationOutput = document.getElementById("equationOutput");
const recommendationOutput = document.getElementById("recommendationOutput");
const simplificationOutput = document.getElementById("simplificationOutput");
const stateDiagramOutput = document.getElementById("stateDiagramOutput");
const timingOutput = document.getElementById("timingOutput");
const diagramOutput = document.getElementById("diagramOutput");
let currentKmapIndex = 0;
let diagramZoom = 1;

generateBtn.addEventListener("click", generateDesign);
clearBtn.addEventListener("click", () => {
  if (stateTableBody) {
    setStateTableRows(Array.from({ length: 6 }, () => Array(4).fill("")));
  } else if (tableInput) {
    tableInput.value = "";
  }
  setStatus("Waiting for FSM state table input.", "");
  resetOutputs();
});

if (addRowBtn) {
  addRowBtn.addEventListener("click", () => {
    addStateTableRow(["", "", "", ""]);
  });
}

if (loadExampleBtn) {
  loadExampleBtn.addEventListener("click", () => {
    loadExampleRows();
    setStatus("Example state table loaded. Click Generate to calculate results.", "");
  });
}

if (zoomInBtn) {
  zoomInBtn.addEventListener("click", () => {
    diagramZoom = Math.min(2.5, diagramZoom + 0.15);
    applyDiagramZoom();
  });
}

if (zoomOutBtn) {
  zoomOutBtn.addEventListener("click", () => {
    diagramZoom = Math.max(0.55, diagramZoom - 0.15);
    applyDiagramZoom();
  });
}

if (fullscreenBtn) {
  fullscreenBtn.addEventListener("click", () => {
    const target = diagramOutput.closest(".diagram-block") || diagramOutput;
    if (!document.fullscreenElement && target.requestFullscreen) {
      target.requestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  });
}

if (exportSvgBtn) {
  exportSvgBtn.addEventListener("click", exportCircuitSvg);
}

if (aboutBtn) {
  aboutBtn.addEventListener("click", () => {
    setStatus("Powered by Codex", "success");
    if (typeof window !== "undefined" && window.alert) {
      window.alert("Powered by Codex");
    }
  });
}

if (simulateTimingBtn) {
  simulateTimingBtn.addEventListener("click", simulateTimingDiagram);
}

if (document.querySelectorAll) {
  document.querySelectorAll('input[name="modelType"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      convertStateTableMode(radio.value);
      setStatus(`${radio.value === "MOORE" ? "Moore" : "Mealy"} table format selected.`, "");
      resetOutputs();
    });
  });

  document.querySelectorAll('input[name="ffTypeRadio"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      ffTypeSelect.value = radio.value;
    });
  });
}

renderStateTableHeader(getSelectedModelType());
normalizeStateTableControls();

function generateDesign() {
  try {
    const rows = readStateTableRows();
    const model = buildFsmModel(rows);
    const variables = buildVariables(model, cleanPrefix(statePrefixInput.value));
    const selectedType = ffTypeSelect.value;
    const excitationRows = buildExcitationTable(model);
    const equations = buildFlipFlopEquations(excitationRows, variables, selectedType);

    renderEncoding(model, variables);
    renderEquationTable(variables, equations);
    renderFlipFlopRecommendation(excitationRows, variables);
    renderKmapViewer(equations, variables);
    renderStateDiagram(model, getSelectedModelType());
    renderDiagram(model, variables, equations);
    if (timingSequenceInput?.value?.trim()) {
      renderTimingDiagram(model, variables, timingSequenceInput.value, getSelectedModelType());
    }
    setStatus(`Generated from ${rows.length} transition row(s).`, "success");
  } catch (error) {
    resetOutputs();
    setStatus(error.message, "error");
  }
}

function readStateTableRows() {
  if (!stateTableBody) {
    return parseStateTable(tableInput.value);
  }

  if (getSelectedModelType() === "MOORE") {
    return readMooreTableRows(true);
  }

  return readMealyTableRows(true);
}

function readMealyTableRows(validate) {
  const rows = [...stateTableBody.querySelectorAll("tr")].map((row) => {
    const cells = [...row.querySelectorAll(".state-cell")].map((input) => input.value.trim());
    return {
      present: cells[0] ?? "",
      input: cells[1] ?? "",
      next: cells[2] ?? "",
      output: cells[3] || "-"
    };
  }).filter((row) => row.present || row.next);

  if (validate && !rows.length) {
    throw new Error("Please enter at least one FSM state table row.");
  }

  if (validate) rows.forEach((row, index) => {
    if (!row.present || !row.input || !row.next) {
      throw new Error(`Mealy row ${index + 1} needs Present State, X, and Next State.`);
    }
  });

  return rows;
}

function readMooreTableRows(validate) {
  const rows = [...stateTableBody.querySelectorAll("tr")].map((row) => {
    const cells = [...row.querySelectorAll(".state-cell")].map((input) => input.value.trim());
    return {
      present: cells[0] ?? "",
      input: cells[1] ?? "",
      next: cells[2] ?? "",
      output: cells[3] || "-"
    };
  }).filter((row) => row.present || row.next);

  if (validate && !rows.length) {
    throw new Error("Please enter at least one Moore state table row.");
  }

  if (validate) rows.forEach((row, index) => {
    if (!row.present || !row.input || !row.next) {
      throw new Error(`Moore row ${index + 1} needs Present State, X, and Next State.`);
    }
  });

  return rows;
}

function setStateTableRows(rows) {
  if (!stateTableBody) return;
  renderStateTableHeader(getSelectedModelType());
  stateTableBody.innerHTML = "";
  rows.forEach((row) => addStateTableRow(row));
}

function addStateTableRow(values) {
  if (!stateTableBody) return;
  const rowIndex = stateTableBody.querySelectorAll("tr").length + 1;
  const row = document.createElement("tr");
  const modelType = getSelectedModelType();
  const labels = ["Present state", "Input", "Next state", modelType === "MEALY" ? "Output" : "Output Z"];
  row.innerHTML = values.map((value, index) => `
    <td>${isBinarySelectCell(index, modelType) ? renderBinarySelect(value, labels[index], rowIndex) : renderTextCell(value, labels[index], rowIndex)}</td>
  `).join("");
  stateTableBody.appendChild(row);
}

function isBinarySelectCell(index, modelType) {
  return index === 1 || index === 3;
}

function renderTextCell(value, label, rowIndex) {
  return `<input class="state-cell" type="text" value="${escapeAttribute(value ?? "")}" aria-label="${label} row ${rowIndex}">`;
}

function renderBinarySelect(value, label, rowIndex) {
  const selected = String(value ?? "0");
  return `
    <select class="state-cell binary-select" aria-label="${label} row ${rowIndex}">
      <option value="0" ${selected === "0" ? "selected" : ""}>0</option>
      <option value="1" ${selected === "1" ? "selected" : ""}>1</option>
    </select>
  `;
}

function normalizeStateTableControls() {
  if (!stateTableBody) return;
  const reader = getSelectedModelType() === "MEALY" ? readMealyTableRows : readMooreTableRows;
  const rows = reader(false).map((row) => [row.present, row.input || "0", row.next, row.output === "-" ? "" : row.output]);
  if (rows.length) setStateTableRows(rows);
}

function renderStateTableHeader(modelType) {
  if (!stateTableHead) return;
  const headers = modelType === "MEALY"
    ? ["Present State", "Input", "Next State", "Output"]
    : ["Present State", "X", "Next State", "Z"];
  stateTableHead.innerHTML = `<tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>`;
}

function getSelectedModelType() {
  return document.querySelector?.('input[name="modelType"]:checked')?.value || "MEALY";
}

function convertStateTableMode(targetMode) {
  if (!stateTableBody) return;
  const reader = targetMode === "MEALY" ? readMooreTableRows : readMealyTableRows;
  const rows = reader(false).map((row) => [row.present, row.input, row.next, row.output === "-" ? "" : row.output]);
  setStateTableRows(rows.length ? rows : Array.from({ length: 6 }, () => ["", "", "", ""]));
}

function loadExampleRows() {
  if (getSelectedModelType() === "MEALY") {
    setStateTableRows([
      ["A", "0", "A", "0"],
      ["A", "1", "B", "0"],
      ["B", "0", "C", "1"],
      ["B", "1", "A", "0"],
      ["C", "0", "A", "1"],
      ["C", "1", "C", "1"]
    ]);
    return;
  }

  setStateTableRows([
    ["A", "0", "A", "0"],
    ["A", "1", "B", "0"],
    ["B", "0", "C", "1"],
    ["B", "1", "A", "0"],
    ["C", "0", "A", "1"],
    ["C", "1", "C", "1"]
  ]);
}

function parseStateTable(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  if (!lines.length) {
    throw new Error("Please enter at least one FSM state table row.");
  }

  const parsed = lines.map(splitRow);
  const first = parsed[0].map((cell) => cell.toLowerCase());
  const hasHeader = first.some((cell) =>
    ["present", "present_state", "ps", "current", "state"].includes(cell)
  );
  const dataRows = hasHeader ? parsed.slice(1) : parsed;

  if (!dataRows.length) {
    throw new Error("The table only has a header. Please add transition data.");
  }

  return dataRows.map((cells, index) => {
    if (cells.length < 3) {
      throw new Error(`Row ${index + 1} needs at least: present, input, next.`);
    }

    return {
      present: cells[0],
      input: cells[1],
      next: cells[2],
      output: cells[3] ?? "-"
    };
  });
}

function splitRow(line) {
  const delimiter = line.includes(",") ? /\s*,\s*/ : /\s+/;
  return line.split(delimiter).map((cell) => cell.trim()).filter(Boolean);
}

function buildFsmModel(rows) {
  const states = unique(rows.flatMap((row) => [row.present, row.next]));
  const inputs = unique(rows.map((row) => row.input));
  const stateBits = Math.max(1, Math.ceil(Math.log2(states.length)));
  const inputBits = inferInputBits(inputs);
  const stateEncoding = new Map(states.map((state, index) => [state, toBinary(index, stateBits)]));
  const inputEncoding = new Map(
    inputs.map((input, index) => [input, inputBits.direct ? input : toBinary(index, inputBits.width)])
  );

  return {
    rows,
    states,
    inputs,
    stateBits,
    inputBits: inputBits.width,
    stateEncoding,
    inputEncoding
  };
}

function inferInputBits(inputs) {
  const binaryInputs = inputs.every((input) => /^[01]+$/.test(input));
  const sameWidth = new Set(inputs.map((input) => input.length)).size === 1;

  if (binaryInputs && sameWidth) {
    return { width: inputs[0].length, direct: true };
  }

  return { width: Math.max(1, Math.ceil(Math.log2(inputs.length))), direct: false };
}

function buildVariables(model, statePrefix) {
  const stateVars = Array.from({ length: model.stateBits }, (_, index) => `${statePrefix}${index}`);
  const inputVars = Array.from({ length: model.inputBits }, (_, index) => `X${index}`);
  return {
    statePrefix,
    all: [...stateVars, ...inputVars],
    state: stateVars,
    input: inputVars
  };
}

function buildExcitationTable(model) {
  return model.rows.map((row) => {
    const presentBits = model.stateEncoding.get(row.present);
    const nextBits = model.stateEncoding.get(row.next);
    const inputBits = model.inputEncoding.get(row.input);
    const assignment = presentBits + inputBits;
    const bitExcitations = [...presentBits].map((q, bitIndex) => {
      const next = nextBits[bitIndex];
      const jk = jkExcitation(q, next);
      return {
        bit: bitIndex,
        q,
        next,
        D: next,
        J: jk.J,
        K: jk.K,
        T: q === next ? "0" : "1"
      };
    });

    return {
      ...row,
      presentBits,
      nextBits,
      inputBits,
      assignment,
      minterm: parseInt(assignment, 2),
      bitExcitations
    };
  });
}

function buildFlipFlopEquations(excitationRows, variables, selectedType) {
  const equations = [];
  const includeJk = selectedType === "JK" || selectedType === "BOTH";
  const includeT = selectedType === "T" || selectedType === "BOTH";
  const includeD = selectedType === "D" || selectedType === "BOTH";

  variables.state.forEach((target, bit) => {
    const buckets = {
      D: { ones: [], zeros: [], dcs: [] },
      J: { ones: [], zeros: [], dcs: [] },
      K: { ones: [], zeros: [], dcs: [] },
      T: { ones: [], zeros: [], dcs: [] }
    };

    excitationRows.forEach((row) => {
      const excitation = row.bitExcitations[bit];
      collectExcitationValue(buckets.D, excitation.D, row.minterm);
      collectExcitationValue(buckets.J, excitation.J, row.minterm);
      collectExcitationValue(buckets.K, excitation.K, row.minterm);
      collectExcitationValue(buckets.T, excitation.T, row.minterm);
    });

    if (includeJk) {
      equations.push(createEquation(`J${bit}`, target, buckets.J, variables.all));
      equations.push(createEquation(`K${bit}`, target, buckets.K, variables.all));
    }

    if (includeT) {
      equations.push(createEquation(`T${bit}`, target, buckets.T, variables.all));
    }

    if (includeD) {
      equations.push(createEquation(`D${bit}`, target, buckets.D, variables.all));
    }
  });

  return equations;
}

function collectExcitationValue(bucket, value, minterm) {
  if (value === "1") bucket.ones.push(minterm);
  if (value === "0") bucket.zeros.push(minterm);
  if (value === "X") bucket.dcs.push(minterm);
}

function createEquation(name, target, bucket, variables) {
  return {
    name,
    target,
    minterms: uniqueNumbers(bucket.ones),
    zeros: uniqueNumbers(bucket.zeros),
    dontCares: uniqueNumbers(bucket.dcs),
    expression: simplifyBoolean(bucket.ones, bucket.dcs, variables)
  };
}

function jkExcitation(q, next) {
  if (q === "0" && next === "0") return { J: "0", K: "X" };
  if (q === "0" && next === "1") return { J: "1", K: "X" };
  if (q === "1" && next === "0") return { J: "X", K: "1" };
  return { J: "X", K: "0" };
}

function simplifyBoolean(ones, dontCares, variables) {
  const uniqueOnes = uniqueNumbers(ones);
  const uniqueDontCares = uniqueNumbers(dontCares).filter((term) => !uniqueOnes.includes(term));
  const bitCount = variables.length;

  if (!uniqueOnes.length) return "0";
  if (uniqueOnes.length + uniqueDontCares.length === 2 ** bitCount) return "1";

  const primes = getPrimeImplicants([...uniqueOnes, ...uniqueDontCares], bitCount);
  const selected = selectImplicants(primes, uniqueOnes);
  return selected.map((term) => implicantToExpression(term.bits, variables)).join(" + ") || "0";
}

function getPrimeImplicants(minterms, bitCount) {
  let groups = groupTerms(uniqueNumbers(minterms).map((term) => ({
    bits: toBinary(term, bitCount),
    covers: [term],
    used: false
  })));
  const primes = [];

  while (groups.size) {
    const nextTerms = [];
    const groupKeys = [...groups.keys()].sort((a, b) => a - b);

    for (let i = 0; i < groupKeys.length - 1; i += 1) {
      const leftGroup = groups.get(groupKeys[i]);
      const rightGroup = groups.get(groupKeys[i + 1]);

      leftGroup.forEach((left) => {
        rightGroup.forEach((right) => {
          const combined = combineTerms(left.bits, right.bits);
          if (combined) {
            left.used = true;
            right.used = true;
            nextTerms.push({
              bits: combined,
              covers: uniqueNumbers([...left.covers, ...right.covers]),
              used: false
            });
          }
        });
      });
    }

    groups.forEach((terms) => {
      terms.filter((term) => !term.used).forEach((term) => primes.push(term));
    });

    groups = groupTerms(dedupeTerms(nextTerms));
  }

  return dedupeTerms(primes);
}

function groupTerms(terms) {
  return terms.reduce((groups, term) => {
    const ones = [...term.bits].filter((bit) => bit === "1").length;
    if (!groups.has(ones)) groups.set(ones, []);
    groups.get(ones).push(term);
    return groups;
  }, new Map());
}

function combineTerms(left, right) {
  let differences = 0;
  let result = "";

  for (let i = 0; i < left.length; i += 1) {
    if (left[i] === right[i]) {
      result += left[i];
    } else if (left[i] !== "-" && right[i] !== "-") {
      differences += 1;
      result += "-";
    } else {
      return null;
    }
  }

  return differences === 1 ? result : null;
}

function selectImplicants(primes, ones) {
  const uncovered = new Set(ones);
  const selected = [];

  ones.forEach((one) => {
    const covering = primes.filter((prime) => prime.covers.includes(one));
    if (covering.length === 1 && !selected.includes(covering[0])) {
      selected.push(covering[0]);
      covering[0].covers.forEach((term) => uncovered.delete(term));
    }
  });

  while (uncovered.size) {
    const best = primes
      .filter((prime) => !selected.includes(prime))
      .map((prime) => ({
        prime,
        count: prime.covers.filter((term) => uncovered.has(term)).length,
        literals: [...prime.bits].filter((bit) => bit !== "-").length
      }))
      .sort((a, b) => b.count - a.count || a.literals - b.literals)[0];

    if (!best || best.count === 0) break;
    selected.push(best.prime);
    best.prime.covers.forEach((term) => uncovered.delete(term));
  }

  return selected;
}

function implicantToExpression(bits, variables) {
  const parts = [...bits].map((bit, index) => {
    if (bit === "-") return "";
    return bit === "1" ? variables[index] : `${variables[index]}'`;
  }).filter(Boolean);

  return parts.length ? parts.join("") : "1";
}

function renderEncoding(model, variables) {
  const stateSummary = model.states
    .map((state) => `${state}=${model.stateEncoding.get(state)}`)
    .join(", ");
  const inputSummary = model.inputs
    .map((input) => `${input}=${model.inputEncoding.get(input)}`)
    .join(", ");

  encodingOutput.className = "state-vars";
  encodingOutput.innerHTML = `
    <p><strong>State Variables:</strong> ${escapeHtml(variables.state.join(" "))}</p>
    <p><strong>State Encoding:</strong> ${escapeHtml(stateSummary)}</p>
    <p><strong>Input Encoding:</strong> ${escapeHtml(inputSummary)}</p>
  `;
}

function renderEquationTable(variables, equations) {
  const rows = [];

  variables.state.forEach((stateName) => {
    const ffEquations = equations.filter((equation) => equation.target === stateName);
    ffEquations.forEach((equation, index) => {
      rows.push(`
        <tr>
          ${index === 0 ? `<td rowspan="${ffEquations.length}">FF for ${escapeHtml(stateName)}</td>` : ""}
          <td>${escapeHtml(equation.name)}</td>
          <td>${escapeHtml(equation.name)} = ${escapeHtml(equation.expression)}</td>
        </tr>
      `);
    });
  });

  equationOutput.className = "table-wrap simple-equation-table";
  equationOutput.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Flip-Flop</th>
          <th>Input</th>
          <th>Equation</th>
        </tr>
      </thead>
      <tbody>${rows.join("")}</tbody>
    </table>
  `;
}

function renderFlipFlopRecommendation(excitationRows, variables) {
  if (!recommendationOutput) return;

  const candidates = ["JK", "T", "D"].map((type) => {
    const equations = buildFlipFlopEquations(excitationRows, variables, type);
    const cost = estimateEquationSetPackageCost(equations, variables.all);
    return {
      type,
      equations,
      ...cost
    };
  });
  const bestPackages = Math.min(...candidates.map((candidate) => candidate.packages.total));
  const bestGateCount = Math.min(...candidates
    .filter((candidate) => candidate.packages.total === bestPackages)
    .map((candidate) => candidate.gates.total));
  const winners = candidates.filter((candidate) =>
    candidate.packages.total === bestPackages && candidate.gates.total === bestGateCount
  );
  const bestLabel = winners.map((winner) => `${winner.type} Flip-Flop`).join(" / ");

  recommendationOutput.className = "recommendation-output";
  recommendationOutput.innerHTML = `
    <div class="recommendation-summary">
      <span class="recommendation-badge">Recommended</span>
      <strong>${escapeHtml(bestLabel)}</strong>
      <span>${bestPackages} IC package(s), ${bestGateCount} 2-input gate equivalent(s)</span>
    </div>
    <p class="recommendation-note">Cost model: 7404 NOT x6/package, 7408 AND x4/package, 7432 OR x4/package. Multi-input gates are estimated with cascaded 2-input gates.</p>
    <table class="recommendation-table">
      <thead>
        <tr>
          <th>FF Type</th>
          <th>Inputs</th>
          <th>7404</th>
          <th>7408</th>
          <th>7432</th>
          <th>IC Total</th>
          <th>Gate Eq.</th>
        </tr>
      </thead>
      <tbody>
        ${candidates.map((candidate) => `
          <tr class="${winners.includes(candidate) ? "recommended-row" : ""}">
            <td>${escapeHtml(candidate.type)}</td>
            <td>${escapeHtml(candidate.equations.map((equation) => equation.name).join(", "))}</td>
            <td>${candidate.packages.NOT}</td>
            <td>${candidate.packages.AND}</td>
            <td>${candidate.packages.OR}</td>
            <td>${candidate.packages.total}</td>
            <td>${candidate.gates.total}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function estimateEquationSetPackageCost(equations, variableNames) {
  const gates = equations.reduce((totals, equation) => {
    const gateCost = getRequiredPackageGateCounts(parseEquationToTerms(equation.expression, variableNames));
    totals.NOT += gateCost.NOT;
    totals.AND += gateCost.AND;
    totals.OR += gateCost.OR;
    return totals;
  }, { NOT: 0, AND: 0, OR: 0 });
  gates.total = gates.NOT + gates.AND + gates.OR;

  const packages = {
    NOT: Math.ceil(gates.NOT / 6),
    AND: Math.ceil(gates.AND / 4),
    OR: Math.ceil(gates.OR / 4)
  };
  packages.total = packages.NOT + packages.AND + packages.OR;

  return { gates, packages };
}

function getRequiredPackageGateCounts(terms) {
  return terms.reduce((counts, term) => {
    if (term.constant) return counts;
    counts.NOT += term.literals.filter((literal) => literal.inverted).length;
    if (term.literals.length > 1) counts.AND += term.literals.length - 1;
    return counts;
  }, { NOT: 0, AND: 0, OR: Math.max(0, terms.filter((term) => !term.constant || term.constant === "1").length - 1) });
}

function renderExcitationTable(variables, excitationRows, selectedType) {
  const includeJk = selectedType === "JK" || selectedType === "BOTH";
  const includeT = selectedType === "T" || selectedType === "BOTH";
  const includeD = selectedType === "D" || selectedType === "BOTH";
  const excitationHeaders = variables.state.map((name, bit) => {
    const headers = [`${name}->${name}+`];
    if (includeD) headers.push(`D${bit}`);
    if (includeJk) headers.push(`J${bit}`, `K${bit}`);
    if (includeT) headers.push(`T${bit}`);
    return headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("");
  }).join("");

  const rows = excitationRows.map((row) => {
    const excitationCells = row.bitExcitations.map((excitation) => {
      const cells = [`${excitation.q}->${excitation.next}`];
      if (includeD) cells.push(excitation.D);
      if (includeJk) cells.push(excitation.J, excitation.K);
      if (includeT) cells.push(excitation.T);
      return cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("");
    }).join("");

    return `
      <tr>
        <td>${escapeHtml(row.present)}</td>
        <td>${escapeHtml(row.presentBits)}</td>
        <td>${escapeHtml(row.input)}</td>
        <td>${escapeHtml(row.inputBits)}</td>
        <td>${escapeHtml(row.next)}</td>
        <td>${escapeHtml(row.nextBits)}</td>
        <td>${escapeHtml(row.output)}</td>
        <td>${row.minterm}</td>
        ${excitationCells}
      </tr>
    `;
  }).join("");

  equationOutput.className = "table-wrap";
  equationOutput.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Present</th>
          <th>${escapeHtml(variables.state.join(""))}</th>
          <th>Input</th>
          <th>${escapeHtml(variables.input.join(""))}</th>
          <th>Next</th>
          <th>${escapeHtml(variables.state.map((name) => `${name}+`).join(""))}</th>
          <th>Output</th>
          <th>m</th>
          ${excitationHeaders}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderKmapViewer(equations, variables) {
  if (!equations.length) {
    simplificationOutput.className = "empty-state";
    simplificationOutput.textContent = "No K-map available.";
    return;
  }

  currentKmapIndex = Math.min(currentKmapIndex, equations.length - 1);
  const equation = equations[currentKmapIndex];

  simplificationOutput.className = "kmap-viewer";
  simplificationOutput.innerHTML = `
    <div class="kmap-header">
      <button id="prevKmapBtn" class="light-button kmap-arrow" type="button" aria-label="Previous K-map">&lt;</button>
      <div>
        <strong>${escapeHtml(equation.name)} K-Map</strong>
        <span>${currentKmapIndex + 1} / ${equations.length}</span>
      </div>
      <button id="nextKmapBtn" class="light-button kmap-arrow" type="button" aria-label="Next K-map">&gt;</button>
    </div>
    ${createKmapMarkup(equation, variables)}
    <p class="kmap-expression">(Simplified) ${escapeHtml(equation.name)} = ${escapeHtml(equation.expression)}</p>
  `;

  const prevBtn = document.getElementById("prevKmapBtn");
  const nextBtn = document.getElementById("nextKmapBtn");
  if (prevBtn && nextBtn) {
    prevBtn.addEventListener("click", () => {
      currentKmapIndex = (currentKmapIndex - 1 + equations.length) % equations.length;
      renderKmapViewer(equations, variables);
    });
    nextBtn.addEventListener("click", () => {
      currentKmapIndex = (currentKmapIndex + 1) % equations.length;
      renderKmapViewer(equations, variables);
    });
  }
}

function renderStateDiagram(model, modelType = "MEALY") {
  if (!stateDiagramOutput) return;

  const width = Math.max(720, 260 + model.states.length * 120);
  const height = Math.max(480, 300 + model.states.length * 48);
  const center = { x: width / 2, y: height / 2 + 20 };
  const radius = Math.min(width * 0.34, height * 0.32, 130 + model.states.length * 18);
  const nodeRadius = 30;
  const positions = new Map(model.states.map((state, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, model.states.length);
    return [state, {
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius
    }];
  }));

  const stateOutputs = buildStateOutputMap(model);
  const isMoore = modelType === "MOORE";
  const transitionGroups = buildTransitionGroups(model.rows);
  const labelSlots = [];
  const edges = model.rows.map((row, index) =>
    renderStateTransition(row, positions, nodeRadius, index, isMoore, transitionGroups, labelSlots)
  ).join("");
  const nodes = model.states.map((state) => {
    const point = positions.get(state);
    const outputLabel = stateOutputs.get(state) ?? "-";
    return `
      <g class="state-node">
        <circle cx="${point.x}" cy="${point.y}" r="${nodeRadius}"></circle>
        <text class="state-name" x="${point.x}" y="${isMoore ? point.y - 2 : point.y + 5}">${escapeHtml(state)}</text>
        ${isMoore ? `<text class="state-output" x="${point.x}" y="${point.y + 14}">Z=${escapeHtml(outputLabel)}</text>` : ""}
      </g>
    `;
  }).join("");

  stateDiagramOutput.className = "state-diagram";
  stateDiagramOutput.innerHTML = `
    <svg class="state-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Generated FSM state diagram">
      <defs>
        <marker id="stateArrowHead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" fill="#1f2937"></path>
        </marker>
      </defs>
      <rect class="state-bg" x="0" y="0" width="${width}" height="${height}"></rect>
      <text class="state-mode-label" x="18" y="26">${isMoore ? "Moore: output shown inside states" : "Mealy: output shown on transitions"}</text>
      ${edges}
      ${nodes}
    </svg>
  `;
}

function buildStateOutputMap(model) {
  return new Map(model.states.map((state) => {
    const outputs = unique(model.rows
      .filter((row) => row.present === state && row.output && row.output !== "-")
      .map((row) => row.output));
    return [state, outputs.length ? outputs.join("/") : "-"];
  }));
}

function buildTransitionGroups(rows) {
  return rows.reduce((groups, row) => {
    const key = [row.present, row.next].sort().join("->");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
    return groups;
  }, new Map());
}

function renderStateTransition(row, positions, nodeRadius, index, isMoore, transitionGroups, labelSlots) {
  const from = positions.get(row.present);
  const to = positions.get(row.next);
  const label = isMoore ? row.input : `${row.input}/${row.output ?? "-"}`;

  if (!from || !to) return "";

  if (row.present === row.next) {
    const loopSide = index % 2 === 0 ? 1 : -1;
    const loopTop = from.y - nodeRadius - 62;
    const labelX = from.x + loopSide * 72;
    const labelY = from.y - nodeRadius - 42;
    return `
      <path class="state-edge" d="M${from.x + loopSide * 14} ${from.y - nodeRadius + 2} C${from.x + loopSide * 104} ${loopTop}, ${from.x - loopSide * 28} ${loopTop}, ${from.x - loopSide * 14} ${from.y - nodeRadius + 2}"></path>
      ${renderStateEdgeLabel(labelX, labelY, label, labelSlots)}
    `;
  }

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / distance;
  const uy = dy / distance;
  const normal = { x: -uy, y: ux };
  const groupKey = [row.present, row.next].sort().join("->");
  const group = transitionGroups.get(groupKey) || [row];
  const groupIndex = group.indexOf(row);
  const sameDirection = group.filter((item) => item.present === row.present && item.next === row.next);
  const sameDirectionIndex = sameDirection.indexOf(row);
  const pairCenterIndex = (group.length - 1) / 2;
  const sameDirectionSpread = sameDirection.length > 1 ? (sameDirectionIndex - (sameDirection.length - 1) / 2) * 18 : 0;
  const curveOffset = 76 + (groupIndex - pairCenterIndex) * 18 + sameDirectionSpread;
  const start = {
    x: from.x + ux * nodeRadius,
    y: from.y + uy * nodeRadius
  };
  const end = {
    x: to.x - ux * (nodeRadius + 5),
    y: to.y - uy * (nodeRadius + 5)
  };
  const control = {
    x: (start.x + end.x) / 2 + normal.x * curveOffset,
    y: (start.y + end.y) / 2 + normal.y * curveOffset
  };
  const labelPoint = {
    x: (start.x + 2 * control.x + end.x) / 4 + normal.x * 34 + ux * (groupIndex - pairCenterIndex) * 18,
    y: (start.y + 2 * control.y + end.y) / 4 + normal.y * 34 + uy * (groupIndex - pairCenterIndex) * 18
  };

  return `
    <path class="state-edge" d="M${start.x} ${start.y} Q${control.x} ${control.y} ${end.x} ${end.y}"></path>
    ${renderStateEdgeLabel(labelPoint.x, labelPoint.y, label, labelSlots)}
  `;
}

function renderStateEdgeLabel(x, y, label, labelSlots = []) {
  const labelWidth = Math.max(46, String(label).length * 9 + 16);
  const labelHeight = 20;
  const placed = placeStateEdgeLabel(x, y, labelWidth, labelHeight, labelSlots);
  return `
    <g class="state-edge-label-group">
      <rect x="${placed.x - labelWidth / 2}" y="${placed.y - 14}" width="${labelWidth}" height="${labelHeight}" rx="4"></rect>
      <text class="state-edge-label" x="${placed.x}" y="${placed.y}">${escapeHtml(label)}</text>
    </g>
  `;
}

function placeStateEdgeLabel(x, y, width, height, labelSlots) {
  const offsets = [
    [0, 0],
    [0, -30],
    [0, 30],
    [58, 0],
    [-58, 0],
    [58, -30],
    [-58, -30],
    [58, 30],
    [-58, 30],
    [0, -60],
    [0, 60]
  ];
  const margin = 8;

  for (const [dx, dy] of offsets) {
    const candidate = {
      x: x + dx,
      y: y + dy,
      left: x + dx - width / 2 - margin,
      right: x + dx + width / 2 + margin,
      top: y + dy - height / 2 - margin,
      bottom: y + dy + height / 2 + margin
    };
    const overlaps = labelSlots.some((slot) =>
      candidate.left < slot.right &&
      candidate.right > slot.left &&
      candidate.top < slot.bottom &&
      candidate.bottom > slot.top
    );

    if (!overlaps) {
      labelSlots.push(candidate);
      return candidate;
    }
  }

  const fallback = {
    x,
    y: y + labelSlots.length * 26,
    left: x - width / 2 - margin,
    right: x + width / 2 + margin,
    top: y + labelSlots.length * 26 - height / 2 - margin,
    bottom: y + labelSlots.length * 26 + height / 2 + margin
  };
  labelSlots.push(fallback);
  return fallback;
}

function simulateTimingDiagram() {
  try {
    const rows = readStateTableRows();
    const model = buildFsmModel(rows);
    const variables = buildVariables(model, cleanPrefix(statePrefixInput.value));
    renderTimingDiagram(model, variables, timingSequenceInput?.value ?? "", getSelectedModelType());
    setStatus("Timing diagram simulated from current FSM.", "success");
  } catch (error) {
    if (timingOutput) {
      timingOutput.className = "timing-output empty-state";
      timingOutput.textContent = error.message;
    }
    setStatus(error.message, "error");
  }
}

function renderTimingDiagram(model, variables, sequenceText, modelType) {
  if (!timingOutput) return;

  const tokens = parseTimingSequence(sequenceText, model);
  if (!tokens.length) {
    timingOutput.className = "timing-output empty-state";
    timingOutput.textContent = "Enter an input sequence first.";
    return;
  }

  const simulation = simulateFsmSequence(model, variables, tokens, modelType);
  timingOutput.className = "timing-output";
  timingOutput.innerHTML = `
    ${renderTimingWaveform(simulation, variables)}
  `;
}

function parseTimingSequence(sequenceText, model) {
  const cleaned = String(sequenceText ?? "").trim();
  if (!cleaned) return [];

  if (/[\s,;]+/.test(cleaned)) {
    return cleaned.split(/[\s,;]+/).map((token) => token.trim()).filter(Boolean);
  }

  const inputWidths = unique(model.inputs.map((input) => input.length));
  if (model.inputs.every((input) => /^[01]+$/.test(input)) && inputWidths.length === 1 && inputWidths[0] > 1) {
    const width = inputWidths[0];
    const tokens = [];
    for (let index = 0; index < cleaned.length; index += width) {
      tokens.push(cleaned.slice(index, index + width));
    }
    return tokens.filter((token) => token.length === width);
  }

  return [...cleaned];
}

function simulateFsmSequence(model, variables, tokens, modelType) {
  let current = model.states[0];
  const transitionMap = new Map(model.rows.map((row) => [`${row.present}|${row.input}`, row]));
  const stateOutputMap = buildStateOutputMap(model);
  const steps = tokens.map((inputToken, index) => {
    const normalizedInput = normalizeTimingInput(inputToken, model);
    const transition = transitionMap.get(`${current}|${normalizedInput}`);
    if (!transition) {
      throw new Error(`No transition found for state ${current} with input ${inputToken} at cycle ${index + 1}.`);
    }

    const bits = model.stateEncoding.get(current);
    const output = modelType === "MOORE"
      ? (stateOutputMap.get(current) ?? "-")
      : (transition.output ?? "-");
    const step = {
      input: normalizedInput,
      inputBits: model.inputEncoding.get(normalizedInput) ?? normalizedInput,
      current,
      bits,
      output,
      next: transition.next
    };
    current = transition.next;
    return step;
  });

  return { steps, finalState: current };
}

function normalizeTimingInput(inputToken, model) {
  if (model.inputs.includes(inputToken)) return inputToken;
  const encoded = [...model.inputEncoding.entries()].find(([, bits]) => bits === inputToken);
  if (encoded) return encoded[0];
  return inputToken;
}

function renderTimingWaveform(simulation, variables) {
  const steps = simulation.steps;
  const cycleWidth = 64;
  const left = 78;
  const top = 26;
  const rowHeight = 34;
  const high = 0;
  const low = 18;
  const width = left + steps.length * cycleWidth + 36;
  const bitRows = variables.state.map((name, bitIndex) => ({
    label: name,
    values: steps.map((step) => step.bits[bitIndex] ?? "0")
  }));
  const inputRow = {
    label: variables.input.length === 1 ? "X" : variables.input.join(""),
    values: steps.map((step) => firstBinaryBit(step.inputBits))
  };
  const outputRow = {
    label: "Z",
    values: steps.map((step) => firstBinaryBit(step.output))
  };
  const rows = [
    { label: "CLK", type: "clock" },
    inputRow,
    ...bitRows,
    outputRow
  ];
  const height = top + rows.length * rowHeight + 28;

  return `
    <div class="timing-waveform-wrap">
      <svg class="timing-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Timing waveform diagram">
        <rect class="timing-bg" x="0" y="0" width="${width}" height="${height}"></rect>
        ${steps.map((_, index) => {
          const x = left + index * cycleWidth;
          return `
            <line class="timing-grid" x1="${x}" y1="14" x2="${x}" y2="${height - 14}"></line>
            <text class="timing-axis-label" x="${x + cycleWidth / 2}" y="${height - 8}">${index + 1}</text>
          `;
        }).join("")}
        <line class="timing-grid" x1="${left + steps.length * cycleWidth}" y1="14" x2="${left + steps.length * cycleWidth}" y2="${height - 14}"></line>
        ${rows.map((row, rowIndex) => {
          const y = top + rowIndex * rowHeight;
          const path = row.type === "clock"
            ? buildClockPath(steps.length, left, y, cycleWidth, high, low)
            : buildDigitalPath(row.values, left, y, cycleWidth, high, low);
          return `
            <text class="timing-label" x="18" y="${y + 15}">${escapeHtml(row.label)}</text>
            <path class="timing-wave" d="${path}"></path>
            ${row.type === "clock" ? "" : row.values.map((value, index) => `
              <text class="timing-value-label" x="${left + index * cycleWidth + cycleWidth / 2}" y="${y - 4}">${escapeHtml(value)}</text>
            `).join("")}
          `;
        }).join("")}
      </svg>
    </div>
  `;
}

function firstBinaryBit(value) {
  const text = String(value ?? "-");
  const bit = text.match(/[01]/);
  return bit ? bit[0] : "0";
}

function buildDigitalPath(values, left, y, cycleWidth, high, low) {
  if (!values.length) return "";
  const level = (value) => value === "1" ? y + high : y + low;
  let path = `M${left} ${level(values[0])}`;

  values.forEach((value, index) => {
    const startX = left + index * cycleWidth;
    const endX = startX + cycleWidth;
    const currentY = level(value);
    path += ` L${endX} ${currentY}`;
    if (index < values.length - 1) {
      const nextY = level(values[index + 1]);
      if (nextY !== currentY) path += ` L${endX} ${nextY}`;
    }
  });

  return path;
}

function buildClockPath(count, left, y, cycleWidth, high, low) {
  let path = `M${left} ${y + low}`;
  for (let index = 0; index < count; index += 1) {
    const x = left + index * cycleWidth;
    const mid = x + cycleWidth / 2;
    const end = x + cycleWidth;
    path += ` L${x} ${y + high} L${mid} ${y + high} L${mid} ${y + low} L${end} ${y + low}`;
  }
  return path;
}

function createKmapMarkup(equation, variables) {
  if (variables.all.length > 4) {
    return createTruthTableFallback(equation, variables);
  }

  const rowVarCount = Math.floor(variables.all.length / 2);
  const columnVarCount = variables.all.length - rowVarCount;
  const rowCodes = grayCodes(rowVarCount);
  const columnCodes = grayCodes(columnVarCount);
  const rowLabel = variables.all.slice(0, rowVarCount).join("") || "1";
  const columnLabel = variables.all.slice(rowVarCount).join("") || "1";

  const rows = rowCodes.map((rowCode) => `
    <tr>
      <th>${escapeHtml(rowCode || "0")}</th>
      ${columnCodes.map((columnCode) => {
        const minterm = parseInt(`${rowCode}${columnCode}` || "0", 2);
        return `<td class="${kmapCellClass(equation, minterm, variables)}">${escapeHtml(kmapCellValue(equation, minterm))}</td>`;
      }).join("")}
    </tr>
  `).join("");

  return `
    <div class="kmap-meta">
      <span>Rows: ${escapeHtml(rowLabel)}</span>
      <span>Columns: ${escapeHtml(columnLabel)}</span>
      <span>m(${escapeHtml(formatSet(equation.minterms))})${equation.dontCares.length ? `, d(${escapeHtml(formatSet(equation.dontCares))})` : ""}</span>
    </div>
    <table class="kmap-table">
      <thead>
        <tr>
          <th>${escapeHtml(rowLabel)} \\ ${escapeHtml(columnLabel)}</th>
          ${columnCodes.map((code) => `<th>${escapeHtml(code || "0")}</th>`).join("")}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function createTruthTableFallback(equation, variables) {
  const total = 2 ** variables.all.length;
  const rows = Array.from({ length: total }, (_, minterm) => `
    <tr>
      <td>${escapeHtml(toBinary(minterm, variables.all.length))}</td>
      <td class="${kmapCellClass(equation, minterm, variables)}">${escapeHtml(kmapCellValue(equation, minterm))}</td>
    </tr>
  `).join("");

  return `
    <p class="kmap-meta">K-map grid is shown as a truth table because this design has more than 4 variables.</p>
    <table class="kmap-table">
      <thead><tr><th>${escapeHtml(variables.all.join(""))}</th><th>${escapeHtml(equation.name)}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function kmapCellValue(equation, minterm) {
  if (equation.minterms.includes(minterm)) return "1";
  if (equation.dontCares.includes(minterm)) return "X";
  return "0";
}

function kmapCellClass(equation, minterm, variables) {
  const classes = [];
  if (equation.minterms.includes(minterm)) {
    classes.push("kmap-one");
  } else if (equation.dontCares.includes(minterm)) {
    classes.push("kmap-dc");
  } else {
    classes.push("kmap-zero");
  }

  if (expressionCoversMinterm(equation.expression, variables.all, minterm)) {
    classes.push("kmap-covered");
  }

  return classes.join(" ");
}

function expressionCoversMinterm(expression, variableNames, minterm) {
  const terms = parseEquationToTerms(expression, variableNames);
  const bits = toBinary(minterm, variableNames.length);

  return terms.some((term) => {
    if (term.constant === "1") return true;
    if (term.constant === "0") return false;
    return term.literals.every((literal) => {
      const bitIndex = variableNames.indexOf(literal.name);
      if (bitIndex < 0) return false;
      const expected = literal.inverted ? "0" : "1";
      return bits[bitIndex] === expected;
    });
  });
}

function grayCodes(bitCount) {
  if (bitCount === 0) return [""];
  return Array.from({ length: 2 ** bitCount }, (_, index) => {
    const gray = index ^ (index >> 1);
    return toBinary(gray, bitCount);
  });
}

function renderDiagram(model, variables, equations) {
  const zEquation = buildOutputEquation(model, variables);
  const lanes = buildEquationRows(equations, zEquation);
  const width = 1240;
  const laneLayouts = createSchematicLaneLayouts(lanes, variables.all, 390);
  const height = Math.max(720, laneLayouts.at(-1)?.bottom + 80 || 720);
  const railMap = createRailMap([...variables.input, ...variables.state]);
  const laneSvg = laneLayouts.map((layout) => renderCleanEquationLane(layout.lane, layout, variables.all, railMap)).join("");
  const ffSvg = renderSchematicFlipFlops(variables.state, height, equations);
  const railSvg = renderSchematicRails(railMap, height);

  diagramOutput.className = "diagram";
  diagramZoom = 1;
  diagramOutput.innerHTML = `
    <svg class="cad-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Generated gate-level sequential circuit diagram">
      <defs>
        <marker id="arrowHead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" fill="#111827"></path>
        </marker>
      </defs>
      <rect class="cad-bg" x="0" y="0" width="${width}" height="${height}"></rect>
      <text class="diagram-label" x="24" y="30">Sequential Circuit Diagram</text>
      ${railSvg}
      ${ffSvg}
      ${laneSvg}
      <text class="diagram-text" x="24" y="${height - 24}">Circuit diagram is generated from simplified equations.</text>
    </svg>
  `;
  applyDiagramZoom();
}

function applyDiagramZoom() {
  const svg = diagramOutput?.querySelector?.("svg");
  if (!svg) return;
  svg.style.display = "block";
  svg.style.width = `${diagramZoom * 100}%`;
  svg.style.maxWidth = "none";
}

function exportCircuitSvg() {
  const svg = diagramOutput?.querySelector?.("svg");
  if (!svg) {
    setStatus("Generate a circuit diagram before exporting.", "error");
    return;
  }

  const exportedSvg = prepareSvgForExport(svg);
  const source = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(exportedSvg)}`;
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "sequential-circuit-diagram.svg";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  setStatus("Circuit diagram exported as SVG.", "success");
}

function prepareSvgForExport(svg) {
  const clone = svg.cloneNode(true);
  const svgNamespace = "http://www.w3.org/2000/svg";
  clone.setAttribute("xmlns", svgNamespace);
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  clone.style.background = "#ffffff";
  clone.style.color = "#111827";
  clone.style.maxWidth = "none";

  const background = document.createElementNS(svgNamespace, "rect");
  background.setAttribute("width", "100%");
  background.setAttribute("height", "100%");
  background.setAttribute("fill", "white");
  background.setAttribute("stroke", "none");
  background.setAttribute("data-export-background", "true");
  background.style.fill = "#ffffff";
  background.style.stroke = "none";
  clone.insertBefore(background, clone.firstChild);

  clone.querySelectorAll("text").forEach((element) => {
    setExportSvgStyle(element, {
      fill: "#111827",
      stroke: "none"
    });
    if (element.classList.contains("diagram-label")) {
      element.style.fontFamily = "Segoe UI, Arial, sans-serif";
      element.style.fontWeight = "700";
    } else {
      element.style.fontFamily = "Cascadia Code, Consolas, monospace";
    }
  });

  clone.querySelectorAll("line, polyline").forEach((element) => {
    setExportSvgStyle(element, {
      fill: "none",
      stroke: "#111827"
    });
  });

  clone.querySelectorAll("path").forEach((element) => {
    if (element.closest("marker")) {
      setExportSvgStyle(element, {
        fill: "#111827",
        stroke: "#111827",
        "stroke-width": "1"
      });
      return;
    }

    if (element.classList.contains("gate-shape") || element.classList.contains("gate")) {
      setExportSvgStyle(element, {
        fill: "#ffffff",
        stroke: "#111827",
        "stroke-width": "2"
      });
      return;
    }

    setExportSvgStyle(element, {
      fill: "none",
      stroke: "#111827",
      "stroke-width": element.classList.contains("signal-rail") ? "1.6" : "2",
      "stroke-linecap": "square",
      "stroke-linejoin": "miter"
    });
    if (element.classList.contains("output-wire")) {
      element.setAttribute("marker-end", "url(#arrowHead)");
      element.style.markerEnd = "url(#arrowHead)";
    }
  });

  clone.querySelectorAll("rect:not([data-export-background])").forEach((element) => {
    setExportSvgStyle(element, {
      fill: "#ffffff",
      stroke: element.classList.contains("cad-bg") ? "none" : "#111827"
    });
    if (!element.classList.contains("cad-bg")) {
      element.style.strokeWidth = element.classList.contains("ff-box") ? "2" : "1.5";
      element.setAttribute("stroke-width", element.classList.contains("ff-box") ? "2" : "1.5");
    }
  });

  clone.querySelectorAll("circle").forEach((element) => {
    if (element.classList.contains("junction")) {
      setExportSvgStyle(element, { fill: "#111827", stroke: "none" });
    } else {
      setExportSvgStyle(element, {
        fill: "#ffffff",
        stroke: "#111827",
        "stroke-width": "2"
      });
    }
  });

  clone.querySelectorAll("*").forEach((element) => {
    for (const attribute of [...element.attributes]) {
      if (/var\s*\(|currentColor/i.test(attribute.value)) {
        element.removeAttribute(attribute.name);
      }
    }
  });

  return clone;
}

function setExportSvgStyle(element, styles) {
  Object.entries(styles).forEach(([property, value]) => {
    element.setAttribute(property, value);
    element.style.setProperty(property, value);
  });
}

function createSchematicLaneLayouts(lanes, variableNames, startY) {
  let cursor = startY;
  return lanes.map((lane) => {
    const terms = parseEquationToTerms(lane.expression, variableNames);
    const termHeight = Math.max(...terms.map((term) => Math.max(1, term.literals.length) * 26), 36);
    const height = Math.max(112, 56 + terms.length * termHeight + Math.max(0, terms.length - 1) * 22);
    const center = cursor + height / 2 + 10;
    const layout = {
      lane,
      top: cursor,
      center,
      height,
      bottom: cursor + height
    };
    cursor += height + 28;
    return layout;
  });
}

function buildOutputEquation(model, variables) {
  const minterms = [];
  const dontCares = [];
  let hasOutput = false;

  model.rows.forEach((row) => {
    const output = String(row.output).trim();
    if (output !== "-") hasOutput = true;
    const assignment = model.stateEncoding.get(row.present) + model.inputEncoding.get(row.input);
    const minterm = parseInt(assignment, 2);
    if (output === "1") minterms.push(minterm);
    if (output === "-" || output.toUpperCase() === "X") dontCares.push(minterm);
  });

  if (!hasOutput) return null;
  const expression = simplifyBoolean(minterms, dontCares, variables.all);
  return {
    name: "Z",
    expression,
    ast: parseBooleanExpression(expression, variables.all)
  };
}

function parseBooleanExpression(expression, variableNames) {
  const cleaned = String(expression).replace(/\s+/g, "");

  if (cleaned === "0" || cleaned === "") {
    return { constant: "0", terms: [{ constant: "0", literals: [] }] };
  }

  if (cleaned === "1") {
    return { constant: "1", terms: [{ constant: "1", literals: [] }] };
  }

  const sortedVariables = [...variableNames].sort((a, b) => b.length - a.length);
  const terms = cleaned.split("+").map((product) => {
    if (product === "0" || product === "1") {
      return { constant: product, literals: [] };
    }

    const literals = [];
    let index = 0;
    while (index < product.length) {
      const matched = sortedVariables.find((name) => product.startsWith(name, index));
      if (!matched) {
        index += 1;
        continue;
      }

      index += matched.length;
      const inverted = product[index] === "'";
      if (inverted) index += 1;
      literals.push({ name: matched, inverted });
    }

    return { constant: null, literals };
  });

  return { constant: null, terms };
}

function generateGateSVG(type, x, y, options = {}) {
  if (type === "NOT") {
    return `
      <path class="gate-shape" d="M${x} ${y - 14} L${x} ${y + 14} L${x + 28} ${y} Z"></path>
      <circle class="gate-bubble" cx="${x + 34}" cy="${y}" r="5"></circle>
    `;
  }

  if (type === "AND") {
    const height = 64;
    const top = y - height / 2;
    const bottom = y + height / 2;
    return `
      <path class="gate-shape" d="M${x} ${top} H${x + 26} A${height / 2} ${height / 2} 0 0 1 ${x + 26} ${bottom} H${x} Z"></path>
    `;
  }

  if (type === "OR") {
    const height = 68;
    const top = y - height / 2;
    const bottom = y + height / 2;
    return `
      <path class="gate-shape" d="M${x} ${top} C${x + 34} ${top + 4}, ${x + 58} ${y - 22}, ${x + 78} ${y} C${x + 58} ${y + 22}, ${x + 34} ${bottom - 4}, ${x} ${bottom} C${x + 18} ${y + 18}, ${x + 18} ${y - 18}, ${x} ${top} Z"></path>
    `;
  }

  return "";
}

function connectWire(points, className = "wire") {
  if (points.length < 2) return "";
  const [first, ...rest] = points;
  const path = rest.reduce((commands, point) => `${commands} L${point.x} ${point.y}`, `M${first.x} ${first.y}`);
  return `<path class="${className}" d="${path}"></path>`;
}

function createSignalMap(signalNames) {
  return new Map(signalNames.map((name, index) => [
    name,
    {
      x: 94,
      y: 70 + index * 36
    }
  ]));
}

function buildCircuitLayout(groups) {
  const groupLayouts = new Map();
  let cursor = 82;

  groups.forEach((group) => {
    const equationLayouts = new Map();
    const startY = cursor;
    group.equations.forEach((equation) => {
      const rowHeight = Math.max(92, equation.ast.terms.length * 46 + 34);
      equationLayouts.set(equation.name, {
        y: cursor + rowHeight / 2,
        top: cursor,
        height: rowHeight
      });
      cursor += rowHeight;
    });
    const endY = cursor - 12;
    groupLayouts.set(group.stateName, {
      top: startY - 30,
      bottom: endY + 30,
      center: (startY + endY) / 2,
      equations: equationLayouts
    });
    cursor += 56;
  });

  return {
    groups: groupLayouts,
    height: cursor
  };
}

function renderSignalRails(signalMap, height) {
  return [...signalMap.entries()].map(([name, point]) => `
    <text class="diagram-label" x="26" y="${point.y + 5}">${escapeHtml(name)}</text>
    ${connectWire([{ x: 58, y: point.y }, { x: point.x, y: point.y }], "wire signal-rail")}
  `).join("");
}

function createFixedFlipFlopLayout(stateName) {
  const bitMatch = stateName.match(/\d+$/);
  const bit = bitMatch ? Number(bitMatch[0]) : 0;
  const top = bit === 1 ? 330 : 120;
  const outputY = bit === 1 ? 370 : 190;
  const pinMap = new Map([
    [`D${bit}`, top + 42],
    [`J${bit}`, top + 42],
    [`K${bit}`, top + 86],
    [`T${bit}`, top + 64]
  ]);

  return {
    top,
    height: 170,
    outputY,
    outputBarY: outputY + 42,
    clkY: top + 132,
    equations: pinMap
  };
}

function generateFlipFlopGroupSVG(group, groupLayout, signalMap) {
  const ffX = 560;
  const ffWidth = 160;
  const ffTop = groupLayout.top;
  const ffHeight = groupLayout.height;
  const ffOutputY = groupLayout.outputY;
  const ffOutputBarY = groupLayout.outputBarY;
  const inputSvgs = group.equations.map((equation) => {
    const pinY = groupLayout.equations.get(equation.name) ?? (ffTop + 64);
    return generateEquationCircuitSVG(equation, { y: pinY, top: pinY - 40, label: `${equation.name} logic` }, signalMap, { x: ffX, y: pinY });
  }).join("");
  const hasD = group.equations.some((equation) => equation.name.startsWith("D"));
  const hasT = group.equations.some((equation) => equation.name.startsWith("T"));
  const hasJk = group.equations.some((equation) => equation.name.startsWith("J") || equation.name.startsWith("K"));
  const ffType = hasD && hasT && hasJk ? "JK/T/D" : hasD ? "D" : hasT && !hasJk ? "T" : "JK";

  return `
    ${inputSvgs}
    <rect class="ff-box" x="${ffX}" y="${ffTop}" width="${ffWidth}" height="${ffHeight}" rx="4"></rect>
    <text class="diagram-label" x="${ffX + 54}" y="${ffTop + 22}">${escapeHtml(group.stateName)}</text>
    ${renderFlipFlopPinLabels(group.equations, groupLayout, ffX)}
    <text class="diagram-text" x="${ffX + 10}" y="${groupLayout.clkY + 4}">CLK</text>
    <path class="wire" d="M${ffX - 34} ${groupLayout.clkY} H${ffX}"></path>
    <text class="diagram-text" x="${ffX + 126}" y="${ffOutputY + 4}">Q</text>
    <text class="diagram-text" x="${ffX + 122}" y="${ffOutputBarY + 4}">Q'</text>
    ${connectWire([{ x: ffX + ffWidth, y: ffOutputY }, { x: 900, y: ffOutputY }], "wire output-wire")}
    ${connectWire([{ x: ffX + ffWidth, y: ffOutputBarY }, { x: ffX + ffWidth + 42, y: ffOutputBarY }], "wire")}
    <text class="diagram-label output-label" x="916" y="${ffOutputY - 8}">${escapeHtml(group.stateName)}</text>
    <text class="diagram-text" x="${ffX + 48}" y="${ffTop + ffHeight - 10}">${escapeHtml(ffType)} FF</text>
    <circle class="junction" cx="${ffX + ffWidth}" cy="${ffOutputY}" r="3"></circle>
  `;
}

function renderFlipFlopPinLabels(equations, groupLayout, ffX) {
  return equations.map((equation) => {
    const y = groupLayout.equations.get(equation.name) ?? (groupLayout.top + 64);
    return `
      <text class="diagram-text" x="${ffX + 8}" y="${y + 4}">${escapeHtml(equation.name.replace(/\d+$/, ""))}</text>
      <circle class="junction" cx="${ffX}" cy="${y}" r="3"></circle>
    `;
  }).join("");
}

function generateEquationCircuitSVG(equation, layout, signalMap, targetPoint) {
  return generateOutputLogicSVG(equation, layout, signalMap, targetPoint);
}

function generateOutputLogicSVG(equation, layout, signalMap, targetPoint) {
  const parsed = equation.ast;
  const constantTerm = parsed.terms.length === 1 && parsed.terms[0].constant;

  if (constantTerm) {
    const source = { x: 156, y: layout.y };
    return `
      <text class="diagram-label" x="${source.x - 26}" y="${source.y + 5}">${constantTerm}</text>
      ${connectWire([source, { x: targetPoint.x - 24, y: source.y }, { x: targetPoint.x - 24, y: targetPoint.y }, targetPoint])}
      <text class="diagram-label" x="${targetPoint.x - 46}" y="${targetPoint.y - 6}">${escapeHtml(equation.name)}</text>
    `;
  }

  const termOutputs = parsed.terms.map((term, termIndex) => {
    const termY = layout.y + (termIndex - (parsed.terms.length - 1) / 2) * 46;
    return renderProductTerm(term, termY, termIndex, signalMap);
  });
  const termSvg = termOutputs.map((item) => item.svg).join("");
  const outputSource = termOutputs.length === 1
    ? termOutputs[0].output
    : { x: 640, y: layout.y };
  const orSvg = termOutputs.length > 1
    ? `
      ${termOutputs.map((item) => connectWire([item.output, { x: 410, y: item.output.y }, { x: 410, y: layout.y }, { x: 430, y: layout.y }])).join("")}
      ${generateGateSVG("OR", 430, layout.y, { height: Math.max(54, termOutputs.length * 26) })}
    `
    : "";
  const finalSource = termOutputs.length > 1 ? { x: 508, y: layout.y } : outputSource;

  return `
    <g class="equation-circuit">
      <text class="diagram-label" x="144" y="${layout.top + 16}">${escapeHtml(layout.label ?? `${equation.name} logic`)}</text>
      ${termSvg}
      ${orSvg}
      ${connectWire([finalSource, { x: targetPoint.x - 28, y: finalSource.y }, { x: targetPoint.x - 28, y: targetPoint.y }, targetPoint])}
      <text class="diagram-label" x="${targetPoint.x - 46}" y="${targetPoint.y - 6}">${escapeHtml(equation.name)}</text>
    </g>
  `;
}

function renderProductTerm(term, termY, termIndex, signalMap) {
  if (term.constant) {
    const source = { x: 160, y: termY };
    return {
      output: source,
      svg: `<text class="diagram-label" x="${source.x - 22}" y="${termY + 5}">${term.constant}</text>`
    };
  }

  const andX = 312;
  const literalPins = term.literals.map((literal, literalIndex) => {
    const pinY = termY + (literalIndex - (term.literals.length - 1) / 2) * 22;
    const signal = signalMap.get(literal.name) ?? { x: 92, y: pinY };
    const literalOutput = literal.inverted
      ? { x: 258, y: pinY }
      : { x: 258, y: pinY };
    const stemX = 128 + termIndex * 14 + literalIndex * 8;
    const notSvg = literal.inverted
      ? `${generateGateSVG("NOT", 204, pinY)}${connectWire([{ x: 238, y: pinY }, literalOutput])}`
      : "";
    const preWireEnd = literal.inverted ? { x: 204, y: pinY } : literalOutput;

    return {
      y: pinY,
      output: literalOutput,
      svg: `
        ${connectWire([{ x: signal.x, y: signal.y }, { x: stemX, y: signal.y }, { x: stemX, y: pinY }, preWireEnd])}
        <circle class="junction" cx="${signal.x}" cy="${signal.y}" r="3"></circle>
        ${notSvg}
      `
    };
  });

  if (literalPins.length === 1) {
    return {
      output: literalPins[0].output,
      svg: literalPins[0].svg
    };
  }

  const gateHeight = Math.max(44, literalPins.length * 22 + 12);
  const andOutput = { x: andX + 48, y: termY };
  return {
    output: andOutput,
    svg: `
      ${literalPins.map((pin) => `${pin.svg}${connectWire([pin.output, { x: andX, y: pin.y }])}`).join("")}
      ${generateGateSVG("AND", andX, termY, { height: gateHeight })}
    `
  };
}

function renderOutputTerminals(stateNames, hasOutput) {
  const outputY = new Map([
    [stateNames[0], 190],
    [stateNames[1], 370]
  ]);
  const stateOutputs = stateNames.map((name, index) => {
    const y = outputY.get(name) ?? (190 + index * 180);
    return `<text class="diagram-label output-label" x="916" y="${y - 8}">${escapeHtml(name)}</text>`;
  }).join("");
  const zOutput = hasOutput
    ? `
      <path class="wire output-wire" d="M760 520 H900"></path>
      <text class="diagram-label output-label" x="916" y="512">Z</text>
    `
    : "";
  return `${stateOutputs}${zOutput}`;
}

function buildEquationRows(equations, zEquation) {
  const orderWeight = { J: 0, K: 1, T: 2, D: 3 };
  const sorted = [...equations].sort((a, b) => {
    const aBit = Number(a.name.match(/\d+$/)?.[0] ?? 0);
    const bBit = Number(b.name.match(/\d+$/)?.[0] ?? 0);
    const aKind = orderWeight[a.name[0]] ?? 9;
    const bKind = orderWeight[b.name[0]] ?? 9;
    return aBit - bBit || aKind - bKind;
  });

  if (zEquation) {
    sorted.push({ ...zEquation, target: "Z" });
  }

  return sorted.map((equation, index) => ({
    ...equation,
    y: 80 + index * 120
  }));
}

function renderLogicCard(equation, x, y, variableNames) {
  return renderEquationCard(equation.name, equation.expression, getEquationDestination(equation), x, y, variableNames);
}

function createRailMap(signalNames) {
  const entries = [];
  signalNames.forEach((name) => {
    entries.push({ name, inverted: false });
    entries.push({ name, inverted: true });
  });
  return new Map(entries.map((entry, index) => [
    `${entry.name}${entry.inverted ? "'" : ""}`,
    {
      ...entry,
      x: 64,
      y: 54 + index * 24
    }
  ]));
}

function renderSchematicRails(railMap, height) {
  const rails = [...railMap.values()].map((rail) => {
    const label = `${rail.name}${rail.inverted ? "'" : ""}`;
    return `
      <text class="diagram-label" x="28" y="${rail.y + 5}">${escapeHtml(label)}</text>
      ${renderWire([{ x: rail.x, y: rail.y }, { x: 1120, y: rail.y }], "wire schematic-rail")}
    `;
  }).join("");
  const clkY = height - 58;
  return `
    <g class="schematic-rails">
      ${rails}
      <text class="diagram-label" x="28" y="${clkY + 5}">CLK</text>
      ${renderWire([{ x: 64, y: clkY }, { x: 970, y: clkY }], "wire schematic-rail")}
      <text class="diagram-label" x="1130" y="73">Q0</text>
      <text class="diagram-label" x="1130" y="109">Q1</text>
    </g>
  `;
}

function renderSchematicFlipFlops(stateNames, height, equations = []) {
  const ffTop = getSchematicFlipFlopTop();
  const clkBusY = height - 58;
  return stateNames.slice(0, 2).map((stateName, bit) => {
    const bitEquations = equations.filter((equation) => Number(equation.name.match(/\d+$/)?.[0] ?? -1) === bit);
    const hasD = bitEquations.some((equation) => equation.name.startsWith("D"));
    const hasT = bitEquations.some((equation) => equation.name.startsWith("T"));
    const hasJk = bitEquations.some((equation) => equation.name.startsWith("J") || equation.name.startsWith("K"));
    const primaryInput = hasD ? `D${bit}` : hasT ? `T${bit}` : `J${bit}/T${bit}`;
    const typeLabel = hasD && hasJk && hasT ? "JK/T/D FF" : hasD ? "D FF" : hasT && !hasJk ? "T FF" : "JK FF";
    const x = 720 + bit * 178;
    const y = ffTop;
    const qY = y + 38;
    const qbY = y + 92;
    const clkY = y + 128;
    return `
      <g class="schematic-ff">
        <rect class="ff-box" x="${x}" y="${y}" width="126" height="150" rx="2"></rect>
        <text class="diagram-label" x="${x + 50}" y="${y + 24}">${escapeHtml(stateName)}</text>
        <text class="diagram-text" x="${x + 12}" y="${y + 54}">${escapeHtml(primaryInput)}</text>
        ${hasJk ? `<text class="diagram-text" x="${x + 12}" y="${y + 100}">K${bit}</text>` : ""}
        <text class="diagram-text" x="${x + 12}" y="${clkY + 4}">CLK</text>
        <text class="diagram-text" x="${x + 94}" y="${qY + 4}">Q</text>
        <text class="diagram-text" x="${x + 90}" y="${qbY + 4}">Q'</text>
        ${renderWire([{ x: x + 92, y: qY }, { x: x + 126, y: qY }])}
        ${renderWire([{ x: x + 126, y: qY }, { x: 1120, y: qY }], "wire output-wire")}
        ${renderWire([{ x: x + 92, y: qbY }, { x: x + 158, y: qbY }])}
        ${renderWire([{ x: x + 10, y: clkBusY }, { x: x + 10, y: clkY }, { x, y: clkY }])}
        <circle class="junction" cx="${x + 126}" cy="${qY}" r="3"></circle>
        <circle class="junction" cx="${x + 10}" cy="${clkBusY}" r="3"></circle>
        <text class="diagram-text" x="${x + 38}" y="${y + 142}">${escapeHtml(typeLabel)}</text>
      </g>
    `;
  }).join("");
}

function renderCleanEquationLane(equation, layout, variableNames, railMap) {
  const terms = parseEquationToTerms(equation.expression, variableNames);
  const gates = getRequiredGateCounts(terms);
  const tooComplex = terms.length > 4 || terms.some((term) => term.literals.length > 4);
  const destination = getEquationDestination(equation);
  const y = layout.center;
  const target = getIntegratedCircuitTarget(equation, y);

  if (tooComplex) {
    return `
      <g class="schematic-lane">
        ${renderWire([{ x: 520, y: y + 8 }, { x: target.x - 28, y: y + 8 }, { x: target.x - 28, y: target.y }, target], target.arrow ? "wire output-wire" : "wire")}
        ${target.label ? `<text class="diagram-label output-label" x="${target.x + 16}" y="${target.y - 8}">${escapeHtml(target.label)}</text>` : ""}
      </g>
    `;
  }

  const termCenters = getTermCenters(terms, layout.top + 52);
  const termOutputs = terms.map((term, index) => renderSchematicProductTerm(term, termCenters[index], index, railMap));
  const hasOr = terms.length > 1;
  const output = hasOr ? { x: 610, y } : (termOutputs[0]?.output ?? { x: 240, y });
  const routeX = Math.min(target.x - 44, output.x + 170);

  return `
    <g class="schematic-lane">
      ${termOutputs.map((term) => term.svg).join("")}
      ${hasOr ? `
        ${termOutputs.map((term, index) => {
          const inputY = y + (index - (termOutputs.length - 1) / 2) * 18;
          const joinX = 458 + index * 9;
          return renderWire([term.output, { x: joinX, y: term.output.y }, { x: joinX, y: inputY }, { x: 520, y: inputY }]);
        }).join("")}
        ${renderOrGate(520, y, Math.max(58, terms.length * 28))}
      ` : ""}
      ${renderWire([output, { x: routeX, y: output.y }, { x: routeX, y: target.y }, target], target.arrow ? "wire output-wire" : "wire")}
      ${target.label ? `<text class="diagram-label output-label" x="${target.x + 16}" y="${target.y - 8}">${escapeHtml(target.label)}</text>` : ""}
    </g>
  `;
}

function getIntegratedCircuitTarget(equation, sourceY) {
  if (equation.name === "Z" || equation.target === "Z") {
    return { x: 1120, y: Math.max(520, sourceY), arrow: true, label: "Z" };
  }

  const bit = Number(equation.name.match(/\d+$/)?.[0] ?? 0);
  const kind = equation.name[0];
  const ffX = 720 + bit * 178;
  const ffY = getSchematicFlipFlopTop();
  const pinY = kind === "K" ? ffY + 96 : ffY + 52;
  return { x: ffX, y: pinY, arrow: false, label: "" };
}

function getSchematicFlipFlopTop() {
  return 168;
}

function getTermCenters(terms, startY) {
  let cursor = startY;
  return terms.map((term) => {
    const literalCount = Math.max(1, term.literals.length);
    const blockHeight = Math.max(40, literalCount * 26);
    const center = cursor + blockHeight / 2;
    cursor += blockHeight + 24;
    return center;
  });
}

function renderSchematicProductTerm(term, y, termIndex, railMap) {
  if (term.constant) {
    const output = { x: 230, y };
    return {
      output,
      svg: `
        <text class="diagram-label" x="68" y="${y + 5}">${escapeHtml(term.constant)}</text>
        ${renderWire([{ x: 92, y }, output])}
      `
    };
  }

  const literalOutputs = term.literals.map((literal, index) => {
    const literalY = y + (index - (term.literals.length - 1) / 2) * 22;
    const railKey = `${literal.name}${literal.inverted ? "'" : ""}`;
    const rail = railMap.get(railKey) || railMap.get(literal.name) || { x: 64, y: literalY };
    const tapX = Math.min(184, 96 + termIndex * 20 + index * 14);
    const notX = 218;
    const directBusX = 318;
    const plainOut = { x: directBusX, y: literalY };
    const notOut = { x: 258, y: literalY };
    const output = literal.inverted ? notOut : plainOut;
    return {
      output,
      y: literalY,
      svg: `
        ${renderWire([{ x: rail.x, y: rail.y }, { x: tapX, y: rail.y }, { x: tapX, y: literalY }])}
        ${literal.inverted
          ? `${renderWire([{ x: tapX, y: literalY }, { x: notX, y: literalY }])}${renderNotGate(notX, literalY)}`
          : renderWire([{ x: tapX, y: literalY }, plainOut])}
        <circle class="junction" cx="${tapX}" cy="${rail.y}" r="3"></circle>
      `
    };
  });

  if (literalOutputs.length === 1) {
    return { output: literalOutputs[0].output, svg: literalOutputs[0].svg };
  }

  const andX = 356;
  const output = { x: 420, y };
  return {
    output,
    svg: `
      ${literalOutputs.map((literal, index) => {
        const inputX = andX - 16;
        const pinY = y + (index - (literalOutputs.length - 1) / 2) * 18;
        const channelX = inputX - index * 10;
        return `${literal.svg}${renderWire([literal.output, { x: channelX, y: literal.y }, { x: channelX, y: pinY }, { x: inputX, y: pinY }, { x: andX, y: pinY }])}`;
      }).join("")}
      ${renderAndGate(andX, y, Math.max(44, literalOutputs.length * 22 + 12))}
    `
  };
}

function renderEquationCard(name, expression, destination, x, y, variableNames) {
  const terms = parseEquationToTerms(expression, variableNames);
  const gates = getRequiredGateCounts(terms);
  const tooComplex = terms.length > 2 || terms.some((term) => term.literals.length > 3);
  const cardWidth = 650;
  const cardHeight = 130;

  if (tooComplex) {
    return `
      <g class="logic-card">
        <rect class="logic-card-box" x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="6"></rect>
        <text class="diagram-label" x="${x + 16}" y="${y + 26}">${escapeHtml(name)} logic</text>
        <text class="diagram-text" x="${x + 16}" y="${y + 54}">${escapeHtml(name)} = ${escapeHtml(expression)}</text>
        <text class="diagram-text" x="${x + 16}" y="${y + 82}">Gates: NOT x${gates.NOT}, AND x${gates.AND}, OR x${gates.OR}</text>
        <text class="diagram-text" x="${x + 16}" y="${y + 108}">Destination: ${escapeHtml(destination)}</text>
      </g>
    `;
  }

  const centerY = y + 72;
  const termOutputs = terms.map((term, index) => {
    const termY = centerY + (index - (terms.length - 1) / 2) * 42;
    return renderCardProductTerm(term, x + 18, termY);
  });
  const needsOr = terms.length > 1;
  const output = needsOr ? { x: x + 510, y: centerY } : (termOutputs[0]?.output ?? { x: x + 190, y: centerY });

  return `
    <g class="logic-card">
      <rect class="logic-card-box" x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="6"></rect>
      <text class="diagram-label" x="${x + 16}" y="${y + 24}">${escapeHtml(name)} logic</text>
      <text class="diagram-text" x="${x + 16}" y="${y + 44}">${escapeHtml(name)} = ${escapeHtml(expression)}</text>
      ${termOutputs.map((term) => term.svg).join("")}
      ${needsOr ? `
        ${termOutputs.map((term) => renderWire([term.output, { x: x + 480, y: term.output.y }, { x: x + 480, y: centerY }, { x: x + 510, y: centerY }])).join("")}
        ${renderOrGate(x + 510, centerY, Math.max(54, terms.length * 30))}
      ` : ""}
      ${renderWire([output, { x: x + 610, y: output.y }], "wire output-wire")}
      <text class="diagram-label output-label" x="${x + 618}" y="${output.y - 8}">${escapeHtml(destination)}</text>
    </g>
  `;
}

function renderCardProductTerm(term, x, y) {
  if (term.constant) {
    const output = { x: x + 170, y };
    return {
      output,
      svg: `
        <text class="diagram-label" x="${x}" y="${y + 5}">${escapeHtml(term.constant)}</text>
        ${renderWire([{ x: x + 24, y }, output])}
      `
    };
  }

  const literalOutputs = term.literals.map((literal, index) => {
    const literalY = y + (index - (term.literals.length - 1) / 2) * 22;
    const labelX = x;
    const notX = x + 118;
    const output = literal.inverted ? { x: notX + 38, y: literalY } : { x: x + 170, y: literalY };
    const wireEnd = literal.inverted ? { x: notX, y: literalY } : output;

    return {
      output,
      y: literalY,
      svg: `
        <text class="diagram-text" x="${labelX}" y="${literalY + 4}">${escapeHtml(literal.name)}</text>
        ${renderWire([{ x: x + 40, y: literalY }, wireEnd])}
        ${literal.inverted ? `${renderNotGate(notX, literalY)}${renderWire([{ x: notX + 38, y: literalY }, output])}` : ""}
      `
    };
  });

  if (literalOutputs.length === 1) {
    return {
      output: literalOutputs[0].output,
      svg: literalOutputs[0].svg
    };
  }

  const andX = x + 250;
  const output = { x: andX + 60, y };
  return {
    output,
    svg: `
      ${literalOutputs.map((literal) => `${literal.svg}${renderWire([literal.output, { x: andX, y: literal.y }])}`).join("")}
      ${renderAndGate(andX, y, Math.max(44, literalOutputs.length * 22 + 12))}
    `
  };
}

function renderFlipFlopSummary(cards, stateNames, x, y) {
  const rows = cards.map((card, index) => {
    const rowY = y + 28 + index * 46;
    return `
      <text class="diagram-text" x="${x + 16}" y="${rowY}">${escapeHtml(card.name)}</text>
      ${renderWire([{ x: x + 54, y: rowY - 4 }, { x: x + 106, y: rowY - 4 }], "wire output-wire")}
      <text class="diagram-text" x="${x + 116}" y="${rowY}">${escapeHtml(getEquationDestination(card, stateNames))}</text>
    `;
  }).join("");
  const height = Math.max(150, 52 + cards.length * 46);

  return `
    <g class="logic-card">
      <rect class="logic-card-box" x="${x}" y="${y}" width="242" height="${height}" rx="6"></rect>
      <text class="diagram-label" x="${x + 16}" y="${y + 22}">Connection Summary</text>
      ${rows}
    </g>
  `;
}

function getEquationDestination(equation, stateNames = []) {
  if (equation.name === "Z" || equation.target === "Z") return "Output Z";
  const bit = Number(equation.name.match(/\d+$/)?.[0] ?? 0);
  const stateName = stateNames[bit] ?? `Q${bit}`;
  return `${stateName} Flip-Flop`;
}

function getRequiredGateCounts(terms) {
  return terms.reduce((counts, term) => {
    counts.NOT += term.literals.filter((literal) => literal.inverted).length;
    if (term.literals.length > 1) counts.AND += 1;
    return counts;
  }, { NOT: 0, AND: 0, OR: terms.length > 1 ? 1 : 0 });
}

function parseEquationToTerms(expression, variableNames = []) {
  const cleaned = String(expression).replace(/\s+/g, "");
  if (!cleaned || cleaned === "0" || cleaned === "1") {
    return [{ constant: cleaned || "0", literals: [] }];
  }

  const sortedVariables = [...variableNames].sort((a, b) => b.length - a.length);
  return cleaned.split("+").map((product) => {
    if (product === "0" || product === "1") return { constant: product, literals: [] };
    const literals = [];
    let index = 0;

    while (index < product.length) {
      const matched = sortedVariables.find((name) => product.startsWith(name, index));
      const fallback = product.slice(index).match(/^([A-Za-z]+\d*)/);
      const name = matched || fallback?.[1];
      if (!name) break;

      index += name.length;
      const inverted = product[index] === "'";
      if (inverted) index += 1;
      literals.push({ name, inverted });
    }

    return { constant: null, literals };
  });
}

function renderEquationRow(equationName, expression, y, target) {
  const terms = parseEquationToTerms(expression);
  const rowCenter = y + 54;
  const outputPoint = getEquationOutputPoint(equationName, target, rowCenter);
  const termSpacing = terms.length > 2 ? 32 : 42;
  const termResults = terms.map((term, termIndex) => {
    const termY = rowCenter + (termIndex - (terms.length - 1) / 2) * termSpacing;
    return renderProductTermInRow(term, termY, termIndex);
  });
  const needsOr = termResults.length > 1;
  const logicOutput = needsOr ? { x: 600, y: rowCenter } : termResults[0]?.output ?? { x: 150, y: rowCenter };

  return `
    <g class="equation-row-svg">
      <line class="row-divider" x1="14" y1="${y - 18}" x2="960" y2="${y - 18}"></line>
      <text class="diagram-label" x="20" y="${y + 2}">${escapeHtml(equationName)} logic</text>
      ${termResults.map((result) => result.svg).join("")}
      ${needsOr ? `
        ${termResults.map((result) => renderWire([result.output, { x: 498, y: result.output.y }, { x: 498, y: rowCenter }, { x: 520, y: rowCenter }])).join("")}
        ${renderOrGate(520, rowCenter, Math.max(58, terms.length * 26))}
      ` : ""}
      ${renderWire([logicOutput, { x: outputPoint.x - 34, y: logicOutput.y }, { x: outputPoint.x - 34, y: outputPoint.y }, outputPoint], outputPoint.arrow ? "wire output-wire" : "wire")}
      <text class="diagram-label output-label" x="700" y="${outputPoint.y - 8}">${escapeHtml(equationName)}</text>
    </g>
  `;
}

function renderProductTermInRow(term, termY, termIndex) {
  if (term.constant) {
    const output = { x: 150, y: termY };
    return {
      output,
      svg: `
        <text class="diagram-label" x="20" y="${termY + 5}">${escapeHtml(term.constant)}</text>
        ${renderWire([{ x: 44, y: termY }, output])}
      `
    };
  }

  const busXs = [80, 110, 140, 170, 200];
  const literalResults = term.literals.map((literal, literalIndex) => {
    const literalY = termY + (literalIndex - (term.literals.length - 1) / 2) * 22;
    const busX = busXs[literalIndex] ?? (80 + literalIndex * 30);
    const notInput = { x: 220, y: literalY };
    const notOutput = { x: 258, y: literalY };
    const directOutput = { x: 286, y: literalY };
    const output = literal.inverted ? notOutput : directOutput;

    return {
      output,
      y: literalY,
      svg: `
        <text class="diagram-text" x="20" y="${literalY - 7}">${escapeHtml(literal.name)}</text>
        ${renderWire([{ x: 52, y: literalY }, { x: busX, y: literalY }, { x: busX, y: literalY + 12 }])}
        ${literal.inverted
          ? `${renderWire([{ x: busX, y: literalY }, notInput])}${renderNotGate(220, literalY)}${renderWire([{ x: 258, y: literalY }, output])}`
          : renderWire([{ x: busX, y: literalY }, output])}
        <circle class="junction" cx="${busX}" cy="${literalY}" r="3"></circle>
      `
    };
  });

  if (literalResults.length === 1) {
    return {
      output: literalResults[0].output,
      svg: literalResults[0].svg
    };
  }

  const andX = 360;
  const output = { x: 420, y: termY };
  return {
    output,
    svg: `
      ${literalResults.map((literal) => `${literal.svg}${renderWire([literal.output, { x: andX, y: literal.y }])}`).join("")}
      ${renderAndGate(andX, termY, Math.max(44, literalResults.length * 22 + 12))}
    `
  };
}

function getEquationOutputPoint(equationName, target, rowCenter) {
  if (equationName === "Z" || target === "Z") {
    return { x: 900, y: rowCenter, arrow: true };
  }

  const bit = Number(equationName.match(/\d+$/)?.[0] ?? 0);
  const kind = equationName[0];
  const ffTop = bit === 1 ? 360 : 100;
  const pinOffset = kind === "K" ? 84 : kind === "T" ? 64 : 44;
  return { x: 560, y: ffTop + pinOffset, arrow: false };
}

function renderFixedFlipFlops(stateNames, rows) {
  const bits = unique(rows
    .map((row) => row.name.match(/\d+$/)?.[0])
    .filter((bit) => bit !== undefined))
    .map(Number)
    .sort((a, b) => a - b);

  return bits.map((bit) => {
    const stateName = stateNames[bit] ?? `Q${bit}`;
    const top = bit === 1 ? 360 : 100;
    const qY = bit === 1 ? 370 : 190;
    const qBarY = qY + 48;
    const clkY = top + 132;
    const hasD = rows.some((row) => row.name === `D${bit}`);
    const hasT = rows.some((row) => row.name === `T${bit}`);
    const hasJk = rows.some((row) => row.name === `J${bit}` || row.name === `K${bit}`);
    const inputLabel = hasD ? "D" : hasT && !hasJk ? "T" : "J";
    const typeLabel = hasD && hasT && hasJk ? "JK/T/D" : hasD ? "D" : hasT && !hasJk ? "T" : "JK";
    return `
      <rect class="ff-box" x="560" y="${top}" width="150" height="170" rx="4"></rect>
      <text class="diagram-label" x="615" y="${top + 22}">${escapeHtml(stateName)}</text>
      <text class="diagram-text" x="570" y="${top + 48}">${escapeHtml(inputLabel)}</text>
      ${hasJk ? `<text class="diagram-text" x="570" y="${top + 88}">K</text>` : ""}
      <text class="diagram-text" x="570" y="${clkY + 4}">CLK</text>
      <text class="diagram-text" x="672" y="${qY + 4}">Q</text>
      <text class="diagram-text" x="668" y="${qBarY + 4}">Q'</text>
      ${renderWire([{ x: 710, y: qY }, { x: 900, y: qY }], "wire output-wire")}
      ${renderWire([{ x: 710, y: qBarY }, { x: 748, y: qBarY }])}
      <text class="diagram-label output-label" x="916" y="${qY - 8}">${escapeHtml(stateName)}</text>
      <text class="diagram-text" x="604" y="${top + 158}">${escapeHtml(typeLabel)} Flip-Flop</text>
    `;
  }).join("");
}

function renderNotGate(x, y) {
  return `
    <path class="gate-shape" d="M${x} ${y - 14} L${x} ${y + 14} L${x + 28} ${y} Z"></path>
    <circle class="gate-bubble" cx="${x + 34}" cy="${y}" r="5"></circle>
  `;
}

function renderAndGate(x, y, height = 44) {
  const fixedHeight = 64;
  const top = y - fixedHeight / 2;
  const bottom = y + fixedHeight / 2;
  return `<path class="gate-shape" d="M${x} ${top} H${x + 30} A${fixedHeight / 2} ${fixedHeight / 2} 0 0 1 ${x + 30} ${bottom} H${x} Z"></path>`;
}

function renderOrGate(x, y, height = 58) {
  const fixedHeight = 68;
  const top = y - fixedHeight / 2;
  const bottom = y + fixedHeight / 2;
  return `<path class="gate-shape" d="M${x} ${top} C${x + 34} ${top + 4}, ${x + 58} ${y - 22}, ${x + 78} ${y} C${x + 58} ${y + 22}, ${x + 34} ${bottom - 4}, ${x} ${bottom} C${x + 18} ${y + 18}, ${x + 18} ${y - 18}, ${x} ${top} Z"></path>`;
}

function renderWire(points, className = "wire") {
  if (points.length < 2) return "";
  const [first, ...rest] = points;
  const path = rest.reduce((commands, point) => `${commands} L${point.x} ${point.y}`, `M${first.x} ${first.y}`);
  return `<path class="${className}" d="${path}"></path>`;
}

function resetOutputs() {
  encodingOutput.className = "table-wrap empty-state";
  equationOutput.className = "table-wrap empty-state";
  if (recommendationOutput) recommendationOutput.className = "recommendation-output empty-state";
  simplificationOutput.className = "equations empty-state";
  if (stateDiagramOutput) stateDiagramOutput.className = "state-diagram empty-state";
  if (timingOutput) timingOutput.className = "timing-output empty-state";
  diagramOutput.className = "diagram empty-state";
  encodingOutput.textContent = "No result yet.";
  equationOutput.textContent = "No result yet.";
  if (recommendationOutput) recommendationOutput.textContent = "No result yet.";
  simplificationOutput.textContent = "No result yet.";
  if (stateDiagramOutput) stateDiagramOutput.textContent = "No result yet.";
  if (timingOutput) timingOutput.textContent = "No timing simulation yet.";
  diagramOutput.textContent = "No result yet.";
}

function setStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`.trim();
}

function toBinary(value, width) {
  return value.toString(2).padStart(width, "0");
}

function formatSet(values) {
  return uniqueNumbers(values).join(", ");
}

function cleanPrefix(prefix) {
  const cleaned = prefix.replace(/[^A-Za-z]/g, "");
  return cleaned || "Q";
}

function unique(values) {
  return [...new Set(values)];
}

function uniqueNumbers(values) {
  return [...new Set(values)].sort((a, b) => a - b);
}

function dedupeTerms(terms) {
  const byBits = new Map();
  terms.forEach((term) => {
    const existing = byBits.get(term.bits);
    if (existing) {
      existing.covers = uniqueNumbers([...existing.covers, ...term.covers]);
    } else {
      byBits.set(term.bits, {
        bits: term.bits,
        covers: uniqueNumbers(term.covers),
        used: term.used
      });
    }
  });
  return [...byBits.values()];
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}
