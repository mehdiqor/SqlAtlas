const clickActions = {
  go: (button) => go(button.dataset.value),
  language: (button) => setLanguage(button.lang),
  toggleMenu: () => toggleMenu(),
  expandAll: () => expandAll(),
  togglePriority() {
    priority = !priority;
    nav();
  },
  bookmark: (button) => bookmark(button.dataset.value, button),
  resetProgress: () => resetProgress(),
  markLesson: () => markLesson(),
  completeNext: () => completeNext(),
  openLesson: (button) => openLesson(button.dataset.value),
  openProject: (button) => openProject(Number(button.dataset.value)),
  choose: (button) => choose(Number(button.dataset.value), Number(button.dataset.question), Number(button.dataset.choice)),
  clearQuiz: (button) => clearQuiz(Number(button.dataset.value)),
  stepSim: (button) => stepSim(Number(button.dataset.value)),
  resetSimulation() {
    simStep = 0;
    paintSim();
  },
  newDatabase: (button) => newDatabase(button.dataset.value),
  toggleMonitor: () => toggleMonitor(),
  showDialog: (button) => showDialog(button.dataset.value),
  closeLabDialog: () => $("labDialog").close(),
  refreshTree: () => refreshTree(),
  resetLab: () => resetLab(),
  runOrCancel: () => runOrCancel(),
  formatQuery: () => formatQuery(),
  toggleOption: (button) => toggleOption(button.dataset.value),
  previewObject(button, event) {
    event.preventDefault();
    previewObject(Number(button.dataset.value));
  },
  loadStep: (button) => loadStep(Number(button.dataset.value)),
  showSolution: () => editor.view.setValue(taskSql(active.task)),
  checkAnswer: () => executeTab(true),
  openHistory(button) {
    const item = recent[Number(button.dataset.value)];
    $("labDialog").close();
    selectTab(makeTab(item.db, item.sql).key);
  },
  openChallenge(button) {
    const index = Number(button.dataset.value);
    const [name, , columns] = tasks[index];
    $("labDialog").close();
    selectTab(makeTab("NovaRetail", "-- " + columns + "\n", name, { task: index }).key);
  },
  selectTab: (button) => selectTab(Number(button.dataset.value)),
  closeTab: (button) => closeTab(Number(button.dataset.value)),
  newTab: () => selectTab(makeTab(active.db).key),
  resultSection(button) {
    active.section = button.dataset.value;
    render();
  },
  resultPage(button) {
    active.page += Number(button.dataset.value);
    render();
  },
  sortResults(button) {
    const column = Number(button.dataset.value);
    active.sort = { i: column, dir: active.sort?.i === column ? -active.sort.dir : 1 };
    active.page = 0;
    render();
  },
};

const changeActions = {
  database: (select) => newDatabase(select.value),
  plan: (select) => setPlan(select.value),
  resultSet(select) {
    active.result = Number(select.value);
    active.page = 0;
    active.sort = null;
    render();
  },
};

const inputActions = {
  paintTree: () => paintTree(),
  note(input) {
    notes[current] = input.value;
    store();
  },
};

for (const [type, actions] of Object.entries({
  click: clickActions,
  change: changeActions,
  input: inputActions,
  toggle: { expandText: () => expandText() },
})) {
  document.addEventListener(type, (event) => {
    const element = event.target instanceof Element ? event.target.closest("[data-" + type + "]") : null;
    const action = element?.dataset[type];
    if (Object.hasOwn(actions, action)) actions[action](element, event);
  }, type === "toggle");
}
