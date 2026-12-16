import * as monaco from "monaco-editor/esm/vs/editor/editor.api.js";
import "monaco-editor/esm/vs/basic-languages/sql/sql.contribution.js";
import "monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController.js";
import "monaco-editor/esm/vs/editor/contrib/find/browser/findController.js";
import "monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js";
import { format } from "sql-formatter";

self.MonacoEnvironment = { getWorker: () => new Worker("/vendor/worker.js") };
let identifiers = [];
monaco.languages.registerCompletionItemProvider("sql", {
  triggerCharacters: ["."],
  provideCompletionItems(model, pos) {
    const word = model.getWordUntilPosition(pos);
    const range = new monaco.Range(pos.lineNumber, word.startColumn, pos.lineNumber, word.endColumn);
    return {
      suggestions: identifiers.map((label) => ({
        range,
        label,
        insertText: label,
        kind: monaco.languages.CompletionItemKind.Field,
      })),
    };
  },
});
monaco.editor.defineTheme("atlas", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "7AE5CC" },
    { token: "string", foreground: "F9C98C" },
    { token: "number", foreground: "C1ABFF" },
  ],
  colors: {
    "editor.background": "#10212C",
    "editor.lineHighlightBackground": "#182F3B",
    "editorLineNumber.foreground": "#77909E",
  },
});
window.createStudio = (el, text, onChange, run) => {
  const view = monaco.editor.create(el, {
    value: text,
    language: "sql",
    theme: "atlas",
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 14,
    lineHeight: 23,
    padding: { top: 15 },
    scrollBeyondLastLine: false,
    wordWrap: "on",
    lineNumbersMinChars: 3,
    overviewRulerLanes: 0,
    tabSize: 4,
    renderLineHighlight: "all",
    fixedOverflowWidgets: true,
  });
  view.onDidChangeModelContent(() => onChange(view.getValue()));
  view.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, run);
  return {
    view,
    schema(list) {
      identifiers = [...new Set(list)];
    },
    sql() {
      return view.getModel().getValueInRange(view.getSelection()) || view.getValue();
    },
    format() {
      view.executeEdits("format", [
        {
          range: view.getModel().getFullModelRange(),
          text: format(view.getValue(), { language: "transactsql", keywordCase: "upper" }),
        },
      ]);
    },
    destroy() {
      const model = view.getModel();
      view.dispose();
      model.dispose();
    },
  };
};