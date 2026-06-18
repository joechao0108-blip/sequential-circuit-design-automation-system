const fs = require("fs");
const vm = require("vm");

class Element {
  constructor(value = "") {
    this.value = value;
    this.textContent = "";
    this.innerHTML = "";
    this.className = "";
    this.handlers = {};
  }

  addEventListener(type, callback) {
    this.handlers[type] = callback;
  }
}

const elements = {
  stateTableInput: new Element("present,input,next,output\nS0,0,S1,0\nS0,1,S0,1\nS1,0,S0,0\nS1,1,S1,1"),
  generateBtn: new Element(),
  clearBtn: new Element(),
  loadExampleBtn: new Element(),
  ffType: new Element("BOTH"),
  statePrefix: new Element("Q"),
  status: new Element(),
  encodingOutput: new Element(),
  equationOutput: new Element(),
  simplificationOutput: new Element(),
  diagramOutput: new Element()
};

const sandbox = {
  document: {
    getElementById(id) {
      return elements[id];
    },
    querySelectorAll() {
      return [];
    }
  },
  console
};

const script = fs.readFileSync("script.js", "utf8");
vm.runInNewContext(script, sandbox, { filename: "script.js" });
elements.generateBtn.handlers.click();

const checks = [
  elements.status.className.includes("success"),
  elements.encodingOutput.innerHTML.includes("S0"),
  elements.equationOutput.innerHTML.includes("J0"),
  elements.equationOutput.innerHTML.includes("Equation"),
  elements.simplificationOutput.innerHTML.includes("K-Map"),
  elements.simplificationOutput.innerHTML.includes("J0 ="),
  elements.diagramOutput.innerHTML.includes("<svg"),
  elements.diagramOutput.innerHTML.includes("gate-shape"),
  elements.diagramOutput.innerHTML.includes("schematic-rails"),
  elements.diagramOutput.innerHTML.includes("schematic-lane"),
  elements.diagramOutput.innerHTML.includes("ff-box"),
  elements.diagramOutput.innerHTML.includes("viewBox=\"0 0 1240")
];

if (checks.some((passed) => !passed)) {
  throw new Error("Smoke test failed: expected generated outputs were missing.");
}

console.log("Smoke test passed.");
